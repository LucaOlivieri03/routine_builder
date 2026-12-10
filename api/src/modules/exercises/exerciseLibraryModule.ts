import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, ilike, ne, sql } from "drizzle-orm";
import type { db as defaultDb } from "../../db/index.js";
import { exercises } from "../../db/schema.js";

export interface ExerciseRecord {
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
  createdAt: Date;
  updatedAt: Date;
}

export interface ExerciseWriteInput {
  name: string;
  primaryMuscleGroup: string;
  secondaryMuscleGroup?: string | null;
  category: string;
  equipment?: string | null;
  description?: string | null;
  notes?: string | null;
  mediaUrl?: string | null;
}

export interface ExerciseListFilter {
  search?: string;
  muscleGroup?: string;
  category?: string;
  sort?: "asc" | "desc";
}

export type ExerciseErrorCode = "NOT_FOUND" | "CONFLICT";

export class ExerciseDomainError extends Error {
  readonly code: ExerciseErrorCode;

  constructor(code: ExerciseErrorCode, message: string) {
    super(message);
    this.name = "ExerciseDomainError";
    this.code = code;
  }
}

export const DEFAULT_EXERCISES: readonly ExerciseWriteInput[] = [
  {
    name: "Press de banca con barra",
    primaryMuscleGroup: "Pecho",
    secondaryMuscleGroup: "Tríceps",
    category: "Fuerza",
    equipment: "Barra y banco plano",
    description:
      "Retracción escapular firme, bajar controlado al esternón y empujar explosivo.",
  },
  {
    name: "Sentadilla trasera con barra",
    primaryMuscleGroup: "Cuádriceps",
    secondaryMuscleGroup: "Glúteos",
    category: "Fuerza",
    equipment: "Barra y rack",
    description:
      "Mantener tronco firme, profundidad paralela o mayor, rodillas alineadas.",
  },
  {
    name: "Peso muerto rumano",
    primaryMuscleGroup: "Isquiotibiales",
    secondaryMuscleGroup: "Glúteos",
    category: "Fuerza",
    equipment: "Barra o mancuernas",
    description: "Bisagra de cadera controlada manteniendo espalda neutra.",
  },
  {
    name: "Dominadas pronas",
    primaryMuscleGroup: "Espalda",
    secondaryMuscleGroup: "Bíceps",
    category: "Fuerza",
    equipment: "Barra fija",
    description:
      "Iniciar desde depresión escapular, llevar el pecho hacia la barra.",
  },
  {
    name: "Remo con barra",
    primaryMuscleGroup: "Espalda",
    secondaryMuscleGroup: "Zona media",
    category: "Hipertrofia",
    equipment: "Barra",
    description: "Torso inclinado 45°, llevar la barra al ombligo sin balancear.",
  },
  {
    name: "Press militar de pie",
    primaryMuscleGroup: "Hombros",
    secondaryMuscleGroup: "Tríceps",
    category: "Fuerza",
    equipment: "Barra",
    description: "Glúteos y abdomen activos, empuje vertical completo.",
  },
  {
    name: "Hip Thrust con barra",
    primaryMuscleGroup: "Glúteos",
    secondaryMuscleGroup: "Isquiotibiales",
    category: "Potencia",
    equipment: "Barra y banco",
    description: "Extensión completa de cadera con pausa de 1 segundo arriba.",
  },
  {
    name: "Estocadas búlgaras",
    primaryMuscleGroup: "Cuádriceps",
    secondaryMuscleGroup: "Glúteos",
    category: "Hipertrofia",
    equipment: "Mancuernas y banco",
    description: "Controlar la bajada, empujar con la pierna delantera.",
  },
  {
    name: "Plancha frontal",
    primaryMuscleGroup: "Zona media",
    secondaryMuscleGroup: "Abdominales",
    category: "Core",
    equipment: "Colchoneta",
    description: "Retroversión pélvica activa y respiración controlada.",
  },
  {
    name: "Cargada de potencia (Power Clean)",
    primaryMuscleGroup: "Cuerpo completo",
    secondaryMuscleGroup: "Isquiotibiales",
    category: "Potencia",
    equipment: "Barra olímpica",
    description:
      "Triple extensión explosiva y recepción sólida en cuarto de sentadilla.",
  },
  {
    name: "Curl de bíceps con mancuernas",
    primaryMuscleGroup: "Bíceps",
    secondaryMuscleGroup: null,
    category: "Hipertrofia",
    equipment: "Mancuernas",
    description: "Codos pegados al torso, rango completo sin impulso.",
  },
  {
    name: "Fondos en paralelas",
    primaryMuscleGroup: "Tríceps",
    secondaryMuscleGroup: "Pecho",
    category: "Hipertrofia",
    equipment: "Barras paralelas",
    description: "Controlar descenso hasta 90° en codos.",
  },
];

export interface ExerciseStore {
  list(coachId: string, filter: ExerciseListFilter): Promise<ExerciseRecord[]>;
  findById(id: string, coachId: string): Promise<ExerciseRecord | null>;
  existsByNormalizedName(
    coachId: string,
    normalizedName: string,
    excludeId?: string
  ): Promise<boolean>;
  listNormalizedNames(coachId: string): Promise<Set<string>>;
  insert(
    coachId: string,
    data: Required<Omit<ExerciseWriteInput, never>>
  ): Promise<ExerciseRecord>;
  insertMany(
    coachId: string,
    items: Array<Required<Omit<ExerciseWriteInput, never>>>
  ): Promise<void>;
  update(
    id: string,
    coachId: string,
    data: Required<Omit<ExerciseWriteInput, never>>
  ): Promise<ExerciseRecord | null>;
  delete(id: string, coachId: string): Promise<boolean>;
}

function normalizeExerciseInput(input: ExerciseWriteInput) {
  return {
    name: input.name.trim(),
    primaryMuscleGroup: input.primaryMuscleGroup,
    secondaryMuscleGroup: input.secondaryMuscleGroup || null,
    category: input.category,
    equipment: input.equipment || null,
    description: input.description || null,
    notes: input.notes || null,
    mediaUrl: input.mediaUrl || null,
  };
}

export function createExerciseLibraryModule(store: ExerciseStore) {
  return {
    list(coachId: string, filter: ExerciseListFilter = {}) {
      return store.list(coachId, filter);
    },

    async create(coachId: string, input: ExerciseWriteInput) {
      const normalized = normalizeExerciseInput(input);
      const duplicate = await store.existsByNormalizedName(
        coachId,
        normalized.name.toLowerCase()
      );
      if (duplicate) {
        throw new ExerciseDomainError(
          "CONFLICT",
          `Ya existe un ejercicio llamado "${normalized.name}" en tu biblioteca.`
        );
      }
      return store.insert(coachId, normalized);
    },

    async seedDefaults(coachId: string): Promise<number> {
      const existingNames = await store.listNormalizedNames(coachId);
      const toInsert = DEFAULT_EXERCISES.filter(
        (e) => !existingNames.has(e.name.trim().toLowerCase())
      ).map(normalizeExerciseInput);

      if (toInsert.length > 0) {
        await store.insertMany(coachId, toInsert);
      }
      return toInsert.length;
    },

    async update(coachId: string, id: string, input: ExerciseWriteInput) {
      const current = await store.findById(id, coachId);
      if (!current) {
        throw new ExerciseDomainError("NOT_FOUND", "Ejercicio no encontrado");
      }

      const normalized = normalizeExerciseInput(input);
      const duplicate = await store.existsByNormalizedName(
        coachId,
        normalized.name.toLowerCase(),
        id
      );
      if (duplicate) {
        throw new ExerciseDomainError(
          "CONFLICT",
          `Ya existe otro ejercicio llamado "${normalized.name}".`
        );
      }

      const updated = await store.update(id, coachId, normalized);
      if (!updated) {
        throw new ExerciseDomainError("NOT_FOUND", "Ejercicio no encontrado");
      }
      return updated;
    },

    async remove(coachId: string, id: string): Promise<void> {
      const deleted = await store.delete(id, coachId);
      if (!deleted) {
        throw new ExerciseDomainError("NOT_FOUND", "Ejercicio no encontrado");
      }
    },
  };
}

export type ExerciseLibraryModule = ReturnType<typeof createExerciseLibraryModule>;

export function createDrizzleExerciseStore(
  db: typeof defaultDb
): ExerciseStore {
  return {
    async list(coachId, filter) {
      const conditions = [eq(exercises.coachId, coachId)];
      if (filter.search) {
        conditions.push(ilike(exercises.name, `%${filter.search}%`));
      }
      if (filter.muscleGroup) {
        conditions.push(eq(exercises.primaryMuscleGroup, filter.muscleGroup));
      }
      if (filter.category) {
        conditions.push(eq(exercises.category, filter.category));
      }

      return db
        .select()
        .from(exercises)
        .where(and(...conditions))
        .orderBy(
          filter.sort === "desc" ? desc(exercises.name) : asc(exercises.name)
        );
    },

    async findById(id, coachId) {
      const [row] = await db
        .select()
        .from(exercises)
        .where(and(eq(exercises.id, id), eq(exercises.coachId, coachId)));
      return row ?? null;
    },

    async existsByNormalizedName(coachId, normalizedName, excludeId) {
      const conditions = [
        eq(exercises.coachId, coachId),
        sql`lower(trim(${exercises.name})) = ${normalizedName}`,
      ];
      if (excludeId) conditions.push(ne(exercises.id, excludeId));
      const [row] = await db
        .select({ id: exercises.id })
        .from(exercises)
        .where(and(...conditions));
      return Boolean(row);
    },

    async listNormalizedNames(coachId) {
      const rows = await db
        .select({ name: exercises.name })
        .from(exercises)
        .where(eq(exercises.coachId, coachId));
      return new Set(rows.map((r) => r.name.trim().toLowerCase()));
    },

    async insert(coachId, data) {
      const [created] = await db
        .insert(exercises)
        .values({ coachId, ...data })
        .returning();
      return created;
    },

    async insertMany(coachId, items) {
      await db
        .insert(exercises)
        .values(items.map((item) => ({ coachId, ...item })));
    },

    async update(id, coachId, data) {
      const [updated] = await db
        .update(exercises)
        .set(data)
        .where(and(eq(exercises.id, id), eq(exercises.coachId, coachId)))
        .returning();
      return updated ?? null;
    },

    async delete(id, coachId) {
      const deleted = await db
        .delete(exercises)
        .where(and(eq(exercises.id, id), eq(exercises.coachId, coachId)))
        .returning({ id: exercises.id });
      return deleted.length > 0;
    },
  };
}

export function createInMemoryExerciseStore(): ExerciseStore {
  const map = new Map<string, ExerciseRecord>();

  return {
    async list(coachId, filter) {
      const searchLower = filter.search?.toLowerCase() ?? "";
      return [...map.values()]
        .filter((e) => {
          if (e.coachId !== coachId) return false;
          if (searchLower && !e.name.toLowerCase().includes(searchLower)) {
            return false;
          }
          if (filter.muscleGroup && e.primaryMuscleGroup !== filter.muscleGroup) {
            return false;
          }
          if (filter.category && e.category !== filter.category) return false;
          return true;
        })
        .sort((a, b) =>
          filter.sort === "desc"
            ? b.name.localeCompare(a.name)
            : a.name.localeCompare(b.name)
        );
    },

    async findById(id, coachId) {
      const ex = map.get(id);
      if (!ex || ex.coachId !== coachId) return null;
      return { ...ex };
    },

    async existsByNormalizedName(coachId, normalizedName, excludeId) {
      return [...map.values()].some(
        (e) =>
          e.coachId === coachId &&
          e.id !== excludeId &&
          e.name.trim().toLowerCase() === normalizedName
      );
    },

    async listNormalizedNames(coachId) {
      return new Set(
        [...map.values()]
          .filter((e) => e.coachId === coachId)
          .map((e) => e.name.trim().toLowerCase())
      );
    },

    async insert(coachId, data) {
      const now = new Date();
      const record: ExerciseRecord = {
        id: randomUUID(),
        coachId,
        ...data,
        createdAt: now,
        updatedAt: now,
      };
      map.set(record.id, record);
      return { ...record };
    },

    async insertMany(coachId, items) {
      for (const item of items) {
        await this.insert(coachId, item);
      }
    },

    async update(id, coachId, data) {
      const existing = map.get(id);
      if (!existing || existing.coachId !== coachId) return null;
      const updated: ExerciseRecord = {
        ...existing,
        ...data,
        updatedAt: new Date(),
      };
      map.set(id, updated);
      return { ...updated };
    },

    async delete(id, coachId) {
      const existing = map.get(id);
      if (!existing || existing.coachId !== coachId) return false;
      map.delete(id);
      return true;
    },
  };
}
