import { Hono } from "hono";
import { z } from "zod";
import { db } from "../db/index.js";
import {
  requireCoach,
  type AppVariables,
  type AuthMiddleware,
} from "../middleware/auth.js";
import {
  createDrizzleUserStore,
  createUserRoleModule,
  UserDomainError,
  type UserRoleModule,
} from "../modules/users/userRoleModule.js";

const updateRoleSchema = z.object({
  role: z.enum(["coach", "athlete"]),
});

export function createUsersRoute(
  userModule: UserRoleModule,
  authMiddleware: Pick<AuthMiddleware, "requireCoach"> = { requireCoach }
) {
  const route = new Hono<{ Variables: AppVariables }>();

  route.use("*", authMiddleware.requireCoach);

  route.get("/", async (c) => {
    const list = await userModule.listUsers();
    return c.json({ users: list });
  });

  route.patch("/:id/role", async (c) => {
    const targetId = c.req.param("id") ?? "";
    const body = await c.req.json().catch(() => null);
    const parsed = updateRoleSchema.safeParse(body);

    if (!parsed.success) {
      return c.json({ error: "Rol inválido. Usá 'coach' o 'athlete'." }, 400);
    }

    try {
      const user = await userModule.updateUserRole(targetId, parsed.data.role);
      return c.json({ user });
    } catch (err) {
      if (err instanceof UserDomainError) {
        return c.json(
          { error: err.message },
          err.code === "NOT_FOUND" ? 404 : 400
        );
      }
      throw err;
    }
  });

  return route;
}

export const usersRoute = createUsersRoute(
  createUserRoleModule(createDrizzleUserStore(db))
);
