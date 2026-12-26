import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  query,
  updateDoc,
  where,
  type Firestore
} from "firebase/firestore";
import type { WardrobeItem } from "@/core/types/domain";

export type DraftEdits = Partial<
  Pick<
    WardrobeItem,
    | "category"
    | "subcategory"
    | "layer"
    | "primaryColor"
    | "secondaryColors"
    | "fit"
    | "material"
    | "seasons"
    | "styleTags"
    | "pattern"
    | "userNotes"
  >
>;

export interface ReviewDraftAdapter {
  listDraftItems(uid: string): Promise<WardrobeItem[]>;
  updateDraftToActive(itemId: string, patch: DraftEdits & { status: "active"; updatedAt: string }): Promise<void>;
  deleteR2Object(itemId: string): Promise<void>;
  deleteItemDoc(itemId: string): Promise<void>;
}

export function createFirestoreReviewAdapter(
  db: Firestore,
  deleteR2Object: (itemId: string) => Promise<void>
): ReviewDraftAdapter {
  return {
    async listDraftItems(uid: string): Promise<WardrobeItem[]> {
      const q = query(
        collection(db, "items"),
        where("ownerId", "==", uid),
        where("status", "==", "draft_pending_review")
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as WardrobeItem);
    },

    async updateDraftToActive(itemId, patch): Promise<void> {
      await updateDoc(doc(db, "items", itemId), patch);
    },

    deleteR2Object,

    async deleteItemDoc(itemId: string): Promise<void> {
      await deleteDoc(doc(db, "items", itemId));
    }
  };
}

// @sdd CT-03
export class ReviewDraftActions {
  private readonly adapter: ReviewDraftAdapter;

  constructor(adapter: ReviewDraftAdapter) {
    this.adapter = adapter;
  }

  async listDraftItems(uid: string): Promise<WardrobeItem[]> {
    return this.adapter.listDraftItems(uid);
  }

  // @sdd BR-INGEST-04
  async approveDraft(itemId: string, edits: DraftEdits = {}): Promise<void> {
    await this.adapter.updateDraftToActive(itemId, {
      ...edits,
      status: "active",
      updatedAt: new Date().toISOString()
    });
  }

  async discardDraft(itemId: string): Promise<void> {
    await this.adapter.deleteR2Object(itemId);
    await this.adapter.deleteItemDoc(itemId);
  }
}
