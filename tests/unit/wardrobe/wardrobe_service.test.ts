import { describe, expect, it, vi } from "vitest";
import {
  WardrobeService,
  type WardrobePersistenceAdapter
} from "@/features/wardrobe/services/wardrobeService";
import type { Outfit } from "@/core/types/domain";

describe("MOD-wardrobe: WardrobeService.deleteItemCascade", () => {
  it("borra el objeto R2, limpia slots afectados en outfits y borra el documento en items", async () => {
    const outfits: Outfit[] = [
      {
        outfitId: "out-1",
        ownerId: "uid-1",
        baseItemId: "item-del",
        mode: "free_combo",
        slots: {
          outerwear: "item-keep",
          midLayer: null,
          top: "item-del",
          bottom: "item-bottom",
          fullBody: null,
          footwear: "item-shoes",
          accessories: ["item-del", "item-acc"]
        },
        rationale: "Look limpio.",
        isFavorite: true,
        createdAt: "2026-12-26T00:00:00.000Z"
      },
      {
        outfitId: "out-2",
        ownerId: "uid-1",
        baseItemId: "item-keep",
        mode: "trends",
        slots: {
          outerwear: "item-keep",
          midLayer: null,
          top: "item-other",
          bottom: "item-bottom",
          fullBody: null,
          footwear: "item-shoes",
          accessories: []
        },
        rationale: "Sin cambios.",
        isFavorite: false,
        createdAt: "2026-12-26T00:00:00.000Z"
      }
    ];

    const callOrder: string[] = [];
    const adapter: WardrobePersistenceAdapter = {
      listActiveItems: vi.fn().mockResolvedValue([]),
      updateItem: vi.fn().mockResolvedValue(undefined),
      deleteR2Object: vi.fn(async () => {
        callOrder.push("r2");
      }),
      listOwnerOutfits: vi.fn().mockResolvedValue(outfits),
      updateOutfitSlots: vi.fn(async () => {
        callOrder.push("outfit");
      }),
      deleteItemDoc: vi.fn(async () => {
        callOrder.push("item");
      })
    };

    const service = new WardrobeService(adapter);
    const res = await service.deleteItemCascade("uid-1", "item-del");

    expect(res.updatedOutfits).toBe(1);
    expect(callOrder).toEqual(["r2", "outfit", "item"]);
    expect(adapter.updateOutfitSlots).toHaveBeenCalledWith("out-1", {
      outerwear: "item-keep",
      midLayer: null,
      top: null,
      bottom: "item-bottom",
      fullBody: null,
      footwear: "item-shoes",
      accessories: ["item-acc"]
    });
    expect(adapter.deleteItemDoc).toHaveBeenCalledWith("item-del");
  });

  it("persiste los cambios editados de una prenda mediante updateItem", async () => {
    const adapter: WardrobePersistenceAdapter = {
      listActiveItems: vi.fn().mockResolvedValue([]),
      updateItem: vi.fn().mockResolvedValue(undefined),
      deleteR2Object: vi.fn().mockResolvedValue(undefined),
      listOwnerOutfits: vi.fn().mockResolvedValue([]),
      updateOutfitSlots: vi.fn().mockResolvedValue(undefined),
      deleteItemDoc: vi.fn().mockResolvedValue(undefined)
    };

    const service = new WardrobeService(adapter);
    await service.updateItem("item-edit", {
      subcategory: "camisa oxford",
      primaryColor: "azul cielo",
      seasons: ["spring", "autumn"]
    });

    expect(adapter.updateItem).toHaveBeenCalledWith("item-edit", {
      subcategory: "camisa oxford",
      primaryColor: "azul cielo",
      seasons: ["spring", "autumn"]
    });
  });
});
