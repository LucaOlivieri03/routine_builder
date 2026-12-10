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
- [x] **T4** — `S6` — route: `inline` — Módulo 4: Exportador ExcelJS (paleta azul original, lazy-loaded, tests unitarios) + `amplify.yml` y `README.md`. — commit: `head`

## Log

- **L1:** Especificación inicial PROYECTO: GYM ROUTINE BUILDER + comparación Vercel/Supabase vs AWS Amplify.
- **L2:** Uso no comercial; prioridad no quedarse sin cuota free; decisión AWS Amplify Gen 3 + Vite (sin Next.js) + Hono + Drizzle + PostgreSQL + Better Auth.
- **L3:** Producto oficial "Rutinas Rugby Provin" (Club Atlético Provincial); registro abierto con email; coach puede asignar rutinas y designar otros coaches.
- **L4:** Rollback y armado de `PRODUCT.md` con `impeccable`; combobox buscable por texto en todos los desplegables; estética del Club Atlético Provincial + logo vectorizado a SVG (`assets/cap-logo.svg`); enfoque mobile-first en toda la app.
- **L5:** Aprobación: "okey avanza. El excel por ahora mantenelo normal".
