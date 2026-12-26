import { describe, expect, it } from "vitest";
import { sanitizeGeneratedLooks } from "@/features/stylist/engine/lookSanitizer";
import type { WardrobeItem } from "@/core/types/domain";

function makeActiveItem(id: string): WardrobeItem {
  return {
    itemId: id,
    ownerId: "uid-1",
    imageUrl: `/api/r2/object/${id}`,
    imageKey: `uid-1/${id}.webp`,
    status: "active",
    category: "top",
    subcategory: "camiseta",
    layer: "base",
    primaryColor: "negro",
    secondaryColors: [],
    fit: "regular",
    material: "algodón",
    seasons: ["spring"],
    styleTags: ["casual"],
    pattern: "solid",
    createdAt: "2026-12-26T00:00:00.000Z",
    updatedAt: "2026-12-26T00:00:00.000Z"
  };
}

describe("MOD-stylist: sanitizeGeneratedLooks (anti-alucinación FM-003)", () => {
  it("descarta cualquier itemId inventado por DeepSeek y acota rationale a 20 palabras", () => {
    const activeMap = new Map<string, WardrobeItem>([
      ["real-top", makeActiveItem("real-top")],
      ["real-bottom", makeActiveItem("real-bottom")],
      ["real-acc", makeActiveItem("real-acc")]
    ]);

    const longRationale = Array.from({ length: 30 }, (_, i) => `palabra${i}`).join(" ");

    const sanitized = sanitizeGeneratedLooks(
      [
        {
          title: "Look urbano",
          slots: {
            outerwear: "id-alucinado-1",
            midLayer: null,
            top: "real-top",
            bottom: "real-bottom",
            fullBody: null,
            footwear: "id-alucinado-2",
            accessories: ["real-acc", "id-alucinado-3", "real-acc"]
          },
          rationale: longRationale
        }
      ],
      activeMap
    );

    expect(sanitized).toHaveLength(1);
    expect(sanitized[0].slots).toEqual({
      outerwear: null,
      midLayer: null,
      top: "real-top",
      bottom: "real-bottom",
      fullBody: null,
      footwear: null,
      accessories: ["real-acc"]
    });
    expect(sanitized[0].droppedHallucinatedIds).toEqual([
      "id-alucinado-3",
      "id-alucinado-1",
      "id-alucinado-2"
    ]);
    expect(sanitized[0].rationale.split(" ")).toHaveLength(20);
  });
});
