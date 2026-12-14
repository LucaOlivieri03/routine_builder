import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { parseSessionUser } from "@routine-builder/shared";
import { authClient } from "@/lib/auth-client";
import { AppShell } from "@/components/AppShell";
import {
  createOfflineSessionStore,
  resolveSessionWithOfflineFallback,
  type CachedOfflineSession,
} from "@/modules/athlete-offline/athleteOfflineModule";
import { AthleteRoutinesPage } from "@/pages/AthleteRoutinesPage";
import { AuthPage } from "@/pages/AuthPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { ExercisesPage } from "@/pages/ExercisesPage";
import { RoutineEditorPage } from "@/pages/RoutineEditorPage";
import { RoutinesPage } from "@/pages/RoutinesPage";
import { UsersPage } from "@/pages/UsersPage";

function ProtectedRoutes() {
  const offlineSessionStore = useMemo(() => createOfflineSessionStore(), []);
  const { data: session, isPending, error, refetch } = authClient.useSession();
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator === "undefined" ? true : navigator.onLine
  );
  const [cachedSession, setCachedSession] =
    useState<CachedOfflineSession | null>(() => offlineSessionStore.load());

  useEffect(() => {
    function handleOnline() {
      setIsOnline(true);
      void refetch();
    }
    function handleOffline() {
      setIsOnline(false);
    }
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [refetch]);

  const rawUser = session?.user as
    | { id?: unknown; name?: unknown; email?: unknown; role?: unknown }
    | undefined;
  const rawUserId = rawUser?.id;
  const rawUserName = rawUser?.name;
  const rawUserEmail = rawUser?.email;
  const rawUserRole = rawUser?.role;

  const liveUser = useMemo(
    () =>
      parseSessionUser(
        rawUserId !== undefined
          ? {
              id: rawUserId,
              name: rawUserName,
              email: rawUserEmail,
              role: rawUserRole,
            }
          : undefined
      ),
    [rawUserId, rawUserName, rawUserEmail, rawUserRole]
  );

  const resolved = resolveSessionWithOfflineFallback({
    sessionUser: liveUser,
    error,
    isOnline,
    cachedSession,
  });

  useEffect(() => {
    if (isPending) return;
    if (liveUser) {
      const saved = offlineSessionStore.save(liveUser);
      setCachedSession((prev) =>
        prev &&
        prev.user.id === saved.user.id &&
        prev.user.name === saved.user.name &&
        prev.user.email === saved.user.email &&
        prev.user.role === saved.user.role
          ? prev
          : saved
      );
    } else if (resolved.shouldClearCache) {
      offlineSessionStore.clear();
      setCachedSession((prev) => (prev === null ? prev : null));
    }
  }, [isPending, liveUser, resolved.shouldClearCache, offlineSessionStore]);

  // If offline at startup with a cached athlete session, avoid blocking on a hanging network check.
  const canBypassPendingOffline =
    isPending && !isOnline && cachedSession?.user.role === "athlete";

  if (isPending && !canBypassPendingOffline) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-neutral-600">
        <Loader2 className="h-5 w-5 animate-spin text-cap-red" />
        Cargando sesión...
      </div>
    );
  }

  const user = canBypassPendingOffline
    ? (cachedSession?.user ?? null)
    : resolved.user;

  if (!user) {
    return <Navigate to="/auth" replace />;
  }
  const isCoach = user.role === "coach";

  return (
    <AppShell user={user}>
      <Routes>
        {isCoach ? (
          <>
            <Route path="/" element={<DashboardPage user={user} />} />
            <Route path="/exercises" element={<ExercisesPage />} />
            <Route path="/routines" element={<RoutinesPage />} />
            <Route path="/routines/:id" element={<RoutineEditorPage />} />
            <Route path="/users" element={<UsersPage currentUser={user} />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </>
        ) : (
          <>
            <Route
              path="/my-routines"
              element={<AthleteRoutinesPage userId={user.id} />}
            />
            <Route path="*" element={<Navigate to="/my-routines" replace />} />
          </>
        )}
      </Routes>
    </AppShell>
  );
}

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/auth" element={<AuthPage />} />
        <Route path="/*" element={<ProtectedRoutes />} />
      </Routes>
    </BrowserRouter>
  );
}
