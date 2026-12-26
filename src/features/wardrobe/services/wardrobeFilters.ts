import type { ItemCategory, ItemSeason, WardrobeItem } from "@/core/types/domain";

export interface WardrobeFilterState {
  category?: ItemCategory | "all";
  primaryColor?: string;
  season?: ItemSeason | "all";
}

// @sdd CT-01
export function filterWardrobeItems(
  items: ReadonlyArray<WardrobeItem>,
  ownerUid: string,
  filters: WardrobeFilterState = {}
): WardrobeItem[] {
  const normalizedColor = filters.primaryColor?.trim().toLowerCase() ?? "";

  return items.filter((item) => {
    // @sdd BR-WARDROBE-02
    if (item.ownerId !== ownerUid || item.status !== "active") {
      return false;
    }

    if (filters.category && filters.category !== "all" && item.category !== filters.category) {
      return false;
    }

    if (normalizedColor && !item.primaryColor.toLowerCase().includes(normalizedColor)) {
      return false;
    }

    if (filters.season && filters.season !== "all" && !item.seasons.includes(filters.season)) {
      return false;
    }

    return true;
  });
}
