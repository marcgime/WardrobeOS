import { describe, expect, it, vi } from "vitest";
import type { Auth } from "firebase/auth";
import {
  AuthService,
  buildInitialUserProfile,
  type UserProfileRepository
} from "@/features/auth/services/authService";
import type { UserProfile } from "@/core/types/domain";

describe("MOD-auth: AuthService", () => {
  it("crea perfil inicial siempre con role=user y status=pending", () => {
    const profile = buildInitialUserProfile(
      { uid: "u-1", email: "amigo@example.com", displayName: "Amigo" },
      "2026-12-26T10:00:00.000Z"
    );

    expect(profile.role).toBe("user");
    expect(profile.status).toBe("pending");
    expect(profile.uid).toBe("u-1");
  });

  it("registra un usuario nuevo en Firestore si no existe previamente", async () => {
    const repo: UserProfileRepository = {
      getByUid: vi.fn().mockResolvedValue(null),
      createInitial: vi.fn().mockResolvedValue(undefined)
    };
    const service = new AuthService({} as Auth, repo);

    const profile = await service.ensureUserProfile({
      uid: "u-new",
      email: "nuevo@example.com",
      displayName: "Nuevo"
    });

    expect(repo.createInitial).toHaveBeenCalledTimes(1);
    expect(profile.status).toBe("pending");
    expect(profile.role).toBe("user");
  });

  it("devuelve el perfil existente sin sobrescribirlo", async () => {
    const existing: UserProfile = {
      uid: "u-admin",
      email: "admin@example.com",
      displayName: "Admin",
      role: "admin",
      status: "approved",
      createdAt: "2026-12-01T00:00:00.000Z",
      updatedAt: "2026-12-01T00:00:00.000Z"
    };
    const repo: UserProfileRepository = {
      getByUid: vi.fn().mockResolvedValue(existing),
      createInitial: vi.fn()
    };
    const service = new AuthService({} as Auth, repo);

    const result = await service.ensureUserProfile({
      uid: "u-admin",
      email: "admin@example.com",
      displayName: "Admin"
    });

    expect(result).toEqual(existing);
    expect(repo.createInitial).not.toHaveBeenCalled();
  });
});
