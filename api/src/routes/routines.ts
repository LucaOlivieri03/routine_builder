import { Hono, type Context } from "hono";
import { z } from "zod";
import { EXERCISE_GROUP_TYPES } from "@routine-builder/shared";
import { db } from "../db/index.js";
import {
  requireAuth,
  requireCoach,
  type AppVariables,
} from "../middleware/auth.js";
import { createDrizzleRoutineStore } from "../modules/routines/drizzleRoutineStore.js";
import {
  createRoutineModule,
  type RoutineModule,
} from "../modules/routines/routineModule.js";
import { RoutineDomainError } from "../modules/routines/types.js";

export const createRoutineSchema = z.object({
  name: z.string().trim().min(1, "Ingresá un nombre para la rutina"),
  clientName: z.string().trim().optional().default(""),
  assignedUserId: z.string().trim().optional().nullable(),
  goal: z.string().trim().optional().default(""),
  warmupNotes: z.string().optional().default(""),
  generalNotes: z.string().optional().default(""),
  isTemplate: z.boolean().optional().default(false),
  initialDays: z.number().int().min(0).max(14).optional().default(3),
});

export const updateRoutineSchema = z.object({
  name: z.string().trim().min(1).optional(),
  clientName: z.string().trim().optional(),
  assignedUserId: z.string().trim().optional().nullable(),
  goal: z.string().trim().optional(),
  warmupNotes: z.string().optional(),
  generalNotes: z.string().optional(),
  isTemplate: z.boolean().optional(),
});

export const createDaySchema = z.object({
  name: z.string().trim().min(1, "Ingresá un nombre para el día"),
});

export const reorderSchema = z.object({
  ids: z.array(z.string().uuid()).min(1),
});

export const createSessionExerciseSchema = z.object({
  exerciseId: z.string().uuid().optional().nullable(),
  exerciseNameSnapshot: z.string().trim().min(1).optional(),
  blockLabel: z.string().optional().default(""),
  groupType: z.enum(EXERCISE_GROUP_TYPES).optional().default(""),
  groupId: z.string().optional().default(""),
  objective: z.string().optional().default(""),
  sets: z.string().optional().default("4"),
  reps: z.string().optional().default("8-10"),
  rest: z.string().optional().default("90s"),
  weight: z.string().optional().default(""),
  notes: z.string().optional().default(""),
  specialInstructions: z.string().optional().default(""),
});

export const updateSessionExerciseSchema = z.object({
  exerciseId: z.string().uuid().optional().nullable(),
  exerciseNameSnapshot: z.string().trim().min(1).optional(),
  blockLabel: z.string().optional(),
  groupType: z.enum(EXERCISE_GROUP_TYPES).optional(),
  groupId: z.string().optional(),
  objective: z.string().optional(),
  sets: z.string().optional(),
  reps: z.string().optional(),
  rest: z.string().optional(),
  weight: z.string().optional(),
  notes: z.string().optional(),
  specialInstructions: z.string().optional(),
});

function handleDomainError(c: Context, err: unknown) {
  if (err instanceof RoutineDomainError) {
    const status =
      err.code === "NOT_FOUND"
        ? 404
        : err.code === "FORBIDDEN"
          ? 403
          : 400;
    return c.json({ error: err.message }, status);
  }
  throw err;
}

export function createRoutinesRoute(
  routineModule: RoutineModule,
  authMiddleware = { requireAuth, requireCoach }
) {
  const route = new Hono<{ Variables: AppVariables }>();

  route.get("/assigned", authMiddleware.requireAuth, async (c) => {
    const user = c.get("user");
    const list = await routineModule.listAssignedForAthlete(user.id);
    return c.json({ routines: list });
  });

  route.get("/", authMiddleware.requireCoach, async (c) => {
    const user = c.get("user");
    const list = await routineModule.listForCoach(user.id);
    return c.json({ routines: list });
  });

  route.get("/:id", authMiddleware.requireAuth, async (c) => {
    const user = c.get("user");
    const id = c.req.param("id") ?? "";
    try {
      const routine = await routineModule.getForUser(id, user.id);
      return c.json({ routine });
    } catch (err) {
      return handleDomainError(c, err);
    }
  });

  route.post("/", authMiddleware.requireCoach, async (c) => {
    const user = c.get("user");
    const body = await c.req.json().catch(() => null);
    const parsed = createRoutineSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Datos de rutina inválidos" },
        400
      );
    }
    const routine = await routineModule.create(user.id, parsed.data);
    return c.json({ routine }, 201);
  });

  route.patch("/:id", authMiddleware.requireCoach, async (c) => {
    const user = c.get("user");
    const id = c.req.param("id") ?? "";
    const body = await c.req.json().catch(() => null);
    const parsed = updateRoutineSchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Datos inválidos" },
        400
      );
    }
    try {
      const routine = await routineModule.update(user.id, id, parsed.data);
      return c.json({ routine });
    } catch (err) {
      return handleDomainError(c, err);
    }
  });

  route.post("/:id/duplicate", authMiddleware.requireCoach, async (c) => {
    const user = c.get("user");
    const id = c.req.param("id") ?? "";
    const body = await c.req.json().catch(() => ({}));
    const customName = typeof body?.name === "string" ? body.name : null;
    try {
      const routine = await routineModule.duplicate(user.id, id, customName);
      return c.json({ routine }, 201);
    } catch (err) {
      return handleDomainError(c, err);
    }
  });

  route.delete("/:id", authMiddleware.requireCoach, async (c) => {
    const user = c.get("user");
    const id = c.req.param("id") ?? "";
    try {
      await routineModule.remove(user.id, id);
      return c.body(null, 204);
    } catch (err) {
      return handleDomainError(c, err);
    }
  });

  // Days
  route.post("/:id/days", authMiddleware.requireCoach, async (c) => {
    const user = c.get("user");
    const routineId = c.req.param("id") ?? "";
    const body = await c.req.json().catch(() => null);
    const parsed = createDaySchema.safeParse(body);
    if (!parsed.success) {
      return c.json(
        { error: parsed.error.issues[0]?.message ?? "Nombre inválido" },
        400
      );
    }
    try {
      const day = await routineModule.addDay(user.id, routineId, parsed.data.name);
      return c.json({ day }, 201);
    } catch (err) {
      return handleDomainError(c, err);
    }
  });

  route.patch("/:id/days/reorder", authMiddleware.requireCoach, async (c) => {
    const user = c.get("user");
    const routineId = c.req.param("id") ?? "";
    const body = await c.req.json().catch(() => null);
    const parsed = reorderSchema.safeParse(body);
    if (!parsed.success) return c.json({ error: "Lista de días inválida" }, 400);
    try {
      const routine = await routineModule.reorderDays(
        user.id,
        routineId,
        parsed.data.ids
      );
      return c.json({ routine });
    } catch (err) {
      return handleDomainError(c, err);
    }
  });

  route.patch("/:id/days/:dayId", authMiddleware.requireCoach, async (c) => {
    const user = c.get("user");
    const routineId = c.req.param("id") ?? "";
    const dayId = c.req.param("dayId") ?? "";
    const body = await c.req.json().catch(() => null);
    const parsed = createDaySchema.safeParse(body);
    if (!parsed.success) {
      return c.json({ error: "Nombre de día inválido" }, 400);
    }
    try {
      const day = await routineModule.renameDay(
        user.id,
        routineId,
        dayId,
        parsed.data.name
      );
      return c.json({ day });
    } catch (err) {
      return handleDomainError(c, err);
    }
  });

  route.post(
    "/:id/days/:dayId/duplicate",
    authMiddleware.requireCoach,
    async (c) => {
      const user = c.get("user");
      const routineId = c.req.param("id") ?? "";
      const dayId = c.req.param("dayId") ?? "";
      try {
        const routine = await routineModule.duplicateDay(
          user.id,
          routineId,
          dayId
        );
        return c.json({ routine }, 201);
      } catch (err) {
        return handleDomainError(c, err);
      }
    }
  );

  route.delete("/:id/days/:dayId", authMiddleware.requireCoach, async (c) => {
    const user = c.get("user");
    const routineId = c.req.param("id") ?? "";
    const dayId = c.req.param("dayId") ?? "";
    try {
      const routine = await routineModule.removeDay(user.id, routineId, dayId);
      return c.json({ routine });
    } catch (err) {
      return handleDomainError(c, err);
    }
  });

  // Session Exercises
  route.post(
    "/:id/days/:dayId/exercises",
    authMiddleware.requireCoach,
    async (c) => {
      const user = c.get("user");
      const routineId = c.req.param("id") ?? "";
      const dayId = c.req.param("dayId") ?? "";
      const body = await c.req.json().catch(() => null);
      const parsed = createSessionExerciseSchema.safeParse(body);
      if (!parsed.success) {
        return c.json({ error: "Datos de ejercicio en sesión inválidos" }, 400);
      }
      try {
        const exercise = await routineModule.addSessionExercise(
          user.id,
          routineId,
          dayId,
          parsed.data
        );
        return c.json({ exercise }, 201);
      } catch (err) {
        return handleDomainError(c, err);
      }
    }
  );

  route.patch(
    "/:id/days/:dayId/exercises/reorder",
    authMiddleware.requireCoach,
    async (c) => {
      const user = c.get("user");
      const routineId = c.req.param("id") ?? "";
      const dayId = c.req.param("dayId") ?? "";
      const body = await c.req.json().catch(() => null);
      const parsed = reorderSchema.safeParse(body);
      if (!parsed.success) {
        return c.json({ error: "Lista de ejercicios inválida" }, 400);
      }
      try {
        const routine = await routineModule.reorderSessionExercises(
          user.id,
          routineId,
          dayId,
          parsed.data.ids
        );
        return c.json({ routine });
      } catch (err) {
        return handleDomainError(c, err);
      }
    }
  );

  route.patch(
    "/:id/days/:dayId/exercises/:itemId",
    authMiddleware.requireCoach,
    async (c) => {
      const user = c.get("user");
      const routineId = c.req.param("id") ?? "";
      const dayId = c.req.param("dayId") ?? "";
      const itemId = c.req.param("itemId") ?? "";
      const body = await c.req.json().catch(() => null);
      const parsed = updateSessionExerciseSchema.safeParse(body);
      if (!parsed.success) {
        return c.json({ error: "Datos de actualización inválidos" }, 400);
      }
      try {
        const exercise = await routineModule.updateSessionExercise(
          user.id,
          routineId,
          dayId,
          itemId,
          parsed.data
        );
        return c.json({ exercise });
      } catch (err) {
        return handleDomainError(c, err);
      }
    }
  );

  route.post(
    "/:id/days/:dayId/exercises/:itemId/duplicate",
    authMiddleware.requireCoach,
    async (c) => {
      const user = c.get("user");
      const routineId = c.req.param("id") ?? "";
      const dayId = c.req.param("dayId") ?? "";
      const itemId = c.req.param("itemId") ?? "";
      try {
        const exercise = await routineModule.duplicateSessionExercise(
          user.id,
          routineId,
          dayId,
          itemId
        );
        return c.json({ exercise }, 201);
      } catch (err) {
        return handleDomainError(c, err);
      }
    }
  );

  route.delete(
    "/:id/days/:dayId/exercises/:itemId",
    authMiddleware.requireCoach,
    async (c) => {
      const user = c.get("user");
      const routineId = c.req.param("id") ?? "";
      const dayId = c.req.param("dayId") ?? "";
      const itemId = c.req.param("itemId") ?? "";
      try {
        await routineModule.removeSessionExercise(
          user.id,
          routineId,
          dayId,
          itemId
        );
        return c.body(null, 204);
      } catch (err) {
        return handleDomainError(c, err);
      }
    }
  );

  return route;
}

export const routinesRoute = createRoutinesRoute(
  createRoutineModule(createDrizzleRoutineStore(db))
);
