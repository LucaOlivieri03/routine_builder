import type { ReactNode } from "react";
import { NavLink, useNavigate } from "react-router-dom";
import {
  ClipboardList,
  Dumbbell,
  LayoutDashboard,
  LogOut,
  Users,
} from "lucide-react";
import { authClient, type AppUser } from "@/lib/auth-client";
import { cn } from "@/lib/cn";
import { createOfflineSessionStore } from "@/modules/athlete-offline/athleteOfflineModule";

interface AppShellProps {
  user: AppUser;
  children: ReactNode;
}

export function AppShell({ user, children }: AppShellProps) {
  const navigate = useNavigate();
  const isCoach = user.role === "coach";

  const navItems = isCoach
    ? [
        { to: "/", label: "Inicio", icon: LayoutDashboard, end: true },
        { to: "/routines", label: "Rutinas", icon: ClipboardList, end: false },
        { to: "/exercises", label: "Biblioteca", icon: Dumbbell, end: false },
        { to: "/users", label: "Usuarios", icon: Users, end: false },
      ]
    : [
        {
          to: "/my-routines",
          label: "Mis rutinas",
          icon: ClipboardList,
          end: false,
        },
      ];

  async function handleLogout() {
    createOfflineSessionStore().clear();
    try {
      await authClient.signOut();
    } catch {
      // Even if offline, local session cache is cleared and user leaves protected routes
    }
    navigate("/auth", { replace: true });
  }

  return (
    <div className="min-h-screen bg-[#f7f7f8] text-cap-ink flex flex-col">
      {/* CAP Institutional Header (Red Top Bar + Clean White Nav Sub-bar on Desktop) */}
      <header className="sticky top-0 z-30 shadow-xs">
        <div className="bg-cap-red text-white">
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
            <div className="flex items-center gap-3 min-w-0">
              <img
                src="/cap-logo.svg"
                alt="Escudo Club Atlético Provincial"
                className="h-10 w-10 shrink-0 rounded-full bg-white p-0.5 shadow-xs"
              />
              <div className="min-w-0">
                <p className="font-display text-sm sm:text-base font-extrabold uppercase tracking-wide leading-tight truncate">
                  Club Atlético Provincial
                </p>
                <p className="text-[11px] font-medium text-white/90 truncate">
                  Rutinas Rugby Provin · {isCoach ? "Coach" : "Deportista"}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <span className="hidden sm:inline text-xs font-medium text-white/95 max-w-[160px] truncate">
                {user.name}
              </span>
              <button
                type="button"
                onClick={handleLogout}
                aria-label="Cerrar sesión"
                title="Cerrar sesión"
                className="inline-flex min-h-[40px] min-w-[40px] items-center justify-center gap-1.5 rounded-lg bg-white/15 px-2.5 text-xs font-semibold text-white hover:bg-white/25 transition-colors cursor-pointer"
              >
                <LogOut className="h-4 w-4" />
                <span className="hidden sm:inline">Salir</span>
              </button>
            </div>
          </div>
        </div>

        {/* Desktop White Secondary Nav Bar (matching official CAP site structure) */}
        <nav
          aria-label="Navegación principal"
          className="hidden md:block border-b border-neutral-200 bg-white"
        >
          <div className="mx-auto flex max-w-6xl items-center gap-1 px-6">
            {navItems.map((item) => {
              const Icon = item.icon;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  className={({ isActive }) =>
                    cn(
                      "inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-semibold transition-colors",
                      isActive
                        ? "border-cap-red text-cap-red"
                        : "border-transparent text-cap-ink hover:text-cap-red"
                    )
                  }
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                </NavLink>
              );
            })}
          </div>
        </nav>
      </header>

      {/* Main Content (bottom padding on mobile for fixed thumb nav) */}
      <main className="flex-1 pb-24 md:pb-10">
        <div className="mx-auto max-w-6xl px-4 py-5 sm:px-6 lg:px-8">
          {children}
        </div>
      </main>

      {/* Mobile-First Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Navegación móvil"
        className="fixed bottom-0 left-0 right-0 z-30 border-t border-neutral-200 bg-white/95 backdrop-blur-xs md:hidden"
      >
        <div
          className={cn(
            "grid h-16 max-w-lg mx-auto",
            navItems.length === 4 ? "grid-cols-4" : "grid-cols-1"
          )}
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) =>
                  cn(
                    "flex flex-col items-center justify-center gap-1 text-[11px] font-semibold transition-colors",
                    isActive
                      ? "text-cap-red"
                      : "text-neutral-600 hover:text-cap-ink"
                  )
                }
              >
                <Icon className="h-5 w-5" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
