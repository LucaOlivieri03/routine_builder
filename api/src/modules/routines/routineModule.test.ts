import { beforeEach, describe, expect, it } from "vitest";
import {
  createInMemoryRoutineStore,
  type InMemoryRoutineStore,
} from "./inMemoryRoutineStore.js";
import { createRoutineModule, type RoutineModule } from "./routineModule.js";
import { RoutineDomainError } from "./types.js";

describe("RoutineModule", () => {
  let store: InMemoryRoutineStore;
  let routines: RoutineModule;

  const coachId = "coach-1";
  const otherCoachId = "coach-2";
  const athleteId = "athlete-1";
  const otherAthleteId = "athlete-2";

  beforeEach(() => {
    store = createInMemoryRoutineStore();
    store.seedUser({
      id: athleteId,
      name: "Juan Pérez",
      email: "juan@cap.org",
    });
    store.seedLibraryExercise({
      id: "11111111-1111-4111-8111-111111111111",
      coachId,
      name: "Sentadilla trasera",
    });
    store.seedLibraryExercise({
      id: "22222222-2222-4222-8222-222222222222",
      coachId,
      name: "Prensa 45°",
    });
    routines = createRoutineModule(store);
  });

  it("creates a routine with initial days and lists coach summaries with daysCount and assignedUser", async () => {
    const created = await routines.create(coachId, {
      name: "Pretemporada M19",
      clientName: "Juan Pérez",
      assignedUserId: athleteId,
      goal: "Fuerza máxima",
      warmupNotes: "Movilidad 10 min",
      generalNotes: "Hidratación",
      isTemplate: false,
      initialDays: 3,
    });

    expect(created.days).toHaveLength(3);
    expect(created.days.map((d) => d.name)).toEqual(["Día 1", "Día 2", "Día 3"]);
    expect(created.assignedUser?.email).toBe("juan@cap.org");

    const list = await routines.listForCoach(coachId);
    expect(list).toHaveLength(1);
    expect(list[0].daysCount).toBe(3);
    expect(list[0].assignedUser?.id).toBe(athleteId);
  });

  it("enforces read access: coach and assigned athlete allowed, unrelated user gets FORBIDDEN", async () => {
    const created = await routines.create(coachId, {
      name: "Fuerza",
      clientName: "",
      assignedUserId: athleteId,
      goal: "",
      warmupNotes: "",
      generalNotes: "",
      isTemplate: false,
      initialDays: 1,
    });

    await expect(routines.getForUser(created.id, coachId)).resolves.toMatchObject(
      { id: created.id }
    );
    await expect(
      routines.getForUser(created.id, athleteId)
    ).resolves.toMatchObject({ id: created.id });

    await expect(
      routines.getForUser(created.id, otherAthleteId)
    ).rejects.toMatchObject({
      name: "RoutineDomainError",
      code: "FORBIDDEN",
    });
  });

  it("hydrates all assigned routines with days and exercises for an athlete", async () => {
    const r1 = await routines.create(coachId, {
      name: "Ciclo A",
      clientName: "",
      assignedUserId: athleteId,
      goal: "",
      warmupNotes: "",
      generalNotes: "",
      isTemplate: false,
      initialDays: 1,
    });
    await routines.addSessionExercise(coachId, r1.id, r1.days[0].id, {
      exerciseId: "11111111-1111-4111-8111-111111111111",
      objective: "Fuerza",
      sets: "4",
      reps: "6",
      rest: "120s",
      weight: "100kg",
      notes: "",
      specialInstructions: "",
    });

    const assigned = await routines.listAssignedForAthlete(athleteId);
    expect(assigned).toHaveLength(1);
    expect(assigned[0].days[0].exercises).toHaveLength(1);
    expect(assigned[0].days[0].exercises[0].exerciseNameSnapshot).toBe(
      "Sentadilla trasera"
    );
  });

  it("preserves historical snapshot name when library exercise is renamed and keeps sets/reps when replacing exerciseId", async () => {
    const routine = await routines.create(coachId, {
      name: "Fuerza",
      clientName: "",
      assignedUserId: null,
      goal: "",
      warmupNotes: "",
      generalNotes: "",
      isTemplate: false,
      initialDays: 1,
    });
    const dayId = routine.days[0].id;

    const added = await routines.addSessionExercise(coachId, routine.id, dayId, {
      exerciseId: "11111111-1111-4111-8111-111111111111",
      objective: "Potencia",
      sets: "5",
      reps: "5",
      rest: "150s",
      weight: "110kg",
      notes: "Bajar controlado",
      specialInstructions: "Usar cinturón",
    });

    // Renaming the library exercise must NOT mutate existing snapshots
    store.updateLibraryExerciseName(
      "11111111-1111-4111-8111-111111111111",
      "Back Squat"
    );
    const reloaded = await routines.getForUser(routine.id, coachId);
    expect(reloaded.days[0].exercises[0].exerciseNameSnapshot).toBe(
      "Sentadilla trasera"
    );

    // Replacing exerciseId updates snapshot while preserving sets/reps/rest/weight/notes
    const replaced = await routines.updateSessionExercise(
      coachId,
      routine.id,
      dayId,
      added.id,
      { exerciseId: "22222222-2222-4222-8222-222222222222" }
    );
    expect(replaced.exerciseNameSnapshot).toBe("Prensa 45°");
    expect(replaced.sets).toBe("5");
    expect(replaced.reps).toBe("5");
    expect(replaced.rest).toBe("150s");
    expect(replaced.weight).toBe("110kg");
    expect(replaced.notes).toBe("Bajar controlado");
    expect(replaced.specialInstructions).toBe("Usar cinturón");
  });

  it("blocks cross-routine dayId tampering across all 5 session-exercise mutations", async () => {
    const routineA = await routines.create(coachId, {
      name: "Rutina A",
      clientName: "",
      assignedUserId: null,
      goal: "",
      warmupNotes: "",
      generalNotes: "",
      isTemplate: false,
      initialDays: 1,
    });
    const routineB = await routines.create(coachId, {
      name: "Rutina B",
      clientName: "",
      assignedUserId: null,
      goal: "",
      warmupNotes: "",
      generalNotes: "",
      isTemplate: false,
      initialDays: 1,
    });
    const dayB = routineB.days[0].id;
    const itemInB = await routines.addSessionExercise(
      coachId,
      routineB.id,
      dayB,
      {
        exerciseNameSnapshot: "Dominadas",
        objective: "",
        sets: "3",
        reps: "8",
        rest: "90s",
        weight: "",
        notes: "",
        specialInstructions: "",
      }
    );

    // Attempting to operate on dayB through routineA's URL must fail with NOT_FOUND
    await expect(
      routines.addSessionExercise(coachId, routineA.id, dayB, {
        exerciseNameSnapshot: "Remo",
        objective: "",
        sets: "3",
        reps: "10",
        rest: "60s",
        weight: "",
        notes: "",
        specialInstructions: "",
      })
    ).rejects.toThrow(RoutineDomainError);

    await expect(
      routines.updateSessionExercise(coachId, routineA.id, dayB, itemInB.id, {
        sets: "99",
      })
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      routines.duplicateSessionExercise(coachId, routineA.id, dayB, itemInB.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      routines.reorderSessionExercises(coachId, routineA.id, dayB, [itemInB.id])
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    await expect(
      routines.removeSessionExercise(coachId, routineA.id, dayB, itemInB.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });

    // Routine B's exercise must remain untouched
    const reloadedB = await routines.getForUser(routineB.id, coachId);
    expect(reloadedB.days[0].exercises).toHaveLength(1);
    expect(reloadedB.days[0].exercises[0].sets).toBe("3");

    // Another coach cannot mutate routineB either
    await expect(
      routines.remove(otherCoachId, routineB.id)
    ).rejects.toMatchObject({ code: "NOT_FOUND" });
  });

  it("deep-clones template routines clearing clientName, assignedUserId and isTemplate, and duplicates/reorders days and exercises", async () => {
    const template = await routines.create(coachId, {
      name: "Plantilla Fuerza",
      clientName: "Base",
      assignedUserId: athleteId,
      goal: "Base",
      warmupNotes: "Entrada en calor",
      generalNotes: "Notas",
      isTemplate: true,
      initialDays: 2,
    });
    const [day1, day2] = template.days;
    const ex1 = await routines.addSessionExercise(coachId, template.id, day1.id, {
      exerciseNameSnapshot: "Press banca",
      blockLabel: "BLOQUE 1 - Consultar pesos",
      groupType: "biserie",
      groupId: "g1",
      objective: "",
      sets: "4",
      reps: "8",
      rest: "90s",
      weight: "",
      notes: "",
      specialInstructions: "",
    });
    const ex2 = await routines.addSessionExercise(coachId, template.id, day1.id, {
      exerciseNameSnapshot: "Remo con barra",
      blockLabel: "BLOQUE 1 - Consultar pesos",
      groupType: "biserie",
      groupId: "g1",
      objective: "",
      sets: "4",
      reps: "8",
      rest: "90s",
      weight: "",
      notes: "",
      specialInstructions: "",
    });

    // Reorder exercises
    const afterExReorder = await routines.reorderSessionExercises(
      coachId,
      template.id,
      day1.id,
      [ex2.id, ex1.id]
    );
    expect(afterExReorder.days[0].exercises.map((e) => e.id)).toEqual([
      ex2.id,
      ex1.id,
    ]);

    // Reorder days
    const afterDayReorder = await routines.reorderDays(coachId, template.id, [
      day2.id,
      day1.id,
    ]);
    expect(afterDayReorder.days.map((d) => d.id)).toEqual([day2.id, day1.id]);

    // Duplicate day
    const afterDayDup = await routines.duplicateDay(
      coachId,
      template.id,
      day1.id
    );
    expect(afterDayDup.days).toHaveLength(3);
    expect(afterDayDup.days[2].name).toBe("Día 1 (copia)");
    expect(afterDayDup.days[2].exercises).toHaveLength(2);
    expect(afterDayDup.days[2].exercises[0]).toMatchObject({
      blockLabel: "BLOQUE 1 - Consultar pesos",
      groupType: "biserie",
      groupId: "g1",
    });

    // Duplicate template routine
    const cloned = await routines.duplicate(coachId, template.id, "Para Lucas");
    expect(cloned.name).toBe("Para Lucas");
    expect(cloned.isTemplate).toBe(false);
    expect(cloned.clientName).toBe("");
    expect(cloned.assignedUserId).toBeNull();
    expect(cloned.days).toHaveLength(3);
  });
});
