import type { WardrobeItem } from "@/core/types/domain";

export interface CompactStylistItem {
  id: string;
  cat: WardrobeItem["category"];
  sub: string;
  layer: WardrobeItem["layer"];
  color: string;
  fit: WardrobeItem["fit"];
  mat: string;
  tags: WardrobeItem["styleTags"];
}

// @sdd CT-01
// @sdd BR-STYLIST-02
export function compactCatalogForStylist(
  items: ReadonlyArray<WardrobeItem>
): CompactStylistItem[] {
  return items
    .filter((item) => item.status === "active")
    .map((item) => ({
      id: item.itemId,
      cat: item.category,
      sub: item.subcategory,
      layer: item.layer,
      color: item.primaryColor,
      fit: item.fit,
      mat: item.material,
      tags: item.styleTags
    }));
}
