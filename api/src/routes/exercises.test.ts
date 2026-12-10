import { describe, expect, it } from "vitest";
import { exerciseInputSchema, MUSCLE_GROUPS } from "./exercises.js";

describe("Exercise validation schema", () => {
  it("accepts a complete valid exercise", () => {
    const res = exerciseInputSchema.safeParse({
      name: "Press de banca con barra",
      primaryMuscleGroup: "Pecho",
      secondaryMuscleGroup: "Tríceps",
      category: "Fuerza",
      equipment: "Barra",
      description: "Controlar la bajada",
      notes: "Retracción escapular",
      mediaUrl: "https://example.com/video",
    });
    expect(res.success).toBe(true);
  });

  it("rejects empty name or invalid URL", () => {
    expect(
      exerciseInputSchema.safeParse({
        name: "A",
        primaryMuscleGroup: "Pecho",
        category: "Fuerza",
      }).success
    ).toBe(false);

    expect(
      exerciseInputSchema.safeParse({
        name: "Sentadilla",
        primaryMuscleGroup: "Cuádriceps",
        category: "Fuerza",
        mediaUrl: "not-a-url",
      }).success
    ).toBe(false);
  });

  it("includes all 12 suggested muscle groups", () => {
    expect(MUSCLE_GROUPS).toHaveLength(12);
    expect(MUSCLE_GROUPS).toContain("Zona media");
    expect(MUSCLE_GROUPS).toContain("Cuerpo completo");
  });
});
