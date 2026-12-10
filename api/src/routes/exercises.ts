import {
  EXERCISE_CATEGORIES,
  MUSCLE_GROUPS,
} from "@routine-builder/shared";
import { Hono, type Context } from "hono";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  requireCoach,
  type AppVariables,
  type AuthMiddleware,
} from "../middleware/auth.js";
import {
  createDrizzleExerciseStore,
  createExerciseLibraryModule,
  ExerciseDomainError,
  type ExerciseLibraryModule,
} from "../modules/exercises/exerciseLibraryModule.js";

export { EXERCISE_CATEGORIES, MUSCLE_GROUPS };

export const exerciseInputSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres"),
  primaryMuscleGroup: z
    .string()
    .trim()
    .min(1, "Seleccioná un grupo muscular principal"),
  secondaryMuscleGroup: z.string().trim().optional().nullable(),
  category: z.string().trim().min(1, "Seleccioná una categoría"),
  equipment: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  mediaUrl: z
    .string()
    .trim()
    .url("La URL de referencia no es válida")
    .optional()
    .or(z.literal(""))
    .nullable(),
});

function handleExerciseError(c: Context, err: unknown) {
  if (err instanceof ExerciseDomainError) {
    return c.json(
      { error: err.message },
      err.code === "NOT_FOUND" ? 404 : 409
    );
  }
  throw err;
}

export function createExercisesRoute(
  exerciseModule: ExerciseLibraryModule,
  authMiddleware: Pick<AuthMiddleware, "requireCoach"> = { requireCoach }
) {
  const route = new Hono<{ Variables: AppVariables }>();

  route.use("*", authMiddleware.requireCoach);

  route.get("/", async (c) => {
    const user = c.get("user");
    const list = await exerciseModule.list(user.id, {
      search: c.req.query("search")?.trim() ?? "",
      muscleGroup: c.req.query("muscleGroup")?.trim() ?? "",
      category: c.req.query("category")?.trim() ?? "",
      sort: c.req.query("sort") === "desc" ? "desc" : "asc",
    });
    return c.json({ exercises: list });
  });

  route.post("/", async (c) => {
    const user = c.get("user");
    const body = await c.req.json().catch(() => null);
    const parsed = exerciseInputSchema.safeParse(body);

    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Datos de ejercicio inválidos" },
        400
      );
    }

    try {
      const exercise = await exerciseModule.create(user.id, parsed.data);
      return c.json({ exercise }, 201);
    } catch (err) {
      return handleExerciseError(c, err);
    }
  });

  route.post("/seed", async (c) => {
    const user = c.get("user");
    const inserted = await exerciseModule.seedDefaults(user.id);
    return c.json({ inserted });
  });

  route.patch("/:id", async (c) => {
    const user = c.get("user");
    const id = c.req.param("id") ?? "";
    const body = await c.req.json().catch(() => null);
    const parsed = exerciseInputSchema.safeParse(body);

    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Datos de ejercicio inválidos" },
        400
      );
    }

    try {
      const exercise = await exerciseModule.update(user.id, id, parsed.data);
      return c.json({ exercise });
    } catch (err) {
      return handleExerciseError(c, err);
    }
  });

  route.delete("/:id", async (c) => {
    const user = c.get("user");
    const id = c.req.param("id") ?? "";

    try {
      await exerciseModule.remove(user.id, id);
      return c.body(null, 204);
    } catch (err) {
      return handleExerciseError(c, err);
    }
  });

  return route;
}

export const exercisesRoute = createExercisesRoute(
  createExerciseLibraryModule(createDrizzleExerciseStore(db))
);
