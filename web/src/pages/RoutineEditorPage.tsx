import { Fragment, useEffect, useMemo, useRef, useState } from "react";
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
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Trash2,
} from "lucide-react";
import {
  EXERCISE_GROUP_LABELS,
  EXERCISE_GROUP_TYPES,
  SUGGESTED_BLOCK_LABELS,
  type ExerciseGroupType,
} from "@routine-builder/shared";
import type { AppUser } from "@/lib/auth-client";
import { fetchUsers } from "@/modules/users/client";
import { fetchExercises, type Exercise } from "@/modules/exercises/types";
import {
  duplicateRoutine,
  fetchRoutine,
  type FullRoutine,
  type RoutineDay,
  type SessionExercise,
} from "@/modules/routines/types";
import {
  createHttpRoutinePersistence,
  createRoutineEditor,
  type EditableExerciseField,
  type RoutineEditor,
  type RoutineMetadataPatch,
  type SaveStatus,
} from "@/modules/routines/routineEditor";
import { exportRoutineToExcel } from "@/modules/excel-export";
import { ExercisePickerModal } from "@/components/ExercisePickerModal";
import { SearchableCombobox } from "@/components/SearchableCombobox";

type EditableField = EditableExerciseField;

function createGroupId(): string {
  return `g-${Date.now().toString(36).slice(-4)}-${Math.random()
    .toString(36)
    .slice(2, 5)}`;
}

interface SortableExerciseRowProps {
  item: SessionExercise;
  canLinkPrevious: boolean;
  isLinkedWithAdjacent: boolean;
  onReplaceClick: () => void;
  onFieldChange: (field: EditableField, value: string) => void;
  onGroupTypeChange: (groupType: ExerciseGroupType) => void;
  onLinkWithPrevious: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}

function SortableExerciseRow({
  item,
  canLinkPrevious,
  isLinkedWithAdjacent,
  onReplaceClick,
  onFieldChange,
  onGroupTypeChange,
  onLinkWithPrevious,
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
      className={`group border-b border-neutral-200 hover:bg-neutral-50/70 ${
        isLinkedWithAdjacent
          ? "border-l-4 border-l-cap-red bg-cap-red-soft/15"
          : "bg-white"
      }`}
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
      <td className="min-w-[190px] px-2 py-2 align-middle">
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
      <td className="min-w-[155px] px-1.5 py-2 align-middle">
        <div className="space-y-1">
          <input
            type="text"
            list="cap-block-suggestions"
            value={item.blockLabel}
            onChange={(e) => onFieldChange("blockLabel", e.target.value)}
            placeholder="Bloque (ej. BLOQUE 1)"
            aria-label="Bloque"
            className="w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-xs font-semibold text-cap-red placeholder:font-normal placeholder:text-neutral-400 hover:border-neutral-200 focus:border-cap-red focus:bg-white focus:outline-none"
          />
          <div className="flex items-center gap-1">
            <select
              value={item.groupType}
              onChange={(e) =>
                onGroupTypeChange(e.target.value as ExerciseGroupType)
              }
              aria-label="Modalidad"
              className="w-full rounded-md border border-neutral-200 bg-white px-1.5 py-1 text-xs font-medium text-neutral-700 focus:border-cap-red focus:outline-none"
            >
              {EXERCISE_GROUP_TYPES.map((type) => (
                <option key={type || "none"} value={type}>
                  {EXERCISE_GROUP_LABELS[type]}
                </option>
              ))}
            </select>
            {canLinkPrevious && (
              <button
                type="button"
                onClick={onLinkWithPrevious}
                title="Unir con el ejercicio anterior (Bi serie / mismo grupo)"
                aria-label="Unir con el ejercicio anterior"
                className="shrink-0 rounded-md border border-neutral-200 bg-white p-1 text-neutral-500 hover:border-cap-red hover:bg-cap-red-soft hover:text-cap-red cursor-pointer"
              >
                <Link2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>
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
        <div className="space-y-1">
          <input
            type="text"
            value={item.notes}
            onChange={(e) => onFieldChange("notes", e.target.value)}
            placeholder="Indicaciones o técnica..."
            className="w-full rounded-md border border-transparent bg-transparent px-2 py-1.5 text-sm text-neutral-700 hover:border-neutral-200 focus:border-cap-red focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={item.specialInstructions}
            onChange={(e) =>
              onFieldChange("specialInstructions", e.target.value)
            }
            placeholder="Indicaciones especiales (tempo, pausa, RIR...)"
            aria-label="Indicaciones especiales"
            className="w-full rounded-md border border-transparent bg-transparent px-2 py-1 text-xs text-neutral-600 placeholder:text-neutral-400 hover:border-neutral-200 focus:border-cap-red focus:bg-white focus:outline-none"
          />
        </div>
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
  onExerciseFieldsChange: (
    itemId: string,
    patch: Partial<Pick<SessionExercise, EditableField>>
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
  onExerciseFieldsChange,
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
          day.exercises.map((item, idx) => {
            const prev = idx > 0 ? day.exercises[idx - 1] : null;
            const next =
              idx < day.exercises.length - 1 ? day.exercises[idx + 1] : null;
            const showBlockBanner =
              Boolean(item.blockLabel.trim()) &&
              item.blockLabel.trim() !== (prev?.blockLabel.trim() ?? "");
            const isLinkedWithAdjacent =
              Boolean(item.groupType && item.groupId) &&
              ((prev?.groupId === item.groupId &&
                prev?.groupType === item.groupType) ||
                (next?.groupId === item.groupId &&
                  next?.groupType === item.groupType));

            return (
              <div
                key={item.id}
                className={`p-4 space-y-3 ${
                  isLinkedWithAdjacent
                    ? "border-l-4 border-l-cap-red bg-cap-red-soft/15"
                    : "bg-white"
                }`}
              >
                {showBlockBanner && (
                  <div className="rounded-lg border border-cap-red/25 bg-cap-red-soft/70 px-3 py-1.5 text-xs font-extrabold uppercase tracking-wider text-cap-red">
                    {item.blockLabel}
                  </div>
                )}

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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-neutral-500 mb-1">
                    Bloque
                  </label>
                  <input
                    type="text"
                    list="cap-block-suggestions"
                    value={item.blockLabel}
                    onChange={(e) =>
                      onExerciseFieldChange(
                        item.id,
                        "blockLabel",
                        e.target.value
                      )
                    }
                    placeholder="Ej. BLOQUE 1 - Consultar pesos"
                    className="min-h-[40px] w-full rounded-lg border border-neutral-300 px-3 text-sm focus:border-cap-red focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold uppercase text-neutral-500 mb-1">
                    Modalidad
                  </label>
                  <div className="flex items-center gap-1.5">
                    <select
                      value={item.groupType}
                      onChange={(e) => {
                        const nextType = e.target.value as ExerciseGroupType;
                        onExerciseFieldsChange(item.id, {
                          groupType: nextType,
                          groupId: nextType
                            ? item.groupId || createGroupId()
                            : "",
                        });
                      }}
                      className="min-h-[40px] w-full rounded-lg border border-neutral-300 bg-white px-2.5 text-sm focus:border-cap-red focus:outline-none"
                    >
                      {EXERCISE_GROUP_TYPES.map((type) => (
                        <option key={type || "none"} value={type}>
                          {EXERCISE_GROUP_LABELS[type]}
                        </option>
                      ))}
                    </select>
                    {idx > 0 && prev && (
                      <button
                        type="button"
                        onClick={() => {
                          if (prev.groupType && prev.groupId) {
                            onExerciseFieldsChange(item.id, {
                              blockLabel:
                                prev.blockLabel || item.blockLabel,
                              groupType: prev.groupType,
                              groupId: prev.groupId,
                            });
                          } else {
                            const sharedGroupId = createGroupId();
                            onExerciseFieldsChange(prev.id, {
                              groupType: "biserie",
                              groupId: sharedGroupId,
                            });
                            onExerciseFieldsChange(item.id, {
                              blockLabel:
                                prev.blockLabel || item.blockLabel,
                              groupType: "biserie",
                              groupId: sharedGroupId,
                            });
                          }
                        }}
                        title="Unir con el ejercicio anterior"
                        className="inline-flex min-h-[40px] shrink-0 items-center gap-1 rounded-lg border border-neutral-300 bg-white px-2.5 text-xs font-semibold text-neutral-700 hover:border-cap-red hover:text-cap-red cursor-pointer"
                      >
                        <Link2 className="h-3.5 w-3.5" />
                        Unir
                      </button>
                    )}
                  </div>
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
                <input
                  type="text"
                  value={item.specialInstructions}
                  onChange={(e) =>
                    onExerciseFieldChange(
                      item.id,
                      "specialInstructions",
                      e.target.value
                    )
                  }
                  placeholder="Indicaciones especiales (tempo, pausa, RIR...)"
                  aria-label="Indicaciones especiales"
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
            );
          })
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
                <th className="px-2 py-2.5">Bloque / Modalidad</th>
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
                      colSpan={10}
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
                  day.exercises.map((item, idx) => {
                    const prev = idx > 0 ? day.exercises[idx - 1] : null;
                    const next =
                      idx < day.exercises.length - 1
                        ? day.exercises[idx + 1]
                        : null;
                    const showBlockRow =
                      Boolean(item.blockLabel.trim()) &&
                      item.blockLabel.trim() !==
                        (prev?.blockLabel.trim() ?? "");
                    const isLinkedWithAdjacent =
                      Boolean(item.groupType && item.groupId) &&
                      ((prev?.groupId === item.groupId &&
                        prev?.groupType === item.groupType) ||
                        (next?.groupId === item.groupId &&
                          next?.groupType === item.groupType));

                    return (
                      <Fragment key={item.id}>
                        {showBlockRow && (
                          <tr className="border-y border-cap-red/30 bg-cap-red-soft/70">
                            <td
                              colSpan={10}
                              className="px-4 py-1.5 font-display text-xs font-extrabold uppercase tracking-wider text-cap-red"
                            >
                              {item.blockLabel}
                            </td>
                          </tr>
                        )}
                        <SortableExerciseRow
                          item={item}
                          canLinkPrevious={idx > 0}
                          isLinkedWithAdjacent={isLinkedWithAdjacent}
                          onReplaceClick={() => onReplaceExercise(item)}
                          onFieldChange={(field, value) =>
                            onExerciseFieldChange(item.id, field, value)
                          }
                          onGroupTypeChange={(nextType) =>
                            onExerciseFieldsChange(item.id, {
                              groupType: nextType,
                              groupId: nextType
                                ? item.groupId || createGroupId()
                                : "",
                            })
                          }
                          onLinkWithPrevious={() => {
                            if (!prev) return;
                            if (prev.groupType && prev.groupId) {
                              onExerciseFieldsChange(item.id, {
                                blockLabel:
                                  prev.blockLabel || item.blockLabel,
                                groupType: prev.groupType,
                                groupId: prev.groupId,
                              });
                            } else {
                              const sharedGroupId = createGroupId();
                              onExerciseFieldsChange(prev.id, {
                                groupType: "biserie",
                                groupId: sharedGroupId,
                              });
                              onExerciseFieldsChange(item.id, {
                                blockLabel:
                                  prev.blockLabel || item.blockLabel,
                                groupType: "biserie",
                                groupId: sharedGroupId,
                              });
                            }
                          }}
                          onDuplicate={() => onDuplicateExercise(item.id)}
                          onDelete={() => onDeleteExercise(item.id)}
                        />
                      </Fragment>
                    );
                  })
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

  const editorRef = useRef<RoutineEditor | null>(null);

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
    let unsubscribe: (() => void) | null = null;
    setLoading(true);

    Promise.all([
      fetchRoutine(id),
      fetchExercises({ sort: "asc" }),
      fetchUsers().catch(() => [] as AppUser[]),
    ])
      .then(([r, exList, usersList]) => {
        if (!active) return;
        const editor = createRoutineEditor({
          initialRoutine: r,
          persistence: createHttpRoutinePersistence(),
        });
        editorRef.current = editor;
        setRoutine(editor.getState().routine);
        setSaveStatus(editor.getState().saveStatus);
        unsubscribe = editor.subscribe((next) => {
          setRoutine(next.routine);
          setSaveStatus(next.saveStatus);
        });
        setLibrary(exList);
        setUsers(usersList);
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
      unsubscribe?.();
      void editorRef.current?.dispose();
      editorRef.current = null;
    };
  }, [id]);

  function handleRoutineFieldChange(patch: RoutineMetadataPatch) {
    const editor = editorRef.current;
    if (!editor) return;
    const assignedUser =
      patch.assignedUserId !== undefined
        ? users.find((u) => u.id === patch.assignedUserId) ?? null
        : undefined;
    editor.updateRoutineFields(
      patch,
      assignedUser
        ? {
            id: assignedUser.id,
            name: assignedUser.name,
            email: assignedUser.email,
          }
        : assignedUser
    );
  }

  function handleAddDay() {
    void editorRef.current?.addDay();
  }

  function handleRenameDay(dayId: string, name: string) {
    editorRef.current?.renameDay(dayId, name);
  }

  function handleDuplicateDay(dayId: string) {
    void editorRef.current?.duplicateDay(dayId);
  }

  function handleDeleteDay(dayId: string) {
    if (!editorRef.current) return;
    if (!window.confirm("¿Eliminar este día y todos sus ejercicios?")) return;
    void editorRef.current.deleteDay(dayId);
  }

  function handleDayDragEnd(event: DragEndEvent) {
    const editor = editorRef.current;
    if (!editor || !routine) return;
    const { active, over } = event;
    if (!over || active.id === over.id) return;
    const oldIndex = routine.days.findIndex((d) => d.id === active.id);
    const newIndex = routine.days.findIndex((d) => d.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(routine.days, oldIndex, newIndex);
    void editor.reorderDays(reordered.map((d) => d.id));
  }

  function handlePickerSelect(exercise: Exercise) {
    const editor = editorRef.current;
    if (!editor || !pickerState) return;
    const currentPicker = pickerState;
    setPickerState(null);

    if (currentPicker.mode === "add") {
      const targetDay = routine?.days.find(
        (d) => d.id === currentPicker.dayId
      );
      const lastBlockLabel =
        targetDay && targetDay.exercises.length > 0
          ? targetDay.exercises[targetDay.exercises.length - 1].blockLabel
          : "";
      void editor.addExercise(currentPicker.dayId, {
        exerciseId: exercise.id,
        exerciseNameSnapshot: exercise.name,
        objective: exercise.category,
        blockLabel: lastBlockLabel,
      });
    } else {
      void editor.replaceExercise(currentPicker.dayId, currentPicker.item.id, {
        exerciseId: exercise.id,
        exerciseNameSnapshot: exercise.name,
      });
    }
  }

  function handleExerciseFieldChange(
    dayId: string,
    itemId: string,
    field: EditableField,
    value: string
  ) {
    editorRef.current?.updateExerciseField(dayId, itemId, field, value);
  }

  function handleExerciseFieldsChange(
    dayId: string,
    itemId: string,
    patch: Partial<Pick<SessionExercise, EditableField>>
  ) {
    editorRef.current?.updateExerciseFields(dayId, itemId, patch);
  }

  function handleDuplicateExercise(dayId: string, itemId: string) {
    void editorRef.current?.duplicateExercise(dayId, itemId);
  }

  function handleDeleteExercise(dayId: string, itemId: string) {
    void editorRef.current?.deleteExercise(dayId, itemId);
  }

  function handleReorderExercises(dayId: string, newIds: string[]) {
    void editorRef.current?.reorderExercises(dayId, newIds);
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
      await exportRoutineToExcel(routine);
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
                  onExerciseFieldsChange={(itemId, patch) =>
                    handleExerciseFieldsChange(day.id, itemId, patch)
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

      {/* Block suggestions datalist */}
      <datalist id="cap-block-suggestions">
        {SUGGESTED_BLOCK_LABELS.map((label) => (
          <option key={label} value={label} />
        ))}
      </datalist>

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
