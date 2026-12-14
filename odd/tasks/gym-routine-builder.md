# Feature: Rutinas Rugby Provin MVP (Club Atlético Provincial)
Branch: `feat/rutinas-rugby-provin-mvp`
Stack: Monorepo `web/` (Vite + React + TypeScript + Tailwind v4 + ExcelJS) + `api/` (Hono + TypeScript + Drizzle ORM + PostgreSQL + Better Auth). Target deploy: AWS Amplify Gen 3 (Basic Plan).

## Specs

- **S1 (Identidad CAP y Mobile-First):** Estética oficial del Club Atlético Provincial (rojo institucional `#DA251D`, blanco `#FFFFFF`, negro `#111111`, encabezado rojo institucional + sub-barra blanca + escudo SVG `assets/cap-logo.svg`). Diseño **mobile-first** en toda la aplicación (navegación inferior cómoda en celular, tarjetas editables en móvil, escala progresiva a tablas densas en escritorio). Idioma español, sin botones decorativos.
- **S2 (Combobox Buscable en Todos los Desplegables):** Todos los selectores desplegables (ejercicios, grupos musculares, categorías, asignación de usuarios) funcionan como combobox con búsqueda por texto en tiempo real y soporte de teclado.
- **S3 (Usuarios, Roles y Portal Deportista):** Registro abierto con email (primer usuario `coach`, siguientes `athlete`). El `coach` administra biblioteca, crea/asigna rutinas y puede promover a otros usuarios a `coach`. El `athlete` visualiza desde el celular solo sus rutinas asignadas (sesión enfocada mobile-first) y puede exportar a Excel.
- **S4 (Biblioteca de Ejercicios e Inmutabilidad Histórica):** CRUD completo con 8 campos, los 12 grupos musculares sugeridos, búsqueda por nombre, filtros combobox (grupo muscular y categoría), orden alfabético, anti-duplicados y seed base. Editar o eliminar en biblioteca nunca altera rutinas históricas (`exercise_id` `ON DELETE SET NULL` + `exercise_name_snapshot`).
- **S5 (Creador de Rutinas y Editor de Sesiones):** Rutinas con nombre, deportista asignado (combobox), objetivo, fecha, plantilla, duplicación, autoguardado. Entrada en calor y Anotaciones generales editables antes de los días. Días ilimitados con drag & drop, duplicar/renombrar/eliminar. Ejercicios con columnas `Ejercicio | Objetivo | Series | Repeticiones | Descanso | Peso | Observaciones`, reemplazo dinámico en 1 clic por combobox preservando parámetros, drag & drop y edición inline.
- **S6 (Exportación Excel .xlsx):** Botón `"EXPORTAR A EXCEL"` generando `.xlsx` real y editable con ExcelJS, paleta azul profesional del documento original, ajuste de texto, alturas dinámicas y configuración lista para imprimir.

## Tasks

- [x] **T1** — `S1, S2, S3` — route: `inline` — Monorepo scaffolding, Docker Postgres, Drizzle schema, Better Auth (`coach`/`athlete`), `SearchableCombobox`, CAP header/bottom-nav shell, Auth, Dashboard y gestión de Usuarios. — commit: `44086a6`
- [x] **T2** — `S2, S4` — route: `inline` — Módulo 1: Biblioteca de ejercicios (API CRUD + anti-duplicados + seed + UI mobile-first con comboboxes buscables + tests). — commit: `f4d0b76`
- [x] **T3** — `S1, S2, S3, S5` — route: `inline` — Módulos 2 y 3: Rutinas, Editor de sesiones mobile-first + tabla desktop, combobox de reemplazo rápido, drag & drop, Entrada en calor / Anotaciones, autoguardado y Portal móvil del deportista. — commit: `8530abd`
- [x] **T4** — `S6` — route: `inline` — Módulo 4: Exportador ExcelJS (paleta azul original, lazy-loaded, tests unitarios) + `amplify.yml` y `README.md`. — commit: `dc7548f`
- [x] **T5** — `S1, S3, S5` — route: `inline` — Profundización de arquitectura `api/` + `web/` + paquete `shared/`, Google SSO opcional (`/api/auth-config`) y soporte PWA offline para deportistas (`sw.js`, `manifest.webmanifest`, `athleteOfflineModule`). — commit: `acb4609`
- [x] **T6** — `S1, S3` — route: `inline` — Fix de orden de build para `@routine-builder/shared` en `package.json`, `amplify.yml` y `package-lock.json`; botón eliminar rutina en tarjetas móviles (`RoutinesPage.tsx`); caché segura de sesión offline (`createOfflineSessionStore` + `resolveSessionWithOfflineFallback`) para que los deportistas no sean redirigidos a `/auth` sin señal, con limpieza al cerrar sesión y revalidación automática al volver online (+3 tests). — branch: `feat/offline-session-mobile-fixes`
- [x] **T7** — `S1, S3, S5` — route: `inline` — Verificación E2E completa con Docker/PostgreSQL + navegador real (`verify-routine-builder`), fix de loop infinito en `ProtectedRoutes` (`App.tsx`) y race condition post-auth (`AuthPage.tsx`), input de `specialInstructions` en escritorio y móvil (`RoutineEditorPage.tsx`), íconos PNG PWA (`192x192`, `512x512`, `apple-touch-icon` + `manifest.webmanifest` + `sw.js`), actualización de `README.md` y validación de `npm run build:amplify`. — branch: `dev`
- [x] **T8** — `S1, S5, S6` — route: `inline` — Bloques por día (`blockLabel`, ej. `BLOQUE 1 - Consultar pesos`) y modalidades de agrupación (`groupType`/`groupId`: `Bi serie`, `Triserie`, `Circuito`, `Todos x separado`) en `shared/` (`groupDayExercises`), PostgreSQL + migración SQL (`migrations/0001_watery_franklin_richards.sql`), `api/`, Editor del coach (desktop + móvil con botón *Unir* en 1 clic), Vista del deportista y Exportador Excel (banners de bloque + celdas `MODALIDAD` combinadas en vertical) + tests unitarios (33/33). — branch: `dev`

## Estado de Tests (verificado en `dev` con Docker/PostgreSQL + navegador)

- `npm test` — **31/31 tests pasando** (8 suites):
  - `api/` (5 suites, 17 tests): `index.test.ts`, `app.test.ts`, `routineModule.test.ts`, `exercises.test.ts`, `routines.test.ts`.
  - `web/` (3 suites, 14 tests): `athleteOfflineModule.test.ts` (6), `routineEditor.test.ts` (5), `exportRoutineToExcel.test.ts` (3).
- `npm run build:amplify` — **OK** (`shared`, `api`, `web` y bundle `.amplify-hosting/` generados sin errores).
- **E2E real (Docker PostgreSQL + navegador):** Auth/roles (coach bootstrap, athlete signup, logout/login sin rebotes), navegación SPA fluida con 0 errores de consola, Biblioteca (seed, CRUD, anti-duplicados, persistencia), Rutinas/Editor (autoguardado, días, ejercicios, duplicar, eliminar en móvil `390x844`, exportación `.xlsx`), Usuarios (promoción/democión + guard último coach) y Vista deportista (rutina asignada, tilde local persistente, bloqueo de `/users`).

## Pendiente Manual / Externo

- **Modo PWA Offline real (DevTools → Network → Offline o celular en modo avión):** validar recarga sin señal en `/my-routines` y revalidación al volver online (el navegador del sandbox no expone `setOffline(true)`).
- **Google SSO real:** validar flujo OAuth al cargar `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.
- **Consola AWS Amplify:** conectar rama, habilitar PostgreSQL Gen 3 y cargar variables de entorno productivas.

## Log

- **L1:** Especificación inicial PROYECTO: GYM ROUTINE BUILDER + comparación Vercel/Supabase vs AWS Amplify.
- **L2:** Uso no comercial; prioridad no quedarse sin cuota free; decisión AWS Amplify Gen 3 + Vite (sin Next.js) + Hono + Drizzle + PostgreSQL + Better Auth.
- **L3:** Producto oficial "Rutinas Rugby Provin" (Club Atlético Provincial); registro abierto con email; coach puede asignar rutinas y designar otros coaches.
- **L4:** Rollback y armado de `PRODUCT.md` con `impeccable`; combobox buscable por texto en todos los desplegables; estética del Club Atlético Provincial + logo vectorizado a SVG (`assets/cap-logo.svg`); enfoque mobile-first en toda la app.
- **L5:** Aprobación: "okey avanza. El excel por ahora mantenelo normal".
- **L6:** Sesión de verificación y fixes (`T6`): se corrió `npm install`, `npm test` (31/31 OK) y `npm run build` (OK). Se arregló el orden de build de `shared` y el lockfile, se sumó eliminar rutina en móvil y se implementó fallback seguro de sesión offline para deportistas. Las pruebas E2E con Postgres/Docker se dejan preparadas para la otra PC con Docker.
- **L7:** Sesión en `dev` (`T7`): se trajeron y resolvieron los cambios locales de Amplify Gen 3 sobre `dev`, se ejecutó la verificación E2E contra Docker/PostgreSQL, se corrigieron el loop infinito de React en `App.tsx` y la race condition post-auth en `AuthPage.tsx` (re-verificado con 0 errores de consola y sin reloads), se completaron `specialInstructions`, íconos PNG PWA, `README.md` y se validó `npm run build:amplify`.
