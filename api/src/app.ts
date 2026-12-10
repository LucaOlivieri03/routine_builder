import { Hono } from "hono";
import { cors } from "hono/cors";
import {
  createAuthMiddleware,
  type SessionResolver,
} from "./middleware/auth.js";
import type { ExerciseLibraryModule } from "./modules/exercises/exerciseLibraryModule.js";
import type { RoutineModule } from "./modules/routines/routineModule.js";
import type { UserRoleModule } from "./modules/users/userRoleModule.js";
import { createExercisesRoute } from "./routes/exercises.js";
import { createRoutinesRoute } from "./routes/routines.js";
import { createUsersRoute } from "./routes/users.js";

export interface CreateAppOptions {
  webOrigin: string;
  resolveSession: SessionResolver;
  authHandler?: (req: Request) => Response | Promise<Response>;
  googleSsoEnabled?: boolean;
  routineModule: RoutineModule;
  exerciseModule: ExerciseLibraryModule;
  userModule: UserRoleModule;
}

export function createApp(options: CreateAppOptions) {
  const app = new Hono();
  const authMiddleware = createAuthMiddleware(options.resolveSession);

  app.use(
    "/api/*",
    cors({
      origin: options.webOrigin,
      allowHeaders: ["Content-Type", "Authorization"],
      allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
      credentials: true,
    })
  );

  app.get("/api/health", (c) => {
    return c.json({ status: "ok", app: "Rutinas Rugby Provin API" });
  });

  app.get("/api/auth-config", (c) => {
    return c.json({
      googleEnabled: Boolean(options.googleSsoEnabled),
      emailPasswordEnabled: true,
    });
  });

  if (options.authHandler) {
    const handler = options.authHandler;
    app.on(["POST", "GET"], "/api/auth/*", (c) => handler(c.req.raw));
  }

  app.route("/api/users", createUsersRoute(options.userModule, authMiddleware));
  app.route(
    "/api/exercises",
    createExercisesRoute(options.exerciseModule, authMiddleware)
  );
  app.route(
    "/api/routines",
    createRoutinesRoute(options.routineModule, authMiddleware)
  );

  return app;
}
