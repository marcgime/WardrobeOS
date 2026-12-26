import { describe, expect, it } from "vitest";
import { compactCatalogForStylist } from "@/features/stylist/engine/catalogCompactor";
import type { WardrobeItem } from "@/core/types/domain";

describe("MOD-stylist: compactCatalogForStylist (BR-STYLIST-02)", () => {
  it("incluye solo prendas active y omite URLs, timestamps, notas largas y aiRawResponse", () => {
    const items: WardrobeItem[] = [
      {
        itemId: "item-1",
        ownerId: "uid-1",
        imageUrl: "/api/r2/object/item-1",
        imageKey: "uid-1/item-1.webp",
        status: "active",
        category: "top",
        subcategory: "camisa oxford",
        layer: "base",
        primaryColor: "blanco",
        secondaryColors: [],
        fit: "regular",
        material: "algodón",
        seasons: ["spring", "autumn"],
        styleTags: ["smart-casual"],
        pattern: "solid",
        userNotes: "Nota privada larguísima que no debe gastar tokens",
        aiRawResponse: { raw: "mucho ruido" },
        createdAt: "2026-12-26T00:00:00.000Z",
        updatedAt: "2026-12-26T00:00:00.000Z"
      },
      {
        itemId: "item-draft",
        ownerId: "uid-1",
        imageUrl: "/api/r2/object/item-draft",
        imageKey: "uid-1/item-draft.webp",
        status: "draft_pending_review",
        category: "bottom",
        subcategory: "vaquero",
        layer: "bottom",
        primaryColor: "azul",
        secondaryColors: [],
        fit: "relaxed",
        material: "denim",
        seasons: ["autumn"],
        styleTags: ["casual"],
        pattern: "solid",
        createdAt: "2026-12-26T00:00:00.000Z",
        updatedAt: "2026-12-26T00:00:00.000Z"
      }
    ];

    const compact = compactCatalogForStylist(items);
    expect(compact).toHaveLength(1);
    expect(compact[0]).toEqual({
      id: "item-1",
      cat: "top",
      sub: "camisa oxford",
      layer: "base",
      color: "blanco",
      fit: "regular",
      mat: "algodón",
      tags: ["smart-casual"]
    });
    expect("imageUrl" in compact[0]).toBe(false);
    expect("userNotes" in compact[0]).toBe(false);
  });
});
