import { describe, expect, it, vi } from "vitest";
import {
  ReviewDraftActions,
  type ReviewDraftAdapter
} from "@/features/ingest/services/reviewService";

describe("MOD-ingest: ReviewDraftActions", () => {
  it("aprueba un borrador aplicando ediciones y cambiando status a active", async () => {
    const adapter: ReviewDraftAdapter = {
      listDraftItems: vi.fn().mockResolvedValue([]),
      updateDraftToActive: vi.fn().mockResolvedValue(undefined),
      deleteR2Object: vi.fn().mockResolvedValue(undefined),
      deleteItemDoc: vi.fn().mockResolvedValue(undefined)
    };

    const actions = new ReviewDraftActions(adapter);
    await actions.approveDraft("item-1", { primaryColor: "crudo", subcategory: "camisa" });

    expect(adapter.updateDraftToActive).toHaveBeenCalledWith(
      "item-1",
      expect.objectContaining({
        primaryColor: "crudo",
        subcategory: "camisa",
        status: "active"
      })
    );
  });

  it("al descartar elimina primero el binario en R2 y después el documento en Firestore", async () => {
    const callOrder: string[] = [];
    const adapter: ReviewDraftAdapter = {
      listDraftItems: vi.fn().mockResolvedValue([]),
      updateDraftToActive: vi.fn().mockResolvedValue(undefined),
      deleteR2Object: vi.fn(async () => {
        callOrder.push("r2");
      }),
      deleteItemDoc: vi.fn(async () => {
        callOrder.push("firestore");
      })
    };

    const actions = new ReviewDraftActions(adapter);
    await actions.discardDraft("item-discard");

    expect(callOrder).toEqual(["r2", "firestore"]);
    expect(adapter.deleteR2Object).toHaveBeenCalledWith("item-discard");
    expect(adapter.deleteItemDoc).toHaveBeenCalledWith("item-discard");
  });
});
