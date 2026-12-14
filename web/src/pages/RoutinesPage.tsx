import { useEffect, useMemo, useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Copy,
  FileSpreadsheet,
  Loader2,
  Plus,
  Search,
  Trash2,
  User,
  X,
} from "lucide-react";
import type { AppUser } from "@/lib/auth-client";
import { fetchUsers } from "@/modules/users/client";
import {
  createRoutine,
  deleteRoutine,
  duplicateRoutine,
  fetchRoutine,
  fetchRoutines,
  type RoutineSummary,
} from "@/modules/routines/types";
import { exportRoutineToExcel } from "@/modules/excel-export";
import { SearchableCombobox } from "@/components/SearchableCombobox";

export function RoutinesPage() {
  const [routines, setRoutines] = useState<RoutineSummary[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<"all" | "templates" | "assigned">("all");

  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState("");
  const [clientName, setClientName] = useState("");
  const [assignedUserId, setAssignedUserId] = useState("");
  const [goal, setGoal] = useState("");
  const [initialDays, setInitialDays] = useState(3);
  const [isTemplate, setIsTemplate] = useState(false);
  const [creating, setCreating] = useState(false);
  const [exportingId, setExportingId] = useState<string | null>(null);

  const navigate = useNavigate();

  const userOptions = useMemo(
    () =>
      users.map((u) => ({
        value: u.id,
        label: u.name,
        description: u.email,
        keywords: `${u.name} ${u.email}`,
      })),
    [users]
  );

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [routinesList, usersList] = await Promise.all([
        fetchRoutines(),
        fetchUsers().catch(() => [] as AppUser[]),
      ]);
      setRoutines(routinesList);
      setUsers(usersList);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las rutinas."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function handleCreate(e: FormEvent) {
    e.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const selectedUser = users.find((u) => u.id === assignedUserId);
      const created = await createRoutine({
        name: name.trim(),
        clientName: clientName.trim() || selectedUser?.name || "",
        assignedUserId: assignedUserId || null,
        goal: goal.trim(),
        initialDays,
        isTemplate,
      });
      setModalOpen(false);
      navigate(`/routines/${created.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo crear la rutina."
      );
    } finally {
      setCreating(false);
    }
  }

  async function handleDuplicate(routine: RoutineSummary) {
    try {
      const cloned = await duplicateRoutine(routine.id);
      navigate(`/routines/${cloned.id}`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo duplicar la rutina."
      );
    }
  }

  async function handleDelete(routine: RoutineSummary) {
    const ok = window.confirm(
      `¿Eliminar la rutina "${routine.name}"? Esta acción no se puede deshacer.`
    );
    if (!ok) return;
    try {
      await deleteRoutine(routine.id);
      setRoutines((prev) => prev.filter((r) => r.id !== routine.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo eliminar la rutina."
      );
    }
  }

  async function handleQuickExport(id: string) {
    setExportingId(id);
    try {
      const full = await fetchRoutine(id);
      await exportRoutineToExcel(full);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Error al exportar a Excel."
      );
    } finally {
      setExportingId(null);
    }
  }

  const filtered = routines.filter((r) => {
    if (filter === "templates" && !r.isTemplate) return false;
    if (filter === "assigned" && !r.assignedUserId) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      r.name.toLowerCase().includes(q) ||
      r.clientName.toLowerCase().includes(q) ||
      r.goal.toLowerCase().includes(q) ||
      (r.assignedUser?.name.toLowerCase().includes(q) ?? false)
    );
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-neutral-200 pb-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-cap-ink">
            Rutinas de entrenamiento
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Creá rutinas, reutilizá plantillas, asignalas a jugadores y
            exportalas a Excel.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setName("");
            setClientName("");
            setAssignedUserId("");
            setGoal("");
            setInitialDays(3);
            setIsTemplate(false);
            setModalOpen(true);
          }}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cap-red px-4 py-2 text-sm font-bold text-white hover:bg-cap-red-dark transition-colors cursor-pointer self-stretch sm:self-auto"
        >
          <Plus className="h-4 w-4" />
          Nueva rutina
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por rutina, deportista u objetivo..."
            className="min-h-[44px] w-full rounded-lg border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-cap-red focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-3 sm:inline-flex rounded-lg border border-neutral-200 bg-white p-1">
          {(
            [
              ["all", "Todas"],
              ["assigned", "Asignadas"],
              ["templates", "Plantillas"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`min-h-[36px] rounded-md px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                filter === key
                  ? "bg-cap-red text-white"
                  : "text-neutral-600 hover:text-cap-ink"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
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
          Cargando rutinas...
        </div>
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-cap-ink">
            Todavía no hay rutinas en esta vista
          </p>
          <p className="mt-1 text-sm text-neutral-600">
            Creá tu primera rutina para organizar días y ejercicios.
          </p>
          <button
            type="button"
            onClick={() => setModalOpen(true)}
            className="mt-4 inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-cap-red px-4 py-2 text-sm font-bold text-white hover:bg-cap-red-dark cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nueva rutina
          </button>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {filtered.map((r) => (
              <article
                key={r.id}
                className="rounded-xl border border-neutral-200 bg-white p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link
                      to={`/routines/${r.id}`}
                      className="font-display text-base font-bold text-cap-ink hover:text-cap-red block truncate"
                    >
                      {r.name}
                    </Link>
                    <p className="mt-0.5 text-xs text-neutral-600">
                      {r.assignedUser
                        ? r.assignedUser.name
                        : r.clientName || "Sin deportista asignado"}
                      {" · "}
                      <span className="tabular-nums">{r.daysCount} días</span>
                    </p>
                    {r.goal && (
                      <p className="mt-0.5 text-xs text-neutral-500">
                        {r.goal}
                      </p>
                    )}
                  </div>
                  {r.isTemplate && (
                    <span className="shrink-0 rounded bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                      Plantilla
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-neutral-100">
                  <Link
                    to={`/routines/${r.id}`}
                    className="flex min-h-[44px] flex-1 items-center justify-center rounded-lg bg-cap-ink px-3 text-xs font-semibold text-white hover:bg-neutral-800"
                  >
                    Abrir editor
                  </Link>
                  <button
                    type="button"
                    disabled={exportingId === r.id}
                    onClick={() => handleQuickExport(r.id)}
                    aria-label="Exportar a Excel"
                    title="Exportar a Excel"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                  >
                    {exportingId === r.id ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <FileSpreadsheet className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDuplicate(r)}
                    aria-label="Duplicar rutina"
                    title={
                      r.isTemplate
                        ? "Crear rutina desde esta plantilla"
                        : "Duplicar rutina"
                    }
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-neutral-300 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(r)}
                    aria-label="Eliminar rutina"
                    title="Eliminar rutina"
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-cap-red-border text-cap-red hover:bg-cap-red-soft cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-neutral-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Rutina</th>
                  <th className="px-4 py-3">Deportista</th>
                  <th className="px-4 py-3">Objetivo</th>
                  <th className="px-4 py-3 text-center">Días</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {filtered.map((r) => (
                  <tr key={r.id} className="hover:bg-neutral-50/70">
                    <td className="px-4 py-3">
                      <Link
                        to={`/routines/${r.id}`}
                        className="font-semibold text-cap-ink hover:text-cap-red"
                      >
                        {r.name}
                      </Link>
                      <div className="mt-0.5 flex items-center gap-2 text-xs text-neutral-500">
                        <span>
                          {new Date(r.createdAt).toLocaleDateString("es-AR")}
                        </span>
                        {r.isTemplate && (
                          <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-900">
                            Plantilla
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {r.assignedUser ? (
                        <span className="inline-flex items-center gap-1.5 text-cap-ink font-medium">
                          <User className="h-3.5 w-3.5 text-cap-red" />
                          {r.assignedUser.name}
                        </span>
                      ) : (
                        <span className="text-neutral-600">
                          {r.clientName || "—"}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-neutral-600">
                      {r.goal || "—"}
                    </td>
                    <td className="px-4 py-3 text-center tabular-nums font-semibold text-neutral-700">
                      {r.daysCount}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        disabled={exportingId === r.id}
                        onClick={() => handleQuickExport(r.id)}
                        title="Exportar a Excel"
                        className="inline-flex items-center rounded-md p-2 text-neutral-600 hover:bg-neutral-100 hover:text-cap-ink cursor-pointer"
                      >
                        {exportingId === r.id ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <FileSpreadsheet className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDuplicate(r)}
                        title={
                          r.isTemplate
                            ? "Crear rutina desde esta plantilla"
                            : "Duplicar rutina"
                        }
                        className="ml-1 inline-flex items-center rounded-md p-2 text-neutral-600 hover:bg-neutral-100 hover:text-cap-ink cursor-pointer"
                      >
                        <Copy className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(r)}
                        title="Eliminar rutina"
                        className="ml-1 inline-flex items-center rounded-md p-2 text-neutral-600 hover:bg-cap-red-soft hover:text-cap-red cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* Create Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 sm:p-4"
          onClick={() => setModalOpen(false)}
        >
          <div
            className="w-full sm:max-w-lg rounded-t-2xl sm:rounded-xl border border-neutral-200 bg-white shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
              <h2 className="font-display text-lg font-bold text-cap-ink">
                Nueva rutina de entrenamiento
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="px-5 py-5 space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-800 mb-1">
                  Nombre de la rutina *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Pretemporada Fuerza — Bloque 1"
                  className="min-h-[44px] w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-cap-red focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-neutral-800 mb-1">
                    Asignar a usuario registrado
                  </label>
                  <SearchableCombobox
                    options={userOptions}
                    value={assignedUserId}
                    onChange={setAssignedUserId}
                    placeholder="Sin asignar todavía"
                    searchPlaceholder="Buscar jugador por nombre o email..."
                    clearable
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-800 mb-1">
                    Nombre del deportista (texto)
                  </label>
                  <input
                    type="text"
                    value={clientName}
                    onChange={(e) => setClientName(e.target.value)}
                    placeholder="Opcional si ya asignaste usuario"
                    className="min-h-[44px] w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-cap-red focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="block text-sm font-medium text-neutral-800 mb-1">
                    Objetivo general
                  </label>
                  <input
                    type="text"
                    value={goal}
                    onChange={(e) => setGoal(e.target.value)}
                    placeholder="Ej. Hipertrofia, Fuerza máxima, Potencia"
                    className="min-h-[44px] w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-cap-red focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-neutral-800 mb-1">
                    Días iniciales
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={14}
                    value={initialDays}
                    onChange={(e) =>
                      setInitialDays(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="min-h-[44px] w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm tabular-nums focus:border-cap-red focus:outline-none"
                  />
                </div>
              </div>

              <label className="flex min-h-[44px] items-center gap-2.5 text-sm text-neutral-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={isTemplate}
                  onChange={(e) => setIsTemplate(e.target.checked)}
                  className="h-4 w-4 rounded border-neutral-300 accent-cap-red"
                />
                Marcar como plantilla reutilizable
              </label>

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="min-h-[44px] rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-cap-ink hover:bg-neutral-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cap-red px-4 py-2 text-sm font-bold text-white hover:bg-cap-red-dark disabled:opacity-60 cursor-pointer"
                >
                  {creating && <Loader2 className="h-4 w-4 animate-spin" />}
                  Crear y editar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
