# VirginAwards

Web de los premios anuales del grupo, con formato de Oscar: nominaciones, votación, estadísticas y gala.

La especificación completa está en [docs/especificacion.md](docs/especificacion.md).

## Qué se puede hacer

| Quién | Pantalla       | Qué hace                                                                             |
| ----- | -------------- | ------------------------------------------------------------------------------------ |
| Todos | Inicio         | Fase actual, cuenta atrás, lo que te falta por nominar o votar                       |
| Todos | Nominar        | Proponer miembros, frases, imágenes o vídeos (enlaces), o sumarse a los ya nominados |
| Todos | Votar          | Un voto por categoría, cambiable mientras esté abierta; los vídeos se ven al votar   |
| Todos | Estadísticas   | Participación, quién falta por votar, resultados revelados y premios curiosos        |
| Todos | Gala           | Ganadores revelados con modo sin spoilers                                            |
| Todos | 🎡 (flotante)  | Ruleta con los miembros o con opciones propias                                       |
| Admin | Administración | Edición y fases, participantes e invitaciones, categorías, moderación de nominados   |
| Admin | Presentar gala | Pantalla completa: nominados, sobre con lacre, cuenta atrás, confeti, podio final    |

## Requisitos

- Node.js 22.12 o superior (recomendado 24 LTS)
- Un proyecto gratuito de [Supabase](https://supabase.com). Ver [docs/base-de-datos.md](docs/base-de-datos.md)

## Puesta en marcha

```bash
npm install
cp .env.example .env.local   # y rellena la URL y la clave anon de Supabase
npm run dev
```

## Scripts

| Script            | Qué hace                                                                   |
| ----------------- | -------------------------------------------------------------------------- |
| `npm run dev`     | Servidor de desarrollo                                                     |
| `npm run build`   | Comprobación de tipos y build de producción en `dist/`                     |
| `npm run preview` | Sirve el build de producción                                               |
| `npm run lint`    | ESLint con reglas estrictas de TypeScript                                  |
| `npm run format`  | Formatea con Prettier                                                      |
| `npm run test`    | Tests unitarios con Vitest                                                 |
| `npm run check`   | Tipos, lint, formato, tests y build (lo que debe pasar antes de cada fase) |

## Estructura

```
src/
  app/          rutas, portada y montaje de la app
  features/     una carpeta por funcionalidad (participants, categories, nominations,
                voting, stats, gala, admin, data-io)
  shared/       componentes, hooks y utilidades comunes
  lib/          supabase.ts (único acceso a la base de datos), tipos y utilidades
  test/         configuración de Vitest
supabase/
  migrations/   esquema SQL, triggers y políticas RLS
  tests/        tests de la base de datos con PGlite
scripts/
  seed.ts       carga de datos de ejemplo
```

## Despliegue

Pensado para Cloudflare Pages: comando de build `npm run build`, carpeta `dist`.
`public/_redirects` envía todas las rutas a `index.html` para que funcione el enrutado de la SPA.

## Nota sobre Vite 7 y TypeScript 6

- **Vite 7 con Rollup en WebAssembly.** Vite 8 usa Rolldown, un binario nativo que el Control de aplicaciones
  de Windows (Smart App Control) bloquea en el equipo de desarrollo. Por eso se usa Vite 7 y, en
  `package.json`, `overrides.rollup` sustituye el binario nativo de Rollup por `@rollup/wasm-node`.
  Si en el futuro esos binarios se permiten, se puede volver a Vite 8 quitando el override.
- **TypeScript 6.0.** `typescript-eslint` todavía no admite TypeScript 7.
