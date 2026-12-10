import { and, asc, desc, eq, inArray } from "drizzle-orm";
import type { db as defaultDb } from "../../db/index.js";
import {
  exercises,
  routineDays,
  routines,
  sessionExercises,
  users,
} from "../../db/schema.js";
import type {
  AssignedUserSummary,
  FullRoutine,
  LibraryExerciseRef,
  NewDayWithExercises,
  NewSessionExerciseData,
  RoutineDayRecord,
  RoutineRecord,
  RoutineStore,
  RoutineSummary,
  SessionExerciseRecord,
  UpdateRoutineInput,
} from "./types.js";

type DrizzleDb = typeof defaultDb;

export function createDrizzleRoutineStore(db: DrizzleDb): RoutineStore {
  async function hydrateFullRoutines(
    routineRows: RoutineRecord[]
  ): Promise<FullRoutine[]> {
    if (routineRows.length === 0) return [];

    const routineIds = routineRows.map((r) => r.id);
    const assignedIds = [
      ...new Set(
        routineRows.map((r) => r.assignedUserId).filter(Boolean) as string[]
      ),
    ];

    const [assignedUsersList, allDays] = await Promise.all([
      assignedIds.length > 0
        ? db
            .select({ id: users.id, name: users.name, email: users.email })
            .from(users)
            .where(inArray(users.id, assignedIds))
        : Promise.resolve<AssignedUserSummary[]>([]),
      db
        .select()
        .from(routineDays)
        .where(inArray(routineDays.routineId, routineIds))
        .orderBy(asc(routineDays.position), asc(routineDays.createdAt)),
    ]);

    const dayIds = allDays.map((d) => d.id);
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

    const userMap = new Map(assignedUsersList.map((u) => [u.id, u]));
    const itemsByDay = new Map<string, SessionExerciseRecord[]>();
    for (const item of allItems) {
      const bucket = itemsByDay.get(item.routineDayId) ?? [];
      bucket.push(item);
      itemsByDay.set(item.routineDayId, bucket);
    }

    const daysByRoutine = new Map<string, RoutineDayRecord[]>();
    for (const day of allDays) {
      const bucket = daysByRoutine.get(day.routineId) ?? [];
      bucket.push(day);
      daysByRoutine.set(day.routineId, bucket);
    }

    return routineRows.map((routine) => ({
      ...routine,
      assignedUser: routine.assignedUserId
        ? (userMap.get(routine.assignedUserId) ?? null)
        : null,
      days: (daysByRoutine.get(routine.id) ?? []).map((d) => ({
        ...d,
        exercises: itemsByDay.get(d.id) ?? [],
      })),
    }));
  }

  return {
    async listSummariesByCoach(coachId: string): Promise<RoutineSummary[]> {
      const list = await db
        .select()
        .from(routines)
        .where(eq(routines.coachId, coachId))
        .orderBy(desc(routines.updatedAt));

      const routineIds = list.map((r) => r.id);
      const assignedIds = [
        ...new Set(list.map((r) => r.assignedUserId).filter(Boolean) as string[]),
      ];

      const [allDays, assignedUsersList] = await Promise.all([
        routineIds.length > 0
          ? db
              .select({ id: routineDays.id, routineId: routineDays.routineId })
              .from(routineDays)
              .where(inArray(routineDays.routineId, routineIds))
          : Promise.resolve([]),
        assignedIds.length > 0
          ? db
              .select({ id: users.id, name: users.name, email: users.email })
              .from(users)
              .where(inArray(users.id, assignedIds))
          : Promise.resolve<AssignedUserSummary[]>([]),
      ]);

      const daysCountMap = new Map<string, number>();
      for (const d of allDays) {
        daysCountMap.set(d.routineId, (daysCountMap.get(d.routineId) ?? 0) + 1);
      }
      const userMap = new Map(assignedUsersList.map((u) => [u.id, u]));

      return list.map((r) => ({
        ...r,
        daysCount: daysCountMap.get(r.id) ?? 0,
        assignedUser: r.assignedUserId
          ? (userMap.get(r.assignedUserId) ?? null)
          : null,
      }));
    },

    async listFullByAssignedUser(userId: string): Promise<FullRoutine[]> {
      const assigned = await db
        .select()
        .from(routines)
        .where(eq(routines.assignedUserId, userId))
        .orderBy(desc(routines.updatedAt));

      return hydrateFullRoutines(assigned);
    },

    async findFullById(routineId: string): Promise<FullRoutine | null> {
      const [routine] = await db
        .select()
        .from(routines)
        .where(eq(routines.id, routineId));

      if (!routine) return null;
      const [full] = await hydrateFullRoutines([routine]);
      return full ?? null;
    },

    async findOwnedRoutine(
      routineId: string,
      coachId: string
    ): Promise<RoutineRecord | null> {
      const [routine] = await db
        .select()
        .from(routines)
        .where(and(eq(routines.id, routineId), eq(routines.coachId, coachId)));
      return routine ?? null;
    },

    async findDayInRoutine(
      dayId: string,
      routineId: string
    ): Promise<RoutineDayRecord | null> {
      const [day] = await db
        .select()
        .from(routineDays)
        .where(
          and(eq(routineDays.id, dayId), eq(routineDays.routineId, routineId))
        );
      return day ?? null;
    },

    async findLibraryExercise(
      exerciseId: string,
      coachId: string
    ): Promise<LibraryExerciseRef | null> {
      const [libEx] = await db
        .select({
          id: exercises.id,
          coachId: exercises.coachId,
          name: exercises.name,
        })
        .from(exercises)
        .where(
          and(eq(exercises.id, exerciseId), eq(exercises.coachId, coachId))
        );
      return libEx ?? null;
    },

    async createRoutineWithDays(
      coachId: string,
      data,
      days: NewDayWithExercises[]
    ): Promise<string> {
      return db.transaction(async (tx) => {
        const [routine] = await tx
          .insert(routines)
          .values({
            coachId,
            name: data.name,
            clientName: data.clientName,
            assignedUserId: data.assignedUserId,
            goal: data.goal,
            warmupNotes: data.warmupNotes,
            generalNotes: data.generalNotes,
            isTemplate: data.isTemplate,
          })
          .returning();

        for (const day of days) {
          const [createdDay] = await tx
            .insert(routineDays)
            .values({
              routineId: routine.id,
              name: day.name,
              position: day.position,
            })
            .returning();

          if (day.exercises.length > 0) {
            await tx.insert(sessionExercises).values(
              day.exercises.map((ex) => ({
                routineDayId: createdDay.id,
                ...ex,
              }))
            );
          }
        }

        return routine.id;
      });
    },

    async updateRoutine(
      routineId: string,
      coachId: string,
      patch: UpdateRoutineInput
    ): Promise<void> {
      const updates: Partial<typeof routines.$inferInsert> = {};
      if (patch.name !== undefined) updates.name = patch.name;
      if (patch.clientName !== undefined) updates.clientName = patch.clientName;
      if (patch.assignedUserId !== undefined) {
        updates.assignedUserId = patch.assignedUserId;
      }
      if (patch.goal !== undefined) updates.goal = patch.goal;
      if (patch.warmupNotes !== undefined) updates.warmupNotes = patch.warmupNotes;
      if (patch.generalNotes !== undefined) {
        updates.generalNotes = patch.generalNotes;
      }
      if (patch.isTemplate !== undefined) updates.isTemplate = patch.isTemplate;

      await db
        .update(routines)
        .set(updates)
        .where(and(eq(routines.id, routineId), eq(routines.coachId, coachId)));
    },

    async deleteRoutine(routineId: string, coachId: string): Promise<boolean> {
      const deleted = await db
        .delete(routines)
        .where(and(eq(routines.id, routineId), eq(routines.coachId, coachId)))
        .returning({ id: routines.id });
      return deleted.length > 0;
    },

    async countDays(routineId: string): Promise<number> {
      const rows = await db
        .select({ id: routineDays.id })
        .from(routineDays)
        .where(eq(routineDays.routineId, routineId));
      return rows.length;
    },

    async insertDay(
      routineId: string,
      name: string,
      position: number
    ): Promise<RoutineDayRecord> {
      const [day] = await db
        .insert(routineDays)
        .values({ routineId, name, position })
        .returning();
      return day;
    },

    async insertDayWithExercises(
      routineId: string,
      day: NewDayWithExercises
    ): Promise<RoutineDayRecord> {
      return db.transaction(async (tx) => {
        const [createdDay] = await tx
          .insert(routineDays)
          .values({
            routineId,
            name: day.name,
            position: day.position,
          })
          .returning();

        if (day.exercises.length > 0) {
          await tx.insert(sessionExercises).values(
            day.exercises.map((ex) => ({
              routineDayId: createdDay.id,
              ...ex,
            }))
          );
        }

        return createdDay;
      });
    },

    async updateDayName(
      dayId: string,
      routineId: string,
      name: string
    ): Promise<RoutineDayRecord | null> {
      const [updated] = await db
        .update(routineDays)
        .set({ name })
        .where(
          and(eq(routineDays.id, dayId), eq(routineDays.routineId, routineId))
        )
        .returning();
      return updated ?? null;
    },

    async reorderDays(routineId: string, dayIds: string[]): Promise<void> {
      await db.transaction(async (tx) => {
        for (let i = 0; i < dayIds.length; i++) {
          await tx
            .update(routineDays)
            .set({ position: i })
            .where(
              and(
                eq(routineDays.id, dayIds[i]),
                eq(routineDays.routineId, routineId)
              )
            );
        }
      });
    },

    async deleteDay(dayId: string, routineId: string): Promise<void> {
      await db
        .delete(routineDays)
        .where(
          and(eq(routineDays.id, dayId), eq(routineDays.routineId, routineId))
        );
    },

    async listDayExercises(dayId: string): Promise<SessionExerciseRecord[]> {
      return db
        .select()
        .from(sessionExercises)
        .where(eq(sessionExercises.routineDayId, dayId))
        .orderBy(asc(sessionExercises.position), asc(sessionExercises.createdAt));
    },

    async findSessionExercise(
      itemId: string,
      dayId: string
    ): Promise<SessionExerciseRecord | null> {
      const [item] = await db
        .select()
        .from(sessionExercises)
        .where(
          and(
            eq(sessionExercises.id, itemId),
            eq(sessionExercises.routineDayId, dayId)
          )
        );
      return item ?? null;
    },

    async insertSessionExercise(
      dayId: string,
      data: NewSessionExerciseData
    ): Promise<SessionExerciseRecord> {
      const [created] = await db
        .insert(sessionExercises)
        .values({
          routineDayId: dayId,
          ...data,
        })
        .returning();
      return created;
    },

    async updateSessionExercise(
      itemId: string,
      dayId: string,
      patch: Partial<Omit<NewSessionExerciseData, "position">>
    ): Promise<SessionExerciseRecord | null> {
      const [updated] = await db
        .update(sessionExercises)
        .set(patch)
        .where(
          and(
            eq(sessionExercises.id, itemId),
            eq(sessionExercises.routineDayId, dayId)
          )
        )
        .returning();
      return updated ?? null;
    },

    async reorderSessionExercises(
      dayId: string,
      itemIds: string[]
    ): Promise<void> {
      await db.transaction(async (tx) => {
        for (let i = 0; i < itemIds.length; i++) {
          await tx
            .update(sessionExercises)
            .set({ position: i })
            .where(
              and(
                eq(sessionExercises.id, itemIds[i]),
                eq(sessionExercises.routineDayId, dayId)
              )
            );
        }
      });
    },

    async deleteSessionExercise(itemId: string, dayId: string): Promise<void> {
      await db
        .delete(sessionExercises)
        .where(
          and(
            eq(sessionExercises.id, itemId),
            eq(sessionExercises.routineDayId, dayId)
          )
        );
    },
  };
}
