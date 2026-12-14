export interface AssignedUserSummary {
  id: string;
  name: string;
  email: string;
}

export interface LibraryExerciseRef {
  id: string;
  coachId: string;
  name: string;
}

export interface SessionExerciseRecord {
  id: string;
  routineDayId: string;
  exerciseId: string | null;
  exerciseNameSnapshot: string;
  blockLabel: string;
  groupType: string;
  groupId: string;
  objective: string;
  sets: string;
  reps: string;
  rest: string;
  weight: string;
  notes: string;
  specialInstructions: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface RoutineDayRecord {
  id: string;
  routineId: string;
  name: string;
  position: number;
  createdAt: Date;
  updatedAt: Date;
}

export interface FullRoutineDay extends RoutineDayRecord {
  exercises: SessionExerciseRecord[];
}

export interface RoutineRecord {
  id: string;
  coachId: string;
  assignedUserId: string | null;
  name: string;
  clientName: string;
  goal: string;
  warmupNotes: string;
  generalNotes: string;
  isTemplate: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface FullRoutine extends RoutineRecord {
  assignedUser: AssignedUserSummary | null;
  days: FullRoutineDay[];
}

export interface RoutineSummary extends RoutineRecord {
  daysCount: number;
  assignedUser: AssignedUserSummary | null;
}

export interface CreateRoutineInput {
  name: string;
  clientName: string;
  assignedUserId?: string | null;
  goal: string;
  warmupNotes: string;
  generalNotes: string;
  isTemplate: boolean;
  initialDays: number;
}

export interface UpdateRoutineInput {
  name?: string;
  clientName?: string;
  assignedUserId?: string | null;
  goal?: string;
  warmupNotes?: string;
  generalNotes?: string;
  isTemplate?: boolean;
}

export interface CreateSessionExerciseInput {
  exerciseId?: string | null;
  exerciseNameSnapshot?: string;
  blockLabel?: string;
  groupType?: string;
  groupId?: string;
  objective: string;
  sets: string;
  reps: string;
  rest: string;
  weight: string;
  notes: string;
  specialInstructions: string;
}

export interface UpdateSessionExerciseInput {
  exerciseId?: string | null;
  exerciseNameSnapshot?: string;
  blockLabel?: string;
  groupType?: string;
  groupId?: string;
  objective?: string;
  sets?: string;
  reps?: string;
  rest?: string;
  weight?: string;
  notes?: string;
  specialInstructions?: string;
}

export interface NewSessionExerciseData {
  exerciseId: string | null;
  exerciseNameSnapshot: string;
  blockLabel: string;
  groupType: string;
  groupId: string;
  objective: string;
  sets: string;
  reps: string;
  rest: string;
  weight: string;
  notes: string;
  specialInstructions: string;
  position: number;
}

export interface NewDayWithExercises {
  name: string;
  position: number;
  exercises: NewSessionExerciseData[];
}

export type RoutineErrorCode = "NOT_FOUND" | "FORBIDDEN" | "VALIDATION_ERROR";

export class RoutineDomainError extends Error {
  readonly code: RoutineErrorCode;

  constructor(code: RoutineErrorCode, message: string) {
    super(message);
    this.name = "RoutineDomainError";
    this.code = code;
  }
}

export interface RoutineStore {
  listSummariesByCoach(coachId: string): Promise<RoutineSummary[]>;
  listFullByAssignedUser(userId: string): Promise<FullRoutine[]>;
  findFullById(routineId: string): Promise<FullRoutine | null>;
  findOwnedRoutine(routineId: string, coachId: string): Promise<RoutineRecord | null>;
  findDayInRoutine(dayId: string, routineId: string): Promise<RoutineDayRecord | null>;
  findLibraryExercise(exerciseId: string, coachId: string): Promise<LibraryExerciseRef | null>;

  createRoutineWithDays(
    coachId: string,
    data: {
      name: string;
      clientName: string;
      assignedUserId: string | null;
      goal: string;
      warmupNotes: string;
      generalNotes: string;
      isTemplate: boolean;
    },
    days: NewDayWithExercises[]
  ): Promise<string>;

  updateRoutine(
    routineId: string,
    coachId: string,
    patch: UpdateRoutineInput
  ): Promise<void>;

  deleteRoutine(routineId: string, coachId: string): Promise<boolean>;

  countDays(routineId: string): Promise<number>;
  insertDay(
    routineId: string,
    name: string,
    position: number
  ): Promise<RoutineDayRecord>;
  insertDayWithExercises(
    routineId: string,
    day: NewDayWithExercises
  ): Promise<RoutineDayRecord>;
  updateDayName(
    dayId: string,
    routineId: string,
    name: string
  ): Promise<RoutineDayRecord | null>;
  reorderDays(routineId: string, dayIds: string[]): Promise<void>;
  deleteDay(dayId: string, routineId: string): Promise<void>;

  listDayExercises(dayId: string): Promise<SessionExerciseRecord[]>;
  findSessionExercise(
    itemId: string,
    dayId: string
  ): Promise<SessionExerciseRecord | null>;
  insertSessionExercise(
    dayId: string,
    data: NewSessionExerciseData
  ): Promise<SessionExerciseRecord>;
  updateSessionExercise(
    itemId: string,
    dayId: string,
    patch: Partial<Omit<NewSessionExerciseData, "position">>
  ): Promise<SessionExerciseRecord | null>;
  reorderSessionExercises(dayId: string, itemIds: string[]): Promise<void>;
  deleteSessionExercise(itemId: string, dayId: string): Promise<void>;
}
