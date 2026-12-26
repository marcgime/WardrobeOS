import { describe, expect, it } from "vitest";
import { filterWardrobeItems } from "@/features/wardrobe/services/wardrobeFilters";
import type { WardrobeItem } from "@/core/types/domain";

function makeItem(overrides: Partial<WardrobeItem>): WardrobeItem {
  return {
    itemId: "id-1",
    ownerId: "uid-1",
    imageUrl: "/api/r2/object/id-1",
    imageKey: "uid-1/id-1.webp",
    status: "active",
    category: "top",
    subcategory: "camiseta",
    layer: "base",
    primaryColor: "azul marino",
    secondaryColors: [],
    fit: "regular",
    material: "algodón",
    seasons: ["spring", "summer"],
    styleTags: ["casual"],
    pattern: "solid",
    createdAt: "2026-12-26T00:00:00.000Z",
    updatedAt: "2026-12-26T00:00:00.000Z",
    ...overrides
  };
}

describe("MOD-wardrobe: filterWardrobeItems", () => {
  const catalog: WardrobeItem[] = [
    makeItem({ itemId: "a1", ownerId: "uid-1", status: "active", category: "top", primaryColor: "crudo", seasons: ["summer"] }),
    makeItem({ itemId: "a2", ownerId: "uid-1", status: "draft_pending_review", category: "top" }),
    makeItem({ itemId: "a3", ownerId: "uid-otro", status: "active", category: "top" }),
    makeItem({ itemId: "a4", ownerId: "uid-1", status: "active", category: "outerwear", primaryColor: "negro", seasons: ["winter"] })
  ];

  it("solo devuelve prendas active pertenecientes al ownerUid", () => {
    const result = filterWardrobeItems(catalog, "uid-1");
    expect(result.map((i) => i.itemId)).toEqual(["a1", "a4"]);
  });

  it("filtra por categoría, temporada y color principal", () => {
    expect(
      filterWardrobeItems(catalog, "uid-1", { category: "outerwear", season: "winter", primaryColor: "neg" }).map(
        (i) => i.itemId
      )
    ).toEqual(["a4"]);
  });
});
