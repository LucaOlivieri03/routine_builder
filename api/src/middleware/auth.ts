import type { Context, Next } from "hono";
import { auth, type AuthUser } from "../auth.js";

export type AppVariables = {
  user: AuthUser;
};

export async function requireAuth(
  c: Context<{ Variables: AppVariables }>,
  next: Next
) {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user) {
    return c.json({ error: "No autenticado" }, 401);
  }
  c.set("user", session.user as AuthUser);
  return next();
}

export async function requireCoach(
  c: Context<{ Variables: AppVariables }>,
  next: Next
) {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session?.user) {
    return c.json({ error: "No autenticado" }, 401);
  }
  const user = session.user as AuthUser;
  if (user.role !== "coach") {
    return c.json({ error: "Acceso restringido a entrenadores (coach)" }, 403);
  }
  c.set("user", user);
  return next();
}
