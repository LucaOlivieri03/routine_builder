import { describe, expect, it } from "vitest";
import { app } from "./index.js";

describe("API health and auth protection", () => {
  it("responds with ok on /api/health", async () => {
    const res = await app.request("/api/health");
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body).toEqual({ status: "ok", app: "Rutinas Rugby Provin API" });
  });

  it("blocks unauthenticated requests to /api/users with 401", async () => {
    const res = await app.request("/api/users");
    expect(res.status).toBe(401);
  });
});
