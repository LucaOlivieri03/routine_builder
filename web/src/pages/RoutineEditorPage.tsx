import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  arrayMove,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  Copy,
  FileSpreadsheet,
  GripVertical,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import { apiFetch } from "@/lib/api";
import type { AppUser } from "@/lib/auth-client";
import { fetchExercises, type Exercise } from "@/modules/exercises/types";
import {
  addRoutineDay,
  addSessionExercise,
  deleteRoutineDay,
  deleteSessionExercise,
  duplicateRoutine,
  duplicateRoutineDay,
  duplicateSessionExercise,
  fetchRoutine,
  renameRoutineDay,
  reorderRoutineDays,
  reorderSessionExercises,
  updateRoutine,
  updateSessionExercise,
  type FullRoutine,
  type RoutineDay,
  type SessionExercise,
} from "@/modules/routines/types";
import { ExercisePickerModal } from "@/components/ExercisePickerModal";
import { SearchableCombobox } from "@/components/SearchableCombobox";

type SaveStatus = "idle" | "saving" | "saved" | "error";

type EditableField =
  | "objective"
  | "sets"
  | "reps"
  | "rest"
  | "weight"
  | "notes";

interface SortableExerciseRowProps {
  item: SessionExercise;
  onReplaceClick: () => void;
  onFieldChange: (field: EditableField, value: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

function SortableExerciseRow({
  item,
  onReplaceClick,
  onFieldChange,
  onDuplicate,
  onDelete,
}: SortableExerciseRowProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: item.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  return (
    <tr
      ref={setNodeRef}
      style={style}
      className="group border-b border-neutral-200 bg-white hover:bg-neutral-50/70"
    >
      <td className="w-8 pl-2 pr-1 py-2 align-middle">
        <button
          type="button"
          {...attributes}
          {...listeners}
          aria-label="Reordenar ejercicio"
          className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-cap-ink cursor-grab active:cursor-grabbing"
        >
          <GripVertical className="h-4 w-4" />
        </button>
      </td>
      <td className="min-w-[200px] px-2 py-2 align-middle">
        <button
          type="button"
          onClick={onReplaceClick}
          title="Clic para reemplazar ejercicio sin perder los parámetros"
          className="flex w-full items-center justify-between gap-2 rounded-md border border-transparent px-2 py-1.5 text-left text-sm font-semibold text-cap-ink hover:border-cap-red-border hover:bg-cap-red-soft transition-colors cursor-pointer"
        >
          <span className="truncate">{item.exerciseNameSnapshot}</span>
          <RefreshCw className="h-3.5 w-3.5 shrink-0 text-neutral-400 group-hover:text-cap-red" />
        </button>
      </td>
      <td className="min-w-[130px] px-1.5 py-2 align-middle">
        <input
          type="text"
          value={item.objective}
          onChange={(e) => onFieldChange("objective", e.target.value)}
          placeholder="Fuerza, RPE 8..."
          className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm text-neutral-800 hover:border-neutral-200 focus:border-cap-red focus:bg-white focus:outline-none"
        />
      </td>
      <td className="w-20 px-1.5 py-2 align-middle">
        <input
          type="text"
          value={item.sets}
          onChange={(e) => onFieldChange("sets", e.target.value)}
          placeholder="4"
          className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-center text-sm tabular-nums text-cap-ink hover:border-neutral-200 focus:border-cap-red focus:bg-white focus:outline-none"
        />
      </td>
      <td className="w-24 px-1.5 py-2 align-middle">
        <input
          type="text"
          value={item.reps}
          onChange={(e) => onFieldChange("reps", e.target.value)}
          placeholder="8-10"
          className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-center text-sm tabular-nums text-cap-ink hover:border-neutral-200 focus:border-cap-red focus:bg-white focus:outline-none"
        />
      </td>
      <td className="w-24 px-1.5 py-2 align-middle">
        <input
          type="text"
          value={item.rest}
          onChange={(e) => onFieldChange("rest", e.target.value)}
          placeholder="90s"
          className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-center text-sm tabular-nums text-cap-ink hover:border-neutral-200 focus:border-cap-red focus:bg-white focus:outline-none"
        />
      </td>
      <td className="w-24 px-1.5 py-2 align-middle">
        <input
          type="text"
          value={item.weight}
          onChange={(e) => onFieldChange("weight", e.target.value)}
          placeholder="kg / %"
          className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-center text-sm tabular-nums text-cap-ink hover:border-neutral-200 focus:border-cap-red focus:bg-white focus:outline-none"
        />
      </td>
      <td className="min-w-[180px] px-1.5 py-2 align-middle">
        <input
          type="text"
          value={item.notes}
          onChange={(e) => onFieldChange("notes", e.target.value)}
          placeholder="Indicaciones o técnica..."
          className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm text-neutral-700 hover:border-neutral-200 focus:border-cap-red focus:bg-white focus:outline-none"
        />
      </td>
      <td className="w-20 pr-2 py-2 align-middle text-right whitespace-nowrap">
        <button
          type="button"
          onClick={onDuplicate}
          title="Duplicar ejercicio"
          className="rounded p-1.5 text-neutral-400 hover:bg-neutral-100 hover:text-cap-ink cursor-pointer"
        >
          <Copy className="h-3.5 w-3.5" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          title="Eliminar ejercicio"
          className="ml-0.5 rounded p-1.5 text-neutral-400 hover:bg-cap-red-soft hover:text-cap-red cursor-pointer"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </td>
    </tr>
  );
}

interface SortableDayCardProps {
  day: RoutineDay;
  dayIndex: number;
  onRename: (name: string) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onAddExercise: () => void;
  onReplaceExercise: (item: SessionExercise) => void;
  onExerciseFieldChange: (
    itemId: string,
    field: EditableField,
    value: string
  ) => void;
  onDuplicateExercise: (itemId: string) => void;
  onDeleteExercise: (itemId: string) => void;
  onReorderExercises: (dayId: string, newIds: string[]) => void;
}

function SortableDayCard({
  day,
  dayIndex,
  onRename,
  onDuplicate,
  onDelete,
  onAddExercise,
  onReplaceExercise,
  onExerciseFieldChange,
  onDuplicateExercise,
  onDeleteExercise,
  onReorderExercises,
}: SortableDayCardProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: day.id });

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.6 : 1,
  };

  function handleExerciseDragEnd(event: DragEndEvent) {
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = day.exercises.findIndex((e) => e.id === active.id);
    const newIndex = day.exercises.findIndex((e) => e.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;
    const reordered = arrayMove(day.exercises, oldIndex, newIndex);
    onReorderExercises(
      day.id,
      reordered.map((e) => e.id)
    );
  }

  function moveExercise(index: number, delta: -1 | 1) {
    const target = index + delta;
    if (target < 0 || target >= day.exercises.length) return;
    const reordered = arrayMove(day.exercises, index, target);
    onReorderExercises(
      day.id,
      reordered.map((e) => e.id)
    );
  }

  return (
    <section
      ref={setNodeRef}
      style={style}
      className="rounded-xl border border-neutral-200 bg-white overflow-hidden"
    >
      {/* Day Header (CAP Ink / Red accent) */}
      <div className="flex flex-wrap items-center justify-between gap-2 bg-cap-ink px-3 sm:px-4 py-3 text-white">
        <div className="flex items-center gap-2 flex-1 min-w-[180px]">
          <button
            type="button"
            {...attributes}
            {...listeners}
            aria-label="Reordenar día"
            className="rounded p-1.5 text-white/70 hover:bg-white/10 hover:text-white cursor-grab active:cursor-grabbing"
          >
            <GripVertical className="h-4 w-4" />
          </button>
          <span className="rounded bg-cap-red px-1.5 py-0.5 text-[11px] font-bold uppercase tabular-nums">
            D{dayIndex + 1}
          </span>
          <input
            type="text"
            value={day.name}
            onChange={(e) => onRename(e.target.value)}
            aria-label="Nombre del día"
            className="flex-1 min-w-0 rounded-md border border-transparent bg-transparent px-2 py-1 font-display text-sm font-bold text-white placeholder:text-white/60 hover:border-white/25 focus:border-white focus:bg-neutral-900 focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={onAddExercise}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-cap-red px-3 py-1.5 text-xs font-bold text-white hover:bg-cap-red-dark transition-colors cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Agregar ejercicio</span>
          </button>
          <button
            type="button"
            onClick={onDuplicate}
            title="Duplicar día"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <Copy className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            title="Eliminar día"
            className="flex h-9 w-9 items-center justify-center rounded-lg text-white/80 hover:bg-cap-red/40 hover:text-white cursor-pointer"
          >
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* Mobile-First Stacked Editable Exercise Cards (< lg) */}
      <div className="divide-y divide-neutral-200 lg:hidden">
        {day.exercises.length === 0 ? (
          <div className="px-4 py-8 text-center text-sm text-neutral-500">
            Este día todavía no tiene ejercicios.{" "}
            <button
              type="button"
              onClick={onAddExercise}
              className="font-semibold text-cap-red hover:underline cursor-pointer"
            >
              Agregá el primero
            </button>
          </div>
        ) : (
          day.exercises.map((item, idx) => (
            <div key={item.id} className="p-4 space-y-3 bg-white">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => onReplaceExercise(item)}
                  className="flex min-h-[44px] flex-1 items-center justify-between gap-2 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-2 text-left text-sm font-bold text-cap-ink hover:border-cap-red cursor-pointer"
                >
                  <span className="truncate">{item.exerciseNameSnapshot}</span>
                  <RefreshCw className="h-4 w-4 shrink-0 text-cap-red" />
                </button>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveExercise(idx, -1)}
                    aria-label="Subir ejercicio"
                    className="flex h-10 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === day.exercises.length - 1}
                    onClick={() => moveExercise(idx, 1)}
                    aria-label="Bajar ejercicio"
                    className="flex h-10 w-9 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-neutral-500 mb-1">
                    Series
                  </label>
                  <input
                    type="text"
                    value={item.sets}
                    onChange={(e) =>
                      onExerciseFieldChange(item.id, "sets", e.target.value)
                    }
                    placeholder="4"
                    className="min-h-[40px] w-full rounded-lg border border-neutral-300 px-3 text-sm tabular-nums focus:border-cap-red focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-neutral-500 mb-1">
                    Repeticiones
                  </label>
                  <input
                    type="text"
                    value={item.reps}
                    onChange={(e) =>
                      onExerciseFieldChange(item.id, "reps", e.target.value)
                    }
                    placeholder="8-10"
                    className="min-h-[40px] w-full rounded-lg border border-neutral-300 px-3 text-sm tabular-nums focus:border-cap-red focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-neutral-500 mb-1">
                    Descanso
                  </label>
                  <input
                    type="text"
                    value={item.rest}
                    onChange={(e) =>
                      onExerciseFieldChange(item.id, "rest", e.target.value)
                    }
                    placeholder="90s"
                    className="min-h-[40px] w-full rounded-lg border border-neutral-300 px-3 text-sm tabular-nums focus:border-cap-red focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-neutral-500 mb-1">
                    Peso
                  </label>
                  <input
                    type="text"
                    value={item.weight}
                    onChange={(e) =>
                      onExerciseFieldChange(item.id, "weight", e.target.value)
                    }
                    placeholder="kg / %"
                    className="min-h-[40px] w-full rounded-lg border border-neutral-300 px-3 text-sm tabular-nums focus:border-cap-red focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <input
                  type="text"
                  value={item.objective}
                  onChange={(e) =>
                    onExerciseFieldChange(item.id, "objective", e.target.value)
                  }
                  placeholder="Objetivo (Fuerza, RPE 8...)"
                  className="min-h-[40px] w-full rounded-lg border border-neutral-300 px-3 text-sm focus:border-cap-red focus:outline-none"
                />
                <input
                  type="text"
                  value={item.notes}
                  onChange={(e) =>
                    onExerciseFieldChange(item.id, "notes", e.target.value)
                  }
                  placeholder="Observaciones o indicaciones..."
                  className="min-h-[40px] w-full rounded-lg border border-neutral-300 px-3 text-sm focus:border-cap-red focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => onDuplicateExercise(item.id)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-neutral-200 px-3 text-xs font-semibold text-neutral-700 hover:bg-neutral-50 cursor-pointer"
                >
                  <Copy className="h-3.5 w-3.5" />
                  Duplicar
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteExercise(item.id)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-cap-red-border px-3 text-xs font-semibold text-cap-red hover:bg-cap-red-soft cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Quitar
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* Desktop Hybrid Spreadsheet Table (lg+) */}
      <div className="hidden lg:block overflow-x-auto">
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleExerciseDragEnd}
        >
          <table className="w-full text-left text-sm">
            <thead className="border-b border-neutral-200 bg-neutral-50 text-xs font-semibold uppercase tracking-wide text-neutral-600">
              <tr>
                <th className="w-8 pl-2 pr-1 py-2.5" />
                <th className="px-3 py-2.5">Ejercicio</th>
                <th className="px-2 py-2.5">Objetivo</th>
                <th className="px-2 py-2.5 text-center">Series</th>
                <th className="px-2 py-2.5 text-center">Repeticiones</th>
                <th className="px-2 py-2.5 text-center">Descanso</th>
                <th className="px-2 py-2.5 text-center">Peso</th>
                <th className="px-2 py-2.5">Observaciones</th>
                <th className="w-20 pr-2 py-2.5" />
              </tr>
            </thead>
            <SortableContext
              items={day.exercises.map((e) => e.id)}
              strategy={verticalListSortingStrategy}
            >
              <tbody>
                {day.exercises.length === 0 ? (
                  <tr>
                    <td
                      colSpan={9}
                      className="px-4 py-8 text-center text-sm text-neutral-500"
                    >
                      Este día todavía no tiene ejercicios.{" "}
                      <button
                        type="button"
                        onClick={onAddExercise}
                        className="font-semibold text-cap-red hover:underline cursor-pointer"
                      >
                        Agregá el primero desde tu biblioteca
                      </button>
                    </td>
                  </tr>
                ) : (
                  day.exercises.map((item) => (
                    <SortableExerciseRow
                      key={item.id}
                      item={item}
                      onReplaceClick={() => onReplaceExercise(item)}
                      onFieldChange={(field, value) =>
                        onExerciseFieldChange(item.id, field, value)
                      }
                      onDuplicate={() => onDuplicateExercise(item.id)}
                      onDelete={() => onDeleteExercise(item.id)}
                    />
                  ))
                )}
              </tbody>
            </SortableContext>
          </table>
        </DndContext>
      </div>
    </section>
  );
}

export function RoutineEditorPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const [routine, setRoutine] = useState<FullRoutine | null>(null);
  const [library, setLibrary] = useState<Exercise[]>([]);
  const [users, setUsers] = useState<AppUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>("idle");
  const [exporting, setExporting] = useState(false);

  const [pickerState, setPickerState] = useState<
    | { mode: "add"; dayId: string }
    | { mode: "replace"; dayId: string; item: SessionExercise }
    | null
  >(null);

  const timersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const daySensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } })
  );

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

  useEffect(() => {
    if (!id) return;
    let active = true;
    setLoading(true);
    Promise.all([
      fetchRoutine(id),
      fetchExercises({ sort: "asc" }),
      apiFetch<{ users: AppUser[] }>("/api/users").catch(() => ({ users: [] })),
    ])
      .then(([r, exList, usersData]) => {
        if (!active) return;
        setRoutine(r);
        setLibrary(exList);
        setUsers(usersData.users);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "No se pudo cargar la rutina."
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      timersRef.current.forEach((t) => clearTimeout(t));
    };
  }, [id]);

  function scheduleSave(key: string, fn: () => Promise<void>) {
    setSaveStatus("saving");
    const existing = timersRef.current.get(key);
    if (existing) clearTimeout(existing);
    const timer = setTimeout(async () => {
      try {
        await fn();
        setSaveStatus("saved");
      } catch {
        setSaveStatus("error");
      }
    }, 550);
    timersRef.current.set(key, timer);
  }

  function handleRoutineFieldChange(
    patch: Partial<{
      name: string;
      clientName: string;
      assignedUserId: string | null;
      goal: string;
      warmupNotes: string;
      generalNotes: string;
      isTemplate: boolean;
    }>
  ) {
    if (!routine) return;
    const assignedUser =
      patch.assignedUserId !== undefined
        ? users.find((u) => u.id === patch.assignedUserId) ?? null
        : routine.assignedUser;

    setRoutine({
      ...routine,
      ...patch,
      assignedUser: assignedUser
        ? {
            id: assignedUser.id,
            name: assignedUser.name,
            email: assignedUser.email,
          }
        : null,
    });

    const key = `routine-${Object.keys(patch).join(",")}`;
    scheduleSave(key, async () => {
      await updateRoutine(routine.id, patch);
    });
  }

  async function handleAddDay() {
    if (!routine) return;
    setSaveStatus("saving");
    try {
      const day = await addRoutineDay(
        routine.id,
        `Día ${routine.days.length + 1}`
      );
      setRoutine({ ...routine, days: [...routine.days, day] });
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }

  function handleRenameDay(dayId: string, name: string) {
    if (!routine) return;
    setRoutine({
      ...routine,
      days: routine.days.map((d) => (d.id === dayId ? { ...d, name } : d)),
    });
    if (!name.trim()) return;
    scheduleSave(`day-${dayId}`, async () => {
      await renameRoutineDay(routine.id, dayId, name.trim());
    });
  }

  async function handleDuplicateDay(dayId: string) {
    if (!routine) return;
    setSaveStatus("saving");
    try {
      const updated = await duplicateRoutineDay(routine.id, dayId);
      setRoutine(updated);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }

  async function handleDeleteDay(dayId: string) {
    if (!routine) return;
    const ok = window.confirm("¿Eliminar este día y todos sus ejercicios?");
    if (!ok) return;
    setSaveStatus("saving");
    try {
      const updated = await deleteRoutineDay(routine.id, dayId);
      setRoutine(updated);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }

  async function handleDayDragEnd(event: DragEndEvent) {
    if (!routine) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = routine.days.findIndex((d) => d.id === active.id);
    const newIndex = routine.days.findIndex((d) => d.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(routine.days, oldIndex, newIndex);
    setRoutine({ ...routine, days: reordered });
    setSaveStatus("saving");
    try {
      const updated = await reorderRoutineDays(
        routine.id,
        reordered.map((d) => d.id)
      );
      setRoutine(updated);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }

  async function handlePickerSelect(exercise: Exercise) {
    if (!routine || !pickerState) return;
    const currentPicker = pickerState;
    setPickerState(null);
    setSaveStatus("saving");

    try {
      if (currentPicker.mode === "add") {
        const created = await addSessionExercise(
          routine.id,
          currentPicker.dayId,
          {
            exerciseId: exercise.id,
            exerciseNameSnapshot: exercise.name,
            objective: exercise.category,
          }
        );
        setRoutine((prev) =>
          prev
            ? {
                ...prev,
                days: prev.days.map((d) =>
                  d.id === currentPicker.dayId
                    ? { ...d, exercises: [...d.exercises, created] }
                    : d
                ),
              }
            : prev
        );
      } else {
        const updated = await updateSessionExercise(
          routine.id,
          currentPicker.dayId,
          currentPicker.item.id,
          {
            exerciseId: exercise.id,
            exerciseNameSnapshot: exercise.name,
          }
        );
        setRoutine((prev) =>
          prev
            ? {
                ...prev,
                days: prev.days.map((d) =>
                  d.id === currentPicker.dayId
                    ? {
                        ...d,
                        exercises: d.exercises.map((item) =>
                          item.id === updated.id ? updated : item
                        ),
                      }
                    : d
                ),
              }
            : prev
        );
      }
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }

  function handleExerciseFieldChange(
    dayId: string,
    itemId: string,
    field: EditableField,
    value: string
  ) {
    if (!routine) return;
    setRoutine({
      ...routine,
      days: routine.days.map((d) =>
        d.id === dayId
          ? {
              ...d,
              exercises: d.exercises.map((item) =>
                item.id === itemId ? { ...item, [field]: value } : item
              ),
            }
          : d
      ),
    });

    scheduleSave(`ex-${itemId}-${field}`, async () => {
      await updateSessionExercise(routine.id, dayId, itemId, {
        [field]: value,
      });
    });
  }

  async function handleDuplicateExercise(dayId: string, itemId: string) {
    if (!routine) return;
    setSaveStatus("saving");
    try {
      const cloned = await duplicateSessionExercise(routine.id, dayId, itemId);
      setRoutine({
        ...routine,
        days: routine.days.map((d) =>
          d.id === dayId ? { ...d, exercises: [...d.exercises, cloned] } : d
        ),
      });
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }

  async function handleDeleteExercise(dayId: string, itemId: string) {
    if (!routine) return;
    setSaveStatus("saving");
    try {
      await deleteSessionExercise(routine.id, dayId, itemId);
      setRoutine({
        ...routine,
        days: routine.days.map((d) =>
          d.id === dayId
            ? { ...d, exercises: d.exercises.filter((i) => i.id !== itemId) }
            : d
        ),
      });
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }

  async function handleReorderExercises(dayId: string, newIds: string[]) {
    if (!routine) return;
    setRoutine({
      ...routine,
      days: routine.days.map((d) => {
        if (d.id !== dayId) return d;
        const map = new Map(d.exercises.map((e) => [e.id, e]));
        return {
          ...d,
          exercises: newIds
            .map((eid) => map.get(eid))
            .filter(Boolean) as SessionExercise[],
        };
      }),
    });
    setSaveStatus("saving");
    try {
      await reorderSessionExercises(routine.id, dayId, newIds);
      setSaveStatus("saved");
    } catch {
      setSaveStatus("error");
    }
  }

  async function handleDuplicateRoutine() {
    if (!routine) return;
    try {
      const cloned = await duplicateRoutine(routine.id);
      navigate(`/routines/${cloned.id}`);
    } catch {
      setError("No se pudo duplicar la rutina.");
    }
  }

  async function handleExportExcel() {
    if (!routine) return;
    setExporting(true);
    try {
      const { downloadRoutineExcel } = await import(
        "@/modules/excel-export/exportRoutineToExcel"
      );
      await downloadRoutineExcel(routine);
    } catch {
      setError("No se pudo generar el archivo Excel.");
    } finally {
      setExporting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center gap-2 py-16 text-sm text-neutral-600">
        <Loader2 className="h-5 w-5 animate-spin text-cap-red" />
        Cargando editor de rutina...
      </div>
    );
  }

  if (error || !routine) {
    return (
      <div className="rounded-xl border border-cap-red-border bg-cap-red-soft p-6 text-sm text-cap-red-dark">
        {error ?? "Rutina no encontrada."}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Action Bar */}
      <div className="rounded-xl border border-neutral-200 bg-white p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <Link
              to="/routines"
              aria-label="Volver a rutinas"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-neutral-200 text-neutral-700 hover:bg-neutral-50"
            >
              <ArrowLeft className="h-4 w-4" />
            </Link>
            <input
              type="text"
              value={routine.name}
              onChange={(e) =>
                handleRoutineFieldChange({ name: e.target.value })
              }
              aria-label="Nombre de la rutina"
              className="min-w-0 flex-1 rounded-md border border-transparent bg-transparent px-2 py-1 font-display text-lg sm:text-xl font-extrabold text-cap-ink hover:border-neutral-300 focus:border-cap-red focus:bg-white focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-neutral-500 flex items-center gap-1 mr-1">
              {saveStatus === "saving" && (
                <>
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-cap-red" />
                  Guardando...
                </>
              )}
              {saveStatus === "saved" && (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                  Guardado
                </>
              )}
              {saveStatus === "error" && (
                <span className="text-cap-red">Error al guardar</span>
              )}
            </span>

            <button
              type="button"
              onClick={handleDuplicateRoutine}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-neutral-300 bg-white px-3 text-xs font-semibold text-cap-ink hover:bg-neutral-50 cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5" />
              Duplicar
            </button>

            <button
              type="button"
              disabled={exporting}
              onClick={handleExportExcel}
              className="inline-flex min-h-[42px] flex-1 sm:flex-none items-center justify-center gap-2 rounded-lg bg-cap-red px-4 text-xs font-bold tracking-wide text-white hover:bg-cap-red-dark disabled:opacity-60 transition-colors cursor-pointer"
            >
              {exporting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <FileSpreadsheet className="h-4 w-4" />
              )}
              EXPORTAR A EXCEL
            </button>
          </div>
        </div>
      </div>

      {/* Metadata with Searchable Combobox for Athlete */}
      <section className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-neutral-500 mb-1">
              Usuario asignado (celular)
            </label>
            <SearchableCombobox
              options={userOptions}
              value={routine.assignedUserId ?? ""}
              onChange={(uid) => {
                const matched = users.find((u) => u.id === uid);
                handleRoutineFieldChange({
                  assignedUserId: uid || null,
                  ...(matched && !routine.clientName
                    ? { clientName: matched.name }
                    : {}),
                });
              }}
              placeholder="Sin asignar"
              searchPlaceholder="Buscar jugador..."
              clearable
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-neutral-500 mb-1">
              Nombre del deportista
            </label>
            <input
              type="text"
              value={routine.clientName}
              onChange={(e) =>
                handleRoutineFieldChange({ clientName: e.target.value })
              }
              placeholder="Ej. Mateo Gómez"
              className="min-h-[44px] w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-cap-ink focus:border-cap-red focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold uppercase tracking-wide text-neutral-500 mb-1">
              Objetivo general
            </label>
            <input
              type="text"
              value={routine.goal}
              onChange={(e) =>
                handleRoutineFieldChange({ goal: e.target.value })
              }
              placeholder="Ej. Fuerza máxima / Hipertrofia"
              className="min-h-[44px] w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-cap-ink focus:border-cap-red focus:outline-none"
            />
          </div>

          <div className="flex items-end">
            <label className="flex min-h-[44px] items-center gap-2.5 rounded-lg border border-neutral-200 bg-neutral-50 px-3 text-sm text-neutral-800 w-full cursor-pointer">
              <input
                type="checkbox"
                checked={routine.isTemplate}
                onChange={(e) =>
                  handleRoutineFieldChange({ isTemplate: e.target.checked })
                }
                className="h-4 w-4 rounded border-neutral-300 accent-cap-red"
              />
              Usar como plantilla
            </label>
          </div>
        </div>
      </section>

      {/* Entrada en calor & Anotaciones generales */}
      <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <div className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
          <label
            htmlFor="warmup-notes"
            className="block font-display text-sm font-bold text-cap-ink mb-2"
          >
            Entrada en calor
          </label>
          <textarea
            id="warmup-notes"
            rows={4}
            value={routine.warmupNotes}
            onChange={(e) =>
              handleRoutineFieldChange({ warmupNotes: e.target.value })
            }
            placeholder="Ej. 10 min bici suave, movilidad de cadera y hombros, activación de zona media..."
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-800 placeholder:text-neutral-400 focus:border-cap-red focus:outline-none"
          />
        </div>

        <div className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
          <label
            htmlFor="general-notes"
            className="block font-display text-sm font-bold text-cap-ink mb-2"
          >
            Anotaciones generales
          </label>
          <textarea
            id="general-notes"
            rows={4}
            value={routine.generalNotes}
            onChange={(e) =>
              handleRoutineFieldChange({ generalNotes: e.target.value })
            }
            placeholder="Recomendaciones, indicaciones generales, advertencias o aclaraciones para el deportista..."
            className="w-full rounded-lg border border-neutral-300 px-3 py-2 text-sm text-neutral-800 placeholder:text-neutral-400 focus:border-cap-red focus:outline-none"
          />
        </div>
      </section>

      {/* Training Days */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="font-display text-lg font-extrabold text-cap-ink">
            Días de entrenamiento ({routine.days.length})
          </h2>
          <button
            type="button"
            onClick={handleAddDay}
            className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-cap-red bg-white px-3.5 text-xs font-bold text-cap-red hover:bg-cap-red-soft transition-colors cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            Agregar día
          </button>
        </div>

        <DndContext
          sensors={daySensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDayDragEnd}
        >
          <SortableContext
            items={routine.days.map((d) => d.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-4">
              {routine.days.map((day, idx) => (
                <SortableDayCard
                  key={day.id}
                  day={day}
                  dayIndex={idx}
                  onRename={(name) => handleRenameDay(day.id, name)}
                  onDuplicate={() => handleDuplicateDay(day.id)}
                  onDelete={() => handleDeleteDay(day.id)}
                  onAddExercise={() =>
                    setPickerState({ mode: "add", dayId: day.id })
                  }
                  onReplaceExercise={(item) =>
                    setPickerState({ mode: "replace", dayId: day.id, item })
                  }
                  onExerciseFieldChange={(itemId, field, value) =>
                    handleExerciseFieldChange(day.id, itemId, field, value)
                  }
                  onDuplicateExercise={(itemId) =>
                    handleDuplicateExercise(day.id, itemId)
                  }
                  onDeleteExercise={(itemId) =>
                    handleDeleteExercise(day.id, itemId)
                  }
                  onReorderExercises={handleReorderExercises}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>
      </div>

      {/* Exercise Picker Modal (Add & Replace) */}
      <ExercisePickerModal
        open={pickerState !== null}
        title={
          pickerState?.mode === "replace"
            ? "Reemplazar ejercicio"
            : "Agregar ejercicio desde la biblioteca"
        }
        subtitle={
          pickerState?.mode === "replace"
            ? "Al elegir otro ejercicio se mantendrán las series, repeticiones, descanso y demás parámetros."
            : "Buscá por nombre o filtrá por grupo muscular."
        }
        exercises={library}
        currentExerciseId={
          pickerState?.mode === "replace" ? pickerState.item.exerciseId : null
        }
        onSelect={handlePickerSelect}
        onClose={() => setPickerState(null)}
      />
    </div>
  );
}
