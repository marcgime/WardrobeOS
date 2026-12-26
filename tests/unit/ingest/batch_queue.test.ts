import { describe, expect, it, vi } from "vitest";
import { BatchIngestQueue } from "@/features/ingest/engine/batchQueue";

describe("MOD-ingest: BatchIngestQueue (cola secuencial anti-OOM)", () => {
  it("procesa lotes de 6 fotos estrictamente de 1 en 1 (concurrencia máxima = 1)", async () => {
    let activeWorkers = 0;
    let maxObservedConcurrency = 0;
    let seq = 0;

    const files = Array.from({ length: 6 }, (_, i) => new File(["x"], `foto-${i}.jpg`, { type: "image/jpeg" }));

    const queue = new BatchIngestQueue({
      ownerId: "uid-1",
      generateId: () => `11111111-2222-4333-8444-55555555555${seq++}`,
      processImage: async () => {
        activeWorkers += 1;
        maxObservedConcurrency = Math.max(maxObservedConcurrency, activeWorkers);
        await new Promise((r) => setTimeout(r, 5));
        activeWorkers -= 1;
        return {
          blob: new Blob(["webp"], { type: "image/webp" }),
          width: 800,
          height: 800,
          mimeType: "image/webp",
          convertedFromHeic: false
        };
      },
      uploadToR2: async (itemId) => ({
        itemId,
        imageKey: `uid-1/${itemId}.webp`,
        imageUrl: `/api/r2/object/${itemId}`
      }),
      saveDraftItem: vi.fn().mockResolvedValue(undefined)
    });

    const summary = await queue.enqueueFiles(files);
    expect(maxObservedConcurrency).toBe(1);
    expect(summary.total).toBe(6);
    expect(summary.succeeded).toBe(6);
    expect(summary.failed).toBe(0);
  });

  it("continúa con el resto del lote si falla una imagen individual", async () => {
    const saveDraftItem = vi.fn().mockResolvedValue(undefined);
    const files = [
      new File(["1"], "ok-1.jpg", { type: "image/jpeg" }),
      new File(["2"], "corrupt.jpg", { type: "image/jpeg" }),
      new File(["3"], "ok-2.jpg", { type: "image/jpeg" })
    ];

    const queue = new BatchIngestQueue({
      ownerId: "uid-1",
      generateId: () => "11111111-2222-4333-8444-555555555555",
      processImage: async (file) => {
        if (file.name === "corrupt.jpg") {
          throw new Error("Archivo corrupto");
        }
        return {
          blob: new Blob(["webp"], { type: "image/webp" }),
          width: 800,
          height: 800,
          mimeType: "image/webp",
          convertedFromHeic: false
        };
      },
      uploadToR2: async (itemId) => ({
        itemId,
        imageKey: `uid-1/${itemId}.webp`,
        imageUrl: `/api/r2/object/${itemId}`
      }),
      saveDraftItem
    });

    const summary = await queue.enqueueFiles(files);
    expect(summary.succeeded).toBe(2);
    expect(summary.failed).toBe(1);
    expect(summary.errors[0].fileName).toBe("corrupt.jpg");
    expect(saveDraftItem).toHaveBeenCalledTimes(2);
    expect(saveDraftItem).toHaveBeenCalledWith(
      expect.objectContaining({ status: "draft_pending_review" })
    );
  });

  it("conserva la foto en R2 y guarda draft_pending_review si falla la IA de visión (FM-004)", async () => {
    const saveDraftItem = vi.fn().mockResolvedValue(undefined);
    const files = [new File(["img"], "chaqueta.jpg", { type: "image/jpeg" })];

    const queue = new BatchIngestQueue({
      ownerId: "uid-1",
      generateId: () => "11111111-2222-4333-8444-555555555555",
      processImage: async () => ({
        blob: new Blob(["webp"], { type: "image/webp" }),
        width: 800,
        height: 800,
        mimeType: "image/webp",
        convertedFromHeic: false
      }),
      uploadToR2: async (itemId) => ({
        itemId,
        imageKey: `uid-1/${itemId}.webp`,
        imageUrl: `/api/r2/object/${itemId}`
      }),
      analyzeGarment: async () => {
        throw new Error("429 Quota exceeded");
      },
      saveDraftItem
    });

    const summary = await queue.enqueueFiles(files);
    expect(summary.succeeded).toBe(1);
    expect(summary.failed).toBe(0);
    expect(summary.aiFallbackCount).toBe(1);
    expect(summary.aiFallbackReasons).toEqual(["429 Quota exceeded"]);
    expect(saveDraftItem).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "draft_pending_review",
        primaryColor: ""
      })
    );
  });

  it("emite cada borrador vía onDraftCreated inmediatamente al terminar cada imagen", async () => {
    const events: string[] = [];
    let seq = 0;
    const files = [
      new File(["1"], "camisa.jpg", { type: "image/jpeg" }),
      new File(["2"], "pantalon.jpg", { type: "image/jpeg" })
    ];

    const queue = new BatchIngestQueue({
      ownerId: "uid-1",
      generateId: () => `item-${++seq}`,
      processImage: async (file) => {
        events.push(`process:${file.name}`);
        return {
          blob: new Blob(["webp"], { type: "image/webp" }),
          width: 800,
          height: 800,
          mimeType: "image/webp",
          convertedFromHeic: false
        };
      },
      uploadToR2: async (itemId) => ({
        itemId,
        imageKey: `uid-1/${itemId}.webp`,
        imageUrl: `/api/r2/object/${itemId}`
      }),
      saveDraftItem: async (draft) => {
        events.push(`save:${draft.itemId}`);
      },
      onDraftCreated: (draft) => {
        events.push(`created:${draft.itemId}`);
      }
    });

    await queue.enqueueFiles(files);

    expect(events).toEqual([
      "process:camisa.jpg",
      "save:item-1",
      "created:item-1",
      "process:pantalon.jpg",
      "save:item-2",
      "created:item-2"
    ]);
  });
});
