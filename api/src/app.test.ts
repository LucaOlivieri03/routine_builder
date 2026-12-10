import { beforeEach, describe, expect, it } from "vitest";
import { createApp } from "./app.js";
import type { AuthUser } from "./auth.js";
import {
  createExerciseLibraryModule,
  createInMemoryExerciseStore,
} from "./modules/exercises/exerciseLibraryModule.js";
import {
  createInMemoryRoutineStore,
  type InMemoryRoutineStore,
} from "./modules/routines/inMemoryRoutineStore.js";
import { createRoutineModule } from "./modules/routines/routineModule.js";
import {
  createInMemoryUserStore,
  createUserRoleModule,
  type InMemoryUserStore,
} from "./modules/users/userRoleModule.js";

function makeAuthUser(id: string, role: "coach" | "athlete"): AuthUser {
  const now = new Date();
  return {
    id,
    name: role === "coach" ? "Coach CAP" : "Atleta CAP",
    email: `${id}@cap.org`,
    emailVerified: true,
    image: null,
    role,
    createdAt: now,
    updatedAt: now,
  };
}

describe("createApp HTTP contract (in-memory adapters)", () => {
  let activeUser: AuthUser | null = null;
  let routineStore: InMemoryRoutineStore;
  let userStore: InMemoryUserStore;
  let app: ReturnType<typeof createApp>;

  beforeEach(() => {
    activeUser = null;
    routineStore = createInMemoryRoutineStore();
    userStore = createInMemoryUserStore();
    const exerciseStore = createInMemoryExerciseStore();

    userStore.seed({
      id: "coach-1",
      name: "Coach CAP",
      email: "coach-1@cap.org",
      role: "coach",
      createdAt: new Date(),
    });
    userStore.seed({
      id: "athlete-1",
      name: "Atleta CAP",
      email: "athlete-1@cap.org",
      role: "athlete",
      createdAt: new Date(),
    });

    app = createApp({
      webOrigin: "http://localhost:5173",
      resolveSession: async () => activeUser,
      googleSsoEnabled: true,
      routineModule: createRoutineModule(routineStore),
      exerciseModule: createExerciseLibraryModule(exerciseStore),
      userModule: createUserRoleModule(userStore),
    });
  });

  it("exposes auth-config with googleEnabled flag", async () => {
    const res = await app.request("/api/auth-config");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({
      googleEnabled: true,
      emailPasswordEnabled: true,
    });
  });

  it("enforces 401 for anonymous and 403 for athletes on coach-only endpoints", async () => {
    expect((await app.request("/api/users")).status).toBe(401);
    expect((await app.request("/api/exercises")).status).toBe(401);
    expect((await app.request("/api/routines/assigned")).status).toBe(401);

    activeUser = makeAuthUser("athlete-1", "athlete");
    expect((await app.request("/api/users")).status).toBe(403);
    expect((await app.request("/api/exercises")).status).toBe(403);
    expect((await app.request("/api/routines")).status).toBe(403);
    expect((await app.request("/api/routines/assigned")).status).toBe(200);
  });

  it("protects the last active coach from demotion, then allows demotion once a second coach exists", async () => {
    activeUser = makeAuthUser("coach-1", "coach");

    const blocked = await app.request("/api/users/coach-1/role", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "athlete" }),
    });
    expect(blocked.status).toBe(400);

    const promoted = await app.request("/api/users/athlete-1/role", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "coach" }),
    });
    expect(promoted.status).toBe(200);

    const demoted = await app.request("/api/users/coach-1/role", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: "athlete" }),
    });
    expect(demoted.status).toBe(200);
  });

  it("enforces case-insensitive exercise uniqueness on POST and PATCH and idempotent seed", async () => {
    activeUser = makeAuthUser("coach-1", "coach");

    const first = await app.request("/api/exercises", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Press Banca",
        primaryMuscleGroup: "Pecho",
        category: "Fuerza",
      }),
    });
    expect(first.status).toBe(201);

    const dupCreate = await app.request("/api/exercises", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "  press banca ",
        primaryMuscleGroup: "Pecho",
        category: "Fuerza",
      }),
    });
    expect(dupCreate.status).toBe(409);

    const second = await app.request("/api/exercises", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: "Remo con Barra",
        primaryMuscleGroup: "Espalda",
        category: "Hipertrofia",
      }),
    });
    const secondBody = (await second.json()) as { exercise: { id: string } };

    const dupPatch = await app.request(
      `/api/exercises/${secondBody.exercise.id}`,
      {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: "PRESS BANCA",
          primaryMuscleGroup: "Espalda",
          category: "Hipertrofia",
        }),
      }
    );
    expect(dupPatch.status).toBe(409);

    const seed1 = await app.request("/api/exercises/seed", { method: "POST" });
    const seed1Body = (await seed1.json()) as { inserted: number };
    expect(seed1Body.inserted).toBe(11); // "Remo con barra" already existed (case-insensitive)

    const seed2 = await app.request("/api/exercises/seed", { method: "POST" });
    const seed2Body = (await seed2.json()) as { inserted: number };
    expect(seed2Body.inserted).toBe(0);
  });
});
