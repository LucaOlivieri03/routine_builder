import type { FullRoutine } from "@routine-builder/shared";

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface CachedRoutinesPayload {
  routines: FullRoutine[];
  savedAt: string;
}

export interface CompletionMap {
  [exerciseId: string]: string; // ISO timestamp when marked completed
}

const ROUTINES_CACHE_PREFIX = "cap_athlete_routines_cache_v2:";
const COMPLETION_KEY_PREFIX = "cap_athlete_completed_v2:";

export function createBrowserLocalStorageAdapter(): KeyValueStorage {
  return {
    getItem(key) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return null;
      }
    },
    setItem(key, value) {
      try {
        window.localStorage.setItem(key, value);
      } catch {
        // Ignore quota or private-mode errors gracefully
      }
    },
    removeItem(key) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        // Ignore storage errors gracefully
      }
    },
  };
}

export function createInMemoryStorage(): KeyValueStorage {
  const map = new Map<string, string>();
  return {
    getItem(key) {
      return map.get(key) ?? null;
    },
    setItem(key, value) {
      map.set(key, value);
    },
    removeItem(key) {
      map.delete(key);
    },
  };
}

export function createAthleteOfflineModule(
  userId: string,
  storage: KeyValueStorage = createBrowserLocalStorageAdapter(),
  now: () => Date = () => new Date()
) {
  const routinesCacheKey = `${ROUTINES_CACHE_PREFIX}${userId}`;

  function completionKey(routineId: string, dayId: string): string {
    return `${COMPLETION_KEY_PREFIX}${userId}:${routineId}:${dayId}`;
  }

  function readCompletionMap(routineId: string, dayId: string): CompletionMap {
    const raw = storage.getItem(completionKey(routineId, dayId));
    if (!raw) return {};
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
        return parsed as CompletionMap;
      }
      return {};
    } catch {
      return {};
    }
  }

  return {
    loadCachedRoutines(): CachedRoutinesPayload | null {
      const raw = storage.getItem(routinesCacheKey);
      if (!raw) return null;
      try {
        const parsed = JSON.parse(raw) as Partial<CachedRoutinesPayload>;
        if (
          !parsed ||
          !Array.isArray(parsed.routines) ||
          typeof parsed.savedAt !== "string"
        ) {
          return null;
        }
        return {
          routines: parsed.routines,
          savedAt: parsed.savedAt,
        };
      } catch {
        return null;
      }
    },

    saveCachedRoutines(routines: FullRoutine[]): CachedRoutinesPayload {
      const payload: CachedRoutinesPayload = {
        routines,
        savedAt: now().toISOString(),
      };
      storage.setItem(routinesCacheKey, JSON.stringify(payload));
      return payload;
    },

    getCompletedExerciseIds(routineId: string, dayId: string): Set<string> {
      return new Set(Object.keys(readCompletionMap(routineId, dayId)));
    },

    toggleExerciseCompleted(
      routineId: string,
      dayId: string,
      exerciseId: string
    ): Set<string> {
      const current = readCompletionMap(routineId, dayId);
      if (current[exerciseId]) {
        delete current[exerciseId];
      } else {
        current[exerciseId] = now().toISOString();
      }
      storage.setItem(completionKey(routineId, dayId), JSON.stringify(current));
      return new Set(Object.keys(current));
    },

    resetDayProgress(routineId: string, dayId: string): Set<string> {
      storage.removeItem(completionKey(routineId, dayId));
      return new Set();
    },
  };
}

export type AthleteOfflineModule = ReturnType<typeof createAthleteOfflineModule>;
