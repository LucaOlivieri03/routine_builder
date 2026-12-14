import { describe, expect, it } from "vitest";
import type { AppUser, FullRoutine } from "@routine-builder/shared";
import {
  createAthleteOfflineModule,
  createInMemoryStorage,
  createOfflineSessionStore,
  resolveSessionWithOfflineFallback,
} from "./athleteOfflineModule";

const sampleRoutine: FullRoutine = {
  id: "r-1",
  coachId: "c-1",
  assignedUserId: "a-1",
  assignedUser: { id: "a-1", name: "Lucas", email: "lucas@cap.org" },
  name: "Fuerza M19",
  clientName: "Lucas",
  goal: "Potencia",
  warmupNotes: "",
  generalNotes: "",
  isTemplate: false,
  createdAt: "2026-01-01T00:00:00.000Z",
  updatedAt: "2026-01-01T00:00:00.000Z",
  days: [
    {
      id: "d-1",
      routineId: "r-1",
      name: "Día 1",
      position: 0,
      exercises: [],
    },
  ],
};

describe("createAthleteOfflineModule", () => {
  it("caches and restores assigned routines scoped per userId (no cross-user leakage)", () => {
    const storage = createInMemoryStorage();
    const fixedNow = new Date("2026-12-10T15:00:00.000Z");
    const athleteA = createAthleteOfflineModule("athlete-a", storage, () => fixedNow);
    const athleteB = createAthleteOfflineModule("athlete-b", storage, () => fixedNow);

    expect(athleteA.loadCachedRoutines()).toBeNull();

    athleteA.saveCachedRoutines([sampleRoutine]);
    const loadedA = athleteA.loadCachedRoutines();
    expect(loadedA?.savedAt).toBe("2026-12-10T15:00:00.000Z");
    expect(loadedA?.routines).toHaveLength(1);
    expect(loadedA?.routines[0].name).toBe("Fuerza M19");

    // Athlete B on the same shared device must NOT see Athlete A's routines
    expect(athleteB.loadCachedRoutines()).toBeNull();
  });

  it("toggles exercise completion marks independently per user/routine/day and resets a day", () => {
    const storage = createInMemoryStorage();
    const offline = createAthleteOfflineModule("athlete-a", storage);
    const otherUser = createAthleteOfflineModule("athlete-b", storage);

    expect(offline.getCompletedExerciseIds("r-1", "d-1").size).toBe(0);

    const afterFirst = offline.toggleExerciseCompleted("r-1", "d-1", "ex-1");
    expect([...afterFirst]).toEqual(["ex-1"]);

    const afterSecond = offline.toggleExerciseCompleted("r-1", "d-1", "ex-2");
    expect([...afterSecond].sort()).toEqual(["ex-1", "ex-2"]);

    // Separate day and separate user remain untouched
    expect(offline.getCompletedExerciseIds("r-1", "d-2").size).toBe(0);
    expect(otherUser.getCompletedExerciseIds("r-1", "d-1").size).toBe(0);

    // Uncheck ex-1
    const afterUncheck = offline.toggleExerciseCompleted("r-1", "d-1", "ex-1");
    expect([...afterUncheck]).toEqual(["ex-2"]);

    // Reset day clears remaining checks
    const afterReset = offline.resetDayProgress("r-1", "d-1");
    expect(afterReset.size).toBe(0);
    expect(offline.getCompletedExerciseIds("r-1", "d-1").size).toBe(0);
  });

  it("recovers cleanly from corrupted JSON in storage", () => {
    const storage = createInMemoryStorage();
    storage.setItem("cap_athlete_routines_cache_v2:athlete-a", "{not-json");
    storage.setItem("cap_athlete_completed_v2:athlete-a:r-1:d-1", "[]");

    const offline = createAthleteOfflineModule("athlete-a", storage);
    expect(offline.loadCachedRoutines()).toBeNull();
    expect(offline.getCompletedExerciseIds("r-1", "d-1").size).toBe(0);
  });
});

describe("offline session store and fallback resolution", () => {
  const athleteUser: AppUser = {
    id: "athlete-1",
    name: "Lucas",
    email: "lucas@cap.org",
    role: "athlete",
  };
  const coachUser: AppUser = {
    id: "coach-1",
    name: "Coach CAP",
    email: "coach@cap.org",
    role: "coach",
  };

  it("saves, loads, clears, and handles corrupted offline session storage", () => {
    const storage = createInMemoryStorage();
    const fixedNow = new Date("2026-12-13T21:30:00.000Z");
    const store = createOfflineSessionStore(storage, () => fixedNow);

    expect(store.load()).toBeNull();

    store.save(athleteUser);
    expect(store.load()).toEqual({
      user: athleteUser,
      savedAt: "2026-12-13T21:30:00.000Z",
    });

    store.clear();
    expect(store.load()).toBeNull();

    storage.setItem("cap_offline_session_v1", "{corrupt");
    expect(store.load()).toBeNull();
  });

  it("falls back to cached athlete session when offline or on network error, but not for coach", () => {
    const cachedAthlete = {
      user: athleteUser,
      savedAt: "2026-12-13T21:30:00.000Z",
    };
    const cachedCoach = {
      user: coachUser,
      savedAt: "2026-12-13T21:30:00.000Z",
    };

    // Offline (navigator.onLine === false)
    expect(
      resolveSessionWithOfflineFallback({
        sessionUser: null,
        error: null,
        isOnline: false,
        cachedSession: cachedAthlete,
      })
    ).toEqual({
      user: athleteUser,
      isOfflineFallback: true,
      shouldClearCache: false,
    });

    // Network fetch error while browser still reports online
    expect(
      resolveSessionWithOfflineFallback({
        sessionUser: null,
        error: new TypeError("Failed to fetch"),
        isOnline: true,
        cachedSession: cachedAthlete,
      })
    ).toEqual({
      user: athleteUser,
      isOfflineFallback: true,
      shouldClearCache: false,
    });

    // Coach does not enter offline athlete portal
    expect(
      resolveSessionWithOfflineFallback({
        sessionUser: null,
        error: new TypeError("Failed to fetch"),
        isOnline: false,
        cachedSession: cachedCoach,
      })
    ).toEqual({
      user: null,
      isOfflineFallback: false,
      shouldClearCache: false,
    });
  });

  it("clears cached session when server explicitly reports logged out (online null or 401)", () => {
    const cachedAthlete = {
      user: athleteUser,
      savedAt: "2026-12-13T21:30:00.000Z",
    };

    // Server returned HTTP 200 with session = null
    expect(
      resolveSessionWithOfflineFallback({
        sessionUser: null,
        error: null,
        isOnline: true,
        cachedSession: cachedAthlete,
      })
    ).toEqual({
      user: null,
      isOfflineFallback: false,
      shouldClearCache: true,
    });

    // Server returned HTTP 401
    expect(
      resolveSessionWithOfflineFallback({
        sessionUser: null,
        error: { status: 401, message: "Unauthorized" },
        isOnline: true,
        cachedSession: cachedAthlete,
      })
    ).toEqual({
      user: null,
      isOfflineFallback: false,
      shouldClearCache: true,
    });
  });
});
