import { Hono } from "hono";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "../db/index.js";
import { users } from "../db/schema.js";
import { requireCoach, type AppVariables } from "../middleware/auth.js";

const updateRoleSchema = z.object({
  role: z.enum(["coach", "athlete"]),
});

export const usersRoute = new Hono<{ Variables: AppVariables }>();

usersRoute.use("*", requireCoach);

usersRoute.get("/", async (c) => {
  const list = await db
    .select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    })
    .from(users)
    .orderBy(asc(users.name));

  return c.json({ users: list });
});

usersRoute.patch("/:id/role", async (c) => {
  const targetId = c.req.param("id") ?? "";
  const body = await c.req.json().catch(() => null);
  const parsed = updateRoleSchema.safeParse(body);

  if (!parsed.success) {
    return c.json({ error: "Rol inválido. Usá 'coach' o 'athlete'." }, 400);
  }

  const [target] = await db
    .select({ id: users.id, role: users.role })
    .from(users)
    .where(eq(users.id, targetId));

  if (!target) {
    return c.json({ error: "Usuario no encontrado" }, 404);
  }

  if (target.role === "coach" && parsed.data.role === "athlete") {
    const coaches = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.role, "coach"));
    if (coaches.length <= 1) {
      return c.json(
        { error: "Debe existir al menos un entrenador (coach) activo." },
        400
      );
    }
  }

  const [updated] = await db
    .update(users)
    .set({ role: parsed.data.role })
    .where(eq(users.id, targetId))
    .returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      createdAt: users.createdAt,
    });

  return c.json({ user: updated });
});
