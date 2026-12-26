import tokens from "../../../../.ai-harness/design-system/tokens.json";

export const STANDARD_CANVAS_SIZE = 800;
export const STANDARD_PADDING_RATIO = 0.09;
export const STANDARD_WEBP_QUALITY = 0.75;
export const AI_THUMBNAIL_SIZE = 384;
export const AI_THUMBNAIL_QUALITY = 0.65;

export interface ProcessedGarmentBlob {
  blob: Blob;
  width: number;
  height: number;
  mimeType: "image/webp";
  convertedFromHeic: boolean;
  aiThumbnailBase64?: string;
  aiThumbnailMimeType?: "image/jpeg";
}

export interface ImagePipelineDeps {
  skipBackgroundRemoval?: boolean;
  convertHeic?: (file: Blob) => Promise<Blob>;
  preResizeToMaxSide?: (blob: Blob, maxSide: number) => Promise<Blob>;
  removeBackground?: (blob: Blob) => Promise<Blob>;
  composeStandardCanvas?: (
    cutoutBlob: Blob,
    options: {
      size: number;
      paddingRatio: number;
      backgroundColor: string;
      webpQuality: number;
    }
  ) => Promise<Blob>;
  createAiThumbnail?: (finalBlob: Blob) => Promise<{ base64: string; mimeType: "image/jpeg" } | undefined>;
  revokeObjectUrl?: (url: string) => void;
}

// @sdd BR-INGEST-05
export function isHeicFile(file: Pick<File, "type" | "name">): boolean {
  const mime = (file.type ?? "").toLowerCase();
  const name = (file.name ?? "").toLowerCase();
  return (
    mime === "image/heic" ||
    mime === "image/heif" ||
    name.endsWith(".heic") ||
    name.endsWith(".heif")
  );
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxSide = STANDARD_CANVAS_SIZE
): { width: number; height: number } {
  if (width <= 0 || height <= 0) {
    return { width: maxSide, height: maxSide };
  }
  const longest = Math.max(width, height);
  if (longest <= maxSide) {
    return { width: Math.round(width), height: Math.round(height) };
  }
  const scale = maxSide / longest;
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale))
  };
}

export function computeSquarePlacement(
  sourceWidth: number,
  sourceHeight: number,
  canvasSize = STANDARD_CANVAS_SIZE,
  paddingRatio = STANDARD_PADDING_RATIO
): { x: number; y: number; width: number; height: number } {
  const innerSize = canvasSize * (1 - paddingRatio * 2);
  const scaled = computeScaledDimensions(sourceWidth, sourceHeight, innerSize);
  return {
    x: Math.round((canvasSize - scaled.width) / 2),
    y: Math.round((canvasSize - scaled.height) / 2),
    width: scaled.width,
    height: scaled.height
  };
}

async function defaultConvertHeic(file: Blob): Promise<Blob> {
  const mod = await import("heic2any");
  const heic2any = mod.default;
  const converted = await heic2any({
    blob: file,
    toType: "image/jpeg",
    quality: 0.9
  });
  return Array.isArray(converted) ? converted[0] : converted;
}

async function loadImageFromBlob(
  blob: Blob,
  revokeObjectUrl: (url: string) => void
): Promise<HTMLImageElement> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    return await new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error("No se pudo decodificar la imagen seleccionada."));
      img.src = objectUrl;
    });
  } finally {
    revokeObjectUrl(objectUrl);
  }
}

async function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality?: number
): Promise<Blob> {
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (result) => {
        if (!result) {
          reject(new Error(`No se pudo exportar el lienzo a ${mimeType}.`));
          return;
        }
        resolve(result);
      },
      mimeType,
      quality
    );
  });
}

async function defaultPreResizeToMaxSide(
  blob: Blob,
  maxSide: number,
  revokeObjectUrl: (url: string) => void
): Promise<Blob> {
  const img = await loadImageFromBlob(blob, revokeObjectUrl);
  const { width, height } = computeScaledDimensions(img.naturalWidth, img.naturalHeight, maxSide);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Contexto 2D de canvas no disponible.");
  }
  ctx.drawImage(img, 0, 0, width, height);
  return canvasToBlob(canvas, "image/jpeg", 0.92);
}

let cachedBgDevice: "gpu" | "cpu" | null = null;
let preloadPromise: Promise<void> | null = null;

function getInitialBgDevice(): "gpu" | "cpu" {
  if (cachedBgDevice) {
    return cachedBgDevice;
  }
  const hasWebGpu = typeof navigator !== "undefined" && "gpu" in navigator;
  return hasWebGpu ? "gpu" : "cpu";
}

// @sdd BR-INGEST-07
export function preloadBackgroundRemoval(): Promise<void> {
  if (!preloadPromise) {
    preloadPromise = import("@imgly/background-removal")
      .then(({ preload }) =>
        preload({
          model: "isnet_quint8",
          device: getInitialBgDevice(),
          output: { format: "image/webp", quality: 0.85 }
        })
      )
      .catch(() => {
        // Silencioso: si falla la precarga, se reintentará al procesar la primera foto
      });
  }
  return preloadPromise;
}

async function defaultRemoveBackground(blob: Blob): Promise<Blob> {
  const { removeBackground } = await import("@imgly/background-removal");
  const device = getInitialBgDevice();
  try {
    const result = await removeBackground(blob, {
      model: "isnet_quint8",
      device,
      output: { format: "image/webp", quality: 0.85 }
    });
    cachedBgDevice = device;
    return result;
  } catch (error) {
    if (device === "gpu") {
      cachedBgDevice = "cpu";
      return removeBackground(blob, {
        model: "isnet_quint8",
        device: "cpu",
        output: { format: "image/webp", quality: 0.85 }
      });
    }
    throw error;
  }
}

async function defaultComposeStandardCanvas(
  cutoutBlob: Blob,
  options: {
    size: number;
    paddingRatio: number;
    backgroundColor: string;
    webpQuality: number;
  },
  revokeObjectUrl: (url: string) => void
): Promise<Blob> {
  const img = await loadImageFromBlob(cutoutBlob, revokeObjectUrl);
  const canvas = document.createElement("canvas");
  canvas.width = options.size;
  canvas.height = options.size;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Contexto 2D de canvas no disponible.");
  }

  ctx.fillStyle = options.backgroundColor;
  ctx.fillRect(0, 0, options.size, options.size);

  // Nivelación conservadora de luz, contraste y saturación
  ctx.filter = "brightness(1.03) contrast(1.06) saturate(1.05)";
  const placement = computeSquarePlacement(
    img.naturalWidth,
    img.naturalHeight,
    options.size,
    options.paddingRatio
  );
  ctx.drawImage(img, placement.x, placement.y, placement.width, placement.height);
  ctx.filter = "none";

  return canvasToBlob(canvas, "image/webp", options.webpQuality);
}

async function blobToBase64(blob: Blob): Promise<string> {
  const buffer = await blob.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    for (let j = 0; j < chunk.length; j += 1) {
      binary += String.fromCharCode(chunk[j]);
    }
  }
  return btoa(binary);
}

async function defaultCreateAiThumbnail(
  finalBlob: Blob,
  revokeObjectUrl: (url: string) => void
): Promise<{ base64: string; mimeType: "image/jpeg" } | undefined> {
  if (typeof document === "undefined") {
    return undefined;
  }
  try {
    const img = await loadImageFromBlob(finalBlob, revokeObjectUrl);
    const canvas = document.createElement("canvas");
    canvas.width = AI_THUMBNAIL_SIZE;
    canvas.height = AI_THUMBNAIL_SIZE;
    const ctx = canvas.getContext("2d");
    if (!ctx) return undefined;
    ctx.fillStyle = tokens.color.surface.garmentCanvas;
    ctx.fillRect(0, 0, AI_THUMBNAIL_SIZE, AI_THUMBNAIL_SIZE);
    ctx.drawImage(img, 0, 0, AI_THUMBNAIL_SIZE, AI_THUMBNAIL_SIZE);
    const thumbBlob = await canvasToBlob(canvas, "image/jpeg", AI_THUMBNAIL_QUALITY);
    const base64 = await blobToBase64(thumbBlob);
    return { base64, mimeType: "image/jpeg" };
  } catch {
    return undefined;
  }
}

// @sdd CT-01
// @sdd BR-INGEST-02
export async function processGarmentImage(
  file: File,
  deps: ImagePipelineDeps = {}
): Promise<ProcessedGarmentBlob> {
  const revokeObjectUrl = deps.revokeObjectUrl ?? ((url: string) => URL.revokeObjectURL(url));
  const convertedFromHeic = isHeicFile(file);

  const workingBlob = convertedFromHeic
    ? await (deps.convertHeic ?? defaultConvertHeic)(file)
    : file;

  const resizedBlob = await (
    deps.preResizeToMaxSide ??
    ((blob: Blob, maxSide: number) => defaultPreResizeToMaxSide(blob, maxSide, revokeObjectUrl))
  )(workingBlob, STANDARD_CANVAS_SIZE);

  const cutoutBlob = deps.skipBackgroundRemoval
    ? resizedBlob
    : await (deps.removeBackground ?? defaultRemoveBackground)(resizedBlob);

  const finalWebp = await (
    deps.composeStandardCanvas ??
    ((blob, opts) => defaultComposeStandardCanvas(blob, opts, revokeObjectUrl))
  )(cutoutBlob, {
    size: STANDARD_CANVAS_SIZE,
    paddingRatio: STANDARD_PADDING_RATIO,
    backgroundColor: tokens.color.surface.garmentCanvas,
    webpQuality: STANDARD_WEBP_QUALITY
  });

  const aiThumb = deps.createAiThumbnail
    ? await deps.createAiThumbnail(finalWebp)
    : deps.composeStandardCanvas
      ? undefined
      : await defaultCreateAiThumbnail(finalWebp, revokeObjectUrl);

  return {
    blob: finalWebp,
    width: STANDARD_CANVAS_SIZE,
    height: STANDARD_CANVAS_SIZE,
    mimeType: "image/webp",
    convertedFromHeic,
    ...(aiThumb
      ? { aiThumbnailBase64: aiThumb.base64, aiThumbnailMimeType: aiThumb.mimeType }
      : {})
  };
}

export const ImagePipelineEngine = {
  isHeicFile,
  computeScaledDimensions,
  computeSquarePlacement,
  preloadBackgroundRemoval,
  processGarmentImage
};
