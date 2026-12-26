import { describe, expect, it, vi } from "vitest";
import type { Auth } from "firebase/auth";
import {
  AuthService,
  BOOTSTRAP_ADMIN_EMAIL,
  buildInitialUserProfile,
  type UserProfileRepository
} from "@/features/auth/services/authService";
import type { UserProfile } from "@/core/types/domain";

describe("MOD-auth: AuthService (auto-admin y lista blanca de emails)", () => {
  it("crea perfil inicial por defecto con role=user y status=pending", () => {
    const profile = buildInitialUserProfile(
      { uid: "u-1", email: "amigo@example.com", displayName: "Amigo" },
      "2026-12-26T10:00:00.000Z"
    );

    expect(profile.role).toBe("user");
    expect(profile.status).toBe("pending");
    expect(profile.uid).toBe("u-1");
  });

  it("crea automáticamente al administrador raíz (marcgime@gmail.com) como admin aprobado", async () => {
    const repo: UserProfileRepository = {
      getByUid: vi.fn().mockResolvedValue(null),
      createInitial: vi.fn().mockResolvedValue(undefined),
      isEmailWhitelisted: vi.fn().mockResolvedValue(false)
    };
    const service = new AuthService({} as Auth, repo);

    const profile = await service.ensureUserProfile({
      uid: "u-marc",
      email: BOOTSTRAP_ADMIN_EMAIL.toUpperCase(),
      displayName: "Marc"
    });

    expect(profile.role).toBe("admin");
    expect(profile.status).toBe("approved");
    expect(repo.createInitial).toHaveBeenCalledWith(
      expect.objectContaining({ role: "admin", status: "approved", email: BOOTSTRAP_ADMIN_EMAIL })
    );
  });

  it("promociona automáticamente a admin aprobado si marcgime@gmail.com existía como pending", async () => {
    const existingPending: UserProfile = {
      uid: "u-marc",
      email: BOOTSTRAP_ADMIN_EMAIL,
      displayName: "Marc",
      role: "user",
      status: "pending",
      createdAt: "2026-12-26T00:00:00.000Z",
      updatedAt: "2026-12-26T00:00:00.000Z"
    };
    const repo: UserProfileRepository = {
      getByUid: vi.fn().mockResolvedValue(existingPending),
      createInitial: vi.fn(),
      updateProfile: vi.fn().mockResolvedValue(undefined)
    };
    const service = new AuthService({} as Auth, repo);

    const result = await service.ensureUserProfile({
      uid: "u-marc",
      email: BOOTSTRAP_ADMIN_EMAIL,
      displayName: "Marc"
    });

    expect(result.role).toBe("admin");
    expect(result.status).toBe("approved");
    expect(repo.updateProfile).toHaveBeenCalledTimes(1);
  });

  it("aprueba automáticamente a un usuario cuyo email está en la lista blanca", async () => {
    const repo: UserProfileRepository = {
      getByUid: vi.fn().mockResolvedValue(null),
      createInitial: vi.fn().mockResolvedValue(undefined),
      isEmailWhitelisted: vi.fn().mockResolvedValue(true)
    };
    const service = new AuthService({} as Auth, repo);

    const profile = await service.ensureUserProfile({
      uid: "u-invitado",
      email: "Invitado@Gmail.com",
      displayName: "Invitado"
    });

    expect(profile.role).toBe("user");
    expect(profile.status).toBe("approved");
    expect(repo.isEmailWhitelisted).toHaveBeenCalledWith("invitado@gmail.com");
  });

  it("deja en pending a un usuario fuera de la lista blanca", async () => {
    const repo: UserProfileRepository = {
      getByUid: vi.fn().mockResolvedValue(null),
      createInitial: vi.fn().mockResolvedValue(undefined),
      isEmailWhitelisted: vi.fn().mockResolvedValue(false)
    };
    const service = new AuthService({} as Auth, repo);

    const profile = await service.ensureUserProfile({
      uid: "u-nuevo",
      email: "desconocido@example.com",
      displayName: "Nuevo"
    });

    expect(profile.status).toBe("pending");
    expect(profile.role).toBe("user");
  });

  it("valida el formato de correo antes de enviar recuperación de contraseña", async () => {
    const repo: UserProfileRepository = {
      getByUid: vi.fn().mockResolvedValue(null),
      createInitial: vi.fn()
    };
    const service = new AuthService({} as Auth, repo);
    await expect(service.sendPasswordReset("")).rejects.toThrow(/correo electrónico/i);
  });

  it("exige contraseña mínima de 6 caracteres y sesión activa en setOrUpdatePassword", async () => {
    const repo: UserProfileRepository = {
      getByUid: vi.fn().mockResolvedValue(null),
      createInitial: vi.fn()
    };
    const service = new AuthService({ currentUser: null } as unknown as Auth, repo);
    await expect(service.setOrUpdatePassword("123")).rejects.toThrow(/6 caracteres/i);
    await expect(service.setOrUpdatePassword("123456")).rejects.toThrow(/sesión activa/i);
  });
});
