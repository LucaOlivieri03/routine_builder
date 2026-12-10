import { Link } from "react-router-dom";
import { ArrowRight, ClipboardList, Dumbbell, Users } from "lucide-react";
import type { AppUser } from "@/lib/auth-client";

interface DashboardPageProps {
  user: AppUser;
}

export function DashboardPage({ user }: DashboardPageProps) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between border-b border-neutral-200 pb-5">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-cap-ink">
            Hola, {user.name}
          </h1>
          <p className="mt-1 text-sm text-neutral-600">
            Administrá la biblioteca del club, armá rutinas y asignalas a cada
            jugador.
          </p>
        </div>
        <Link
          to="/routines"
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-cap-red px-4 py-2.5 text-sm font-bold text-white hover:bg-cap-red-dark transition-colors self-stretch sm:self-auto"
        >
          Ir a rutinas
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <section
        aria-label="Accesos principales"
        className="divide-y divide-neutral-200 rounded-xl border border-neutral-200 bg-white"
      >
        <Link
          to="/routines"
          className="flex min-h-[72px] items-center justify-between gap-4 px-4 sm:px-5 py-4 hover:bg-cap-red-soft/50 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cap-red-soft text-cap-red">
              <ClipboardList className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-cap-ink">
                Rutinas de entrenamiento
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600">
                Crear, duplicar, asignar a jugadores y exportar a Excel (.xlsx).
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-neutral-400 shrink-0" />
        </Link>

        <Link
          to="/exercises"
          className="flex min-h-[72px] items-center justify-between gap-4 px-4 sm:px-5 py-4 hover:bg-cap-red-soft/50 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cap-red-soft text-cap-red">
              <Dumbbell className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-cap-ink">
                Biblioteca de ejercicios
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600">
                Catálogo independiente reutilizable por grupo muscular y
                categoría.
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-neutral-400 shrink-0" />
        </Link>

        <Link
          to="/users"
          className="flex min-h-[72px] items-center justify-between gap-4 px-4 sm:px-5 py-4 hover:bg-cap-red-soft/50 transition-colors"
        >
          <div className="flex items-center gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-cap-red-soft text-cap-red">
              <Users className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-cap-ink">
                Usuarios y roles
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600">
                Consultá jugadores registrados y designá otros coaches del
                staff.
              </p>
            </div>
          </div>
          <ArrowRight className="h-4 w-4 text-neutral-400 shrink-0" />
        </Link>
      </section>
    </div>
  );
}
