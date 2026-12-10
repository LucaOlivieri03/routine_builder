import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { authClient, type AppUser } from "@/lib/auth-client";
import { AppShell } from "@/components/AppShell";
import { AthleteRoutinesPage } from "@/pages/AthleteRoutinesPage";
import { AuthPage } from "@/pages/AuthPage";
import { DashboardPage } from "@/pages/DashboardPage";
import { ExercisesPage } from "@/pages/ExercisesPage";
import { RoutineEditorPage } from "@/pages/RoutineEditorPage";
import { RoutinesPage } from "@/pages/RoutinesPage";
import { UsersPage } from "@/pages/UsersPage";

function ProtectedRoutes() {
  const { data: session, isPending } = authClient.useSession();

  if (isPending) {
    return (
      <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-neutral-600">
        <Loader2 className="h-5 w-5 animate-spin text-cap-red" />
        Cargando sesión...
      </div>
    );
  }

  if (!session?.user) {
    return <Navigate to="/auth" replace />;
  }

  const rawUser = session.user as Record<string, unknown>;
  const user: AppUser = {
    id: String(rawUser.id),
    name: String(rawUser.name),
    email: String(rawUser.email),
    role: rawUser.role === "coach" ? "coach" : "athlete",
  };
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
            <Route path="/my-routines" element={<AthleteRoutinesPage />} />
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
