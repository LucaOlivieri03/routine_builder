import type {
  AssignedUserSummary,
  FullRoutine,
  RoutineDay,
  RoutineSummary,
  SessionExercise,
} from "@routine-builder/shared";
import { apiFetch } from "@/lib/api";

export type {
  AssignedUserSummary,
  FullRoutine,
  RoutineDay,
  RoutineSummary,
  SessionExercise,
};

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
