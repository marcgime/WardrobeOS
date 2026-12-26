import { describe, expect, it, vi } from "vitest";
import {
  AdminUsersService,
  type AdminUsersAdapter
} from "@/features/admin/services/adminUsersService";
import type { UserProfile } from "@/core/types/domain";

const adminProfile: UserProfile = {
  uid: "uid-admin",
  email: "marcgime@gmail.com",
  displayName: "Marc",
  role: "admin",
  status: "approved",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z"
};

const normalUser: UserProfile = {
  uid: "uid-user",
  email: "amigo@gmail.com",
  displayName: "Amigo",
  role: "user",
  status: "approved",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z"
};

function makeAdapter(): AdminUsersAdapter {
  return {
    listUsers: vi.fn().mockResolvedValue([adminProfile, normalUser]),
    updateUserStatus: vi.fn().mockResolvedValue(undefined),
    listWhitelist: vi.fn().mockResolvedValue([]),
    putWhitelist: vi.fn().mockResolvedValue(undefined),
    deleteWhitelist: vi.fn().mockResolvedValue(undefined)
  };
}

describe("MOD-admin: AdminUsersService", () => {
  it("rechaza operaciones si el actor no es admin aprobado (BR-ADMIN-01)", async () => {
    const service = new AdminUsersService(makeAdapter());
    await expect(service.addWhitelistEmail(normalUser, "nuevo@gmail.com")).rejects.toThrow(
      /administradores/i
    );
  });

  it("normaliza y guarda correos en la lista blanca", async () => {
    const adapter = makeAdapter();
    const service = new AdminUsersService(adapter);

    const entry = await service.addWhitelistEmail(adminProfile, "  Invitado@Gmail.com ");
    expect(entry.email).toBe("invitado@gmail.com");
    expect(entry.addedBy).toBe("uid-admin");
    expect(adapter.putWhitelist).toHaveBeenCalledWith(entry);
  });

  it("impide al administrador revocar su propio acceso (BR-ADMIN-03)", async () => {
    const service = new AdminUsersService(makeAdapter());
    await expect(service.setUserStatus(adminProfile, "uid-admin", "rejected")).rejects.toThrow(
      /propio acceso/i
    );
  });

  it("impide al administrador eliminar su propia cuenta y permite eliminar a otros usuarios", async () => {
    const deleteUserCascade = vi.fn().mockResolvedValue(undefined);
    const sendPasswordReset = vi.fn().mockResolvedValue(undefined);
    const service = new AdminUsersService({
      ...makeAdapter(),
      deleteUserCascade,
      sendPasswordReset
    });

    await expect(service.deleteUserCompletely(adminProfile, "uid-admin")).rejects.toThrow(
      /propia cuenta/i
    );
    await service.deleteUserCompletely(adminProfile, "uid-user");
    expect(deleteUserCascade).toHaveBeenCalledWith("uid-user");

    await service.sendUserPasswordReset(adminProfile, "Amigo@Gmail.com");
    expect(sendPasswordReset).toHaveBeenCalledWith("amigo@gmail.com");
  });
});
