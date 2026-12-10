import { apiFetch } from "@/lib/api";

export const MUSCLE_GROUPS = [
  "Pecho",
  "Espalda",
  "Hombros",
  "Bíceps",
  "Tríceps",
  "Cuádriceps",
  "Isquiotibiales",
  "Glúteos",
  "Gemelos",
  "Abdominales",
  "Zona media",
  "Cuerpo completo",
] as const;

export const EXERCISE_CATEGORIES = [
  "Fuerza",
  "Hipertrofia",
  "Potencia",
  "Acondicionamiento",
  "Movilidad",
  "Core",
  "Rehabilitación",
] as const;

export interface Exercise {
  id: string;
  name: string;
  primaryMuscleGroup: string;
  secondaryMuscleGroup: string | null;
  category: string;
  equipment: string | null;
  description: string | null;
  notes: string | null;
  mediaUrl: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ExerciseInput {
  name: string;
  primaryMuscleGroup: string;
  secondaryMuscleGroup?: string | null;
  category: string;
  equipment?: string | null;
  description?: string | null;
  notes?: string | null;
  mediaUrl?: string | null;
}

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
