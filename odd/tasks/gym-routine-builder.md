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

## Estado de Tests (verificado en local sin Docker)

- `npm test` — **31/31 tests pasando** (8 suites):
  - `api/` (5 suites, 17 tests): `index.test.ts`, `app.test.ts`, `routineModule.test.ts`, `exercises.test.ts`, `routines.test.ts` (todos contra adaptadores in-memory / schemas Zod).
  - `web/` (3 suites, 14 tests): `athleteOfflineModule.test.ts` (6), `routineEditor.test.ts` (5), `exportRoutineToExcel.test.ts` (3).
- `npm run build` — **OK** (`shared`, `api` y `web` compilados sin errores, también validado desde `shared/dist` limpio).

## Pendiente de Testear (en PC con Docker / PostgreSQL)

1. **Setup local real:**
   - `cp .env.example .env` (configurar `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_ORIGIN` y opcionalmente `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`).
   - `npm run db:up` → `npm run db:push` → `npm run dev`.
2. **Integración real Postgres + Drizzle + Better Auth:**
   - Registro del 1.º usuario → verificar rol automático `coach`; 2.º usuario → verificar rol `athlete`.
   - Promoción/cambio de rol en **Usuarios** y protección del último `coach`.
   - Flujo Google SSO (si se cargan credenciales OAuth).
3. **Biblioteca, Rutinas y UI móvil/escritorio:**
   - Seed de ejercicios, CRUD, anti-duplicados case-insensitive, inmutabilidad de snapshots al renombrar/borrar ejercicios usados en rutinas.
   - Editor de rutinas: autoguardado, drag & drop de días/ejercicios, reemplazo por combobox preservando series/reps, botón eliminar rutina en vista móvil.
4. **Modo PWA Offline real (DevTools → Offline o celular en modo avión):**
   - Iniciar sesión como `athlete` online → abrir `/my-routines` (se cachean sesión y rutinas).
   - Cortar red / activar Offline y recargar la página → debe mantener la sesión de `athlete` sin redirigir a `/auth`, mostrar el banner *"Modo sin conexión"* y permitir tildar ejercicios.
   - Restaurar conexión → debe revalidar sesión y refrescar rutinas automáticamente.
   - Tocar **Salir** → debe limpiar caché de sesión y redirigir a `/auth` sin reingreso offline.
5. **Exportación Excel (`.xlsx`):**
   - Descargar y abrir en Excel / Google Sheets para verificar formato, bordes, alturas de fila e impresión apaisada.

## Pendiente de Implementación / Deploy

- Input en [RoutineEditorPage.tsx](../../web/src/pages/RoutineEditorPage.tsx) para editar `specialInstructions` (ya existe en DB, API, vista atleta y Excel).
- Íconos PNG (`192x192` y `512x512`) para instalación PWA confiable en iOS/Android.
- Actualizar `.env.example` (variables de Google SSO) y `README.md` (`shared/`, Google SSO y PWA offline).
- Definir despliegue productivo de la API Hono + PostgreSQL (hoy `amplify.yml` cubre solo `web/dist`).

## Log

- **L1:** Especificación inicial PROYECTO: GYM ROUTINE BUILDER + comparación Vercel/Supabase vs AWS Amplify.
- **L2:** Uso no comercial; prioridad no quedarse sin cuota free; decisión AWS Amplify Gen 3 + Vite (sin Next.js) + Hono + Drizzle + PostgreSQL + Better Auth.
- **L3:** Producto oficial "Rutinas Rugby Provin" (Club Atlético Provincial); registro abierto con email; coach puede asignar rutinas y designar otros coaches.
- **L4:** Rollback y armado de `PRODUCT.md` con `impeccable`; combobox buscable por texto en todos los desplegables; estética del Club Atlético Provincial + logo vectorizado a SVG (`assets/cap-logo.svg`); enfoque mobile-first en toda la app.
- **L5:** Aprobación: "okey avanza. El excel por ahora mantenelo normal".
- **L6:** Sesión de verificación y fixes (`T6`): se corrió `npm install`, `npm test` (31/31 OK) y `npm run build` (OK). Se arregló el orden de build de `shared` y el lockfile, se sumó eliminar rutina en móvil y se implementó fallback seguro de sesión offline para deportistas. Las pruebas E2E con Postgres/Docker se dejan preparadas para la otra PC con Docker.
