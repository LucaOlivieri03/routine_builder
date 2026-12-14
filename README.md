# Rutinas Rugby Provin — Club Atlético Provincial

Aplicación web **mobile-first** para crear, administrar, asignar a jugadores y exportar a Excel (`.xlsx`) rutinas de entrenamiento de gimnasio del **Club Atlético Provincial (CAP)**.

## Arquitectura

Monorepo con workspaces de npm:

- **`shared/`**: Contratos compartidos (`@routine-builder/shared`), constantes de dominio, esquemas Zod y tipos TypeScript usados por `api/` y `web/`.
- **`web/`**: Frontend SPA + PWA mobile-first con Vite, React, TypeScript, Tailwind CSS, comboboxes buscables por texto en todos los selectores, `@dnd-kit` (drag & drop), soporte offline para deportistas (`manifest.webmanifest`, `sw.js`, caché local de sesión, rutinas y ejercicios completados) y **ExcelJS** (lazy-loaded client-side para generar archivos `.xlsx` reales y editables).
- **`api/`**: Backend REST con Hono, TypeScript, Drizzle ORM, PostgreSQL y **Better Auth** (email/contraseña, Google SSO opcional y roles `coach` / `athlete`).
- **`assets/cap-logo.svg`** y **`web/public/`**: Escudo oficial del Club Atlético Provincial en SVG e íconos PNG (`192x192`, `512x512` y `apple-touch-icon`) para instalación PWA.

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

> **Roles:** La primera cuenta registrada recibe automáticamente rol `coach` (administrador). Las siguientes ingresan como `athlete` y pueden ser promovidas a `coach` desde la sección **Usuarios**.
>
> **Google SSO (opcional en local):** Si cargás `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET` en `.env` (con redirect URI `${BETTER_AUTH_URL}/api/auth/callback/google`), el botón **Continuar con Google** se habilita automáticamente vía `/api/auth-config`.
>
> **PWA Offline (deportistas):** Una vez que un `athlete` inicia sesión online y abre **Mis rutinas**, la app cachea localmente su sesión, sus rutinas asignadas y los ejercicios tildados como hechos para funcionar sin señal; al volver online revalida automáticamente y al cerrar sesión limpia la caché.

## Comandos útiles

- `npm run build` — Compila `shared/`, `api/` y `web/dist` en orden.
- `npm run build:amplify` — Compila todo y empaqueta `.amplify-hosting/` (estáticos + compute Hono).
- `npm test` — Compila `shared/` y ejecuta la suite de tests en `api/` y `web/`.
- `npm run db:studio` — Abre Drizzle Studio para inspeccionar PostgreSQL.

## Despliegue en AWS Amplify Gen 3 (Plan Basic — todo en uno)

Este repositorio está preparado para desplegar **frontend (`web/`) + backend Hono (`api/`) + PostgreSQL administrado (1 GB gratis)** en AWS Amplify Gen 3 bajo el mismo dominio:

1. Conectar este repositorio (rama `main`) en la consola de **AWS Amplify** (`amplify.yml` corre `npm run build:amplify` y genera `.amplify-hosting/` con `static/`, `compute/default/` y `deploy-manifest.json`).
2. Habilitar la base de datos **PostgreSQL** del plan Basic de Amplify Gen 3:
   - En producción, `api/src/db/index.ts` detecta `AMPLIFY_BACKEND_BRANCH_ARN` automáticamente y se conecta usando `@aws-amplifygen3/db-js` (sin necesidad de un `DATABASE_URL` estático).
   - Las tablas se crean automáticamente a partir de los archivos SQL en `migrations/`.
3. Configurar en **Environment Variables** de Amplify:
   - `BETTER_AUTH_SECRET`: secreto aleatorio de al menos 32 caracteres.
   - `BETTER_AUTH_URL`: URL pública de tu app en Amplify (ej. `https://main.<app-id>.amplifyapp.com`).
   - `WEB_ORIGIN`: misma URL pública de tu app en Amplify.
   - `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`: credenciales OAuth de Google Cloud Console (con redirect URI `${BETTER_AUTH_URL}/api/auth/callback/google`).
4. No hace falta configurar `VITE_API_URL` porque frontend y `/api/*` se sirven desde el mismo dominio.
