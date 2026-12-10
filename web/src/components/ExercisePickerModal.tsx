import { useEffect, useMemo, useRef, useState } from "react";
import { Search, X } from "lucide-react";
import { MUSCLE_GROUPS, type Exercise } from "@/modules/exercises/types";
import { SearchableCombobox } from "@/components/SearchableCombobox";

interface ExercisePickerModalProps {
  open: boolean;
  title: string;
  subtitle?: string;
  exercises: Exercise[];
  currentExerciseId?: string | null;
  onSelect: (exercise: Exercise) => void;
  onClose: () => void;
}

const MUSCLE_OPTIONS = MUSCLE_GROUPS.map((g) => ({ value: g, label: g }));

export function ExercisePickerModal({
  open,
  title,
  subtitle,
  exercises,
  currentExerciseId,
  onSelect,
  onClose,
}: ExercisePickerModalProps) {
  const [query, setQuery] = useState("");
  const [muscle, setMuscle] = useState("");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery("");
      setMuscle("");
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return exercises.filter((ex) => {
      if (muscle && ex.primaryMuscleGroup !== muscle) return false;
      if (q && !ex.name.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [exercises, query, muscle]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50 sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[88vh] w-full sm:max-w-xl flex-col rounded-t-2xl sm:rounded-xl border border-neutral-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between border-b border-neutral-200 px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-bold text-cap-ink">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-neutral-600">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar selector"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-neutral-500 hover:bg-neutral-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2.5 border-b border-neutral-200 bg-neutral-50 px-5 py-3 sm:grid-cols-12">
          <div className="relative sm:col-span-7">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
            <input
              ref={inputRef}
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar ejercicio por nombre..."
              className="min-h-[44px] w-full rounded-lg border border-neutral-300 bg-white py-2 pl-9 pr-3 text-sm focus:border-cap-red focus:outline-none"
            />
          </div>
          <div className="sm:col-span-5">
            <SearchableCombobox
              options={MUSCLE_OPTIONS}
              value={muscle}
              onChange={setMuscle}
              placeholder="Todos los grupos"
              searchPlaceholder="Filtrar grupo..."
              clearable
              ariaLabel="Filtrar por grupo muscular"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-neutral-100">
          {filtered.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-neutral-600">
              No se encontraron ejercicios con ese filtro. Podés agregarlos
              desde la Biblioteca.
            </div>
          ) : (
            filtered.map((ex) => {
              const isCurrent = ex.id === currentExerciseId;
              return (
                <button
                  key={ex.id}
                  type="button"
                  onClick={() => onSelect(ex)}
                  className={`flex min-h-[56px] w-full items-center justify-between gap-3 px-5 py-3 text-left hover:bg-cap-red-soft/70 transition-colors cursor-pointer ${
                    isCurrent ? "bg-cap-red-soft" : ""
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-cap-ink truncate">
                      {ex.name}
                    </p>
                    <p className="text-xs text-neutral-500">
                      {ex.primaryMuscleGroup}
                      {ex.secondaryMuscleGroup
                        ? ` · ${ex.secondaryMuscleGroup}`
                        : ""}{" "}
                      · {ex.category}
                      {ex.equipment ? ` · ${ex.equipment}` : ""}
                    </p>
                  </div>
                  {isCurrent && (
                    <span className="shrink-0 rounded bg-cap-red px-2 py-0.5 text-[11px] font-semibold text-white">
                      Actual
                    </span>
                  )}
                </button>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
