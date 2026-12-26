import { describe, expect, it, vi } from "vitest";
import {
  AdminTrendsService,
  MAX_TRENDS_WORDS,
  clampTrendsWords,
  type AdminTrendsAdapter
} from "@/features/admin/services/adminTrendsService";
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

const userProfile: UserProfile = {
  ...adminProfile,
  uid: "uid-user",
  email: "amigo@gmail.com",
  role: "user"
};

describe("MOD-admin: AdminTrendsService (BR-ADMIN-02)", () => {
  it("recorta summaryPrompt a un máximo estricto de 400 palabras", () => {
    const words500 = Array.from({ length: 500 }, (_, i) => `w${i}`).join(" ");
    const clamped = clampTrendsWords(words500);
    expect(clamped.split(" ")).toHaveLength(MAX_TRENDS_WORDS);
  });

  it("bloquea a usuarios no-admin y guarda tendencias en modo manual y auto", async () => {
    const adapter: AdminTrendsAdapter = {
      getCurrentTrends: vi.fn().mockResolvedValue(null),
      saveTrends: vi.fn().mockResolvedValue(undefined),
      requestAiTrends: vi.fn().mockResolvedValue({
        seasonLabel: "Invierno 2026-2027",
        summaryPrompt: "Tonos tierra y lana.",
        updatedBy: "uid-admin",
        updatedAt: "2026-12-26T00:00:00.000Z"
      })
    };

    const service = new AdminTrendsService(adapter);

    await expect(
      service.refreshTrends(userProfile, { mode: "manual", summaryPrompt: "Test" })
    ).rejects.toThrow(/administrador/i);

    const saved = await service.refreshTrends(adminProfile, {
      mode: "auto",
      seasonLabel: "Invierno 2026-2027"
    });
    expect(saved.summaryPrompt).toBe("Tonos tierra y lana.");
    expect(adapter.saveTrends).toHaveBeenCalledTimes(1);
  });
});
