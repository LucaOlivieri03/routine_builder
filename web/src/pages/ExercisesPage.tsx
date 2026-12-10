import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowDownAZ,
  ArrowUpZA,
  Database,
  Loader2,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  createExercise,
  deleteExercise,
  EXERCISE_CATEGORIES,
  fetchExercises,
  MUSCLE_GROUPS,
  seedDefaultExercises,
  updateExercise,
  type Exercise,
  type ExerciseInput,
} from "@/modules/exercises/types";
import { SearchableCombobox } from "@/components/SearchableCombobox";

const MUSCLE_OPTIONS = MUSCLE_GROUPS.map((g) => ({ value: g, label: g }));
const CATEGORY_OPTIONS = EXERCISE_CATEGORIES.map((c) => ({
  value: c,
  label: c,
}));

const EMPTY_FORM: ExerciseInput = {
  name: "",
  primaryMuscleGroup: MUSCLE_GROUPS[0],
  secondaryMuscleGroup: "",
  category: EXERCISE_CATEGORIES[0],
  equipment: "",
  description: "",
  notes: "",
  mediaUrl: "",
};

export function ExercisesPage() {
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [muscleFilter, setMuscleFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [sort, setSort] = useState<"asc" | "desc">("asc");

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);
  const [form, setForm] = useState<ExerciseInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchExercises({
        search: search.trim() || undefined,
        muscleGroup: muscleFilter || undefined,
        category: categoryFilter || undefined,
        sort,
      });
      setExercises(list);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo cargar la biblioteca de ejercicios."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      load();
    }, 180);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, muscleFilter, categoryFilter, sort]);

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setDrawerOpen(true);
  }

  function openEdit(exercise: Exercise) {
    setEditing(exercise);
    setForm({
      name: exercise.name,
      primaryMuscleGroup: exercise.primaryMuscleGroup,
      secondaryMuscleGroup: exercise.secondaryMuscleGroup ?? "",
      category: exercise.category,
      equipment: exercise.equipment ?? "",
      description: exercise.description ?? "",
      notes: exercise.notes ?? "",
      mediaUrl: exercise.mediaUrl ?? "",
    });
    setFormError(null);
    setDrawerOpen(true);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setFormError(null);
    try {
      const payload: ExerciseInput = {
        name: form.name.trim(),
        primaryMuscleGroup: form.primaryMuscleGroup,
        secondaryMuscleGroup: form.secondaryMuscleGroup?.trim() || null,
        category: form.category,
        equipment: form.equipment?.trim() || null,
        description: form.description?.trim() || null,
        notes: form.notes?.trim() || null,
        mediaUrl: form.mediaUrl?.trim() || null,
      };
      if (editing) {
        await updateExercise(editing.id, payload);
      } else {
        await createExercise(payload);
      }
      setDrawerOpen(false);
      await load();
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : "Error al guardar el ejercicio."
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(exercise: Exercise) {
    const confirmed = window.confirm(
      `¿Eliminar "${exercise.name}" de la biblioteca? Las rutinas históricas que ya lo usan no se verán afectadas.`
    );
    if (!confirmed) return;

    try {
      await deleteExercise(exercise.id);
      setExercises((prev) => prev.filter((item) => item.id !== exercise.id));
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No se pudo eliminar el ejercicio."
      );
    }
  }

  async function handleSeed() {
    setSeeding(true);
    setError(null);
    try {
      await seedDefaultExercises();
      await load();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los ejercicios base."
      );
    } finally {
      setSeeding(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-neutral-200 pb-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-cap-ink">
            Biblioteca de ejercicios
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Catálogo independiente. Editar un ejercicio aquí no altera rutinas
            históricas.
          </p>
        </div>
        <div className="flex flex-col sm:flex-row gap-2">
          <button
            type="button"
            disabled={seeding}
            onClick={handleSeed}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-3.5 py-2 text-sm font-semibold text-cap-ink hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
          >
            {seeding ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Database className="h-4 w-4" />
            )}
            Cargar ejercicios base
          </button>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cap-red px-4 py-2 text-sm font-bold text-white hover:bg-cap-red-dark cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Nuevo ejercicio
          </button>
        </div>
      </div>

      {/* Filters with Searchable Comboboxes */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar ejercicio por nombre..."
            className="min-h-[44px] w-full rounded-lg border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-cap-red focus:outline-none"
          />
        </div>
        <div className="sm:col-span-3">
          <SearchableCombobox
            options={MUSCLE_OPTIONS}
            value={muscleFilter}
            onChange={setMuscleFilter}
            placeholder="Todos los grupos"
            searchPlaceholder="Buscar grupo muscular..."
            clearable
            ariaLabel="Filtrar por grupo muscular"
          />
        </div>
        <div className="sm:col-span-2">
          <SearchableCombobox
            options={CATEGORY_OPTIONS}
            value={categoryFilter}
            onChange={setCategoryFilter}
            placeholder="Categoría"
            searchPlaceholder="Buscar categoría..."
            clearable
            ariaLabel="Filtrar por categoría"
          />
        </div>
        <div className="sm:col-span-2">
          <button
            type="button"
            onClick={() => setSort((s) => (s === "asc" ? "desc" : "asc"))}
            className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm font-semibold text-cap-ink hover:bg-neutral-50 cursor-pointer"
          >
            {sort === "asc" ? (
              <>
                <ArrowDownAZ className="h-4 w-4" />
                A – Z
              </>
            ) : (
              <>
                <ArrowUpZA className="h-4 w-4" />
                Z – A
              </>
            )}
          </button>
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

      {/* List: Mobile Cards -> Desktop Table */}
      {loading ? (
        <div className="flex items-center gap-2 py-12 text-sm text-neutral-600">
          <Loader2 className="h-4 w-4 animate-spin text-cap-red" />
          Cargando ejercicios...
        </div>
      ) : exercises.length === 0 ? (
        <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center">
          <p className="text-sm font-semibold text-cap-ink">
            No se encontraron ejercicios
          </p>
          <p className="mt-1 text-sm text-neutral-600">
            Agregá tu primer ejercicio o cargá el catálogo base.
          </p>
          <div className="mt-4 flex flex-col sm:flex-row justify-center gap-2">
            <button
              type="button"
              onClick={openCreate}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cap-red px-4 py-2 text-sm font-bold text-white hover:bg-cap-red-dark cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              Crear ejercicio
            </button>
            <button
              type="button"
              onClick={handleSeed}
              disabled={seeding}
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-cap-ink hover:bg-neutral-50 cursor-pointer"
            >
              Cargar ejercicios base
            </button>
          </div>
        </div>
      ) : (
        <>
          {/* Mobile Cards */}
          <div className="space-y-3 md:hidden">
            {exercises.map((ex) => (
              <article
                key={ex.id}
                className="rounded-xl border border-neutral-200 bg-white p-4 space-y-2.5"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-cap-ink">
                      {ex.name}
                    </h2>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5">
                      <span className="rounded-md bg-cap-red-soft px-2 py-0.5 text-xs font-semibold text-cap-red">
                        {ex.primaryMuscleGroup}
                      </span>
                      {ex.secondaryMuscleGroup && (
                        <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs text-neutral-700">
                          {ex.secondaryMuscleGroup}
                        </span>
                      )}
                      <span className="rounded-md bg-neutral-100 px-2 py-0.5 text-xs font-medium text-neutral-700">
                        {ex.category}
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEdit(ex)}
                      aria-label={`Editar ${ex.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                    >
                      <Pencil className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(ex)}
                      aria-label={`Eliminar ${ex.name}`}
                      className="flex h-10 w-10 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:bg-cap-red-soft hover:text-cap-red cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
                {ex.equipment && (
                  <p className="text-xs text-neutral-600">
                    Equipamiento: {ex.equipment}
                  </p>
                )}
                {ex.description && (
                  <p className="text-xs text-neutral-600">{ex.description}</p>
                )}
              </article>
            ))}
          </div>

          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto rounded-xl border border-neutral-200 bg-white">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-600">
                <tr>
                  <th className="px-4 py-3">Ejercicio</th>
                  <th className="px-4 py-3">Grupo muscular</th>
                  <th className="px-4 py-3">Categoría</th>
                  <th className="px-4 py-3">Equipamiento</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200">
                {exercises.map((ex) => (
                  <tr key={ex.id} className="hover:bg-neutral-50/70 align-top">
                    <td className="px-4 py-3">
                      <p className="font-semibold text-cap-ink">{ex.name}</p>
                      {ex.description && (
                        <p className="mt-0.5 text-xs text-neutral-600 line-clamp-2">
                          {ex.description}
                        </p>
                      )}
                      {ex.notes && (
                        <p className="mt-0.5 text-xs text-neutral-500">
                          Obs.: {ex.notes}
                        </p>
                      )}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-block rounded-md bg-cap-red-soft px-2 py-0.5 text-xs font-semibold text-cap-red">
                        {ex.primaryMuscleGroup}
                      </span>
                      {ex.secondaryMuscleGroup && (
                        <span className="mt-1 block text-xs text-neutral-500">
                          Sec.: {ex.secondaryMuscleGroup}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-neutral-700">{ex.category}</td>
                    <td className="px-4 py-3 text-neutral-600">
                      {ex.equipment || "—"}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => openEdit(ex)}
                        aria-label={`Editar ${ex.name}`}
                        className="inline-flex items-center rounded-md p-2 text-neutral-600 hover:bg-neutral-100 hover:text-cap-ink cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(ex)}
                        aria-label={`Eliminar ${ex.name}`}
                        className="ml-1 inline-flex items-center rounded-md p-2 text-neutral-600 hover:bg-cap-red-soft hover:text-cap-red cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="border-t border-neutral-200 bg-neutral-50 px-4 py-2 text-xs text-neutral-600 tabular-nums">
              Mostrando {exercises.length}{" "}
              {exercises.length === 1 ? "ejercicio" : "ejercicios"}
            </div>
          </div>
        </>
      )}

      {/* Create / Edit Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/45">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4">
              <h2 className="font-display text-lg font-bold text-cap-ink">
                {editing ? "Editar ejercicio" : "Nuevo ejercicio"}
              </h2>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Cerrar panel"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form
              onSubmit={handleSubmit}
              className="flex-1 overflow-y-auto px-5 py-5 space-y-4"
            >
              <div>
                <label className="block text-sm font-medium text-neutral-800 mb-1">
                  Nombre del ejercicio *
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="Ej. Sentadilla trasera con barra"
                  className="min-h-[44px] w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-cap-red focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-neutral-800 mb-1">
                    Grupo muscular principal *
                  </label>
                  <SearchableCombobox
                    options={MUSCLE_OPTIONS}
                    value={form.primaryMuscleGroup}
                    onChange={(v) => setForm({ ...form, primaryMuscleGroup: v })}
                    placeholder="Seleccionar grupo"
                    searchPlaceholder="Buscar grupo muscular..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-800 mb-1">
                    Grupo muscular secundario
                  </label>
                  <SearchableCombobox
                    options={MUSCLE_OPTIONS}
                    value={form.secondaryMuscleGroup ?? ""}
                    onChange={(v) =>
                      setForm({ ...form, secondaryMuscleGroup: v })
                    }
                    placeholder="Ninguno"
                    searchPlaceholder="Buscar grupo..."
                    clearable
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-sm font-medium text-neutral-800 mb-1">
                    Categoría *
                  </label>
                  <SearchableCombobox
                    options={CATEGORY_OPTIONS}
                    value={form.category}
                    onChange={(v) => setForm({ ...form, category: v })}
                    placeholder="Seleccionar categoría"
                    searchPlaceholder="Buscar categoría..."
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-neutral-800 mb-1">
                    Equipamiento necesario
                  </label>
                  <input
                    type="text"
                    value={form.equipment ?? ""}
                    onChange={(e) =>
                      setForm({ ...form, equipment: e.target.value })
                    }
                    placeholder="Ej. Barra, mancuernas"
                    className="min-h-[44px] w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-cap-red focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-800 mb-1">
                  Descripción o instrucciones
                </label>
                <textarea
                  rows={3}
                  value={form.description ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, description: e.target.value })
                  }
                  placeholder="Indicaciones técnicas de ejecución..."
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-cap-red focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-800 mb-1">
                  Observaciones
                </label>
                <textarea
                  rows={2}
                  value={form.notes ?? ""}
                  onChange={(e) => setForm({ ...form, notes: e.target.value })}
                  placeholder="Notas adicionales, variantes o cuidados..."
                  className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-cap-red focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-neutral-800 mb-1">
                  URL de imagen o video de referencia
                </label>
                <input
                  type="url"
                  value={form.mediaUrl ?? ""}
                  onChange={(e) =>
                    setForm({ ...form, mediaUrl: e.target.value })
                  }
                  placeholder="https://..."
                  className="min-h-[44px] w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm focus:border-cap-red focus:outline-none"
                />
              </div>

              {formError && (
                <div
                  role="alert"
                  className="rounded-lg border border-cap-red-border bg-cap-red-soft px-3 py-2.5 text-sm text-cap-red-dark"
                >
                  {formError}
                </div>
              )}

              <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2 pt-3 border-t border-neutral-200">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  className="min-h-[44px] rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-semibold text-cap-ink hover:bg-neutral-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cap-red px-4 py-2 text-sm font-bold text-white hover:bg-cap-red-dark disabled:opacity-60 cursor-pointer"
                >
                  {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                  {editing ? "Guardar cambios" : "Guardar ejercicio"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
