import type {
  ItemCategory,
  ItemFit,
  ItemLayer,
  ItemPattern,
  ItemSeason,
  ItemStyleTag,
  WardrobeItem
} from "@/core/types/domain";
import { processGarmentImage, type ProcessedGarmentBlob } from "./imagePipeline";

export type BatchItemStage =
  | "queued"
  | "processing"
  | "uploading"
  | "analyzing"
  | "saving"
  | "done"
  | "error";

export interface BatchItemProgress {
  index: number;
  total: number;
  fileName: string;
  itemId: string;
  stage: BatchItemStage;
  aiFallback?: boolean;
  aiErrorMessage?: string;
  errorMessage?: string;
}

export interface GarmentAiSuggestion {
  category?: ItemCategory;
  subcategory?: string;
  layer?: ItemLayer;
  primaryColor?: string;
  secondaryColors?: string[];
  fit?: ItemFit;
  material?: string;
  seasons?: ItemSeason[];
  styleTags?: ItemStyleTag[];
  pattern?: ItemPattern;
  raw?: Record<string, unknown>;
}

export interface BatchIngestSummary {
  total: number;
  succeeded: number;
  failed: number;
  aiFallbackCount: number;
  aiFallbackReasons: string[];
  createdItemIds: string[];
  errors: Array<{ fileName: string; message: string }>;
}

export interface UploadR2Result {
  itemId: string;
  imageKey: string;
  imageUrl: string;
}

export interface AiThumbnailInput {
  imageBase64: string;
  mimeType: string;
}

export interface BatchIngestAdapters {
  ownerId: string;
  generateId?: () => string;
  processImage?: (file: File) => Promise<ProcessedGarmentBlob>;
  uploadToR2: (itemId: string, webpBlob: Blob) => Promise<UploadR2Result>;
  analyzeGarment?: (
    itemId: string,
    aiImage?: AiThumbnailInput
  ) => Promise<GarmentAiSuggestion>;
  aiPacingMs?: number;
  saveDraftItem: (draft: WardrobeItem) => Promise<void>;
  onDraftCreated?: (draft: WardrobeItem) => void;
  onProgress?: (progress: BatchItemProgress) => void;
}

export function buildEmptyDraftItem(
  ownerId: string,
  upload: UploadR2Result,
  suggestion?: GarmentAiSuggestion,
  nowIso: string = new Date().toISOString()
): WardrobeItem {
  return {
    itemId: upload.itemId,
    ownerId,
    imageUrl: upload.imageUrl,
    imageKey: upload.imageKey,
    status: "draft_pending_review",
    category: suggestion?.category ?? "top",
    subcategory: suggestion?.subcategory ?? "",
    layer: suggestion?.layer ?? "base",
    primaryColor: suggestion?.primaryColor ?? "",
    secondaryColors: suggestion?.secondaryColors ?? [],
    fit: suggestion?.fit ?? "unknown",
    material: suggestion?.material ?? "",
    seasons: suggestion?.seasons ?? [],
    styleTags: suggestion?.styleTags ?? [],
    pattern: suggestion?.pattern ?? "solid",
    ...(suggestion?.raw ? { aiRawResponse: suggestion.raw } : {}),
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

// @sdd CT-02
export class BatchIngestQueue {
  private readonly adapters: BatchIngestAdapters;

  constructor(adapters: BatchIngestAdapters) {
    this.adapters = adapters;
  }

  // @sdd BR-INGEST-01
  async enqueueFiles(files: ReadonlyArray<File>): Promise<BatchIngestSummary> {
    const generateId = this.adapters.generateId ?? (() => crypto.randomUUID());
    const processImage = this.adapters.processImage ?? ((file: File) => processGarmentImage(file));

    const createdItemIds: string[] = [];
    const errors: Array<{ fileName: string; message: string }> = [];
    const aiFallbackReasons: string[] = [];
    let aiFallbackCount = 0;
    const total = files.length;

    // Procesamiento estrictamente secuencial (1 en 1) para proteger memoria en Safari iOS (FM-001)
    for (let index = 0; index < total; index += 1) {
      const file = files[index];
      const itemId = generateId();

      try {
        this.adapters.onProgress?.({
          index,
          total,
          fileName: file.name,
          itemId,
          stage: "processing"
        });
        const processed = await processImage(file);

        this.adapters.onProgress?.({
          index,
          total,
          fileName: file.name,
          itemId,
          stage: "uploading"
        });
        const upload = await this.adapters.uploadToR2(itemId, processed.blob);

        let suggestion: GarmentAiSuggestion | undefined;
        let aiFallback = false;
        let aiErrorMessage: string | undefined;

        // @sdd BR-INGEST-03
        if (this.adapters.analyzeGarment) {
          if (index > 0 && (this.adapters.aiPacingMs ?? 0) > 0) {
            await new Promise((resolve) => setTimeout(resolve, this.adapters.aiPacingMs));
          }
          this.adapters.onProgress?.({
            index,
            total,
            fileName: file.name,
            itemId,
            stage: "analyzing"
          });
          try {
            const aiImage =
              processed.aiThumbnailBase64 && processed.aiThumbnailMimeType
                ? {
                    imageBase64: processed.aiThumbnailBase64,
                    mimeType: processed.aiThumbnailMimeType
                  }
                : undefined;
            suggestion = await this.adapters.analyzeGarment(itemId, aiImage);
          } catch (aiErr) {
            // Resiliencia FM-004: si falla Gemini o se agota la cuota, se conserva el borrador vacío
            aiFallback = true;
            aiFallbackCount += 1;
            aiErrorMessage =
              aiErr instanceof Error
                ? aiErr.message
                : "No se pudo analizar la prenda con la IA de visión.";
            if (!aiFallbackReasons.includes(aiErrorMessage)) {
              aiFallbackReasons.push(aiErrorMessage);
            }
          }
        }

        this.adapters.onProgress?.({
          index,
          total,
          fileName: file.name,
          itemId,
          stage: "saving",
          aiFallback,
          aiErrorMessage
        });
        const draft = buildEmptyDraftItem(this.adapters.ownerId, upload, suggestion);
        await this.adapters.saveDraftItem(draft);
        this.adapters.onDraftCreated?.(draft);

        createdItemIds.push(itemId);
        this.adapters.onProgress?.({
          index,
          total,
          fileName: file.name,
          itemId,
          stage: "done",
          aiFallback,
          aiErrorMessage
        });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Error desconocido al procesar la prenda.";
        errors.push({ fileName: file.name, message });
        this.adapters.onProgress?.({
          index,
          total,
          fileName: file.name,
          itemId,
          stage: "error",
          errorMessage: message
        });
      }
    }

    return {
      total,
      succeeded: createdItemIds.length,
      failed: errors.length,
      aiFallbackCount,
      aiFallbackReasons,
      createdItemIds,
      errors
    };
  }
}
