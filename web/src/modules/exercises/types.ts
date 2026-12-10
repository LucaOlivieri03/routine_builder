import {
  EXERCISE_CATEGORIES,
  MUSCLE_GROUPS,
  type Exercise,
  type ExerciseInput,
} from "@routine-builder/shared";
import { apiFetch } from "@/lib/api";

export { EXERCISE_CATEGORIES, MUSCLE_GROUPS, type Exercise, type ExerciseInput };

export async function fetchExercises(params?: {
  search?: string;
  muscleGroup?: string;
  category?: string;
  sort?: "asc" | "desc";
}) {
  const qs = new URLSearchParams();
  if (params?.search) qs.set("search", params.search);
  if (params?.muscleGroup) qs.set("muscleGroup", params.muscleGroup);
  if (params?.category) qs.set("category", params.category);
  if (params?.sort) qs.set("sort", params.sort);
  const query = qs.toString() ? `?${qs.toString()}` : "";
  const data = await apiFetch<{ exercises: Exercise[] }>(
    `/api/exercises${query}`
  );
  return data.exercises;
}

export async function createExercise(input: ExerciseInput) {
  const data = await apiFetch<{ exercise: Exercise }>("/api/exercises", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.exercise;
}

export async function updateExercise(id: string, input: ExerciseInput) {
  const data = await apiFetch<{ exercise: Exercise }>(`/api/exercises/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
  return data.exercise;
}

export async function deleteExercise(id: string) {
  await apiFetch<void>(`/api/exercises/${id}`, { method: "DELETE" });
}

export async function seedDefaultExercises() {
  return apiFetch<{ inserted: number }>("/api/exercises/seed", {
    method: "POST",
  });
}
