import type { UserProfile } from "@/core/types/domain";

interface PendingAccessPageProps {
  profile: UserProfile;
  onSignOut: () => Promise<void>;
}

export function PendingAccessPage({ profile, onSignOut }: PendingAccessPageProps) {
  const isRejected = profile.status === "rejected";

  return (
    <div className="min-h-dvh bg-surface-canvas flex items-center justify-center px-4">
      <div className="w-full max-w-md rounded-lg border border-border-subtle bg-surface-elevated p-8 shadow-low space-y-6 text-center">
        <div className="space-y-2">
          <h1 className="text-xl font-semibold text-ink-primary">
            {isRejected ? "Acceso denegado" : "Solicitud pendiente de aprobación"}
          </h1>
          <p className="text-sm text-ink-secondary">
            {isRejected
              ? "Tu cuenta no tiene autorización para acceder a esta instancia privada de WardrobeOS."
              : "Tu cuenta se ha registrado en la lista blanca. El administrador debe aprobar tu acceso antes de poder usar el armario."}
          </p>
          <p className="text-xs text-ink-disabled pt-1">{profile.email}</p>
        </div>

        <button
          type="button"
          onClick={() => void onSignOut()}
          className="rounded-md border border-border-strong bg-surface-canvas px-4 py-2 text-sm font-medium text-ink-primary hover:bg-surface-inset transition-colors"
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  );
}
