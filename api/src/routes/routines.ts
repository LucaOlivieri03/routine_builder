import { Hono } from "hono";
import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  exercises,
  routineDays,
  routines,
  sessionExercises,
  users,
} from "../db/schema.js";
import {
  requireAuth,
  requireCoach,
  type AppVariables,
} from "../middleware/auth.js";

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
  objective: z.string().optional(),
  sets: z.string().optional(),
  reps: z.string().optional(),
  rest: z.string().optional(),
  weight: z.string().optional(),
  notes: z.string().optional(),
  specialInstructions: z.string().optional(),
});

async function loadFullRoutine(routineId: string) {
  const [routine] = await db
    .select()
    .from(routines)
    .where(eq(routines.id, routineId));

  if (!routine) return null;

  let assignedUser: { id: string; name: string; email: string } | null = null;
  if (routine.assignedUserId) {
    const [u] = await db
      .select({ id: users.id, name: users.name, email: users.email })
      .from(users)
      .where(eq(users.id, routine.assignedUserId));
    assignedUser = u ?? null;
  }

  const days = await db
    .select()
    .from(routineDays)
    .where(eq(routineDays.routineId, routineId))
    .orderBy(asc(routineDays.position), asc(routineDays.createdAt));

  const dayIds = days.map((d) => d.id);
  const allItems =
    dayIds.length > 0
      ? await db
          .select()
          .from(sessionExercises)
          .where(inArray(sessionExercises.routineDayId, dayIds))
          .orderBy(
            asc(sessionExercises.position),
            asc(sessionExercises.createdAt)
          )
      : [];

  const itemsByDay = new Map<string, typeof allItems>();
  for (const item of allItems) {
    const bucket = itemsByDay.get(item.routineDayId) ?? [];
    bucket.push(item);
    itemsByDay.set(item.routineDayId, bucket);
  }

  return {
    ...routine,
    assignedUser,
    days: days.map((d) => ({
      ...d,
      exercises: itemsByDay.get(d.id) ?? [],
    })),
  };
}

export const routinesRoute = new Hono<{ Variables: AppVariables }>();

routinesRoute.get("/assigned", requireAuth, async (c) => {
  const user = c.get("user");
  const assigned = await db
    .select({ id: routines.id })
    .from(routines)
    .where(eq(routines.assignedUserId, user.id))
    .orderBy(desc(routines.updatedAt));

  const full = await Promise.all(assigned.map((r) => loadFullRoutine(r.id)));
  return c.json({ routines: full.filter(Boolean) });
});

routinesRoute.get("/", requireCoach, async (c) => {
  const user = c.get("user");
  const list = await db
    .select()
    .from(routines)
    .where(eq(routines.coachId, user.id))
    .orderBy(desc(routines.updatedAt));

  const routineIds = list.map((r) => r.id);
  const allDays =
    routineIds.length > 0
      ? await db
          .select({ id: routineDays.id, routineId: routineDays.routineId })
          .from(routineDays)
          .where(inArray(routineDays.routineId, routineIds))
      : [];

  const daysCountMap = new Map<string, number>();
  for (const d of allDays) {
    daysCountMap.set(d.routineId, (daysCountMap.get(d.routineId) ?? 0) + 1);
  }

  const assignedIds = [
    ...new Set(list.map((r) => r.assignedUserId).filter(Boolean) as string[]),
  ];
  const assignedUsersList =
    assignedIds.length > 0
      ? await db
          .select({ id: users.id, name: users.name, email: users.email })
          .from(users)
          .where(inArray(users.id, assignedIds))
      : [];
  const userMap = new Map(assignedUsersList.map((u) => [u.id, u]));

  return c.json({
    routines: list.map((r) => ({
      ...r,
      daysCount: daysCountMap.get(r.id) ?? 0,
      assignedUser: r.assignedUserId
        ? (userMap.get(r.assignedUserId) ?? null)
        : null,
    })),
  });
});

routinesRoute.get("/:id", requireAuth, async (c) => {
  const user = c.get("user");
  const id = c.req.param("id") ?? "";
  const full = await loadFullRoutine(id);

  if (!full) return c.json({ error: "Rutina no encontrada" }, 404);
  if (full.coachId !== user.id && full.assignedUserId !== user.id) {
    return c.json({ error: "No tenés permiso para ver esta rutina" }, 403);
  }
  return c.json({ routine: full });
});

routinesRoute.post("/", requireCoach, async (c) => {
  const user = c.get("user");
  const body = await c.req.json().catch(() => null);
  const parsed = createRoutineSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? "Datos de rutina inválidos" },
      400
    );
  }

  const data = parsed.data;
  const createdId = await db.transaction(async (tx) => {
    const [routine] = await tx
      .insert(routines)
      .values({
        coachId: user.id,
        name: data.name,
        clientName: data.clientName,
        assignedUserId: data.assignedUserId || null,
        goal: data.goal,
        warmupNotes: data.warmupNotes,
        generalNotes: data.generalNotes,
        isTemplate: data.isTemplate,
      })
      .returning();

    if (data.initialDays > 0) {
      await tx.insert(routineDays).values(
        Array.from({ length: data.initialDays }, (_, i) => ({
          routineId: routine.id,
          name: `Día ${i + 1}`,
          position: i,
        }))
      );
    }

    return routine.id;
  });

  const full = await loadFullRoutine(createdId);
  return c.json({ routine: full }, 201);
});

routinesRoute.patch("/:id", requireCoach, async (c) => {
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

  const [existing] = await db
    .select({ id: routines.id })
    .from(routines)
    .where(and(eq(routines.id, id), eq(routines.coachId, user.id)));

  if (!existing) return c.json({ error: "Rutina no encontrada" }, 404);

  const updates: Partial<typeof routines.$inferInsert> = {};
  if (parsed.data.name !== undefined) updates.name = parsed.data.name;
  if (parsed.data.clientName !== undefined)
    updates.clientName = parsed.data.clientName;
  if (parsed.data.assignedUserId !== undefined)
    updates.assignedUserId = parsed.data.assignedUserId || null;
  if (parsed.data.goal !== undefined) updates.goal = parsed.data.goal;
  if (parsed.data.warmupNotes !== undefined)
    updates.warmupNotes = parsed.data.warmupNotes;
  if (parsed.data.generalNotes !== undefined)
    updates.generalNotes = parsed.data.generalNotes;
  if (parsed.data.isTemplate !== undefined)
    updates.isTemplate = parsed.data.isTemplate;

  await db
    .update(routines)
    .set(updates)
    .where(and(eq(routines.id, id), eq(routines.coachId, user.id)));

  const full = await loadFullRoutine(id);
  return c.json({ routine: full });
});

routinesRoute.post("/:id/duplicate", requireCoach, async (c) => {
  const user = c.get("user");
  const id = c.req.param("id") ?? "";
  const body = await c.req.json().catch(() => ({}));
  const customName =
    typeof body?.name === "string" && body.name.trim()
      ? body.name.trim()
      : null;

  const source = await loadFullRoutine(id);
  if (!source || source.coachId !== user.id) {
    return c.json({ error: "Rutina no encontrada" }, 404);
  }

  const newId = await db.transaction(async (tx) => {
    const [cloned] = await tx
      .insert(routines)
      .values({
        coachId: user.id,
        name: customName ?? `${source.name} (copia)`,
        clientName: source.isTemplate ? "" : source.clientName,
        assignedUserId: null,
        goal: source.goal,
        warmupNotes: source.warmupNotes,
        generalNotes: source.generalNotes,
        isTemplate: false,
      })
      .returning();

    for (const day of source.days) {
      const [clonedDay] = await tx
        .insert(routineDays)
        .values({
          routineId: cloned.id,
          name: day.name,
          position: day.position,
        })
        .returning();

      if (day.exercises.length > 0) {
        await tx.insert(sessionExercises).values(
          day.exercises.map((ex) => ({
            routineDayId: clonedDay.id,
            exerciseId: ex.exerciseId,
            exerciseNameSnapshot: ex.exerciseNameSnapshot,
            objective: ex.objective,
            sets: ex.sets,
            reps: ex.reps,
            rest: ex.rest,
            weight: ex.weight,
            notes: ex.notes,
            specialInstructions: ex.specialInstructions,
            position: ex.position,
          }))
        );
      }
    }

    return cloned.id;
  });

  const full = await loadFullRoutine(newId);
  return c.json({ routine: full }, 201);
});

routinesRoute.delete("/:id", requireCoach, async (c) => {
  const user = c.get("user");
  const id = c.req.param("id") ?? "";
  const deleted = await db
    .delete(routines)
    .where(and(eq(routines.id, id), eq(routines.coachId, user.id)))
    .returning({ id: routines.id });

  if (deleted.length === 0) return c.json({ error: "Rutina no encontrada" }, 404);
  return c.body(null, 204);
});

// Days
routinesRoute.post("/:id/days", requireCoach, async (c) => {
  const user = c.get("user");
  const routineId = c.req.param("id") ?? "";
  const body = await c.req.json().catch(() => null);
  const parsed = createDaySchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: parsed.error.issues[0]?.message ?? "Nombre inválido" }, 400);
  }

  const [routine] = await db
    .select({ id: routines.id })
    .from(routines)
    .where(and(eq(routines.id, routineId), eq(routines.coachId, user.id)));

  if (!routine) return c.json({ error: "Rutina no encontrada" }, 404);

  const existingDays = await db
    .select({ id: routineDays.id })
    .from(routineDays)
    .where(eq(routineDays.routineId, routineId));

  const [day] = await db
    .insert(routineDays)
    .values({
      routineId,
      name: parsed.data.name,
      position: existingDays.length,
    })
    .returning();

  return c.json({ day: { ...day, exercises: [] } }, 201);
});

routinesRoute.patch("/:id/days/reorder", requireCoach, async (c) => {
  const user = c.get("user");
  const routineId = c.req.param("id") ?? "";
  const body = await c.req.json().catch(() => null);
  const parsed = reorderSchema.safeParse(body);

  if (!parsed.success) return c.json({ error: "Lista de días inválida" }, 400);

  const [routine] = await db
    .select({ id: routines.id })
    .from(routines)
    .where(and(eq(routines.id, routineId), eq(routines.coachId, user.id)));

  if (!routine) return c.json({ error: "Rutina no encontrada" }, 404);

  await db.transaction(async (tx) => {
    for (let i = 0; i < parsed.data.ids.length; i++) {
      await tx
        .update(routineDays)
        .set({ position: i })
        .where(
          and(
            eq(routineDays.id, parsed.data.ids[i]),
            eq(routineDays.routineId, routineId)
          )
        );
    }
  });

  return c.json({ routine: await loadFullRoutine(routineId) });
});

routinesRoute.patch("/:id/days/:dayId", requireCoach, async (c) => {
  const user = c.get("user");
  const routineId = c.req.param("id") ?? "";
  const dayId = c.req.param("dayId") ?? "";
  const body = await c.req.json().catch(() => null);
  const parsed = createDaySchema.safeParse(body);

  if (!parsed.success) return c.json({ error: "Nombre de día inválido" }, 400);

  const [routine] = await db
    .select({ id: routines.id })
    .from(routines)
    .where(and(eq(routines.id, routineId), eq(routines.coachId, user.id)));

  if (!routine) return c.json({ error: "Rutina no encontrada" }, 404);

  const [updated] = await db
    .update(routineDays)
    .set({ name: parsed.data.name })
    .where(and(eq(routineDays.id, dayId), eq(routineDays.routineId, routineId)))
    .returning();

  if (!updated) return c.json({ error: "Día no encontrado" }, 404);
  return c.json({ day: updated });
});

routinesRoute.post("/:id/days/:dayId/duplicate", requireCoach, async (c) => {
  const user = c.get("user");
  const routineId = c.req.param("id") ?? "";
  const dayId = c.req.param("dayId") ?? "";

  const [routine] = await db
    .select({ id: routines.id })
    .from(routines)
    .where(and(eq(routines.id, routineId), eq(routines.coachId, user.id)));

  if (!routine) return c.json({ error: "Rutina no encontrada" }, 404);

  const [sourceDay] = await db
    .select()
    .from(routineDays)
    .where(and(eq(routineDays.id, dayId), eq(routineDays.routineId, routineId)));

  if (!sourceDay) return c.json({ error: "Día no encontrado" }, 404);

  const allDays = await db
    .select({ id: routineDays.id })
    .from(routineDays)
    .where(eq(routineDays.routineId, routineId));

  const sourceItems = await db
    .select()
    .from(sessionExercises)
    .where(eq(sessionExercises.routineDayId, dayId))
    .orderBy(asc(sessionExercises.position));

  await db.transaction(async (tx) => {
    const [clonedDay] = await tx
      .insert(routineDays)
      .values({
        routineId,
        name: `${sourceDay.name} (copia)`,
        position: allDays.length,
      })
      .returning();

    if (sourceItems.length > 0) {
      await tx.insert(sessionExercises).values(
        sourceItems.map((ex) => ({
          routineDayId: clonedDay.id,
          exerciseId: ex.exerciseId,
          exerciseNameSnapshot: ex.exerciseNameSnapshot,
          objective: ex.objective,
          sets: ex.sets,
          reps: ex.reps,
          rest: ex.rest,
          weight: ex.weight,
          notes: ex.notes,
          specialInstructions: ex.specialInstructions,
          position: ex.position,
        }))
      );
    }
  });

  return c.json({ routine: await loadFullRoutine(routineId) }, 201);
});

routinesRoute.delete("/:id/days/:dayId", requireCoach, async (c) => {
  const user = c.get("user");
  const routineId = c.req.param("id") ?? "";
  const dayId = c.req.param("dayId") ?? "";

  const [routine] = await db
    .select({ id: routines.id })
    .from(routines)
    .where(and(eq(routines.id, routineId), eq(routines.coachId, user.id)));

  if (!routine) return c.json({ error: "Rutina no encontrada" }, 404);

  await db
    .delete(routineDays)
    .where(and(eq(routineDays.id, dayId), eq(routineDays.routineId, routineId)));

  return c.json({ routine: await loadFullRoutine(routineId) });
});

// Session Exercises
routinesRoute.post("/:id/days/:dayId/exercises", requireCoach, async (c) => {
  const user = c.get("user");
  const routineId = c.req.param("id") ?? "";
  const dayId = c.req.param("dayId") ?? "";
  const body = await c.req.json().catch(() => null);
  const parsed = createSessionExerciseSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: "Datos de ejercicio en sesión inválidos" }, 400);
  }

  const [routine] = await db
    .select({ id: routines.id })
    .from(routines)
    .where(and(eq(routines.id, routineId), eq(routines.coachId, user.id)));

  if (!routine) return c.json({ error: "Rutina no encontrada" }, 404);

  let snapshotName = parsed.data.exerciseNameSnapshot?.trim() ?? "";
  if (parsed.data.exerciseId) {
    const [libEx] = await db
      .select({ id: exercises.id, name: exercises.name })
      .from(exercises)
      .where(
        and(
          eq(exercises.id, parsed.data.exerciseId),
          eq(exercises.coachId, user.id)
        )
      );
    if (!libEx) return c.json({ error: "Ejercicio de biblioteca no encontrado" }, 404);
    snapshotName = libEx.name;
  }

  if (!snapshotName) return c.json({ error: "Debe especificar un ejercicio" }, 400);

  const existingItems = await db
    .select({ id: sessionExercises.id })
    .from(sessionExercises)
    .where(eq(sessionExercises.routineDayId, dayId));

  const [created] = await db
    .insert(sessionExercises)
    .values({
      routineDayId: dayId,
      exerciseId: parsed.data.exerciseId ?? null,
      exerciseNameSnapshot: snapshotName,
      objective: parsed.data.objective,
      sets: parsed.data.sets,
      reps: parsed.data.reps,
      rest: parsed.data.rest,
      weight: parsed.data.weight,
      notes: parsed.data.notes,
      specialInstructions: parsed.data.specialInstructions,
      position: existingItems.length,
    })
    .returning();

  return c.json({ exercise: created }, 201);
});

routinesRoute.patch(
  "/:id/days/:dayId/exercises/reorder",
  requireCoach,
  async (c) => {
    const user = c.get("user");
    const routineId = c.req.param("id") ?? "";
    const dayId = c.req.param("dayId") ?? "";
    const body = await c.req.json().catch(() => null);
    const parsed = reorderSchema.safeParse(body);

    if (!parsed.success) {
      return c.json({ error: "Lista de ejercicios inválida" }, 400);
    }

    const [routine] = await db
      .select({ id: routines.id })
      .from(routines)
      .where(and(eq(routines.id, routineId), eq(routines.coachId, user.id)));

    if (!routine) return c.json({ error: "Rutina no encontrada" }, 404);

    await db.transaction(async (tx) => {
      for (let i = 0; i < parsed.data.ids.length; i++) {
        await tx
          .update(sessionExercises)
          .set({ position: i })
          .where(
            and(
              eq(sessionExercises.id, parsed.data.ids[i]),
              eq(sessionExercises.routineDayId, dayId)
            )
          );
      }
    });

    return c.json({ routine: await loadFullRoutine(routineId) });
  }
);

routinesRoute.patch(
  "/:id/days/:dayId/exercises/:itemId",
  requireCoach,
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

    const [routine] = await db
      .select({ id: routines.id })
      .from(routines)
      .where(and(eq(routines.id, routineId), eq(routines.coachId, user.id)));

    if (!routine) return c.json({ error: "Rutina no encontrada" }, 404);

    const updates: Partial<typeof sessionExercises.$inferInsert> = {};

    if (parsed.data.exerciseId) {
      const [libEx] = await db
        .select({ id: exercises.id, name: exercises.name })
        .from(exercises)
        .where(
          and(
            eq(exercises.id, parsed.data.exerciseId),
            eq(exercises.coachId, user.id)
          )
        );
      if (!libEx) {
        return c.json({ error: "Ejercicio de biblioteca no encontrado" }, 404);
      }
      updates.exerciseId = libEx.id;
      updates.exerciseNameSnapshot = libEx.name;
    } else if (parsed.data.exerciseNameSnapshot !== undefined) {
      updates.exerciseNameSnapshot = parsed.data.exerciseNameSnapshot;
    }

    if (parsed.data.objective !== undefined) updates.objective = parsed.data.objective;
    if (parsed.data.sets !== undefined) updates.sets = parsed.data.sets;
    if (parsed.data.reps !== undefined) updates.reps = parsed.data.reps;
    if (parsed.data.rest !== undefined) updates.rest = parsed.data.rest;
    if (parsed.data.weight !== undefined) updates.weight = parsed.data.weight;
    if (parsed.data.notes !== undefined) updates.notes = parsed.data.notes;
    if (parsed.data.specialInstructions !== undefined) {
      updates.specialInstructions = parsed.data.specialInstructions;
    }

    const [updated] = await db
      .update(sessionExercises)
      .set(updates)
      .where(
        and(
          eq(sessionExercises.id, itemId),
          eq(sessionExercises.routineDayId, dayId)
        )
      )
      .returning();

    if (!updated) return c.json({ error: "Ejercicio de sesión no encontrado" }, 404);
    return c.json({ exercise: updated });
  }
);

routinesRoute.post(
  "/:id/days/:dayId/exercises/:itemId/duplicate",
  requireCoach,
  async (c) => {
    const user = c.get("user");
    const routineId = c.req.param("id") ?? "";
    const dayId = c.req.param("dayId") ?? "";
    const itemId = c.req.param("itemId") ?? "";

    const [routine] = await db
      .select({ id: routines.id })
      .from(routines)
      .where(and(eq(routines.id, routineId), eq(routines.coachId, user.id)));

    if (!routine) return c.json({ error: "Rutina no encontrada" }, 404);

    const [source] = await db
      .select()
      .from(sessionExercises)
      .where(
        and(
          eq(sessionExercises.id, itemId),
          eq(sessionExercises.routineDayId, dayId)
        )
      );

    if (!source) return c.json({ error: "Ejercicio no encontrado" }, 404);

    const items = await db
      .select({ id: sessionExercises.id })
      .from(sessionExercises)
      .where(eq(sessionExercises.routineDayId, dayId));

    const [cloned] = await db
      .insert(sessionExercises)
      .values({
        routineDayId: dayId,
        exerciseId: source.exerciseId,
        exerciseNameSnapshot: source.exerciseNameSnapshot,
        objective: source.objective,
        sets: source.sets,
        reps: source.reps,
        rest: source.rest,
        weight: source.weight,
        notes: source.notes,
        specialInstructions: source.specialInstructions,
        position: items.length,
      })
      .returning();

    return c.json({ exercise: cloned }, 201);
  }
);

routinesRoute.delete(
  "/:id/days/:dayId/exercises/:itemId",
  requireCoach,
  async (c) => {
    const user = c.get("user");
    const routineId = c.req.param("id") ?? "";
    const dayId = c.req.param("dayId") ?? "";
    const itemId = c.req.param("itemId") ?? "";

    const [routine] = await db
      .select({ id: routines.id })
      .from(routines)
      .where(and(eq(routines.id, routineId), eq(routines.coachId, user.id)));

    if (!routine) return c.json({ error: "Rutina no encontrada" }, 404);

    await db
      .delete(sessionExercises)
      .where(
        and(
          eq(sessionExercises.id, itemId),
          eq(sessionExercises.routineDayId, dayId)
        )
      );

    return c.body(null, 204);
  }
);
