import type { AppUser, UserRole } from "@routine-builder/shared";
import { apiFetch } from "@/lib/api";

export async function fetchUsers(): Promise<AppUser[]> {
  const data = await apiFetch<{ users: AppUser[] }>("/api/users");
  return data.users;
}

export async function updateUserRole(
  userId: string,
  role: UserRole
): Promise<AppUser> {
  const data = await apiFetch<{ user: AppUser }>(`/api/users/${userId}/role`, {
    method: "PATCH",
    body: JSON.stringify({ role }),
  });
  return data.user;
}
