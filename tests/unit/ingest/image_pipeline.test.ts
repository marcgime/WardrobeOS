import { describe, expect, it, vi } from "vitest";
import {
  STANDARD_CANVAS_SIZE,
  STANDARD_WEBP_QUALITY,
  computeScaledDimensions,
  computeSquarePlacement,
  isHeicFile,
  processGarmentImage
} from "@/features/ingest/engine/imagePipeline";

describe("MOD-ingest: ImagePipelineEngine", () => {
  it("detecta correctamente archivos HEIC y HEIF por MIME o extensión", () => {
    expect(isHeicFile({ type: "image/heic", name: "photo.heic" })).toBe(true);
    expect(isHeicFile({ type: "", name: "IMG_1234.HEIF" })).toBe(true);
    expect(isHeicFile({ type: "image/jpeg", name: "camisa.jpg" })).toBe(false);
  });

  it("escala proporcionalmente al lado mayor máximo de 800 px sin agrandar imágenes pequeñas", () => {
    expect(computeScaledDimensions(4000, 2000, 800)).toEqual({ width: 800, height: 400 });
    expect(computeScaledDimensions(600, 400, 800)).toEqual({ width: 600, height: 400 });
  });

  it("centra la prenda en 800x800 con margen de respiro del 9 %", () => {
    const placement = computeSquarePlacement(1000, 1000, 800, 0.09);
    expect(placement.width).toBe(656);
    expect(placement.height).toBe(656);
    expect(placement.x).toBe(72);
    expect(placement.y).toBe(72);
  });

  it("ejecuta heic2any solo para HEIC y genera WebP 800x800 sobre blanco con calidad 0.75", async () => {
    const convertHeic = vi.fn(async () => new Blob(["jpeg"], { type: "image/jpeg" }));
    const preResizeToMaxSide = vi.fn(async (b: Blob) => b);
    const removeBackground = vi.fn(async (b: Blob) => b);
    const composeStandardCanvas = vi.fn(async () => new Blob(["webp"], { type: "image/webp" }));

    const jpgFile = new File(["jpg"], "camisa.jpg", { type: "image/jpeg" });
    const jpgResult = await processGarmentImage(jpgFile, {
      convertHeic,
      preResizeToMaxSide,
      removeBackground,
      composeStandardCanvas
    });

    expect(convertHeic).not.toHaveBeenCalled();
    expect(jpgResult.convertedFromHeic).toBe(false);
    expect(jpgResult.width).toBe(STANDARD_CANVAS_SIZE);
    expect(jpgResult.height).toBe(STANDARD_CANVAS_SIZE);
    expect(jpgResult.mimeType).toBe("image/webp");
    expect(preResizeToMaxSide).toHaveBeenCalledWith(expect.any(Blob), 800);
    expect(composeStandardCanvas).toHaveBeenCalledWith(
      expect.any(Blob),
      expect.objectContaining({
        size: 800,
        webpQuality: STANDARD_WEBP_QUALITY,
        backgroundColor: "#FFFFFF"
      })
    );

    const heicFile = new File(["heic"], "IMG_001.HEIC", { type: "image/heic" });
    const heicResult = await processGarmentImage(heicFile, {
      convertHeic,
      preResizeToMaxSide,
      removeBackground,
      composeStandardCanvas
    });

    expect(convertHeic).toHaveBeenCalledTimes(1);
    expect(heicResult.convertedFromHeic).toBe(true);
  });

  it("omite removeBackground cuando skipBackgroundRemoval es true (modo rápido a coste 0)", async () => {
    const preResizeToMaxSide = vi.fn(async (b: Blob) => b);
    const removeBackground = vi.fn(async (b: Blob) => b);
    const composeStandardCanvas = vi.fn(async () => new Blob(["webp"], { type: "image/webp" }));

    const jpgFile = new File(["jpg"], "zapatilla.jpg", { type: "image/jpeg" });
    const result = await processGarmentImage(jpgFile, {
      skipBackgroundRemoval: true,
      preResizeToMaxSide,
      removeBackground,
      composeStandardCanvas
    });

    expect(removeBackground).not.toHaveBeenCalled();
    expect(composeStandardCanvas).toHaveBeenCalledTimes(1);
    expect(result.mimeType).toBe("image/webp");
  });
});
