import type { ReactNode } from "react";
import { Navigate } from "react-router-dom";
import type { UserProfile } from "@/core/types/domain";

export type AuthViewState =
  | { status: "loading" }
  | { status: "unauthenticated" }
  | { status: "authenticated"; profile: UserProfile };

export interface AuthGuardProps {
  authState: AuthViewState;
  requireAdmin?: boolean;
  children: ReactNode;
}

// @sdd CT-01
export function AuthGuard({ authState, requireAdmin = false, children }: AuthGuardProps) {
  if (authState.status === "loading") {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-dvh flex items-center justify-center bg-surface-canvas text-ink-secondary text-sm"
      >
        Comprobando sesión…
      </div>
    );
  }

  if (authState.status === "unauthenticated") {
    return <Navigate to="/login" replace />;
  }

  const { profile } = authState;

  // @sdd BR-AUTH-02
  if (profile.status !== "approved") {
    return <Navigate to="/pending" replace />;
  }

  // @sdd BR-AUTH-03
  if (requireAdmin && profile.role !== "admin") {
    return <Navigate to="/wardrobe" replace />;
  }

  return <>{children}</>;
}
