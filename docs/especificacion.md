# VirginAwards - Especificación funcional

9 dic 2026 · @Victor

## 1. Resumen del proyecto

VirginAwards es una web para los premios anuales del grupo, con formato de Oscar. Cada año los miembros nominan, votan y, en la gala, ven los resultados de forma visual.

Objetivos:

- Que cualquier miembro del grupo pueda participar desde el móvil sin instalar nada.
- Gestionar categorías, nominados y votos desde un panel de administración.
- Mostrar estadísticas completas de participación y resultados.
- Presentar los resultados en la gala con una vista pensada para proyectar.
- Guardar y restaurar todo el cuestionario mediante exportación e importación.
- Alojarlo gratis para que cualquiera pueda acceder con un enlace.

## 2. Requisitos funcionales

Prioridad: M = imprescindible para la primera versión, S = deseable, C = futuro.

| Área           | Requisito                                                                                                                                      | Prioridad |
| -------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Participantes  | Lista de miembros del grupo con nombre y usuario                                                                                               | M         |
| Participantes  | Acceso con usuario y contraseña propios para cada miembro                                                                                      | M         |
| Categorías     | Crear, editar, ordenar y borrar categorías con descripción                                                                                     | M         |
| Categorías     | Estado por categoría: nominaciones abiertas, votación abierta, cerrada, revelada                                                               | M         |
| Nominaciones   | Cada miembro propone nominados por categoría: persona del grupo, texto libre, imagen o vídeo                                                   | M         |
| Nominaciones   | Límite de nominaciones por persona y categoría, configurable                                                                                   | S         |
| Nominaciones   | Moderación: el admin fusiona duplicados y aprueba o retira nominados                                                                           | M         |
| Votación       | Un voto por categoría y persona, sin votarse a sí mismo, cambiable mientras la votación esté abierta, con imagen o vídeo reproducible al votar | M         |
| Votación       | Resultados ocultos hasta que el admin revela o cierra la votación                                                                              | M         |
| Votación       | Bloqueo automático de votos al cerrar la fase                                                                                                  | M         |
| Estadísticas   | Participación por categoría y quién ha votado en cada una                                                                                      | M         |
| Estadísticas   | Votos por nominado, ranking, porcentajes, empates y premios automáticos curiosos                                                               | M         |
| Estadísticas   | Nominados más repetidos, participación por miembro y lista de quién no ha votado                                                               | S         |
| Gala           | Modo presentación a pantalla completa, categoría a categoría                                                                                   | M         |
| Gala           | Revelación con animación (sobre, cuenta atrás, confeti) y podio final                                                                          | S         |
| Gala           | Orden de revelación elegible por el admin, modo sin spoilers y ruleta de acceso rápido disponible en todo momento                              | S         |
| Administración | Panel protegido por contraseña para gestionar fases, datos y revelaciones                                                                      | M         |
| Datos          | Exportar e importar todo el cuestionario (ver sección 3)                                                                                       | M         |
| Datos          | Copia de seguridad automática antes de cada importación                                                                                        | S         |

## 3. Exportar e importar el cuestionario

El admin puede guardar todo el cuestionario en un único archivo y restaurarlo después, por ejemplo en otra instalación o tras un fallo.

Qué incluye el archivo:

- Configuración de la edición (año, nombre, fases y fechas).
- Participantes con su usuario. La contraseña no se exporta.
- Categorías, nominaciones aprobadas y nominados.
- Todas las nominaciones y votos, con fecha y hora.
- Nominados como texto o como enlace a imagen o vídeo. No se guardan fotos.

Reglas:

- Formato JSON con número de versión del esquema, para poder validarlo al importar.
- Nombre del archivo con año y fecha, por ejemplo `virginawards-2026-12-10.json`.
- Al importar se muestra una vista previa con lo que se añadirá y lo que se sobrescribirá, y se pide confirmación.
- Antes de sobrescribir, la web descarga automáticamente una copia de seguridad.
- Un export en CSV por hoja (votos, nominados, participantes) para hojas de cálculo. Es opcional y se decide más adelante.

Deducción: se recomienda un export completo en JSON como formato principal, porque es el único que permite importar sin pérdida de datos. El CSV sirve solo para consultar, no para restaurar.

## 4. Stack técnico y arquitectura

La web es una aplicación de una sola página (SPA) que se sirve como archivos estáticos. Los datos viven en una base de datos gratuita en Supabase, a la que la web accede con su API.

| Capa                | Elección                                | Motivo                                                             |
| ------------------- | --------------------------------------- | ------------------------------------------------------------------ |
| Frontend            | React + TypeScript + Vite               | Ecosistema maduro, tipado estricto y build rápido                  |
| Estilos             | Tailwind CSS                            | Diseño consistente sin CSS disperso                                |
| Enrutado            | React Router                            | Una ruta por pantalla (votar, gala, admin)                         |
| Estado del servidor | TanStack Query                          | Caché, reintentos y refresco de resultados                         |
| Gráficos            | Recharts                                | Barras, tartas y evolución en el tiempo                            |
| Animaciones         | Framer Motion + canvas-confetti         | Revelación de la gala                                              |
| Base de datos       | Supabase (PostgreSQL)                   | Gratis, con API automática y políticas de seguridad por fila       |
| Autenticación       | Supabase Auth (usuario y contraseña)    | Los miembros entran con su usuario y el admin tiene permisos extra |
| Validación          | Zod                                     | Valida formularios e importaciones JSON                            |
| Tests               | Vitest + Testing Library + Playwright   | Unitarios y de flujo completo                                      |
| Calidad             | ESLint + Prettier + TypeScript estricto | Código limpio y patrones uniformes                                 |

Estructura de carpetas, por funcionalidad:

- `src/features/participants`, `src/features/categories`, `src/features/nominations`, `src/features/voting`, `src/features/stats`, `src/features/gala`, `src/features/admin`, `src/features/data-io`.
- `src/shared` para componentes, hooks y utilidades comunes.
- `src/lib/supabase.ts` como único punto de acceso a la base de datos.

Deducción: la web necesita un backend solo para guardar votos y proteger el panel de admin. Por eso no hace falta Next.js ni un servidor propio. Si el grupo prefiere evitar cualquier servicio externo, la alternativa es guardar todo en un archivo JSON local, pero entonces los votos de varias personas no se sincronizarían.

## 5. Modelo de datos

El modelo se piensa para una sola edición activa por año.

| Tabla        | Contenido                                                             | Clave única                               |
| ------------ | --------------------------------------------------------------------- | ----------------------------------------- |
| editions     | Año, nombre, fases y fechas                                           | year                                      |
| participants | Miembros del grupo, nombre, usuario y rol (miembro o admin)           | username                                  |
| categories   | Nombre, descripción, orden, estado                                    | edition_id + slug                         |
| nominees     | Persona del grupo o texto libre, con enlace opcional a imagen o vídeo | category_id + name                        |
| nominations  | Quién propone a quién y cuándo                                        | category_id + participant_id + nominee_id |
| votes        | Quién vota a qué nominado en cada categoría                           | category_id + participant_id              |

Boceto orientativo en SQL:

```sql
create table votes (
  id uuid primary key default gen_random_uuid(),
  category_id uuid not null references categories(id) on delete cascade,
  participant_id uuid not null references participants(id) on delete cascade,
  nominee_id uuid not null references nominees(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (category_id, participant_id)
);
```

Deducción: la restricción `unique (category_id, participant_id)` garantiza un voto por categoría y persona, también si alguien pulsa dos veces. Las reglas de acceso (quién puede leer resultados antes de la revelación) se implementan con políticas RLS de Supabase y no solo en el frontend, porque en el frontend cualquiera podría saltarse el bloqueo. Para impedir votarse a sí mismo, la regla compara el `participant_id` del votante con el del nominado.

## 6. Hosting gratuito

Frontend en Cloudflare Pages y base de datos en Supabase, ambos en plan gratuito. Las cifras proceden de búsquedas de 2026; conviene verificarlas en la web oficial antes de desplegar.

| Opción           | Límites gratuitos encontrados                                                                              |
| ---------------- | ---------------------------------------------------------------------------------------------------------- |
| Cloudflare Pages | Peticiones a estáticos ilimitadas, 500 builds/mes, 20.000 archivos por sitio, 100 dominios por proyecto    |
| Vercel Hobby     | Gratuito solo para uso personal no comercial; desde sept. 2026 borra despliegues antiguos al superar 10 GB |
| Supabase Free    | 500 MB de BD, 1 GB de almacenamiento, 5 GB de salida, 50.000 MAU, 2 proyectos activos                      |
| Supabase, pausa  | Los proyectos gratuitos se pausan tras una semana de inactividad                                           |
| Firebase Spark   | Sin verificar; cifras de escrituras diarias contradictorias                                                |

Recomendación:

1. Cloudflare Pages + Supabase.
2. Riesgo de pausa de Supabase: guardar un export JSON al cerrar cada edición y reactivar el proyecto antes de la gala.
3. Dominio: basta el subdominio gratuito de Cloudflare Pages.

## 7. Plan de implementación

Cada fase termina con una versión funcional y probada.

1. **Base del proyecto.** Vite, React, TypeScript, Tailwind, ESLint, Prettier y Vitest. Supabase y variables de entorno.
2. **Base de datos.** Tablas de la sección 5, políticas RLS y script de datos de ejemplo.
3. **Participantes y acceso.** Login con usuario y contraseña y pantalla de inicio.
4. **Panel de admin.** Login del admin, gestión de participantes y de fases (nominaciones, votación, gala, cerrado).
5. **Categorías.** CRUD con orden y estado.
6. **Nominaciones.** Proponer nominados, límites, moderación y fusión de duplicados.
7. **Votación.** Un voto por categoría, confirmación, bloqueo al cerrar y resultados ocultos.
8. **Estadísticas.** Participación por categoría, quién votó, ranking y gráficos.
9. **Gala.** Modo presentación a pantalla completa con revelación animada y podio final.
10. **Exportar e importar.** Esquema JSON versionado, validación con Zod, vista previa y copia de seguridad.
11. **Calidad y despliegue.** Tests E2E con Playwright, build de producción y despliegue en Cloudflare Pages.

El orden prioriza la votación y las estadísticas antes que la gala, porque la gala depende de que los datos ya sean correctos.

## 8. Ideas para mejorar y entretener

| Idea                                     | Qué aporta                                                                | Esfuerzo |
| ---------------------------------------- | ------------------------------------------------------------------------- | -------- |
| Sobre de Oscar con sello de cera animado | Momento clásico al revelar cada categoría                                 | Bajo     |
| Discurso del ganador                     | El ganador deja un mensaje que se lee al revelarlo                        | Bajo     |
| Tema visual por edición                  | Alfombra roja, dorado, noche de cine o cine negro                         | Bajo     |
| Cuenta atrás de fases                    | Expectativa en la cabecera durante nominaciones y votación                | Bajo     |
| Predicciones antes de la gala            | Cada uno predice ganadores y suma puntos al acertar                       | Medio    |
| Premios automáticos curiosos             | "El que más nominó", "el voto más solitario", "el más nominado sin ganar" | Medio    |
| Tarjeta para compartir                   | Imagen descargable del ganador para WhatsApp o redes                      | Medio    |
| Ruleta de acceso rápido                  | Elige al azar un miembro o una opción                                     | Medio    |
| Pendientes de voto en la web             | Lista de quién aún no ha votado                                           | Medio    |
| Web instalable (PWA)                     | Pantalla de inicio y funciona con poca cobertura                          | Medio    |
| Hall of Fame histórico                   | Ganadores de todas las ediciones                                          | Medio    |
| Mapa de afinidad de votos                | Qué miembros votan igual, como matriz de calor                            | Alto     |
| Premio sorpresa votado en secreto        | Categoría oculta que solo se revela en la gala                            | Medio    |

## 9. Decisiones tomadas

| Tema                | Decisión                                                                                          |
| ------------------- | ------------------------------------------------------------------------------------------------- |
| Votación            | Nominal: quién votó qué solo se ve si el miembro entra con su usuario y accede a las estadísticas |
| Acceso              | Usuario y contraseña por miembro                                                                  |
| Autovoto            | Nadie puede votarse a sí mismo, pero sí votar al resto en todas las categorías                    |
| Cambio de voto      | Se puede cambiar mientras la votación esté abierta (deducción, a confirmar)                       |
| Resultados          | Solo se muestran al revelarlos                                                                    |
| Correos             | No habrá                                                                                          |
| Fotos               | No se guardan fotos de los nominados                                                              |
| Dominio             | Gratuito                                                                                          |
| Premios automáticos | Sí, con los curiosos de la sección 8                                                              |
| Ruleta              | Acceso rápido disponible en cualquier momento                                                     |
| Pendientes de voto  | Se puede ver quién no ha votado                                                                   |
| Tipos de respuesta  | Texto, imagen o vídeo (p. ej. mejor vídeo del año con tres vídeos reproducibles al votar)         |

## 10. Vídeos y cierre de la votación (pendiente de confirmar)

- [ ] Los vídeos son enlaces a YouTube o Vimeo no listados, que se reproducen dentro de la web. Motivo: el almacenamiento gratuito de Supabase es de 1 GB.
- [ ] La votación se cierra manualmente por el admin.
