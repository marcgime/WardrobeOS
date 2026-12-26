import { describe, expect, it, vi } from "vitest";
import { StylistService, type StylistAdapter } from "@/features/stylist/services/stylistService";
import type { WardrobeItem } from "@/core/types/domain";

const itemA: WardrobeItem = {
  itemId: "item-a",
  ownerId: "uid-1",
  imageUrl: "/api/r2/object/item-a",
  imageKey: "uid-1/item-a.webp",
  status: "active",
  category: "top",
  subcategory: "camiseta",
  layer: "base",
  primaryColor: "blanco",
  secondaryColors: [],
  fit: "regular",
  material: "algodón",
  seasons: ["summer"],
  styleTags: ["casual"],
  pattern: "solid",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z"
};

describe("MOD-stylist: StylistService", () => {
  it("inyecta trends/current_season en modo trends y lo omite en free_combo", async () => {
    const requestGeneratedLooks = vi.fn().mockResolvedValue([
      {
        title: "Look 1",
        slots: { top: "item-a", footwear: "inventado" },
        rationale: "Equilibrio limpio."
      }
    ]);

    const adapter: StylistAdapter = {
      listActiveItems: vi.fn().mockResolvedValue([itemA]),
      getCurrentTrends: vi.fn().mockResolvedValue({
        seasonLabel: "Invierno 2026-2027",
        summaryPrompt: "Abrigos oversize y neutros.",
        updatedBy: "admin",
        updatedAt: "2026-12-26T00:00:00.000Z"
      }),
      requestGeneratedLooks,
      saveOutfitDoc: vi.fn().mockResolvedValue(undefined),
      listOutfits: vi.fn().mockResolvedValue([]),
      updateOutfitFavorite: vi.fn().mockResolvedValue(undefined),
      deleteOutfitDoc: vi.fn().mockResolvedValue(undefined)
    };

    const service = new StylistService(adapter);

    const trendsLooks = await service.generateLooks("item-a", "trends", [itemA]);
    expect(trendsLooks[0].slots.top).toBe("item-a");
    expect(trendsLooks[0].slots.footwear).toBeNull();
    expect(requestGeneratedLooks).toHaveBeenCalledWith(
      expect.objectContaining({
        mode: "trends",
        trendsSummary: "Abrigos oversize y neutros."
      })
    );

    requestGeneratedLooks.mockClear();
    await service.generateLooks("item-a", "free_combo", [itemA]);
    expect(adapter.getCurrentTrends).toHaveBeenCalledTimes(1);
    expect(requestGeneratedLooks).toHaveBeenCalledWith(
      expect.not.objectContaining({ trendsSummary: expect.anything() })
    );
  });

  it("elimina un look guardado delegando en deleteOutfitDoc", async () => {
    const deleteOutfitDoc = vi.fn().mockResolvedValue(undefined);
    const adapter: StylistAdapter = {
      listActiveItems: vi.fn().mockResolvedValue([itemA]),
      getCurrentTrends: vi.fn().mockResolvedValue(null),
      requestGeneratedLooks: vi.fn().mockResolvedValue([]),
      saveOutfitDoc: vi.fn().mockResolvedValue(undefined),
      listOutfits: vi.fn().mockResolvedValue([]),
      updateOutfitFavorite: vi.fn().mockResolvedValue(undefined),
      deleteOutfitDoc
    };

    const service = new StylistService(adapter);
    await service.deleteOutfit("outfit-42");

    expect(deleteOutfitDoc).toHaveBeenCalledTimes(1);
    expect(deleteOutfitDoc).toHaveBeenCalledWith("outfit-42");
  });
});
