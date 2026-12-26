// @sdd CT-01
// @sdd BR-CORE-03

export type UserRole = "admin" | "user";
export type UserStatus = "pending" | "approved" | "rejected";

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export type ItemStatus = "draft_pending_review" | "active";
export type ItemCategory =
  | "outerwear"
  | "top"
  | "bottom"
  | "full_body"
  | "footwear"
  | "accessory";
export type ItemLayer = "base" | "mid" | "outer" | "bottom" | "feet" | "accessory";
export type ItemFit = "slim" | "regular" | "relaxed" | "oversize" | "wide" | "unknown";
export type ItemSeason = "spring" | "summer" | "autumn" | "winter";
export type ItemStyleTag = "casual" | "smart-casual" | "formal" | "sport" | "streetwear";
export type ItemPattern = "solid" | "striped" | "plaid" | "graphic" | "textured" | "other";

export interface WardrobeItem {
  itemId: string;
  ownerId: string;
  imageUrl: string;
  imageKey: string;
  status: ItemStatus;
  category: ItemCategory;
  subcategory: string;
  layer: ItemLayer;
  primaryColor: string;
  secondaryColors: string[];
  hexColor?: string;
  fit: ItemFit;
  material: string;
  seasons: ItemSeason[];
  styleTags: ItemStyleTag[];
  pattern: ItemPattern;
  userNotes?: string;
  aiRawResponse?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export type OutfitMode = "trends" | "free_combo" | "manual";

export interface OutfitSlots {
  outerwear: string | null;
  midLayer: string | null;
  top: string | null;
  bottom: string | null;
  fullBody: string | null;
  footwear: string | null;
  accessories: string[];
}

export interface Outfit {
  outfitId: string;
  ownerId: string;
  baseItemId: string;
  mode: OutfitMode;
  slots: OutfitSlots;
  rationale: string;
  isFavorite: boolean;
  createdAt: string;
}

export interface TrendsCache {
  seasonLabel: string;
  summaryPrompt: string;
  updatedBy: string;
  updatedAt: string;
}

export interface WardrobeDomainTypes {
  user: UserProfile;
  item: WardrobeItem;
  outfit: Outfit;
  trends: TrendsCache;
}

export type Result<T, E> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: E };

export function ok<T>(value: T): Result<T, never> {
  return { ok: true, value };
}

export function err<E>(error: E): Result<never, E> {
  return { ok: false, error };
}
