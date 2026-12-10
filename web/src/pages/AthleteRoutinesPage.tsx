import { useEffect, useState } from "react";
import { FileSpreadsheet, Flame, Info, Loader2 } from "lucide-react";
import {
  fetchAssignedRoutines,
  type FullRoutine,
} from "@/modules/routines/types";

export function AthleteRoutinesPage() {
  const [routines, setRoutines] = useState<FullRoutine[]>([]);
  const [selectedRoutineId, setSelectedRoutineId] = useState<string | null>(
    null
  );
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    fetchAssignedRoutines()
      .then((list) => {
        setRoutines(list);
        if (list.length > 0) {
          setSelectedRoutineId(list[0].id);
          setSelectedDayId(list[0].days[0]?.id ?? null);
        }
      })
      .catch((err) => {
        setError(
          err instanceof Error
            ? err.message
            : "No se pudieron cargar tus rutinas."
        );
      })
      .finally(() => setLoading(false));
  }, []);

  const currentRoutine =
    routines.find((r) => r.id === selectedRoutineId) ?? routines[0] ?? null;

  const currentDay =
    currentRoutine?.days.find((d) => d.id === selectedDayId) ??
    currentRoutine?.days[0] ??
    null;

  async function handleExport() {
    if (!currentRoutine) return;
    setExporting(true);
    try {
      const { downloadRoutineExcel } = await import(
        "@/modules/excel-export/exportRoutineToExcel"
      );
      await downloadRoutineExcel(currentRoutine);
    } finally {
      setExporting(false);
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center gap-2 py-16 text-sm text-neutral-600">
        <Loader2 className="h-5 w-5 animate-spin text-cap-red" />
        Cargando tus rutinas...
      </div>
    );
  }

  if (error) {
    return (
      <div className="rounded-xl border border-cap-red-border bg-cap-red-soft p-5 text-sm text-cap-red-dark">
        {error}
      </div>
    );
  }

  if (!currentRoutine) {
    return (
      <div className="rounded-xl border border-dashed border-neutral-300 bg-white px-6 py-12 text-center">
        <h1 className="font-display text-lg font-bold text-cap-ink">
          Todavía no tenés rutinas asignadas
        </h1>
        <p className="mt-2 text-sm text-neutral-600">
          Cuando tu coach te asigne una rutina, va a aparecer automáticamente
          acá lista para entrenar desde el celular.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {routines.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {routines.map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => {
                setSelectedRoutineId(r.id);
                setSelectedDayId(r.days[0]?.id ?? null);
              }}
              className={`min-h-[42px] shrink-0 rounded-lg px-3.5 py-2 text-xs font-bold transition-colors cursor-pointer ${
                r.id === currentRoutine.id
                  ? "bg-cap-ink text-white"
                  : "border border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
              }`}
            >
              {r.name}
            </button>
          ))}
        </div>
      )}

      {/* Routine Header */}
      <div className="rounded-xl border border-neutral-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <h1 className="font-display text-xl font-extrabold text-cap-ink">
              {currentRoutine.name}
            </h1>
            {currentRoutine.goal && (
              <p className="mt-1 text-sm text-neutral-600">
                Objetivo: {currentRoutine.goal}
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={exporting}
            onClick={handleExport}
            className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cap-red px-4 text-xs font-bold tracking-wide text-white hover:bg-cap-red-dark disabled:opacity-60 cursor-pointer self-stretch sm:self-start"
          >
            {exporting ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <FileSpreadsheet className="h-4 w-4" />
            )}
            EXPORTAR A EXCEL
          </button>
        </div>

        {(currentRoutine.warmupNotes.trim() ||
          currentRoutine.generalNotes.trim()) && (
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2 border-t border-neutral-100 pt-4">
            {currentRoutine.warmupNotes.trim() && (
              <div className="rounded-lg border border-cap-red-border bg-cap-red-soft p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-cap-red mb-1.5">
                  <Flame className="h-3.5 w-3.5" />
                  Entrada en calor
                </div>
                <p className="whitespace-pre-line text-sm text-cap-ink">
                  {currentRoutine.warmupNotes}
                </p>
              </div>
            )}
            {currentRoutine.generalNotes.trim() && (
              <div className="rounded-lg bg-neutral-50 border border-neutral-200 p-3.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-neutral-700 mb-1.5">
                  <Info className="h-3.5 w-3.5" />
                  Anotaciones generales
                </div>
                <p className="whitespace-pre-line text-sm text-neutral-700">
                  {currentRoutine.generalNotes}
                </p>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Day Tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {currentRoutine.days.map((day, index) => {
          const active = day.id === currentDay?.id;
          return (
            <button
              key={day.id}
              type="button"
              onClick={() => setSelectedDayId(day.id)}
              className={`min-h-[44px] shrink-0 rounded-lg px-4 py-2 text-sm font-bold transition-colors cursor-pointer ${
                active
                  ? "bg-cap-red text-white"
                  : "border border-neutral-200 bg-white text-cap-ink hover:bg-neutral-50"
              }`}
            >
              {day.name || `Día ${index + 1}`}
            </button>
          );
        })}
      </div>

      {/* Focused Exercise Cards */}
      {currentDay && (
        <div className="space-y-3">
          {currentDay.exercises.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">
              No hay ejercicios cargados para este día.
            </div>
          ) : (
            currentDay.exercises.map((ex, idx) => (
              <article
                key={ex.id}
                className="rounded-xl border border-neutral-200 bg-white p-4"
              >
                <div>
                  <h2 className="font-display text-base font-extrabold text-cap-ink">
                    <span className="text-cap-red mr-1.5 tabular-nums">
                      {idx + 1}.
                    </span>
                    {ex.exerciseNameSnapshot}
                  </h2>
                  {ex.objective && (
                    <p className="mt-0.5 text-xs font-medium text-neutral-600">
                      {ex.objective}
                    </p>
                  )}
                </div>

                <dl className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-2.5 py-2">
                    <dt className="text-[11px] font-semibold uppercase text-neutral-500">
                      Series
                    </dt>
                    <dd className="mt-0.5 text-base font-extrabold text-cap-ink tabular-nums">
                      {ex.sets || "—"}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-2.5 py-2">
                    <dt className="text-[11px] font-semibold uppercase text-neutral-500">
                      Reps
                    </dt>
                    <dd className="mt-0.5 text-base font-extrabold text-cap-ink tabular-nums">
                      {ex.reps || "—"}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-2.5 py-2">
                    <dt className="text-[11px] font-semibold uppercase text-neutral-500">
                      Descanso
                    </dt>
                    <dd className="mt-0.5 text-base font-extrabold text-cap-ink tabular-nums">
                      {ex.rest || "—"}
                    </dd>
                  </div>
                  <div className="rounded-lg bg-neutral-50 border border-neutral-100 px-2.5 py-2">
                    <dt className="text-[11px] font-semibold uppercase text-neutral-500">
                      Peso
                    </dt>
                    <dd className="mt-0.5 text-base font-extrabold text-cap-ink tabular-nums">
                      {ex.weight || "—"}
                    </dd>
                  </div>
                </dl>

                {(ex.notes || ex.specialInstructions) && (
                  <p className="mt-3 border-t border-neutral-100 pt-2.5 text-xs text-neutral-700 whitespace-pre-line">
                    {[ex.notes, ex.specialInstructions]
                      .filter(Boolean)
                      .join("\n")}
                  </p>
                )}
              </article>
            ))
          )}
        </div>
      )}
    </div>
  );
}
