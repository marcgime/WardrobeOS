import { doc, getDoc, setDoc, type Firestore } from "firebase/firestore";
import type { TrendsCache, UserProfile } from "@/core/types/domain";

export const MAX_TRENDS_WORDS = 400;

export interface AdminTrendsAdapter {
  getCurrentTrends(): Promise<TrendsCache | null>;
  saveTrends(trends: TrendsCache): Promise<void>;
  requestAiTrends?(seasonLabel: string): Promise<TrendsCache>;
}

// @sdd BR-ADMIN-02
export function clampTrendsWords(text: string, maxWords = MAX_TRENDS_WORDS): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  return words.slice(0, maxWords).join(" ");
}

export function createFirestoreAdminTrendsAdapter(
  db: Firestore,
  requestAiTrends?: (seasonLabel: string) => Promise<TrendsCache>
): AdminTrendsAdapter {
  return {
    async getCurrentTrends(): Promise<TrendsCache | null> {
      const snap = await getDoc(doc(db, "trends", "current_season"));
      if (!snap.exists()) return null;
      return snap.data() as TrendsCache;
    },
    async saveTrends(trends: TrendsCache): Promise<void> {
      await setDoc(doc(db, "trends", "current_season"), trends);
    },
    requestAiTrends
  };
}

// @sdd CT-02
export class AdminTrendsService {
  private readonly adapter: AdminTrendsAdapter;

  constructor(adapter: AdminTrendsAdapter) {
    this.adapter = adapter;
  }

  private assertAdmin(actor: UserProfile): void {
    if (actor.role !== "admin" || actor.status !== "approved") {
      throw new Error("Solo un administrador aprobado puede gestionar tendencias.");
    }
  }

  async getCurrentTrends(): Promise<TrendsCache | null> {
    return this.adapter.getCurrentTrends();
  }

  async refreshTrends(
    actor: UserProfile,
    payload: { mode: "manual" | "auto"; seasonLabel?: string; summaryPrompt?: string }
  ): Promise<TrendsCache> {
    this.assertAdmin(actor);
    const seasonLabel = (payload.seasonLabel ?? "Invierno 2026-2027").trim() || "Invierno 2026-2027";

    if (payload.mode === "manual") {
      const summaryPrompt = clampTrendsWords(payload.summaryPrompt ?? "", MAX_TRENDS_WORDS);
      if (!summaryPrompt) {
        throw new Error("El resumen de tendencias no puede estar vacío.");
      }
      const trends: TrendsCache = {
        seasonLabel,
        summaryPrompt,
        updatedBy: actor.uid,
        updatedAt: new Date().toISOString()
      };
      await this.adapter.saveTrends(trends);
      return trends;
    }

    if (!this.adapter.requestAiTrends) {
      throw new Error("El adaptador de refresco automático de tendencias no está configurado.");
    }

    const generated = await this.adapter.requestAiTrends(seasonLabel);
    const normalized: TrendsCache = {
      seasonLabel: generated.seasonLabel || seasonLabel,
      summaryPrompt: clampTrendsWords(generated.summaryPrompt, MAX_TRENDS_WORDS),
      updatedBy: actor.uid,
      updatedAt: generated.updatedAt || new Date().toISOString()
    };
    await this.adapter.saveTrends(normalized);
    return normalized;
  }
}
