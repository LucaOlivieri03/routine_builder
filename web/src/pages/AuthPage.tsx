import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export function AuthPage() {
  const [mode, setMode] = useState<"login" | "register">("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const navigate = useNavigate();

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      if (mode === "register") {
        const result = await authClient.signUp.email({
          name: name.trim(),
          email: email.trim(),
          password,
        });
        if (result.error) {
          setError(
            result.error.message ?? "No se pudo crear la cuenta. Revisá los datos."
          );
          return;
        }
      } else {
        const result = await authClient.signIn.email({
          email: email.trim(),
          password,
        });
        if (result.error) {
          setError(result.error.message ?? "Email o contraseña incorrectos.");
          return;
        }
      }

      navigate("/", { replace: true });
    } catch {
      setError("Error de conexión con el servidor. Intentá nuevamente.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#f7f7f8] flex flex-col">
      <div className="bg-cap-red py-3 text-center text-white">
        <p className="font-display text-xs sm:text-sm font-extrabold uppercase tracking-wider">
          Club Atlético Provincial · Rugby
        </p>
      </div>

      <div className="flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-md rounded-2xl border border-neutral-200 bg-white p-6 sm:p-8 shadow-sm">
          <div className="flex flex-col items-center text-center mb-6">
            <img
              src="/cap-logo.svg"
              alt="Escudo Club Atlético Provincial"
              className="h-20 w-20 mb-3"
            />
            <h1 className="font-display text-2xl font-extrabold text-cap-ink">
              Rutinas Rugby Provin
            </h1>
            <p className="mt-1 text-sm text-neutral-600">
              Entrenamientos de gimnasio del plantel
            </p>
          </div>

          <div className="grid grid-cols-2 rounded-xl bg-neutral-100 p-1 mb-6">
            <button
              type="button"
              onClick={() => {
                setMode("login");
                setError(null);
              }}
              className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                mode === "login"
                  ? "bg-white text-cap-ink shadow-xs"
                  : "text-neutral-600 hover:text-cap-ink"
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("register");
                setError(null);
              }}
              className={`min-h-[40px] rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                mode === "register"
                  ? "bg-white text-cap-ink shadow-xs"
                  : "text-neutral-600 hover:text-cap-ink"
              }`}
            >
              Crear cuenta
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === "register" && (
              <div>
                <label
                  htmlFor="name"
                  className="block text-sm font-medium text-neutral-800 mb-1"
                >
                  Nombre y apellido
                </label>
                <input
                  id="name"
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Juan Pérez"
                  className="min-h-[44px] w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-cap-ink placeholder:text-neutral-400 focus:border-cap-red focus:outline-none"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="email"
                className="block text-sm font-medium text-neutral-800 mb-1"
              >
                Correo electrónico
              </label>
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="jugador@club.com"
                className="min-h-[44px] w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-cap-ink placeholder:text-neutral-400 focus:border-cap-red focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="password"
                className="block text-sm font-medium text-neutral-800 mb-1"
              >
                Contraseña
              </label>
              <input
                id="password"
                type="password"
                required
                minLength={6}
                autoComplete={
                  mode === "login" ? "current-password" : "new-password"
                }
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="min-h-[44px] w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-sm text-cap-ink placeholder:text-neutral-400 focus:border-cap-red focus:outline-none"
              />
            </div>

            {error && (
              <div
                role="alert"
                className="rounded-lg border border-cap-red-border bg-cap-red-soft px-3 py-2.5 text-sm text-cap-red-dark"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg bg-cap-red px-4 py-2.5 text-sm font-bold text-white hover:bg-cap-red-dark disabled:opacity-60 transition-colors cursor-pointer"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {mode === "login" ? "Ingresar" : "Registrarme"}
            </button>
          </form>

          {mode === "register" && (
            <p className="mt-4 text-xs text-neutral-500 text-center">
              La primera cuenta registrada obtiene rol de entrenador (coach).
              Las siguientes ingresan como deportista y pueden ser promovidas
              por un coach.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
