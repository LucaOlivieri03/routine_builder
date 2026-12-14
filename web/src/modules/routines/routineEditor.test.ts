import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  createRoutineEditor,
  type RoutineEditorPersistence,
} from "./routineEditor";
import type { FullRoutine, SessionExercise } from "./types";

function makeRoutine(): FullRoutine {
  return {
    id: "routine-1",
    coachId: "coach-1",
    assignedUserId: null,
    assignedUser: null,
    name: "Fuerza Base",
    clientName: "M19",
    goal: "Fuerza",
    warmupNotes: "Movilidad",
    generalNotes: "",
    isTemplate: false,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    days: [
      {
        id: "day-1",
        routineId: "routine-1",
        name: "Día 1",
        position: 0,
        exercises: [
          {
            id: "ex-1",
            routineDayId: "day-1",
            exerciseId: "lib-1",
            exerciseNameSnapshot: "Sentadilla",
            blockLabel: "",
            groupType: "",
            groupId: "",
            objective: "Fuerza",
            sets: "4",
            reps: "6",
            rest: "120s",
            weight: "100kg",
            notes: "",
            specialInstructions: "",
            position: 0,
          },
          {
            id: "ex-2",
            routineDayId: "day-1",
            exerciseId: "lib-2",
            exerciseNameSnapshot: "Press Banca",
            blockLabel: "",
            groupType: "",
            groupId: "",
            objective: "Fuerza",
            sets: "4",
            reps: "8",
            rest: "90s",
            weight: "80kg",
            notes: "",
            specialInstructions: "",
            position: 1,
          },
        ],
      },
    ],
  };
}

function makeFakePersistence(
  overrides: Partial<RoutineEditorPersistence> = {}
): RoutineEditorPersistence {
  return {
    updateRoutine: vi.fn(async () => makeRoutine()),
    addDay: vi.fn(async (routineId, name) => ({
      id: "day-new",
      routineId,
      name,
      position: 1,
      exercises: [],
    })),
    renameDay: vi.fn(async () => undefined),
    duplicateDay: vi.fn(async () => makeRoutine()),
    deleteDay: vi.fn(async () => makeRoutine()),
    reorderDays: vi.fn(async () => makeRoutine()),
    addSessionExercise: vi.fn(async (_r, dayId, input) => ({
      id: "ex-new",
      routineDayId: dayId,
      exerciseId: input.exerciseId ?? null,
      exerciseNameSnapshot: input.exerciseNameSnapshot ?? "Nuevo",
      blockLabel: input.blockLabel ?? "",
      groupType: input.groupType ?? "",
      groupId: input.groupId ?? "",
      objective: input.objective ?? "",
      sets: input.sets ?? "4",
      reps: input.reps ?? "8",
      rest: input.rest ?? "90s",
      weight: input.weight ?? "",
      notes: input.notes ?? "",
      specialInstructions: input.specialInstructions ?? "",
      position: 2,
    })),
    updateSessionExercise: vi.fn(async (_r, dayId, itemId, patch) => ({
      id: itemId,
      routineDayId: dayId,
      exerciseId: patch.exerciseId ?? "lib-1",
      exerciseNameSnapshot: patch.exerciseNameSnapshot ?? "Sentadilla",
      blockLabel: patch.blockLabel ?? "",
      groupType: patch.groupType ?? "",
      groupId: patch.groupId ?? "",
      objective: patch.objective ?? "Fuerza",
      sets: patch.sets ?? "4",
      reps: patch.reps ?? "6",
      rest: patch.rest ?? "120s",
      weight: patch.weight ?? "100kg",
      notes: patch.notes ?? "",
      specialInstructions: patch.specialInstructions ?? "",
      position: 0,
    })),
    duplicateSessionExercise: vi.fn(async (_r, dayId) => ({
      ...(makeRoutine().days[0].exercises[0] as SessionExercise),
      id: "ex-dup",
      routineDayId: dayId,
    })),
    deleteSessionExercise: vi.fn(async () => undefined),
    reorderSessionExercises: vi.fn(async () => makeRoutine()),
    ...overrides,
  };
}

describe("createRoutineEditor", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("coalesces rapid edits within debounce window into a single persistence call", async () => {
    const persistence = makeFakePersistence();
    const editor = createRoutineEditor({
      initialRoutine: makeRoutine(),
      persistence,
      debounceMs: 550,
    });

    editor.updateExerciseField("day-1", "ex-1", "sets", "5");
    vi.advanceTimersByTime(200);
    editor.updateExerciseField("day-1", "ex-1", "sets", "6");
    expect(editor.getState().saveStatus).toBe("saving");
    expect(persistence.updateSessionExercise).not.toHaveBeenCalled();

    await vi.advanceTimersByTimeAsync(550);

    expect(persistence.updateSessionExercise).toHaveBeenCalledTimes(1);
    expect(persistence.updateSessionExercise).toHaveBeenCalledWith(
      "routine-1",
      "day-1",
      "ex-1",
      { sets: "6" }
    );
    expect(editor.getState().saveStatus).toBe("saved");
  });

  it("keeps saveStatus as saving until ALL concurrent in-flight saves finish", async () => {
    let resolveFirst!: () => void;
    let resolveSecond!: () => void;

    const persistence = makeFakePersistence({
      updateSessionExercise: vi
        .fn()
        .mockImplementationOnce(
          () =>
            new Promise((res) => {
              resolveFirst = () => res(makeRoutine().days[0].exercises[0]);
            })
        )
        .mockImplementationOnce(
          () =>
            new Promise((res) => {
              resolveSecond = () => res(makeRoutine().days[0].exercises[0]);
            })
        ),
    });

    const editor = createRoutineEditor({
      initialRoutine: makeRoutine(),
      persistence,
      debounceMs: 550,
    });

    editor.updateExerciseField("day-1", "ex-1", "sets", "5");
    editor.updateExerciseField("day-1", "ex-1", "reps", "8");

    vi.advanceTimersByTime(550);
    expect(editor.getState().saveStatus).toBe("saving");

    resolveFirst();
    await Promise.resolve();
    await Promise.resolve();
    // Second save is still in-flight, so status MUST remain "saving"
    expect(editor.getState().saveStatus).toBe("saving");

    resolveSecond();
    await editor.flush();
    expect(editor.getState().saveStatus).toBe("saved");
  });

  it("flushes pending debounced edits on dispose instead of silently dropping them", async () => {
    const persistence = makeFakePersistence();
    const editor = createRoutineEditor({
      initialRoutine: makeRoutine(),
      persistence,
      debounceMs: 550,
    });

    editor.updateRoutineFields({ name: "Pretemporada 2026" });
    vi.advanceTimersByTime(100);
    expect(persistence.updateRoutine).not.toHaveBeenCalled();

    await editor.dispose();

    expect(persistence.updateRoutine).toHaveBeenCalledTimes(1);
    expect(persistence.updateRoutine).toHaveBeenCalledWith("routine-1", {
      name: "Pretemporada 2026",
    });
  });

  it("rolls back optimistic exercise edits and reorder on persistence failure", async () => {
    const persistence = makeFakePersistence({
      updateSessionExercise: vi.fn(async () => {
        throw new Error("Network down");
      }),
      reorderSessionExercises: vi.fn(async () => {
        throw new Error("Network down");
      }),
    });

    const editor = createRoutineEditor({
      initialRoutine: makeRoutine(),
      persistence,
      debounceMs: 550,
    });

    editor.updateExerciseField("day-1", "ex-1", "weight", "140kg");
    expect(editor.getState().routine.days[0].exercises[0].weight).toBe("140kg");

    await vi.advanceTimersByTimeAsync(550);
    expect(editor.getState().saveStatus).toBe("error");
    expect(editor.getState().routine.days[0].exercises[0].weight).toBe("100kg");

    await editor.reorderExercises("day-1", ["ex-2", "ex-1"]);
    expect(editor.getState().saveStatus).toBe("error");
    expect(
      editor.getState().routine.days[0].exercises.map((e) => e.id)
    ).toEqual(["ex-1", "ex-2"]);
  });

  it("replaces exercise while preserving existing sets/reps from server response", async () => {
    const persistence = makeFakePersistence({
      updateSessionExercise: vi.fn(async (_r, _d, _i, patch) => ({
        ...makeRoutine().days[0].exercises[0],
        exerciseId: patch.exerciseId ?? null,
        exerciseNameSnapshot: patch.exerciseNameSnapshot ?? "",
      })),
    });

    const editor = createRoutineEditor({
      initialRoutine: makeRoutine(),
      persistence,
    });

    await editor.replaceExercise("day-1", "ex-1", {
      exerciseId: "lib-99",
      exerciseNameSnapshot: "Prensa 45°",
    });

    const updated = editor.getState().routine.days[0].exercises[0];
    expect(updated.exerciseNameSnapshot).toBe("Prensa 45°");
    expect(updated.sets).toBe("4");
    expect(updated.reps).toBe("6");
    expect(editor.getState().saveStatus).toBe("saved");
  });

  it("updates blockLabel, groupType and groupId atomically via updateExerciseFields", async () => {
    const persistence = makeFakePersistence();
    const editor = createRoutineEditor({
      initialRoutine: makeRoutine(),
      persistence,
      debounceMs: 200,
    });

    editor.updateExerciseFields("day-1", "ex-1", {
      blockLabel: "BLOQUE 1 - Consultar pesos",
      groupType: "biserie",
      groupId: "g1",
    });

    expect(editor.getState().routine.days[0].exercises[0]).toMatchObject({
      blockLabel: "BLOQUE 1 - Consultar pesos",
      groupType: "biserie",
      groupId: "g1",
    });

    await vi.advanceTimersByTimeAsync(200);

    expect(persistence.updateSessionExercise).toHaveBeenCalledWith(
      "routine-1",
      "day-1",
      "ex-1",
      {
        blockLabel: "BLOQUE 1 - Consultar pesos",
        groupType: "biserie",
        groupId: "g1",
      }
    );
    expect(editor.getState().saveStatus).toBe("saved");
  });
});
