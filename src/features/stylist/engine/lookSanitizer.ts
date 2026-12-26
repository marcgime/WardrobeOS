import type { OutfitSlots, WardrobeItem } from "@/core/types/domain";

export interface RawLookCandidate {
  title?: unknown;
  slots?: {
    outerwear?: unknown;
    midLayer?: unknown;
    top?: unknown;
    bottom?: unknown;
    fullBody?: unknown;
    footwear?: unknown;
    accessories?: unknown;
  };
  rationale?: unknown;
}

export interface SanitizedLookProposal {
  title: string;
  slots: OutfitSlots;
  rationale: string;
  droppedHallucinatedIds: string[];
}

function clampRationaleWords(raw: unknown, maxWords = 20): string {
  if (typeof raw !== "string") return "";
  const words = raw.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, maxWords).join(" ");
}

function validateSingleSlot(
  rawId: unknown,
  activeItemsById: ReadonlyMap<string, WardrobeItem>,
  dropped: string[]
): string | null {
  if (typeof rawId !== "string" || rawId.trim() === "") {
    return null;
  }
  const clean = rawId.trim();
  if (!activeItemsById.has(clean)) {
    dropped.push(clean);
    return null;
  }
  return clean;
}

// @sdd CT-02
export function sanitizeGeneratedLooks(
  rawLooks: ReadonlyArray<RawLookCandidate>,
  activeItemsById: ReadonlyMap<string, WardrobeItem>
): SanitizedLookProposal[] {
  // @sdd BR-STYLIST-03
  return rawLooks.slice(0, 4).map((candidate, idx) => {
    const droppedHallucinatedIds: string[] = [];
    const rawSlots = candidate.slots ?? {};

    // @sdd BR-STYLIST-01
    const accessoriesRaw = Array.isArray(rawSlots.accessories) ? rawSlots.accessories : [];
    const accessories: string[] = [];
    for (const accId of accessoriesRaw) {
      const valid = validateSingleSlot(accId, activeItemsById, droppedHallucinatedIds);
      if (valid && !accessories.includes(valid)) {
        accessories.push(valid);
      }
    }

    const slots: OutfitSlots = {
      outerwear: validateSingleSlot(rawSlots.outerwear, activeItemsById, droppedHallucinatedIds),
      midLayer: validateSingleSlot(rawSlots.midLayer, activeItemsById, droppedHallucinatedIds),
      top: validateSingleSlot(rawSlots.top, activeItemsById, droppedHallucinatedIds),
      bottom: validateSingleSlot(rawSlots.bottom, activeItemsById, droppedHallucinatedIds),
      fullBody: validateSingleSlot(rawSlots.fullBody, activeItemsById, droppedHallucinatedIds),
      footwear: validateSingleSlot(rawSlots.footwear, activeItemsById, droppedHallucinatedIds),
      accessories
    };

    const title =
      typeof candidate.title === "string" && candidate.title.trim() !== ""
        ? candidate.title.trim()
        : `Look ${idx + 1}`;

    return {
      title,
      slots,
      rationale: clampRationaleWords(candidate.rationale, 20),
      droppedHallucinatedIds
    };
  });
}
