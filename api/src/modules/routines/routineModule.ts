import {
  RoutineDomainError,
  type CreateRoutineInput,
  type CreateSessionExerciseInput,
  type FullRoutine,
  type FullRoutineDay,
  type RoutineDayRecord,
  type RoutineRecord,
  type RoutineStore,
  type RoutineSummary,
  type SessionExerciseRecord,
  type UpdateRoutineInput,
  type UpdateSessionExerciseInput,
} from "./types.js";

export function createRoutineModule(store: RoutineStore) {
  async function requireOwnedRoutine(
    routineId: string,
    coachId: string
  ): Promise<RoutineRecord> {
    const routine = await store.findOwnedRoutine(routineId, coachId);
    if (!routine) {
      throw new RoutineDomainError("NOT_FOUND", "Rutina no encontrada");
    }
    return routine;
  }

  async function requireOwnedDay(
    routineId: string,
    dayId: string,
    coachId: string
  ): Promise<RoutineDayRecord> {
    await requireOwnedRoutine(routineId, coachId);
    const day = await store.findDayInRoutine(dayId, routineId);
    if (!day) {
      throw new RoutineDomainError("NOT_FOUND", "Día no encontrado");
    }
    return day;
  }

  async function resolveLibrarySnapshot(
    exerciseId: string,
    coachId: string
  ): Promise<{ id: string; name: string }> {
    const libEx = await store.findLibraryExercise(exerciseId, coachId);
    if (!libEx) {
      throw new RoutineDomainError(
        "NOT_FOUND",
        "Ejercicio de biblioteca no encontrado"
      );
    }
    return { id: libEx.id, name: libEx.name };
  }

  async function loadRequiredFullRoutine(routineId: string): Promise<FullRoutine> {
    const full = await store.findFullById(routineId);
    if (!full) {
      throw new RoutineDomainError("NOT_FOUND", "Rutina no encontrada");
    }
    return full;
  }

  return {
    listForCoach(coachId: string): Promise<RoutineSummary[]> {
      return store.listSummariesByCoach(coachId);
    },

    listAssignedForAthlete(athleteId: string): Promise<FullRoutine[]> {
      return store.listFullByAssignedUser(athleteId);
    },

    async getForUser(routineId: string, userId: string): Promise<FullRoutine> {
      const full = await loadRequiredFullRoutine(routineId);
      if (full.coachId !== userId && full.assignedUserId !== userId) {
        throw new RoutineDomainError(
          "FORBIDDEN",
          "No tenés permiso para ver esta rutina"
        );
      }
      return full;
    },

    async create(
      coachId: string,
      input: CreateRoutineInput
    ): Promise<FullRoutine> {
      const initialDays = Array.from({ length: input.initialDays }, (_, i) => ({
        name: `Día ${i + 1}`,
        position: i,
        exercises: [],
      }));

      const createdId = await store.createRoutineWithDays(
        coachId,
        {
          name: input.name,
          clientName: input.clientName,
          assignedUserId: input.assignedUserId || null,
          goal: input.goal,
          warmupNotes: input.warmupNotes,
          generalNotes: input.generalNotes,
          isTemplate: input.isTemplate,
        },
        initialDays
      );

      return loadRequiredFullRoutine(createdId);
    },

    async update(
      coachId: string,
      routineId: string,
      patch: UpdateRoutineInput
    ): Promise<FullRoutine> {
      await requireOwnedRoutine(routineId, coachId);
      const normalized: UpdateRoutineInput = { ...patch };
      if (patch.assignedUserId !== undefined) {
        normalized.assignedUserId = patch.assignedUserId || null;
      }
      await store.updateRoutine(routineId, coachId, normalized);
      return loadRequiredFullRoutine(routineId);
    },

    async duplicate(
      coachId: string,
      routineId: string,
      customName?: string | null
    ): Promise<FullRoutine> {
      const source = await store.findFullById(routineId);
      if (!source || source.coachId !== coachId) {
        throw new RoutineDomainError("NOT_FOUND", "Rutina no encontrada");
      }

      const trimmedCustomName = customName?.trim() || null;
      const clonedDays = source.days.map((day) => ({
        name: day.name,
        position: day.position,
        exercises: day.exercises.map((ex) => ({
          exerciseId: ex.exerciseId,
          exerciseNameSnapshot: ex.exerciseNameSnapshot,
          blockLabel: ex.blockLabel,
          groupType: ex.groupType,
          groupId: ex.groupId,
          objective: ex.objective,
          sets: ex.sets,
          reps: ex.reps,
          rest: ex.rest,
          weight: ex.weight,
          notes: ex.notes,
          specialInstructions: ex.specialInstructions,
          position: ex.position,
        })),
      }));

      const newId = await store.createRoutineWithDays(
        coachId,
        {
          name: trimmedCustomName ?? `${source.name} (copia)`,
          clientName: source.isTemplate ? "" : source.clientName,
          assignedUserId: null,
          goal: source.goal,
          warmupNotes: source.warmupNotes,
          generalNotes: source.generalNotes,
          isTemplate: false,
        },
        clonedDays
      );

      return loadRequiredFullRoutine(newId);
    },

    async remove(coachId: string, routineId: string): Promise<void> {
      const deleted = await store.deleteRoutine(routineId, coachId);
      if (!deleted) {
        throw new RoutineDomainError("NOT_FOUND", "Rutina no encontrada");
      }
    },

    async addDay(
      coachId: string,
      routineId: string,
      name: string
    ): Promise<FullRoutineDay> {
      await requireOwnedRoutine(routineId, coachId);
      const position = await store.countDays(routineId);
      const day = await store.insertDay(routineId, name, position);
      return { ...day, exercises: [] };
    },

    async renameDay(
      coachId: string,
      routineId: string,
      dayId: string,
      name: string
    ): Promise<RoutineDayRecord> {
      await requireOwnedRoutine(routineId, coachId);
      const updated = await store.updateDayName(dayId, routineId, name);
      if (!updated) {
        throw new RoutineDomainError("NOT_FOUND", "Día no encontrado");
      }
      return updated;
    },

    async reorderDays(
      coachId: string,
      routineId: string,
      dayIds: string[]
    ): Promise<FullRoutine> {
      await requireOwnedRoutine(routineId, coachId);
      await store.reorderDays(routineId, dayIds);
      return loadRequiredFullRoutine(routineId);
    },

    async duplicateDay(
      coachId: string,
      routineId: string,
      dayId: string
    ): Promise<FullRoutine> {
      const sourceDay = await requireOwnedDay(routineId, dayId, coachId);
      const [daysCount, sourceItems] = await Promise.all([
        store.countDays(routineId),
        store.listDayExercises(dayId),
      ]);

      await store.insertDayWithExercises(routineId, {
        name: `${sourceDay.name} (copia)`,
        position: daysCount,
        exercises: sourceItems.map((ex) => ({
          exerciseId: ex.exerciseId,
          exerciseNameSnapshot: ex.exerciseNameSnapshot,
          blockLabel: ex.blockLabel,
          groupType: ex.groupType,
          groupId: ex.groupId,
          objective: ex.objective,
          sets: ex.sets,
          reps: ex.reps,
          rest: ex.rest,
          weight: ex.weight,
          notes: ex.notes,
          specialInstructions: ex.specialInstructions,
          position: ex.position,
        })),
      });

      return loadRequiredFullRoutine(routineId);
    },

    async removeDay(
      coachId: string,
      routineId: string,
      dayId: string
    ): Promise<FullRoutine> {
      await requireOwnedRoutine(routineId, coachId);
      await store.deleteDay(dayId, routineId);
      return loadRequiredFullRoutine(routineId);
    },

    async addSessionExercise(
      coachId: string,
      routineId: string,
      dayId: string,
      input: CreateSessionExerciseInput
    ): Promise<SessionExerciseRecord> {
      await requireOwnedDay(routineId, dayId, coachId);

      let snapshotName = input.exerciseNameSnapshot?.trim() ?? "";
      let resolvedExerciseId: string | null = input.exerciseId ?? null;

      if (input.exerciseId) {
        const libEx = await resolveLibrarySnapshot(input.exerciseId, coachId);
        resolvedExerciseId = libEx.id;
        snapshotName = libEx.name;
      }

      if (!snapshotName) {
        throw new RoutineDomainError(
          "VALIDATION_ERROR",
          "Debe especificar un ejercicio"
        );
      }

      const existingItems = await store.listDayExercises(dayId);
      return store.insertSessionExercise(dayId, {
        exerciseId: resolvedExerciseId,
        exerciseNameSnapshot: snapshotName,
        blockLabel: input.blockLabel ?? "",
        groupType: input.groupType ?? "",
        groupId: input.groupId ?? "",
        objective: input.objective,
        sets: input.sets,
        reps: input.reps,
        rest: input.rest,
        weight: input.weight,
        notes: input.notes,
        specialInstructions: input.specialInstructions,
        position: existingItems.length,
      });
    },

    async reorderSessionExercises(
      coachId: string,
      routineId: string,
      dayId: string,
      itemIds: string[]
    ): Promise<FullRoutine> {
      await requireOwnedDay(routineId, dayId, coachId);
      await store.reorderSessionExercises(dayId, itemIds);
      return loadRequiredFullRoutine(routineId);
    },

    async updateSessionExercise(
      coachId: string,
      routineId: string,
      dayId: string,
      itemId: string,
      patch: UpdateSessionExerciseInput
    ): Promise<SessionExerciseRecord> {
      await requireOwnedDay(routineId, dayId, coachId);

      const updates: Partial<
        Omit<
          SessionExerciseRecord,
          "id" | "routineDayId" | "position" | "createdAt" | "updatedAt"
        >
      > = {};

      if (patch.exerciseId) {
        const libEx = await resolveLibrarySnapshot(patch.exerciseId, coachId);
        updates.exerciseId = libEx.id;
        updates.exerciseNameSnapshot = libEx.name;
      } else if (patch.exerciseNameSnapshot !== undefined) {
        updates.exerciseNameSnapshot = patch.exerciseNameSnapshot;
      }

      if (patch.blockLabel !== undefined) updates.blockLabel = patch.blockLabel;
      if (patch.groupType !== undefined) updates.groupType = patch.groupType;
      if (patch.groupId !== undefined) updates.groupId = patch.groupId;
      if (patch.objective !== undefined) updates.objective = patch.objective;
      if (patch.sets !== undefined) updates.sets = patch.sets;
      if (patch.reps !== undefined) updates.reps = patch.reps;
      if (patch.rest !== undefined) updates.rest = patch.rest;
      if (patch.weight !== undefined) updates.weight = patch.weight;
      if (patch.notes !== undefined) updates.notes = patch.notes;
      if (patch.specialInstructions !== undefined) {
        updates.specialInstructions = patch.specialInstructions;
      }

      const updated = await store.updateSessionExercise(itemId, dayId, updates);
      if (!updated) {
        throw new RoutineDomainError(
          "NOT_FOUND",
          "Ejercicio de sesión no encontrado"
        );
      }
      return updated;
    },

    async duplicateSessionExercise(
      coachId: string,
      routineId: string,
      dayId: string,
      itemId: string
    ): Promise<SessionExerciseRecord> {
      await requireOwnedDay(routineId, dayId, coachId);
      const source = await store.findSessionExercise(itemId, dayId);
      if (!source) {
        throw new RoutineDomainError("NOT_FOUND", "Ejercicio no encontrado");
      }

      const existingItems = await store.listDayExercises(dayId);
      return store.insertSessionExercise(dayId, {
        exerciseId: source.exerciseId,
        exerciseNameSnapshot: source.exerciseNameSnapshot,
        blockLabel: source.blockLabel,
        groupType: source.groupType,
        groupId: source.groupId,
        objective: source.objective,
        sets: source.sets,
        reps: source.reps,
        rest: source.rest,
        weight: source.weight,
        notes: source.notes,
        specialInstructions: source.specialInstructions,
        position: existingItems.length,
      });
    },

    async removeSessionExercise(
      coachId: string,
      routineId: string,
      dayId: string,
      itemId: string
    ): Promise<void> {
      await requireOwnedDay(routineId, dayId, coachId);
      await store.deleteSessionExercise(itemId, dayId);
    },
  };
}

export type RoutineModule = ReturnType<typeof createRoutineModule>;
