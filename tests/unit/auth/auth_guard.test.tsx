import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { AuthGuard, type AuthViewState } from "@/features/auth/components/AuthGuard";
import type { UserProfile } from "@/core/types/domain";

function renderGuard(authState: AuthViewState, requireAdmin = false) {
  return render(
    <MemoryRouter initialEntries={["/protected"]}>
      <Routes>
        <Route path="/login" element={<div>LOGIN_VIEW</div>} />
        <Route path="/pending" element={<div>PENDING_VIEW</div>} />
        <Route path="/wardrobe" element={<div>WARDROBE_VIEW</div>} />
        <Route
          path="/protected"
          element={
            <AuthGuard authState={authState} requireAdmin={requireAdmin}>
              <div>PROTECTED_CONTENT</div>
            </AuthGuard>
          }
        />
      </Routes>
    </MemoryRouter>
  );
}

const baseProfile: UserProfile = {
  uid: "u-1",
  email: "user@example.com",
  displayName: "Usuario",
  role: "user",
  status: "pending",
  createdAt: "2026-12-26T10:00:00.000Z",
  updatedAt: "2026-12-26T10:00:00.000Z"
};

describe("MOD-auth: AuthGuard", () => {
  it("redirige a /login si el usuario no está autenticado", () => {
    renderGuard({ status: "unauthenticated" });
    expect(screen.getByText("LOGIN_VIEW")).toBeInTheDocument();
  });

  it("redirige a /pending si el usuario está en estado pending", () => {
    renderGuard({ status: "authenticated", profile: baseProfile });
    expect(screen.getByText("PENDING_VIEW")).toBeInTheDocument();
  });

  it("redirige a /wardrobe si un usuario aprobado sin rol admin intenta entrar a /admin", () => {
    renderGuard(
      { status: "authenticated", profile: { ...baseProfile, status: "approved", role: "user" } },
      true
    );
    expect(screen.getByText("WARDROBE_VIEW")).toBeInTheDocument();
  });

  it("permite acceso a contenido protegido a un admin aprobado", () => {
    renderGuard(
      { status: "authenticated", profile: { ...baseProfile, status: "approved", role: "admin" } },
      true
    );
    expect(screen.getByText("PROTECTED_CONTENT")).toBeInTheDocument();
  });
});
