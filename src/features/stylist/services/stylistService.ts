import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  setDoc,
  updateDoc,
  where,
  type Firestore
} from "firebase/firestore";
import type { Outfit, OutfitMode, TrendsCache, WardrobeItem } from "@/core/types/domain";
import { compactCatalogForStylist, type CompactStylistItem } from "../engine/catalogCompactor";
import {
  sanitizeGeneratedLooks,
  type RawLookCandidate,
  type SanitizedLookProposal
} from "../engine/lookSanitizer";

export interface StylistAdapter {
  listActiveItems(uid: string): Promise<WardrobeItem[]>;
  getCurrentTrends(): Promise<TrendsCache | null>;
  requestGeneratedLooks(payload: {
    baseItemId: string;
    mode: "trends" | "free_combo";
    catalog: CompactStylistItem[];
    trendsSummary?: string;
  }): Promise<RawLookCandidate[]>;
  saveOutfitDoc(outfit: Outfit): Promise<void>;
  listOutfits(uid: string): Promise<Outfit[]>;
  updateOutfitFavorite(outfitId: string, isFavorite: boolean): Promise<void>;
  deleteOutfitDoc(outfitId: string): Promise<void>;
}

export function createFirestoreStylistAdapter(
  db: Firestore,
  requestGeneratedLooks: StylistAdapter["requestGeneratedLooks"]
): StylistAdapter {
  return {
    async listActiveItems(uid: string): Promise<WardrobeItem[]> {
      const q = query(
        collection(db, "items"),
        where("ownerId", "==", uid),
        where("status", "==", "active")
      );
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as WardrobeItem);
    },

    async getCurrentTrends(): Promise<TrendsCache | null> {
      const snap = await getDoc(doc(db, "trends", "current_season"));
      if (!snap.exists()) return null;
      return snap.data() as TrendsCache;
    },

    requestGeneratedLooks,

    async saveOutfitDoc(outfit: Outfit): Promise<void> {
      await setDoc(doc(db, "outfits", outfit.outfitId), outfit);
    },

    async listOutfits(uid: string): Promise<Outfit[]> {
      const q = query(collection(db, "outfits"), where("ownerId", "==", uid));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as Outfit);
    },

    async updateOutfitFavorite(outfitId: string, isFavorite: boolean): Promise<void> {
      await updateDoc(doc(db, "outfits", outfitId), { isFavorite });
    },

    async deleteOutfitDoc(outfitId: string): Promise<void> {
      await deleteDoc(doc(db, "outfits", outfitId));
    }
  };
}

// @sdd CT-03
export class StylistService {
  private readonly adapter: StylistAdapter;

  constructor(adapter: StylistAdapter) {
    this.adapter = adapter;
  }

  async listActiveItems(uid: string): Promise<WardrobeItem[]> {
    return this.adapter.listActiveItems(uid);
  }

  async generateLooks(
    baseItemId: string,
    mode: "trends" | "free_combo",
    activeItems: ReadonlyArray<WardrobeItem>
  ): Promise<SanitizedLookProposal[]> {
    const activeItemsById = new Map<string, WardrobeItem>();
    for (const item of activeItems) {
      if (item.status === "active") {
        activeItemsById.set(item.itemId, item);
      }
    }

    if (!activeItemsById.has(baseItemId)) {
      throw new Error("La prenda base seleccionada no existe o no está activa en tu armario.");
    }

    const catalog = compactCatalogForStylist(activeItems);
    const trends = mode === "trends" ? await this.adapter.getCurrentTrends() : null;

    const rawLooks = await this.adapter.requestGeneratedLooks({
      baseItemId,
      mode,
      catalog,
      ...(trends?.summaryPrompt ? { trendsSummary: trends.summaryPrompt } : {})
    });

    return sanitizeGeneratedLooks(rawLooks, activeItemsById);
  }

  async saveOutfit(params: {
    ownerId: string;
    baseItemId: string;
    mode: OutfitMode;
    slots: Outfit["slots"];
    rationale: string;
    isFavorite?: boolean;
  }): Promise<Outfit> {
    const outfit: Outfit = {
      outfitId: crypto.randomUUID(),
      ownerId: params.ownerId,
      baseItemId: params.baseItemId,
      mode: params.mode,
      slots: params.slots,
      rationale: params.rationale,
      isFavorite: params.isFavorite ?? true,
      createdAt: new Date().toISOString()
    };
    await this.adapter.saveOutfitDoc(outfit);
    return outfit;
  }

  async listSavedOutfits(uid: string): Promise<Outfit[]> {
    return this.adapter.listOutfits(uid);
  }

  async toggleFavorite(outfitId: string, nextValue: boolean): Promise<void> {
    await this.adapter.updateOutfitFavorite(outfitId, nextValue);
  }

  async deleteOutfit(outfitId: string): Promise<void> {
    await this.adapter.deleteOutfitDoc(outfitId);
  }
}
