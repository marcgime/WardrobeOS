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
import type { Outfit, OutfitSlots, WardrobeItem } from "@/core/types/domain";

export interface WardrobePersistenceAdapter {
  listActiveItems(uid: string): Promise<WardrobeItem[]>;
  updateItem(itemId: string, patch: Partial<WardrobeItem>): Promise<void>;
  deleteItemDoc(itemId: string): Promise<void>;
  listOwnerOutfits(uid: string): Promise<Outfit[]>;
  updateOutfitSlots(outfitId: string, slots: OutfitSlots): Promise<void>;
  deleteR2Object(itemId: string): Promise<void>;
}

export function cleanItemFromOutfitSlots(
  slots: OutfitSlots,
  itemId: string
): { slots: OutfitSlots; changed: boolean } {
  let changed = false;

  const clearSlot = (value: string | null): string | null => {
    if (value === itemId) {
      changed = true;
      return null;
    }
    return value;
  };

  const filteredAccessories = slots.accessories.filter((accId) => {
    if (accId === itemId) {
      changed = true;
      return false;
    }
    return true;
  });

  const updated: OutfitSlots = {
    outerwear: clearSlot(slots.outerwear),
    midLayer: clearSlot(slots.midLayer),
    top: clearSlot(slots.top),
    bottom: clearSlot(slots.bottom),
    fullBody: clearSlot(slots.fullBody),
    footwear: clearSlot(slots.footwear),
    accessories: filteredAccessories
  };

  return { slots: updated, changed };
}

export function createFirestoreWardrobeAdapter(
  db: Firestore,
  deleteR2Object: (itemId: string) => Promise<void>
): WardrobePersistenceAdapter {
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

    async updateItem(itemId: string, patch: Partial<WardrobeItem>): Promise<void> {
      await updateDoc(doc(db, "items", itemId), {
        ...patch,
        updatedAt: new Date().toISOString()
      });
    },

    async deleteItemDoc(itemId: string): Promise<void> {
      await deleteDoc(doc(db, "items", itemId));
    },

    async listOwnerOutfits(uid: string): Promise<Outfit[]> {
      const q = query(collection(db, "outfits"), where("ownerId", "==", uid));
      const snap = await getDocs(q);
      return snap.docs.map((d) => d.data() as Outfit);
    },

    async updateOutfitSlots(outfitId: string, slots: OutfitSlots): Promise<void> {
      await updateDoc(doc(db, "outfits", outfitId), { slots });
    },

    deleteR2Object
  };
}

// @sdd CT-02
export class WardrobeService {
  private readonly adapter: WardrobePersistenceAdapter;

  constructor(adapter: WardrobePersistenceAdapter) {
    this.adapter = adapter;
  }

  async listActiveItems(uid: string): Promise<WardrobeItem[]> {
    return this.adapter.listActiveItems(uid);
  }

  async updateItem(itemId: string, patch: Partial<WardrobeItem>): Promise<void> {
    await this.adapter.updateItem(itemId, patch);
  }

  // @sdd BR-WARDROBE-01
  async deleteItemCascade(uid: string, itemId: string): Promise<{ updatedOutfits: number }> {
    // 1. Eliminar binario WebP del bucket privado R2 vía Worker
    await this.adapter.deleteR2Object(itemId);

    // 2. Limpiar referencias en outfits del propietario
    const outfits = await this.adapter.listOwnerOutfits(uid);
    let updatedOutfits = 0;

    for (const outfit of outfits) {
      const { slots, changed } = cleanItemFromOutfitSlots(outfit.slots, itemId);
      if (changed) {
        await this.adapter.updateOutfitSlots(outfit.outfitId, slots);
        updatedOutfits += 1;
      }
    }

    // 3. Eliminar el documento de la prenda en Firestore
    await this.adapter.deleteItemDoc(itemId);

    return { updatedOutfits };
  }
}
