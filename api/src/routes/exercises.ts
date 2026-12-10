import { Hono } from "hono";
import { and, asc, desc, eq, ilike, ne, sql } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/index.js";
import { exercises } from "../db/schema.js";
import { requireCoach, type AppVariables } from "../middleware/auth.js";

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

export const exerciseInputSchema = z.object({
  name: z.string().trim().min(2, "El nombre debe tener al menos 2 caracteres"),
  primaryMuscleGroup: z
    .string()
    .trim()
    .min(1, "Seleccioná un grupo muscular principal"),
  secondaryMuscleGroup: z.string().trim().optional().nullable(),
  category: z.string().trim().min(1, "Seleccioná una categoría"),
  equipment: z.string().trim().optional().nullable(),
  description: z.string().trim().optional().nullable(),
  notes: z.string().trim().optional().nullable(),
  mediaUrl: z
    .string()
    .trim()
    .url("La URL de referencia no es válida")
    .optional()
    .or(z.literal(""))
    .nullable(),
});

const DEFAULT_EXERCISES = [
  {
    name: "Press de banca con barra",
    primaryMuscleGroup: "Pecho",
    secondaryMuscleGroup: "Tríceps",
    category: "Fuerza",
    equipment: "Barra y banco plano",
    description: "Retracción escapular firme, bajar controlado al esternón y empujar explosivo.",
  },
  {
    name: "Sentadilla trasera con barra",
    primaryMuscleGroup: "Cuádriceps",
    secondaryMuscleGroup: "Glúteos",
    category: "Fuerza",
    equipment: "Barra y rack",
    description: "Mantener tronco firme, profundidad paralela o mayor, rodillas alineadas.",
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
    description: "Iniciar desde depresión escapular, llevar el pecho hacia la barra.",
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
    description: "Triple extensión explosiva y recepción sólida en cuarto de sentadilla.",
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

export const exercisesRoute = new Hono<{ Variables: AppVariables }>();

exercisesRoute.use("*", requireCoach);

exercisesRoute.get("/", async (c) => {
  const user = c.get("user");
  const search = c.req.query("search")?.trim() ?? "";
  const muscleGroup = c.req.query("muscleGroup")?.trim() ?? "";
  const category = c.req.query("category")?.trim() ?? "";
  const sort = c.req.query("sort") === "desc" ? "desc" : "asc";

  const conditions = [eq(exercises.coachId, user.id)];

  if (search) conditions.push(ilike(exercises.name, `%${search}%`));
  if (muscleGroup) conditions.push(eq(exercises.primaryMuscleGroup, muscleGroup));
  if (category) conditions.push(eq(exercises.category, category));

  const list = await db
    .select()
    .from(exercises)
    .where(and(...conditions))
    .orderBy(sort === "desc" ? desc(exercises.name) : asc(exercises.name));

  return c.json({ exercises: list });
});

exercisesRoute.post("/", async (c) => {
  const user = c.get("user");
  const body = await c.req.json().catch(() => null);
  const parsed = exerciseInputSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? "Datos de ejercicio inválidos" },
      400
    );
  }

  const data = parsed.data;
  const normalizedName = data.name.trim().toLowerCase();

  const [existing] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(
      and(
        eq(exercises.coachId, user.id),
        sql`lower(trim(${exercises.name})) = ${normalizedName}`
      )
    );

  if (existing) {
    return c.json(
      { error: `Ya existe un ejercicio llamado "${data.name}" en tu biblioteca.` },
      409
    );
  }

  const [created] = await db
    .insert(exercises)
    .values({
      coachId: user.id,
      name: data.name.trim(),
      primaryMuscleGroup: data.primaryMuscleGroup,
      secondaryMuscleGroup: data.secondaryMuscleGroup || null,
      category: data.category,
      equipment: data.equipment || null,
      description: data.description || null,
      notes: data.notes || null,
      mediaUrl: data.mediaUrl || null,
    })
    .returning();

  return c.json({ exercise: created }, 201);
});

exercisesRoute.post("/seed", async (c) => {
  const user = c.get("user");
  const existing = await db
    .select({ name: exercises.name })
    .from(exercises)
    .where(eq(exercises.coachId, user.id));

  const existingNames = new Set(existing.map((e) => e.name.trim().toLowerCase()));
  const toInsert = DEFAULT_EXERCISES.filter(
    (e) => !existingNames.has(e.name.trim().toLowerCase())
  ).map((e) => ({
    coachId: user.id,
    ...e,
    notes: null,
    mediaUrl: null,
  }));

  if (toInsert.length > 0) {
    await db.insert(exercises).values(toInsert);
  }

  return c.json({ inserted: toInsert.length });
});

exercisesRoute.patch("/:id", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id") ?? "";
  const body = await c.req.json().catch(() => null);
  const parsed = exerciseInputSchema.safeParse(body);

  if (!parsed.success) {
    return c.json(
      { error: parsed.error.issues[0]?.message ?? "Datos de ejercicio inválidos" },
      400
    );
  }

  const [current] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(and(eq(exercises.id, id), eq(exercises.coachId, user.id)));

  if (!current) {
    return c.json({ error: "Ejercicio no encontrado" }, 404);
  }

  const data = parsed.data;
  const normalizedName = data.name.trim().toLowerCase();

  const [duplicate] = await db
    .select({ id: exercises.id })
    .from(exercises)
    .where(
      and(
        eq(exercises.coachId, user.id),
        ne(exercises.id, id),
        sql`lower(trim(${exercises.name})) = ${normalizedName}`
      )
    );

  if (duplicate) {
    return c.json(
      { error: `Ya existe otro ejercicio llamado "${data.name}".` },
      409
    );
  }

  const [updated] = await db
    .update(exercises)
    .set({
      name: data.name.trim(),
      primaryMuscleGroup: data.primaryMuscleGroup,
      secondaryMuscleGroup: data.secondaryMuscleGroup || null,
      category: data.category,
      equipment: data.equipment || null,
      description: data.description || null,
      notes: data.notes || null,
      mediaUrl: data.mediaUrl || null,
    })
    .where(and(eq(exercises.id, id), eq(exercises.coachId, user.id)))
    .returning();

  return c.json({ exercise: updated });
});

exercisesRoute.delete("/:id", async (c) => {
  const user = c.get("user");
  const id = c.req.param("id") ?? "";

  const deleted = await db
    .delete(exercises)
    .where(and(eq(exercises.id, id), eq(exercises.coachId, user.id)))
    .returning({ id: exercises.id });

  if (deleted.length === 0) {
    return c.json({ error: "Ejercicio no encontrado" }, 404);
  }

  return c.body(null, 204);
});
