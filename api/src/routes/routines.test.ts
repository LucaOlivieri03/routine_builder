import { describe, expect, it } from "vitest";
import {
  createRoutineSchema,
  updateSessionExerciseSchema,
} from "./routines.js";

describe("Routine validation schemas", () => {
  it("creates routine with defaults when minimal fields provided", () => {
    const parsed = createRoutineSchema.safeParse({
      name: "Pretemporada Rugby — Fuerza",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.initialDays).toBe(3);
      expect(parsed.data.isTemplate).toBe(false);
    }
  });

  it("allows partial replacement of exerciseId without wiping sets/reps", () => {
    const parsed = updateSessionExerciseSchema.safeParse({
      exerciseId: "550e8400-e29b-41d4-a716-446655440000",
    });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data.sets).toBeUndefined();
      expect(parsed.data.reps).toBeUndefined();
    }
  });
});
