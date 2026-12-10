import { randomUUID } from "node:crypto";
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

export interface InMemoryRoutineStore extends RoutineStore {
  seedUser(user: AssignedUserSummary): void;
  seedLibraryExercise(exercise: LibraryExerciseRef): void;
  updateLibraryExerciseName(exerciseId: string, newName: string): void;
}

export function createInMemoryRoutineStore(): InMemoryRoutineStore {
  const users = new Map<string, AssignedUserSummary>();
  const libraryExercises = new Map<string, LibraryExerciseRef>();
  const routines = new Map<string, RoutineRecord>();
  const days = new Map<string, RoutineDayRecord>();
  const sessionExercises = new Map<string, SessionExerciseRecord>();
  let tick = 1;

  function nextDate(): Date {
    return new Date(1_700_000_000_000 + tick++ * 1000);
  }

  function hydrate(routine: RoutineRecord): FullRoutine {
    const routineDaysList = [...days.values()]
      .filter((d) => d.routineId === routine.id)
      .sort(
        (a, b) =>
          a.position - b.position ||
          a.createdAt.getTime() - b.createdAt.getTime()
      );

    return {
      ...routine,
      assignedUser: routine.assignedUserId
        ? (users.get(routine.assignedUserId) ?? null)
        : null,
      days: routineDaysList.map((day) => ({
        ...day,
        exercises: [...sessionExercises.values()]
          .filter((ex) => ex.routineDayId === day.id)
          .sort(
            (a, b) =>
              a.position - b.position ||
              a.createdAt.getTime() - b.createdAt.getTime()
          ),
      })),
    };
  }

  return {
    seedUser(user) {
      users.set(user.id, { ...user });
    },

    seedLibraryExercise(exercise) {
      libraryExercises.set(exercise.id, { ...exercise });
    },

    updateLibraryExerciseName(exerciseId, newName) {
      const existing = libraryExercises.get(exerciseId);
      if (existing) {
        libraryExercises.set(exerciseId, { ...existing, name: newName });
      }
    },

    async listSummariesByCoach(coachId): Promise<RoutineSummary[]> {
      return [...routines.values()]
        .filter((r) => r.coachId === coachId)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .map((r) => ({
          ...r,
          daysCount: [...days.values()].filter((d) => d.routineId === r.id)
            .length,
          assignedUser: r.assignedUserId
            ? (users.get(r.assignedUserId) ?? null)
            : null,
        }));
    },

    async listFullByAssignedUser(userId): Promise<FullRoutine[]> {
      return [...routines.values()]
        .filter((r) => r.assignedUserId === userId)
        .sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())
        .map(hydrate);
    },

    async findFullById(routineId): Promise<FullRoutine | null> {
      const routine = routines.get(routineId);
      return routine ? hydrate(routine) : null;
    },

    async findOwnedRoutine(routineId, coachId): Promise<RoutineRecord | null> {
      const routine = routines.get(routineId);
      if (!routine || routine.coachId !== coachId) return null;
      return { ...routine };
    },

    async findDayInRoutine(dayId, routineId): Promise<RoutineDayRecord | null> {
      const day = days.get(dayId);
      if (!day || day.routineId !== routineId) return null;
      return { ...day };
    },

    async findLibraryExercise(
      exerciseId,
      coachId
    ): Promise<LibraryExerciseRef | null> {
      const ex = libraryExercises.get(exerciseId);
      if (!ex || ex.coachId !== coachId) return null;
      return { ...ex };
    },

    async createRoutineWithDays(
      coachId,
      data,
      initialDays: NewDayWithExercises[]
    ): Promise<string> {
      const now = nextDate();
      const routineId = randomUUID();
      routines.set(routineId, {
        id: routineId,
        coachId,
        assignedUserId: data.assignedUserId,
        name: data.name,
        clientName: data.clientName,
        goal: data.goal,
        warmupNotes: data.warmupNotes,
        generalNotes: data.generalNotes,
        isTemplate: data.isTemplate,
        createdAt: now,
        updatedAt: now,
      });

      for (const d of initialDays) {
        const dayNow = nextDate();
        const dayId = randomUUID();
        days.set(dayId, {
          id: dayId,
          routineId,
          name: d.name,
          position: d.position,
          createdAt: dayNow,
          updatedAt: dayNow,
        });

        for (const ex of d.exercises) {
          const exNow = nextDate();
          const exId = randomUUID();
          sessionExercises.set(exId, {
            id: exId,
            routineDayId: dayId,
            ...ex,
            createdAt: exNow,
            updatedAt: exNow,
          });
        }
      }

      return routineId;
    },

    async updateRoutine(routineId, coachId, patch: UpdateRoutineInput) {
      const routine = routines.get(routineId);
      if (!routine || routine.coachId !== coachId) return;
      routines.set(routineId, {
        ...routine,
        ...patch,
        updatedAt: nextDate(),
      });
    },

    async deleteRoutine(routineId, coachId): Promise<boolean> {
      const routine = routines.get(routineId);
      if (!routine || routine.coachId !== coachId) return false;
      routines.delete(routineId);
      for (const [dayId, day] of days.entries()) {
        if (day.routineId === routineId) {
          days.delete(dayId);
          for (const [exId, ex] of sessionExercises.entries()) {
            if (ex.routineDayId === dayId) {
              sessionExercises.delete(exId);
            }
          }
        }
      }
      return true;
    },

    async countDays(routineId): Promise<number> {
      return [...days.values()].filter((d) => d.routineId === routineId).length;
    },

    async insertDay(routineId, name, position): Promise<RoutineDayRecord> {
      const now = nextDate();
      const day: RoutineDayRecord = {
        id: randomUUID(),
        routineId,
        name,
        position,
        createdAt: now,
        updatedAt: now,
      };
      days.set(day.id, day);
      return { ...day };
    },

    async insertDayWithExercises(
      routineId,
      day: NewDayWithExercises
    ): Promise<RoutineDayRecord> {
      const created = await this.insertDay(routineId, day.name, day.position);
      for (const ex of day.exercises) {
        const now = nextDate();
        const id = randomUUID();
        sessionExercises.set(id, {
          id,
          routineDayId: created.id,
          ...ex,
          createdAt: now,
          updatedAt: now,
        });
      }
      return created;
    },

    async updateDayName(dayId, routineId, name) {
      const day = days.get(dayId);
      if (!day || day.routineId !== routineId) return null;
      const updated = { ...day, name, updatedAt: nextDate() };
      days.set(dayId, updated);
      return { ...updated };
    },

    async reorderDays(routineId, dayIds) {
      dayIds.forEach((dayId, position) => {
        const day = days.get(dayId);
        if (day && day.routineId === routineId) {
          days.set(dayId, { ...day, position, updatedAt: nextDate() });
        }
      });
    },

    async deleteDay(dayId, routineId) {
      const day = days.get(dayId);
      if (!day || day.routineId !== routineId) return;
      days.delete(dayId);
      for (const [exId, ex] of sessionExercises.entries()) {
        if (ex.routineDayId === dayId) {
          sessionExercises.delete(exId);
        }
      }
    },

    async listDayExercises(dayId) {
      return [...sessionExercises.values()]
        .filter((ex) => ex.routineDayId === dayId)
        .sort(
          (a, b) =>
            a.position - b.position ||
            a.createdAt.getTime() - b.createdAt.getTime()
        );
    },

    async findSessionExercise(itemId, dayId) {
      const ex = sessionExercises.get(itemId);
      if (!ex || ex.routineDayId !== dayId) return null;
      return { ...ex };
    },

    async insertSessionExercise(
      dayId,
      data: NewSessionExerciseData
    ): Promise<SessionExerciseRecord> {
      const now = nextDate();
      const record: SessionExerciseRecord = {
        id: randomUUID(),
        routineDayId: dayId,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      sessionExercises.set(record.id, record);
      return { ...record };
    },

    async updateSessionExercise(itemId, dayId, patch) {
      const existing = sessionExercises.get(itemId);
      if (!existing || existing.routineDayId !== dayId) return null;
      const updated: SessionExerciseRecord = {
        ...existing,
        ...patch,
        updatedAt: nextDate(),
      };
      sessionExercises.set(itemId, updated);
      return { ...updated };
    },

    async reorderSessionExercises(dayId, itemIds) {
      itemIds.forEach((itemId, position) => {
        const ex = sessionExercises.get(itemId);
        if (ex && ex.routineDayId === dayId) {
          sessionExercises.set(itemId, {
            ...ex,
            position,
            updatedAt: nextDate(),
          });
        }
      });
    },

    async deleteSessionExercise(itemId, dayId) {
      const ex = sessionExercises.get(itemId);
      if (ex && ex.routineDayId === dayId) {
        sessionExercises.delete(itemId);
      }
    },
  };
}
