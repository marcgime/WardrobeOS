interface LoginPageProps {
  onSignIn: () => Promise<void>;
  errorMessage?: string | null;
  isSubmitting?: boolean;
}

export function LoginPage({ onSignIn, errorMessage, isSubmitting = false }: LoginPageProps) {
  return (
    <div className="min-h-dvh bg-surface-canvas flex items-center justify-center px-4">
      <div className="w-full max-w-sm rounded-lg border border-border-subtle bg-surface-elevated p-8 shadow-low space-y-6">
        <div className="space-y-2 text-center">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">WardrobeOS</h1>
          <p className="text-sm text-ink-secondary">
            Armario inteligente privado y estilista visual con IA. Acceso restringido por lista
            blanca.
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

        <button
          type="button"
          onClick={() => void onSignIn()}
          disabled={isSubmitting}
          className="w-full rounded-md bg-accent px-4 py-2.5 text-sm font-medium text-accent-onAccent hover:bg-accent-hover active:bg-accent-pressed disabled:opacity-50 transition-colors"
        >
          {isSubmitting ? "Iniciando sesión…" : "Continuar con Google"}
        </button>
      </div>
    </div>
  );
}
