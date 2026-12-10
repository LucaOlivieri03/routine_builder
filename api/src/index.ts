import "dotenv/config";
import { serve } from "@hono/node-server";
import { createApp } from "./app.js";
import { auth, isGoogleSsoEnabled } from "./auth.js";
import { db } from "./db/index.js";
import { resolveBetterAuthSession } from "./middleware/auth.js";
import {
  createDrizzleExerciseStore,
  createExerciseLibraryModule,
} from "./modules/exercises/exerciseLibraryModule.js";
import { createDrizzleRoutineStore } from "./modules/routines/drizzleRoutineStore.js";
import { createRoutineModule } from "./modules/routines/routineModule.js";
import {
  createDrizzleUserStore,
  createUserRoleModule,
} from "./modules/users/userRoleModule.js";

const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";

export const app = createApp({
  webOrigin,
  resolveSession: resolveBetterAuthSession,
  authHandler: (req) => auth.handler(req),
  googleSsoEnabled: isGoogleSsoEnabled,
  routineModule: createRoutineModule(createDrizzleRoutineStore(db)),
  exerciseModule: createExerciseLibraryModule(createDrizzleExerciseStore(db)),
  userModule: createUserRoleModule(createDrizzleUserStore(db)),
});

const port = Number(process.env.PORT ?? 3001);

if (process.env.NODE_ENV !== "test") {
  console.log(`API escuchando en http://localhost:${port}`);
  serve({ fetch: app.fetch, port });
}
