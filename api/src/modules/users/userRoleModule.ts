import { asc, eq } from "drizzle-orm";
import type { db as defaultDb } from "../../db/index.js";
import { users } from "../../db/schema.js";

export type UserRole = "coach" | "athlete";

export interface UserSummary {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  createdAt: Date;
}

export type UserErrorCode = "NOT_FOUND" | "VALIDATION_ERROR";

export class UserDomainError extends Error {
  readonly code: UserErrorCode;

  constructor(code: UserErrorCode, message: string) {
    super(message);
    this.name = "UserDomainError";
    this.code = code;
  }
}

export interface UserStore {
  listAll(): Promise<UserSummary[]>;
  findById(id: string): Promise<UserSummary | null>;
  countByRole(role: UserRole): Promise<number>;
  updateRole(id: string, role: UserRole): Promise<UserSummary | null>;
}

export function createUserRoleModule(store: UserStore) {
  return {
    listUsers(): Promise<UserSummary[]> {
      return store.listAll();
    },

    async updateUserRole(targetId: string, role: UserRole): Promise<UserSummary> {
      const target = await store.findById(targetId);
      if (!target) {
        throw new UserDomainError("NOT_FOUND", "Usuario no encontrado");
      }

      if (target.role === "coach" && role === "athlete") {
        const coachCount = await store.countByRole("coach");
        if (coachCount <= 1) {
          throw new UserDomainError(
            "VALIDATION_ERROR",
            "Debe existir al menos un entrenador (coach) activo."
          );
        }
      }

      const updated = await store.updateRole(targetId, role);
      if (!updated) {
        throw new UserDomainError("NOT_FOUND", "Usuario no encontrado");
      }
      return updated;
    },
  };
}

export type UserRoleModule = ReturnType<typeof createUserRoleModule>;

export function createDrizzleUserStore(db: typeof defaultDb): UserStore {
  return {
    async listAll() {
      return db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .orderBy(asc(users.name));
    },

    async findById(id) {
      const [row] = await db
        .select({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        })
        .from(users)
        .where(eq(users.id, id));
      return row ?? null;
    },

    async countByRole(role) {
      const rows = await db
        .select({ id: users.id })
        .from(users)
        .where(eq(users.role, role));
      return rows.length;
    },

    async updateRole(id, role) {
      const [updated] = await db
        .update(users)
        .set({ role })
        .where(eq(users.id, id))
        .returning({
          id: users.id,
          name: users.name,
          email: users.email,
          role: users.role,
          createdAt: users.createdAt,
        });
      return updated ?? null;
    },
  };
}

export interface InMemoryUserStore extends UserStore {
  seed(user: UserSummary): void;
}

export function createInMemoryUserStore(): InMemoryUserStore {
  const map = new Map<string, UserSummary>();

  return {
    seed(user) {
      map.set(user.id, { ...user });
    },

    async listAll() {
      return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
    },

    async findById(id) {
      const u = map.get(id);
      return u ? { ...u } : null;
    },

    async countByRole(role) {
      return [...map.values()].filter((u) => u.role === role).length;
    },

    async updateRole(id, role) {
      const existing = map.get(id);
      if (!existing) return null;
      const updated = { ...existing, role };
      map.set(id, updated);
      return { ...updated };
    },
  };
}
