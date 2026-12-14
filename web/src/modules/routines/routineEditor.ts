import { apiFetch } from "@/lib/api";
import type {
  AssignedUserSummary,
  FullRoutine,
  RoutineDay,
  SessionExercise,
} from "./types";

export type SaveStatus = "idle" | "saving" | "saved" | "error";

export type EditableExerciseField =
  | "blockLabel"
  | "groupType"
  | "groupId"
  | "objective"
  | "sets"
  | "reps"
  | "rest"
  | "weight"
  | "notes"
  | "specialInstructions";

export type RoutineMetadataPatch = Partial<{
  name: string;
  clientName: string;
  assignedUserId: string | null;
  goal: string;
  warmupNotes: string;
  generalNotes: string;
  isTemplate: boolean;
}>;

export interface SessionExercisePatch {
  exerciseId?: string | null;
  exerciseNameSnapshot?: string;
  blockLabel?: string;
  groupType?: SessionExercise["groupType"];
  groupId?: string;
  objective?: string;
  sets?: string;
  reps?: string;
  rest?: string;
  weight?: string;
  notes?: string;
  specialInstructions?: string;
}

export interface RoutineEditorPersistence {
  updateRoutine(id: string, patch: RoutineMetadataPatch): Promise<FullRoutine>;
  addDay(routineId: string, name: string): Promise<RoutineDay>;
  renameDay(routineId: string, dayId: string, name: string): Promise<void>;
  duplicateDay(routineId: string, dayId: string): Promise<FullRoutine>;
  deleteDay(routineId: string, dayId: string): Promise<FullRoutine>;
  reorderDays(routineId: string, ids: string[]): Promise<FullRoutine>;
  addSessionExercise(
    routineId: string,
    dayId: string,
    input: SessionExercisePatch
  ): Promise<SessionExercise>;
  updateSessionExercise(
    routineId: string,
    dayId: string,
    itemId: string,
    patch: SessionExercisePatch
  ): Promise<SessionExercise>;
  duplicateSessionExercise(
    routineId: string,
    dayId: string,
    itemId: string
  ): Promise<SessionExercise>;
  deleteSessionExercise(
    routineId: string,
    dayId: string,
    itemId: string
  ): Promise<void>;
  reorderSessionExercises(
    routineId: string,
    dayId: string,
    ids: string[]
  ): Promise<FullRoutine>;
}

export function createHttpRoutinePersistence(): RoutineEditorPersistence {
  return {
    async updateRoutine(id, patch) {
      const data = await apiFetch<{ routine: FullRoutine }>(
        `/api/routines/${id}`,
        { method: "PATCH", body: JSON.stringify(patch) }
      );
      return data.routine;
    },
    async addDay(routineId, name) {
      const data = await apiFetch<{ day: RoutineDay }>(
        `/api/routines/${routineId}/days`,
        { method: "POST", body: JSON.stringify({ name }) }
      );
      return data.day;
    },
    async renameDay(routineId, dayId, name) {
      await apiFetch(`/api/routines/${routineId}/days/${dayId}`, {
        method: "PATCH",
        body: JSON.stringify({ name }),
      });
    },
    async duplicateDay(routineId, dayId) {
      const data = await apiFetch<{ routine: FullRoutine }>(
        `/api/routines/${routineId}/days/${dayId}/duplicate`,
        { method: "POST" }
      );
      return data.routine;
    },
    async deleteDay(routineId, dayId) {
      const data = await apiFetch<{ routine: FullRoutine }>(
        `/api/routines/${routineId}/days/${dayId}`,
        { method: "DELETE" }
      );
      return data.routine;
    },
    async reorderDays(routineId, ids) {
      const data = await apiFetch<{ routine: FullRoutine }>(
        `/api/routines/${routineId}/days/reorder`,
        { method: "PATCH", body: JSON.stringify({ ids }) }
      );
      return data.routine;
    },
    async addSessionExercise(routineId, dayId, input) {
      const data = await apiFetch<{ exercise: SessionExercise }>(
        `/api/routines/${routineId}/days/${dayId}/exercises`,
        { method: "POST", body: JSON.stringify(input) }
      );
      return data.exercise;
    },
    async updateSessionExercise(routineId, dayId, itemId, patch) {
      const data = await apiFetch<{ exercise: SessionExercise }>(
        `/api/routines/${routineId}/days/${dayId}/exercises/${itemId}`,
        { method: "PATCH", body: JSON.stringify(patch) }
      );
      return data.exercise;
    },
    async duplicateSessionExercise(routineId, dayId, itemId) {
      const data = await apiFetch<{ exercise: SessionExercise }>(
        `/api/routines/${routineId}/days/${dayId}/exercises/${itemId}/duplicate`,
        { method: "POST" }
      );
      return data.exercise;
    },
    async deleteSessionExercise(routineId, dayId, itemId) {
      await apiFetch<void>(
        `/api/routines/${routineId}/days/${dayId}/exercises/${itemId}`,
        { method: "DELETE" }
      );
    },
    async reorderSessionExercises(routineId, dayId, ids) {
      const data = await apiFetch<{ routine: FullRoutine }>(
        `/api/routines/${routineId}/days/${dayId}/exercises/reorder`,
        { method: "PATCH", body: JSON.stringify({ ids }) }
      );
      return data.routine;
    },
  };
}

export interface RoutineEditorState {
  routine: FullRoutine;
  saveStatus: SaveStatus;
}

interface PendingSave {
  timer: ReturnType<typeof setTimeout>;
  execute: () => Promise<void>;
}

export interface CreateRoutineEditorOptions {
  initialRoutine: FullRoutine;
  persistence: RoutineEditorPersistence;
  debounceMs?: number;
}

export function createRoutineEditor({
  initialRoutine,
  persistence,
  debounceMs = 550,
}: CreateRoutineEditorOptions) {
  let routine: FullRoutine = initialRoutine;
  let saveStatus: SaveStatus = "idle";
  let inFlightCount = 0;
  let hasFailedSave = false;
  let disposed = false;

  const pendingTimers = new Map<string, PendingSave>();
  const activePromises = new Set<Promise<void>>();
  const keyVersions = new Map<string, number>();
  const listeners = new Set<(state: RoutineEditorState) => void>();

  function getState(): RoutineEditorState {
    return { routine, saveStatus };
  }

  function emit() {
    if (disposed) return;
    const snapshot = getState();
    for (const listener of listeners) {
      listener(snapshot);
    }
  }

  function recomputeSaveStatus() {
    if (pendingTimers.size > 0 || inFlightCount > 0) {
      saveStatus = "saving";
    } else if (hasFailedSave) {
      saveStatus = "error";
    } else {
      saveStatus = "saved";
    }
    emit();
  }

  function nextVersion(key: string): number {
    const v = (keyVersions.get(key) ?? 0) + 1;
    keyVersions.set(key, v);
    return v;
  }

  function isCurrentVersion(key: string, version: number): boolean {
    return keyVersions.get(key) === version;
  }

  function runTracked(task: () => Promise<void>): Promise<void> {
    inFlightCount += 1;
    hasFailedSave = false;
    recomputeSaveStatus();

    const p = task()
      .catch(() => {
        hasFailedSave = true;
      })
      .finally(() => {
        inFlightCount -= 1;
        activePromises.delete(p);
        recomputeSaveStatus();
      });

    activePromises.add(p);
    return p;
  }

  function scheduleDebounced(key: string, fn: () => Promise<void>) {
    const existing = pendingTimers.get(key);
    if (existing) clearTimeout(existing.timer);

    const execute = () => {
      pendingTimers.delete(key);
      return runTracked(fn);
    };

    const timer = setTimeout(() => {
      void execute();
    }, debounceMs);

    pendingTimers.set(key, { timer, execute });
    hasFailedSave = false;
    recomputeSaveStatus();
  }

  async function flush(): Promise<void> {
    const entries = [...pendingTimers.entries()];
    pendingTimers.clear();
    const flushedPromises = entries.map(([, entry]) => {
      clearTimeout(entry.timer);
      return entry.execute();
    });
    await Promise.all([...activePromises, ...flushedPromises]);
  }

  return {
    getState,

    subscribe(listener: (state: RoutineEditorState) => void): () => void {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },

    updateRoutineFields(
      patch: RoutineMetadataPatch,
      assignedUser?: AssignedUserSummary | null
    ) {
      const key = `routine-${Object.keys(patch).sort().join(",")}`;
      const version = nextVersion(key);
      const prevRoutine = routine;

      routine = {
        ...routine,
        ...patch,
        assignedUser:
          patch.assignedUserId !== undefined
            ? (assignedUser ?? null)
            : routine.assignedUser,
      };
      emit();

      const routineId = routine.id;
      scheduleDebounced(key, async () => {
        try {
          await persistence.updateRoutine(routineId, patch);
        } catch (err) {
          if (isCurrentVersion(key, version)) {
            routine = {
              ...routine,
              ...(patch.name !== undefined ? { name: prevRoutine.name } : {}),
              ...(patch.clientName !== undefined
                ? { clientName: prevRoutine.clientName }
                : {}),
              ...(patch.assignedUserId !== undefined
                ? {
                    assignedUserId: prevRoutine.assignedUserId,
                    assignedUser: prevRoutine.assignedUser,
                  }
                : {}),
              ...(patch.goal !== undefined ? { goal: prevRoutine.goal } : {}),
              ...(patch.warmupNotes !== undefined
                ? { warmupNotes: prevRoutine.warmupNotes }
                : {}),
              ...(patch.generalNotes !== undefined
                ? { generalNotes: prevRoutine.generalNotes }
                : {}),
              ...(patch.isTemplate !== undefined
                ? { isTemplate: prevRoutine.isTemplate }
                : {}),
            };
          }
          throw err;
        }
      });
    },

    addDay(name?: string): Promise<void> {
      const dayName = name?.trim() || `Día ${routine.days.length + 1}`;
      const routineId = routine.id;
      return runTracked(async () => {
        const day = await persistence.addDay(routineId, dayName);
        routine = { ...routine, days: [...routine.days, day] };
      });
    },

    renameDay(dayId: string, name: string) {
      const key = `day-${dayId}`;
      const version = nextVersion(key);
      const prevName = routine.days.find((d) => d.id === dayId)?.name;

      routine = {
        ...routine,
        days: routine.days.map((d) => (d.id === dayId ? { ...d, name } : d)),
      };
      emit();

      if (!name.trim()) return;

      const routineId = routine.id;
      const trimmed = name.trim();
      scheduleDebounced(key, async () => {
        try {
          await persistence.renameDay(routineId, dayId, trimmed);
        } catch (err) {
          if (isCurrentVersion(key, version) && prevName !== undefined) {
            routine = {
              ...routine,
              days: routine.days.map((d) =>
                d.id === dayId ? { ...d, name: prevName } : d
              ),
            };
          }
          throw err;
        }
      });
    },

    duplicateDay(dayId: string): Promise<void> {
      const routineId = routine.id;
      return runTracked(async () => {
        const updated = await persistence.duplicateDay(routineId, dayId);
        routine = updated;
      });
    },

    deleteDay(dayId: string): Promise<void> {
      const routineId = routine.id;
      return runTracked(async () => {
        const updated = await persistence.deleteDay(routineId, dayId);
        routine = updated;
      });
    },

    reorderDays(newIds: string[]): Promise<void> {
      const prevDays = routine.days;
      const dayMap = new Map(prevDays.map((d) => [d.id, d]));
      const reordered = newIds
        .map((id) => dayMap.get(id))
        .filter(Boolean) as RoutineDay[];

      routine = { ...routine, days: reordered };
      const routineId = routine.id;

      return runTracked(async () => {
        try {
          const updated = await persistence.reorderDays(routineId, newIds);
          routine = updated;
        } catch (err) {
          routine = { ...routine, days: prevDays };
          throw err;
        }
      });
    },

    addExercise(dayId: string, input: SessionExercisePatch): Promise<void> {
      const routineId = routine.id;
      return runTracked(async () => {
        const created = await persistence.addSessionExercise(
          routineId,
          dayId,
          input
        );
        routine = {
          ...routine,
          days: routine.days.map((d) =>
            d.id === dayId
              ? { ...d, exercises: [...d.exercises, created] }
              : d
          ),
        };
      });
    },

    replaceExercise(
      dayId: string,
      itemId: string,
      input: { exerciseId: string; exerciseNameSnapshot: string }
    ): Promise<void> {
      const routineId = routine.id;
      return runTracked(async () => {
        const updated = await persistence.updateSessionExercise(
          routineId,
          dayId,
          itemId,
          input
        );
        routine = {
          ...routine,
          days: routine.days.map((d) =>
            d.id === dayId
              ? {
                  ...d,
                  exercises: d.exercises.map((item) =>
                    item.id === updated.id ? updated : item
                  ),
                }
              : d
          ),
        };
      });
    },

    updateExerciseField(
      dayId: string,
      itemId: string,
      field: EditableExerciseField,
      value: string
    ) {
      const key = `ex-${itemId}-${field}`;
      const version = nextVersion(key);
      const prevValue = routine.days
        .find((d) => d.id === dayId)
        ?.exercises.find((e) => e.id === itemId)?.[field];

      routine = {
        ...routine,
        days: routine.days.map((d) =>
          d.id === dayId
            ? {
                ...d,
                exercises: d.exercises.map((item) =>
                  item.id === itemId ? { ...item, [field]: value } : item
                ),
              }
            : d
        ),
      };
      emit();

      const routineId = routine.id;
      scheduleDebounced(key, async () => {
        try {
          await persistence.updateSessionExercise(routineId, dayId, itemId, {
            [field]: value,
          });
        } catch (err) {
          if (isCurrentVersion(key, version) && prevValue !== undefined) {
            routine = {
              ...routine,
              days: routine.days.map((d) =>
                d.id === dayId
                  ? {
                      ...d,
                      exercises: d.exercises.map((item) =>
                        item.id === itemId
                          ? { ...item, [field]: prevValue }
                          : item
                      ),
                    }
                  : d
              ),
            };
          }
          throw err;
        }
      });
    },

    updateExerciseFields(
      dayId: string,
      itemId: string,
      patch: Partial<Pick<SessionExercise, EditableExerciseField>>
    ) {
      const key = `ex-${itemId}-group`;
      const version = nextVersion(key);
      const prevItem = routine.days
        .find((d) => d.id === dayId)
        ?.exercises.find((e) => e.id === itemId);

      routine = {
        ...routine,
        days: routine.days.map((d) =>
          d.id === dayId
            ? {
                ...d,
                exercises: d.exercises.map((item) =>
                  item.id === itemId ? { ...item, ...patch } : item
                ),
              }
            : d
        ),
      };
      emit();

      const routineId = routine.id;
      scheduleDebounced(key, async () => {
        try {
          await persistence.updateSessionExercise(
            routineId,
            dayId,
            itemId,
            patch
          );
        } catch (err) {
          if (isCurrentVersion(key, version) && prevItem) {
            routine = {
              ...routine,
              days: routine.days.map((d) =>
                d.id === dayId
                  ? {
                      ...d,
                      exercises: d.exercises.map((item) =>
                        item.id === itemId ? prevItem : item
                      ),
                    }
                  : d
              ),
            };
          }
          throw err;
        }
      });
    },

    duplicateExercise(dayId: string, itemId: string): Promise<void> {
      const routineId = routine.id;
      return runTracked(async () => {
        const cloned = await persistence.duplicateSessionExercise(
          routineId,
          dayId,
          itemId
        );
        routine = {
          ...routine,
          days: routine.days.map((d) =>
            d.id === dayId
              ? { ...d, exercises: [...d.exercises, cloned] }
              : d
          ),
        };
      });
    },

    deleteExercise(dayId: string, itemId: string): Promise<void> {
      const routineId = routine.id;
      return runTracked(async () => {
        await persistence.deleteSessionExercise(routineId, dayId, itemId);
        routine = {
          ...routine,
          days: routine.days.map((d) =>
            d.id === dayId
              ? {
                  ...d,
                  exercises: d.exercises.filter((i) => i.id !== itemId),
                }
              : d
          ),
        };
      });
    },

    reorderExercises(dayId: string, newIds: string[]): Promise<void> {
      const prevDays = routine.days;
      routine = {
        ...routine,
        days: routine.days.map((d) => {
          if (d.id !== dayId) return d;
          const map = new Map(d.exercises.map((e) => [e.id, e]));
          return {
            ...d,
            exercises: newIds
              .map((eid) => map.get(eid))
              .filter(Boolean) as SessionExercise[],
          };
        }),
      };

      const routineId = routine.id;
      return runTracked(async () => {
        try {
          await persistence.reorderSessionExercises(routineId, dayId, newIds);
        } catch (err) {
          routine = { ...routine, days: prevDays };
          throw err;
        }
      });
    },

    flush,

    dispose(): Promise<void> {
      const flushing = flush();
      disposed = true;
      listeners.clear();
      return flushing;
    },
  };
}

export type RoutineEditor = ReturnType<typeof createRoutineEditor>;
