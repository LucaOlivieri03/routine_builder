# Rutinas Rugby Provin — Club Atlético Provincial

Aplicación web **mobile-first** para crear, administrar, asignar a jugadores y exportar a Excel (`.xlsx`) rutinas de entrenamiento de gimnasio del **Club Atlético Provincial (CAP)**.

## Arquitectura

Monorepo con workspaces de npm:

- **`web/`**: Frontend SPA mobile-first con Vite, React, TypeScript, Tailwind CSS, comboboxes buscables por texto en todos los selectores, `@dnd-kit` (drag & drop) y **ExcelJS** (lazy-loaded client-side para generar archivos `.xlsx` reales y editables).
- **`api/`**: Backend REST con Hono, TypeScript, Drizzle ORM, PostgreSQL y **Better Auth** (roles `coach` y `athlete`).
- **`assets/cap-logo.svg`** y **`web/public/cap-logo.svg`**: Escudo oficial del Club Atlético Provincial vectorizado en SVG.

## Levantar el proyecto en local

### Prerrequisitos

- Node.js 20+ LTS y `npm`
- Docker y Docker Compose (para PostgreSQL 16 local)

### Pasos

1. Instalar dependencias:
   ```bash
   npm install
   ```
2. Copiar las variables de entorno (si aún no existe `.env`):
   ```bash
   cp .env.example .env
   ```
3. Levantar PostgreSQL en Docker:
   ```bash
   npm run db:up
   ```
4. Aplicar el esquema de base de datos con Drizzle:
   ```bash
   npm run db:push
   ```
5. Iniciar API (`http://localhost:3001`) y Web (`http://localhost:5173`) en simultáneo:
   ```bash
   npm run dev
   ```

> **Roles:** La primera cuenta registrada con email recibe automáticamente rol `coach` (administrador). Las siguientes ingresan como `athlete` y pueden ser promovidas a `coach` desde la sección **Usuarios**.

## Comandos útiles

- `npm run build` — Compila TypeScript en `api/` y genera el bundle de producción en `web/dist`.
- `npm test` — Ejecuta la suite de tests en `api/` y `web/`.
- `npm run db:studio` — Abre Drizzle Studio para inspeccionar PostgreSQL.

## Despliegue en AWS Amplify Gen 3 (Plan Basic)

1. Conectar este repositorio en AWS Amplify Hosting (`amplify.yml` compila `web/dist`).
2. Configurar en la API las variables de `.env.example` apuntando al PostgreSQL serverless de Amplify (`DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `WEB_ORIGIN`).
3. Configurar `VITE_API_URL` en Amplify Hosting apuntando a la URL productiva de la API.
4. Ejecutar `npm run db:push` contra la base productiva.
