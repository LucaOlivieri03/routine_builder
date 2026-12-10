import { apiFetch } from "@/lib/api";

export interface AssignedUserSummary {
  id: string;
  name: string;
  email: string;
}

export interface SessionExercise {
  id: string;
  routineDayId: string;
  exerciseId: string | null;
  exerciseNameSnapshot: string;
  objective: string;
  sets: string;
  reps: string;
  rest: string;
  weight: string;
  notes: string;
  specialInstructions: string;
  position: number;
}

export interface RoutineDay {
  id: string;
  routineId: string;
  name: string;
  position: number;
  exercises: SessionExercise[];
}

export interface RoutineSummary {
  id: string;
  coachId: string;
  assignedUserId: string | null;
  assignedUser: AssignedUserSummary | null;
  name: string;
  clientName: string;
  goal: string;
  warmupNotes: string;
  generalNotes: string;
  isTemplate: boolean;
  daysCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface FullRoutine {
  id: string;
  coachId: string;
  assignedUserId: string | null;
  assignedUser: AssignedUserSummary | null;
  name: string;
  clientName: string;
  goal: string;
  warmupNotes: string;
  generalNotes: string;
  isTemplate: boolean;
  createdAt: string;
  updatedAt: string;
  days: RoutineDay[];
}

export async function fetchRoutines() {
  const data = await apiFetch<{ routines: RoutineSummary[] }>("/api/routines");
  return data.routines;
}

export async function fetchAssignedRoutines() {
  const data = await apiFetch<{ routines: FullRoutine[] }>(
    "/api/routines/assigned"
  );
  return data.routines;
}

export async function fetchRoutine(id: string) {
  const data = await apiFetch<{ routine: FullRoutine }>(`/api/routines/${id}`);
  return data.routine;
}

export async function createRoutine(input: {
  name: string;
  clientName?: string;
  assignedUserId?: string | null;
  goal?: string;
  isTemplate?: boolean;
  initialDays?: number;
}) {
  const data = await apiFetch<{ routine: FullRoutine }>("/api/routines", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.routine;
}

export async function updateRoutine(
  id: string,
  input: Partial<{
    name: string;
    clientName: string;
    assignedUserId: string | null;
    goal: string;
    warmupNotes: string;
    generalNotes: string;
    isTemplate: boolean;
  }>
) {
  const data = await apiFetch<{ routine: FullRoutine }>(`/api/routines/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return data.routine;
}

export async function duplicateRoutine(id: string, name?: string) {
  const data = await apiFetch<{ routine: FullRoutine }>(
    `/api/routines/${id}/duplicate`,
    {
      method: "POST",
      body: JSON.stringify(name ? { name } : {}),
    }
  );
  return data.routine;
}

export async function deleteRoutine(id: string) {
  await apiFetch<void>(`/api/routines/${id}`, { method: "DELETE" });
}

export async function addRoutineDay(routineId: string, name: string) {
  const data = await apiFetch<{ day: RoutineDay }>(
    `/api/routines/${routineId}/days`,
    {
      method: "POST",
      body: JSON.stringify({ name }),
    }
  );
  return data.day;
}

export async function renameRoutineDay(
  routineId: string,
  dayId: string,
  name: string
) {
  await apiFetch(`/api/routines/${routineId}/days/${dayId}`, {
    method: "PATCH",
    body: JSON.stringify({ name }),
  });
}

export async function duplicateRoutineDay(routineId: string, dayId: string) {
  const data = await apiFetch<{ routine: FullRoutine }>(
    `/api/routines/${routineId}/days/${dayId}/duplicate`,
    { method: "POST" }
  );
  return data.routine;
}

export async function deleteRoutineDay(routineId: string, dayId: string) {
  const data = await apiFetch<{ routine: FullRoutine }>(
    `/api/routines/${routineId}/days/${dayId}`,
    { method: "DELETE" }
  );
  return data.routine;
}

export async function reorderRoutineDays(routineId: string, ids: string[]) {
  const data = await apiFetch<{ routine: FullRoutine }>(
    `/api/routines/${routineId}/days/reorder`,
    {
      method: "PATCH",
      body: JSON.stringify({ ids }),
    }
  );
  return data.routine;
}

export async function addSessionExercise(
  routineId: string,
  dayId: string,
  input: {
    exerciseId?: string | null;
    exerciseNameSnapshot?: string;
    objective?: string;
    sets?: string;
    reps?: string;
    rest?: string;
    weight?: string;
    notes?: string;
    specialInstructions?: string;
  }
) {
  const data = await apiFetch<{ exercise: SessionExercise }>(
    `/api/routines/${routineId}/days/${dayId}/exercises`,
    {
      method: "POST",
      body: JSON.stringify(input),
    }
  );
  return data.exercise;
}

export async function updateSessionExercise(
  routineId: string,
  dayId: string,
  itemId: string,
  input: Partial<{
    exerciseId: string | null;
    exerciseNameSnapshot: string;
    objective: string;
    sets: string;
    reps: string;
    rest: string;
    weight: string;
    notes: string;
    specialInstructions: string;
  }>
) {
  const data = await apiFetch<{ exercise: SessionExercise }>(
    `/api/routines/${routineId}/days/${dayId}/exercises/${itemId}`,
    {
      method: "PATCH",
      body: JSON.stringify(input),
    }
  );
  return data.exercise;
}

export async function duplicateSessionExercise(
  routineId: string,
  dayId: string,
  itemId: string
) {
  const data = await apiFetch<{ exercise: SessionExercise }>(
    `/api/routines/${routineId}/days/${dayId}/exercises/${itemId}/duplicate`,
    { method: "POST" }
  );
  return data.exercise;
}

export async function deleteSessionExercise(
  routineId: string,
  dayId: string,
  itemId: string
) {
  await apiFetch<void>(
    `/api/routines/${routineId}/days/${dayId}/exercises/${itemId}`,
    { method: "DELETE" }
  );
}

export async function reorderSessionExercises(
  routineId: string,
  dayId: string,
  ids: string[]
) {
  const data = await apiFetch<{ routine: FullRoutine }>(
    `/api/routines/${routineId}/days/${dayId}/exercises/reorder`,
    {
      method: "PATCH",
      body: JSON.stringify({ ids }),
    }
  );
  return data.routine;
}
