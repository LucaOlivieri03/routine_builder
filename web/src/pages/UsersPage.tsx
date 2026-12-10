import { useEffect, useState } from "react";
import { Loader2, Search, Shield, UserCheck } from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { AppUser } from "@/lib/auth-client";

interface UsersPageProps {
  currentUser: AppUser;
}

export function UsersPage({ currentUser }: UsersPageProps) {
  const [users, setUsers] = useState<AppUser[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  useEffect(() => {
    apiFetch<{ users: AppUser[] }>("/api/users")
      .then((data) => setUsers(data.users))
      .catch((err) =>
        setError(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar los usuarios."
        )
      )
      .finally(() => setLoading(false));
  }, []);

  async function handleRoleChange(userId: string, newRole: "coach" | "athlete") {
    setUpdatingId(userId);
    setError(null);
    try {
      const data = await apiFetch<{ user: AppUser }>(
        `/api/users/${userId}/role`,
        {
          method: "PATCH",
          body: JSON.stringify({ role: newRole }),
        }
      );
      setUsers((prev) => prev.map((u) => (u.id === userId ? data.user : u)));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo actualizar el rol."
      );
    } finally {
      setUpdatingId(null);
    }
  }

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      u.name.toLowerCase().includes(q) || u.email.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-5">
      <div className="border-b border-neutral-200 pb-4">
        <h1 className="font-display text-2xl font-extrabold text-cap-ink">
          Usuarios y roles
        </h1>
        <p className="mt-1 text-sm text-neutral-600">
          Los jugadores registrados aparecen aquí. Podés asignarles rutinas o
          otorgar permisos de coach.
        </p>
      </div>

      <div className="relative max-w-md">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Buscar usuario por nombre o email..."
          className="min-h-[44px] w-full rounded-lg border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-cap-red focus:outline-none"
        />
      </div>

      {error && (
        <div
          role="alert"
          className="rounded-lg border border-cap-red-border bg-cap-red-soft px-4 py-3 text-sm text-cap-red-dark"
        >
          {error}
        </div>
      )}

      {loading ? (
        <div className="flex items-center gap-2 py-12 text-sm text-neutral-600">
          <Loader2 className="h-4 w-4 animate-spin text-cap-red" />
          Cargando usuarios...
        </div>
      ) : (
        <div className="space-y-3 md:space-y-0 md:overflow-x-auto md:rounded-xl md:border md:border-neutral-200 md:bg-white">
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((u) => {
              const isCoach = u.role === "coach";
              return (
                <article
                  key={u.id}
                  className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-cap-ink truncate">
                        {u.name}
                        {u.id === currentUser.id && (
                          <span className="ml-1.5 text-xs font-normal text-neutral-500">
                            (vos)
                          </span>
                        )}
                      </p>
                      <p className="text-xs text-neutral-600 truncate">
                        {u.email}
                      </p>
                    </div>
                    <span
                      className={`inline-flex shrink-0 items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold ${
                        isCoach
                          ? "bg-cap-red-soft text-cap-red"
                          : "bg-neutral-100 text-neutral-700"
                      }`}
                    >
                      {isCoach ? (
                        <Shield className="h-3 w-3" />
                      ) : (
                        <UserCheck className="h-3 w-3" />
                      )}
                      {isCoach ? "Coach" : "Deportista"}
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={updatingId === u.id}
                    onClick={() =>
                      handleRoleChange(u.id, isCoach ? "athlete" : "coach")
                    }
                    className="flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-semibold text-cap-ink hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
                  >
                    {updatingId === u.id && (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    )}
                    {isCoach ? "Cambiar a deportista" : "Asignar como coach"}
                  </button>
                </article>
              );
            })}
          </div>

          {/* Desktop Table */}
          <table className="hidden md:table w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-600">
              <tr>
                <th className="px-4 py-3">Nombre</th>
                <th className="px-4 py-3">Correo</th>
                <th className="px-4 py-3">Rol actual</th>
                <th className="px-4 py-3 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {filtered.map((u) => {
                const isCoach = u.role === "coach";
                return (
                  <tr key={u.id} className="hover:bg-neutral-50/70">
                    <td className="px-4 py-3 font-medium text-cap-ink">
                      {u.name}
                      {u.id === currentUser.id && (
                        <span className="ml-2 text-xs font-normal text-neutral-500">
                          (vos)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-neutral-600">{u.email}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-semibold ${
                          isCoach
                            ? "bg-cap-red-soft text-cap-red"
                            : "bg-neutral-100 text-neutral-700"
                        }`}
                      >
                        {isCoach ? (
                          <Shield className="h-3 w-3" />
                        ) : (
                          <UserCheck className="h-3 w-3" />
                        )}
                        {isCoach ? "Coach" : "Deportista"}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        disabled={updatingId === u.id}
                        onClick={() =>
                          handleRoleChange(u.id, isCoach ? "athlete" : "coach")
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 py-1.5 text-xs font-semibold text-cap-ink hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
                      >
                        {updatingId === u.id && (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        )}
                        {isCoach ? "Cambiar a deportista" : "Asignar como coach"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
