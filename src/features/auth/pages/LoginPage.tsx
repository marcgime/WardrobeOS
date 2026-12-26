import { useState, type FormEvent } from "react";

interface LoginPageProps {
  onSignInGoogle: () => Promise<void>;
  onSignInEmail: (email: string, password: string) => Promise<void>;
  onSignUpEmail: (email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  errorMessage?: string | null;
  infoMessage?: string | null;
  isSubmitting?: boolean;
}

export function LoginPage({
  onSignInGoogle,
  onSignInEmail,
  onSignUpEmail,
  onResetPassword,
  errorMessage,
  infoMessage,
  isSubmitting = false
}: LoginPageProps) {
  const [mode, setMode] = useState<"signin" | "signup">("signin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !password) return;
    if (mode === "signin") {
      await onSignInEmail(email, password);
    } else {
      await onSignUpEmail(email, password);
    }
  };

  return (
    <div className="min-h-dvh bg-surface-canvas flex items-center justify-center px-4 py-8">
      <div className="w-full max-w-sm rounded-lg border border-border-subtle bg-surface-elevated p-8 shadow-low space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">WardrobeOS</h1>
          <p className="text-sm text-ink-secondary">
            Armario inteligente privado. Acceso mediante Firebase Auth y lista blanca.
          </p>
        </div>

        {errorMessage ? (
          <div
            role="alert"
            className="rounded-md border border-status-error bg-surface-base px-3 py-2 text-xs text-status-error"
          >
            {errorMessage}
          </div>
        ) : null}

        {infoMessage ? (
          <div
            role="status"
            className="rounded-md border border-status-success bg-surface-base px-3 py-2 text-xs text-status-success"
          >
            {infoMessage}
          </div>
        ) : null}

        <button
          type="button"
          onClick={() => void onSignInGoogle()}
          disabled={isSubmitting}
          className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-onAccent hover:bg-accent-hover active:bg-accent-pressed disabled:opacity-50 transition-colors"
        >
          {isSubmitting ? "Iniciando sesión…" : "Continuar con Google"}
        </button>

        <div className="relative flex items-center justify-center">
          <div className="border-t border-border-subtle w-full" />
          <span className="bg-surface-elevated px-3 text-xs text-ink-disabled">o con email</span>
          <div className="border-t border-border-subtle w-full" />
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="auth-email" className="block text-xs font-medium text-ink-secondary">
              Correo electrónico
            </label>
            <input
              id="auth-email"
              type="email"
              required
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@email.com"
              className="w-full rounded-md border border-border-subtle bg-surface-canvas px-3 py-2 text-sm text-ink-primary placeholder:text-ink-disabled"
            />
          </div>

          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                htmlFor="auth-password"
                className="block text-xs font-medium text-ink-secondary"
              >
                Contraseña
              </label>
              {mode === "signin" ? (
                <button
                  type="button"
                  disabled={isSubmitting}
                  onClick={() => void onResetPassword(email)}
                  className="text-xs text-ink-secondary underline hover:text-ink-primary disabled:opacity-50"
                >
                  ¿Has olvidado tu contraseña?
                </button>
              ) : null}
            </div>
            <input
              id="auth-password"
              type="password"
              required
              minLength={6}
              autoComplete={mode === "signin" ? "current-password" : "new-password"}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              className="w-full rounded-md border border-border-subtle bg-surface-canvas px-3 py-2 text-sm text-ink-primary placeholder:text-ink-disabled"
            />
          </div>

          <button
            type="submit"
            disabled={isSubmitting}
            className="w-full rounded-md border border-border-strong bg-surface-canvas px-4 py-2 text-sm font-medium text-ink-primary hover:bg-surface-inset disabled:opacity-50 transition-colors"
          >
            {mode === "signin" ? "Entrar con email y contraseña" : "Crear cuenta con email"}
          </button>
        </form>

        <div className="text-center">
          <button
            type="button"
            onClick={() => setMode((prev) => (prev === "signin" ? "signup" : "signin"))}
            className="text-xs text-ink-secondary underline hover:text-ink-primary"
          >
            {mode === "signin"
              ? "¿No tienes cuenta? Regístrate con tu email"
              : "¿Ya tienes cuenta? Inicia sesión"}
          </button>
        </div>
      </div>
    </div>
  );
}
