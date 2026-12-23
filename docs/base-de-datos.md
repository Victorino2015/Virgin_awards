# Base de datos

El esquema está en [`supabase/migrations/`](../supabase/migrations). Toda la seguridad vive en la
base de datos (triggers y políticas RLS), porque cualquiera puede saltarse el frontend.

## Puesta en marcha en Supabase

1. Crea un proyecto gratuito en [supabase.com](https://supabase.com).
2. **Authentication > Sign In / Providers > Email**:
   - Activa **Allow new users to sign up**. Solo podrá registrarse quien tenga un código de
     invitación válido: la base de datos rechaza cualquier otro registro (ver «Acceso»).
   - Desactiva **Confirm email**. Los emails son internos y nunca reciben correos.
3. **SQL Editor**: ejecuta, **en orden y una sola vez cada uno**, los archivos de
   `supabase/migrations/` (el nombre empieza por la fecha). Con la CLI de Supabase también vale
   `npx supabase db push`.
4. Copia `.env.example` como `.env.local` y rellena `VITE_SUPABASE_URL` (solo
   `https://xxxx.supabase.co`; si se copia con `/rest/v1/` se corrige sola),
   `VITE_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` y `SEED_PASSWORD`
   (**Project Settings > API**).
5. Carga los datos de ejemplo: `npm run db:seed`. Para recrearlos: `npm run db:seed -- --reset`.

## Tablas

| Tabla          | Contenido                                                        | Clave única                                 |
| -------------- | ---------------------------------------------------------------- | ------------------------------------------- |
| `editions`     | Año, nombre, fase, fechas y límite de nominaciones por defecto   | `year`; solo una con `is_active`            |
| `participants` | Miembros: usuario, nombre visible, rol y cuenta de Supabase Auth | `username`, `user_id`                       |
| `categories`   | Nombre, descripción, orden, estado, tipos de nominado admitidos  | `edition_id + slug`                         |
| `nominees`     | Miembro, texto, imagen (subida o enlace), vídeo (enlace), estado | `category_id + nombre` (sin mayúsculas)     |
| `nominations`  | Quién propone a quién                                            | `category_id + participant_id + nominee_id` |
| `votes`        | Quién vota a quién en cada categoría                             | `category_id + participant_id`              |

Un nominado de tipo texto, imagen o vídeo puede tener uno o varios miembros vinculados
(`linked_participant_ids`): si gana, el premio cuenta para cada uno en el podio y en los premios curiosos.

Las nominaciones y los votos usan una clave foránea compuesta `(nominee_id, category_id)`, que impide
votar en una categoría a un nominado de otra.

### Estados de una categoría

`draft` → `nominations_open` → `voting_open` → `closed` → `revealed`

- `draft`: solo la ve el admin (sirve también para el premio sorpresa).
- `nominations_open`: los miembros proponen nominados.
- `voting_open`: los miembros votan y pueden cambiar su voto.
- `closed`: votos bloqueados, resultados ocultos.
- `revealed`: resultados visibles para todos los miembros.

## Reglas (triggers)

| Regla                                                                                    | Dónde              |
| ---------------------------------------------------------------------------------------- | ------------------ |
| Solo se vota con la categoría en `voting_open`: al cerrarla los votos se bloquean solos  | `check_vote`       |
| Nadie se vota a sí mismo (ni siquiera en una importación)                                | `check_vote`       |
| Nadie vota a un nominado vinculado consigo; los votos anteriores al vínculo se conservan | `check_vote`       |
| Solo se vota a nominados aprobados y no fusionados                                       | `check_vote`       |
| Solo se nomina con la categoría en `nominations_open` y dentro del límite                | `check_nomination` |
| Los nominados que propone un miembro entran como `pending` y a su nombre                 | `prepare_nominee`  |
| El vínculo de un nominado con un miembro solo lo pone el admin                           | `prepare_nominee`  |
| Cada categoría limita los tipos de nominado (p. ej. solo vídeo)                          | `prepare_nominee`  |

## Quién ve qué (RLS)

| Dato                          | Miembro                                    | Admin |
| ----------------------------- | ------------------------------------------ | ----- |
| Ediciones y participantes     | Lectura                                    | Todo  |
| Categorías                    | Lectura, excepto borradores                | Todo  |
| Nominados                     | Aprobados y los que propuso él             | Todo  |
| Nominaciones                  | Las suyas; las de todos tras la revelación | Todo  |
| Votos                         | El suyo; los de todos tras la revelación   | Todo  |
| Quién ha votado (sin a quién) | Solo con la gala cerrada                   | Todo  |

Sin sesión no se ve nada. Una cuenta de Auth sin fila en `participants` tampoco ve nada.

## Importaciones

Para cargar datos históricos (fase 10), un admin o la conexión directa a la base de datos puede
saltarse las reglas de fase en una transacción con
`select set_config('virginawards.bypass_rules', 'on', true)`. La regla de no votarse a sí mismo se
mantiene siempre.

## Acceso

Supabase Auth exige email. Cada usuario se traduce a `usuario@virginawards.local`
(`src/lib/auth-email.ts`), un dominio reservado que nunca recibe correos.

Las cuentas se crean con invitación, sin usar la clave secreta en la web:

1. El admin da de alta al participante y genera un código (`admin_create_invite`). En la base de
   datos solo se guarda su hash.
2. El miembro entra en `/registro`, escribe usuario, código y la contraseña que quiera.
3. El trigger `on_auth_user_created` comprueba usuario y código, vincula la cuenta al participante
   y gasta el código. Si no coinciden, el registro falla entero.

Las cuentas creadas con la clave secreta (seed) llevan `app_metadata.provisioned = true`, que un
registro normal no puede poner. Si alguien olvida su contraseña, el admin usa «Restablecer acceso»
(`admin_reset_access`): borra la cuenta, conserva sus votos y genera un código nuevo.

## Funciones para la web

| Función                                      | Quién   | Qué hace                                                  |
| -------------------------------------------- | ------- | --------------------------------------------------------- |
| `propose_nominee`                            | Miembro | Propone un nominado o se suma a uno que ya existe         |
| `withdraw_nomination`                        | Miembro | Quita su nominación y borra el nominado si queda a cero   |
| `update_my_display_name`                     | Miembro | Cambia su propio nombre visible (máximo 40 caracteres)    |
| `admin_set_phase`                            | Admin   | Cambia la fase y mueve con ella las categorías publicadas |
| `admin_merge_nominees`                       | Admin   | Fusiona duplicados moviendo nominaciones y votos          |
| `admin_create_invite` / `admin_reset_access` | Admin   | Códigos de invitación                                     |
| `admin_delete_participant`                   | Admin   | Borra participante, su cuenta y sus datos                 |
| `get_vote_participation`                     | Admin   | Quién ha votado (los miembros, solo con la gala cerrada)  |

## Tests

`supabase/tests/database.test.ts` ejecuta la migración real en [PGlite](https://pglite.dev) (PostgreSQL en
WebAssembly), simula lo mínimo de Supabase (roles y `auth.uid()`), carga los datos de ejemplo y
comprueba cada regla y política como miembro, como admin y sin sesión. No necesita Docker ni conexión.

## Fotos

Las fotos subidas se guardan en el almacén privado `nominee-photos` de Supabase Storage
(migración `20261209060000_fotos.sql`). El navegador las reduce a 1600 px y las comprime
en WebP antes de subirlas. Cada miembro sube solo a su carpeta (su id de participante),
cualquier miembro con sesión puede verlas mediante enlaces firmados de una hora, y el autor
o el admin pueden borrarlas. El nominado guarda `storage:<carpeta>/<archivo>` en `media_url`.
