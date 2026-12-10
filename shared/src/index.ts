export const USER_ROLES = ["coach", "athlete"] as const;
export type UserRole = (typeof USER_ROLES)[number];

export function isUserRole(value: unknown): value is UserRole {
  return value === "coach" || value === "athlete";
}

export interface AppUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt?: string;
}

export interface AssignedUserSummary {
  id: string;
  name: string;
  email: string;
}

export function parseSessionUser(raw: unknown): AppUser | null {
  if (!raw || typeof raw !== "object") return null;
  const candidate = raw as {
    id?: unknown;
    name?: unknown;
    email?: unknown;
    role?: unknown;
  };
  if (
    typeof candidate.id !== "string" ||
    typeof candidate.name !== "string" ||
    typeof candidate.email !== "string"
  ) {
    return null;
  }
  return {
    id: candidate.id,
    name: candidate.name,
    email: candidate.email,
    role: isUserRole(candidate.role) ? candidate.role : "athlete",
  };
}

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

export type MuscleGroup = (typeof MUSCLE_GROUPS)[number];

export const EXERCISE_CATEGORIES = [
  "Fuerza",
  "Hipertrofia",
  "Potencia",
  "Acondicionamiento",
  "Movilidad",
  "Core",
  "Rehabilitación",
] as const;

export type ExerciseCategory = (typeof EXERCISE_CATEGORIES)[number];

export interface Exercise {
  id: string;
  coachId: string;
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
