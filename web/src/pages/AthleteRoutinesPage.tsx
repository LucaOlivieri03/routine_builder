import { useEffect, useMemo, useState } from "react";
import {
  EXERCISE_GROUP_LABELS,
  groupDayExercises,
} from "@routine-builder/shared";
import {
  CheckCircle2,
  Circle,
  FileSpreadsheet,
  Flame,
  Info,
  Loader2,
  RotateCcw,
  WifiOff,
} from "lucide-react";
import { createAthleteOfflineModule } from "@/modules/athlete-offline/athleteOfflineModule";
import { exportRoutineToExcel } from "@/modules/excel-export";
import {
  fetchAssignedRoutines,
  type FullRoutine,
} from "@/modules/routines/types";

interface AthleteRoutinesPageProps {
  userId: string;
}

export function AthleteRoutinesPage({ userId }: AthleteRoutinesPageProps) {
  const offline = useMemo(() => createAthleteOfflineModule(userId), [userId]);

  const [routines, setRoutines] = useState<FullRoutine[]>([]);
  const [selectedRoutineId, setSelectedRoutineId] = useState<string | null>(
    null
  );
  const [selectedDayId, setSelectedDayId] = useState<string | null>(null);
  const [completedIds, setCompletedIds] = useState<Set<string>>(new Set());
  const [offlineMode, setOfflineMode] = useState(false);
  const [cachedAt, setCachedAt] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;
    const cached = offline.loadCachedRoutines();
    if (cached) {
      setRoutines(cached.routines);
      setCachedAt(cached.savedAt);
      setSelectedRoutineId(cached.routines[0]?.id ?? null);
      setSelectedDayId(cached.routines[0]?.days[0]?.id ?? null);
      setLoading(false);
    }

    function syncFromServer() {
      fetchAssignedRoutines()
        .then((list) => {
          if (!active) return;
          setRoutines(list);
          setOfflineMode(false);
          setError(null);
          const saved = offline.saveCachedRoutines(list);
          setCachedAt(saved.savedAt);
          if (list.length > 0) {
            setSelectedRoutineId((prev) =>
              prev && list.some((r) => r.id === prev) ? prev : list[0].id
            );
            setSelectedDayId((prev) => {
              if (
                prev &&
                list.some((r) => r.days.some((d) => d.id === prev))
              ) {
                return prev;
              }
              return list[0].days[0]?.id ?? null;
            });
          }
        })
        .catch((err) => {
          if (!active) return;
          if (offline.loadCachedRoutines()) {
            setOfflineMode(true);
          } else {
            setError(
              err instanceof Error
                ? err.message
                : "No se pudieron cargar tus rutinas."
            );
          }
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    }

    syncFromServer();

    const handleOnline = () => syncFromServer();
    window.addEventListener("online", handleOnline);
    return () => {
      active = false;
      window.removeEventListener("online", handleOnline);
    };
  }, [offline]);

  const currentRoutine =
    routines.find((r) => r.id === selectedRoutineId) ?? routines[0] ?? null;

  const currentDay =
    currentRoutine?.days.find((d) => d.id === selectedDayId) ??
    currentRoutine?.days[0] ??
    null;

  useEffect(() => {
    if (!currentRoutine || !currentDay) {
      setCompletedIds(new Set());
      return;
    }
    setCompletedIds(
      offline.getCompletedExerciseIds(currentRoutine.id, currentDay.id)
    );
  }, [offline, currentRoutine, currentDay]);

  function handleToggleCompleted(exerciseId: string) {
    if (!currentRoutine || !currentDay) return;
    setCompletedIds(
      offline.toggleExerciseCompleted(
        currentRoutine.id,
        currentDay.id,
        exerciseId
      )
    );
  }

  function handleResetDay() {
    if (!currentRoutine || !currentDay) return;
    setCompletedIds(offline.resetDayProgress(currentRoutine.id, currentDay.id));
  }

  async function handleExport() {
    if (!currentRoutine) return;
    setExporting(true);
    try {
      await exportRoutineToExcel(currentRoutine);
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

  const totalExercises = currentDay?.exercises.length ?? 0;
  const completedCount =
    currentDay?.exercises.filter((ex) => completedIds.has(ex.id)).length ?? 0;

  return (
    <div className="space-y-4">
      {offlineMode && (
        <div
          role="status"
          className="flex items-center gap-2.5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-900"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-amber-700" />
          <span>
            Modo sin conexión · Mostrando rutina guardada localmente
            {cachedAt
              ? ` (${new Date(cachedAt).toLocaleString("es-AR", {
                  day: "2-digit",
                  month: "2-digit",
                  hour: "2-digit",
                  minute: "2-digit",
                })})`
              : ""}
            .
          </span>
        </div>
      )}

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

      {/* Day Progress Bar */}
      {currentDay && totalExercises > 0 && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-neutral-200 bg-white px-4 py-3">
          <div className="text-xs font-semibold text-neutral-700">
            Progreso del día:{" "}
            <span className="font-extrabold text-cap-ink tabular-nums">
              {completedCount} / {totalExercises}
            </span>{" "}
            ejercicios
          </div>
          {completedCount > 0 && (
            <button
              type="button"
              onClick={handleResetDay}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-neutral-200 px-3 text-xs font-semibold text-neutral-600 hover:bg-neutral-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reiniciar día
            </button>
          )}
        </div>
      )}

      {/* Focused Exercise Cards */}
      {currentDay && (
        <div className="space-y-3">
          {currentDay.exercises.length === 0 ? (
            <div className="rounded-xl border border-neutral-200 bg-white p-6 text-center text-sm text-neutral-500">
              No hay ejercicios cargados para este día.
            </div>
          ) : (
            (() => {
              let runningIndex = 0;
              return groupDayExercises(currentDay.exercises).map(
                (section, sectionIdx) => (
                  <section
                    key={`block-${sectionIdx}-${section.blockLabel}`}
                    className="space-y-3"
                  >
                    {section.blockLabel && (
                      <div className="rounded-lg border border-cap-red/25 bg-cap-red-soft/70 px-3.5 py-2">
                        <h3 className="font-display text-xs font-extrabold uppercase tracking-wider text-cap-red">
                          {section.blockLabel}
                        </h3>
                      </div>
                    )}

                    {section.groups.map((cluster, clusterIdx) => {
                      const isGrouped = Boolean(cluster.groupType);
                      const groupLabel = cluster.groupType
                        ? EXERCISE_GROUP_LABELS[cluster.groupType]
                        : "";

                      const cards = cluster.items.map((ex) => {
                        runningIndex += 1;
                        const exerciseNumber = runningIndex;
                        const isDone = completedIds.has(ex.id);
                        return (
                          <article
                            key={ex.id}
                            className={`rounded-xl border p-4 transition-colors ${
                              isDone
                                ? "border-emerald-300 bg-emerald-50/40"
                                : "border-neutral-200 bg-white"
                            }`}
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <h2
                                  className={`font-display text-base font-extrabold ${
                                    isDone
                                      ? "text-emerald-900 line-through decoration-emerald-500/70"
                                      : "text-cap-ink"
                                  }`}
                                >
                                  <span className="text-cap-red mr-1.5 tabular-nums">
                                    {exerciseNumber}.
                                  </span>
                                  {ex.exerciseNameSnapshot}
                                </h2>
                                {ex.objective && (
                                  <p className="mt-0.5 text-xs font-medium text-neutral-600">
                                    {ex.objective}
                                  </p>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => handleToggleCompleted(ex.id)}
                                aria-pressed={isDone}
                                aria-label={
                                  isDone
                                    ? `Desmarcar ${ex.exerciseNameSnapshot}`
                                    : `Marcar ${ex.exerciseNameSnapshot} como hecho`
                                }
                                className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer ${
                                  isDone
                                    ? "bg-emerald-600 text-white hover:bg-emerald-700"
                                    : "border border-neutral-300 bg-white text-neutral-700 hover:bg-neutral-50"
                                }`}
                              >
                                {isDone ? (
                                  <CheckCircle2 className="h-4 w-4" />
                                ) : (
                                  <Circle className="h-4 w-4 text-neutral-400" />
                                )}
                                {isDone ? "Hecho" : "Marcar"}
                              </button>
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
                        );
                      });

                      if (!isGrouped) {
                        return (
                          <div
                            key={`cluster-${clusterIdx}`}
                            className="space-y-3"
                          >
                            {cards}
                          </div>
                        );
                      }

                      return (
                        <div
                          key={`cluster-${clusterIdx}-${cluster.groupId}`}
                          className="rounded-2xl border border-cap-red/30 bg-cap-red-soft/20 p-2.5 sm:p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2 px-1">
                            <span className="inline-flex items-center rounded-full bg-cap-red px-2.5 py-0.5 text-[11px] font-extrabold uppercase tracking-wide text-white">
                              {groupLabel}
                            </span>
                            {cluster.items.length > 1 && (
                              <span className="text-[11px] font-semibold text-neutral-600">
                                {cluster.items.length} ejercicios agrupados
                              </span>
                            )}
                          </div>
                          {cards}
                        </div>
                      );
                    })}
                  </section>
                )
              );
            })()
          )}
        </div>
      )}
    </div>
  );
}
