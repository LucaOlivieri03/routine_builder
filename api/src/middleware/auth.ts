import type { Context, MiddlewareHandler, Next } from "hono";
import { auth, type AuthUser } from "../auth.js";

export type AppVariables = {
  user: AuthUser;
};

export type SessionResolver = (headers: Headers) => Promise<AuthUser | null>;

export interface AuthMiddleware {
  requireAuth: MiddlewareHandler<{ Variables: AppVariables }>;
  requireCoach: MiddlewareHandler<{ Variables: AppVariables }>;
}

export async function resolveBetterAuthSession(
  headers: Headers
): Promise<AuthUser | null> {
  const session = await auth.api.getSession({ headers });
  if (!session?.user) return null;
  return session.user as AuthUser;
}

export function createAuthMiddleware(
  resolveSession: SessionResolver
): AuthMiddleware {
  function requireRole(
    requiredRole?: "coach"
  ): MiddlewareHandler<{ Variables: AppVariables }> {
    return async (c: Context<{ Variables: AppVariables }>, next: Next) => {
      const user = await resolveSession(c.req.raw.headers);
      if (!user) {
        return c.json({ error: "No autenticado" }, 401);
      }
      if (requiredRole && user.role !== requiredRole) {
        return c.json(
          { error: "Acceso restringido a entrenadores (coach)" },
          403
        );
      }
      c.set("user", user);
      return next();
    };
  }

  return {
    requireAuth: requireRole(),
    requireCoach: requireRole("coach"),
  };
}

const defaultAuthMiddleware = createAuthMiddleware(resolveBetterAuthSession);

export const requireAuth = defaultAuthMiddleware.requireAuth;
export const requireCoach = defaultAuthMiddleware.requireCoach;
