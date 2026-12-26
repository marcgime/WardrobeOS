import { buildGarmentR2Key, isValidItemId } from "./r2";
import type { AuthorizedUser, WorkerEnv } from "../types";

const GEMINI_MODEL = "gemini-2.5-flash";

const VALID_CATEGORIES = new Set([
  "outerwear",
  "top",
  "bottom",
  "full_body",
  "footwear",
  "accessory"
]);
const VALID_LAYERS = new Set(["base", "mid", "outer", "bottom", "feet", "accessory"]);
const VALID_FITS = new Set(["slim", "regular", "relaxed", "oversize", "wide", "unknown"]);
const VALID_SEASONS = new Set(["spring", "summer", "autumn", "winter"]);
const VALID_STYLE_TAGS = new Set(["casual", "smart-casual", "formal", "sport", "streetwear"]);
const VALID_PATTERNS = new Set(["solid", "striped", "plaid", "graphic", "textured", "other"]);

export interface VisionGarmentAttributes {
  category: "outerwear" | "top" | "bottom" | "full_body" | "footwear" | "accessory";
  subcategory: string;
  layer: "base" | "mid" | "outer" | "bottom" | "feet" | "accessory";
  primaryColor: string;
  secondaryColors: string[];
  fit: "slim" | "regular" | "relaxed" | "oversize" | "wide" | "unknown";
  material: string;
  seasons: Array<"spring" | "summer" | "autumn" | "winter">;
  styleTags: Array<"casual" | "smart-casual" | "formal" | "sport" | "streetwear">;
  pattern: "solid" | "striped" | "plaid" | "graphic" | "textured" | "other";
}

export interface AnalyzeGarmentDeps {
  fetchImpl?: typeof fetch;
}

const VISION_SYSTEM_PROMPT = `Eres un catalogador experto de moda para un armario digital.
Analiza la prenda de la imagen y responde ÚNICAMENTE con un objeto JSON válido sin texto extra ni markdown, con exactamente estas claves:
{
  "category": "outerwear | top | bottom | full_body | footwear | accessory",
  "subcategory": "string en español (ej. camiseta, sobrecamisa, vaquero, zapatilla, abrigo)",
  "layer": "base | mid | outer | bottom | feet | accessory",
  "primaryColor": "string en español en minúsculas",
  "secondaryColors": ["string"],
  "fit": "slim | regular | relaxed | oversize | wide | unknown",
  "material": "string en español en minúsculas (ej. algodón, lana, denim, cuero, lino)",
  "seasons": ["spring", "summer", "autumn", "winter"],
  "styleTags": ["casual", "smart-casual", "formal", "sport", "streetwear"],
  "pattern": "solid | striped | plaid | graphic | textured | other"
}`;

function bytesToBase64(bytes: Uint8Array): string {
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

function stripJsonFences(raw: string): string {
  const trimmed = raw.trim();
  if (trimmed.startsWith("```")) {
    return trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim();
  }
  return trimmed;
}

// @sdd BR-WORKER-04
export function parseAndSanitizeVisionResponse(rawText: string): VisionGarmentAttributes {
  const cleaned = stripJsonFences(rawText);
  const parsed = JSON.parse(cleaned) as Record<string, unknown>;

  const category =
    typeof parsed.category === "string" && VALID_CATEGORIES.has(parsed.category)
      ? (parsed.category as VisionGarmentAttributes["category"])
      : "top";

  const layer =
    typeof parsed.layer === "string" && VALID_LAYERS.has(parsed.layer)
      ? (parsed.layer as VisionGarmentAttributes["layer"])
      : "base";

  const fit =
    typeof parsed.fit === "string" && VALID_FITS.has(parsed.fit)
      ? (parsed.fit as VisionGarmentAttributes["fit"])
      : "unknown";

  const pattern =
    typeof parsed.pattern === "string" && VALID_PATTERNS.has(parsed.pattern)
      ? (parsed.pattern as VisionGarmentAttributes["pattern"])
      : "other";

  const secondaryColors = Array.isArray(parsed.secondaryColors)
    ? parsed.secondaryColors
        .filter((v): v is string => typeof v === "string" && v.trim() !== "")
        .map((v) => v.trim().toLowerCase())
    : [];

  const seasons = Array.isArray(parsed.seasons)
    ? parsed.seasons.filter(
        (v): v is VisionGarmentAttributes["seasons"][number] =>
          typeof v === "string" && VALID_SEASONS.has(v)
      )
    : [];

  const styleTags = Array.isArray(parsed.styleTags)
    ? parsed.styleTags.filter(
        (v): v is VisionGarmentAttributes["styleTags"][number] =>
          typeof v === "string" && VALID_STYLE_TAGS.has(v)
      )
    : [];

  return {
    category,
    subcategory: typeof parsed.subcategory === "string" ? parsed.subcategory.trim() : "",
    layer,
    primaryColor:
      typeof parsed.primaryColor === "string" ? parsed.primaryColor.trim().toLowerCase() : "",
    secondaryColors,
    fit,
    material: typeof parsed.material === "string" ? parsed.material.trim().toLowerCase() : "",
    seasons,
    styleTags,
    pattern
  };
}

function jsonResponse(
  payload: unknown,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders
    }
  });
}

// @sdd CT-03
export async function handleAnalyzeGarment(
  request: Request,
  env: WorkerEnv,
  user: AuthorizedUser,
  corsHeaders: Record<string, string>,
  deps: AnalyzeGarmentDeps = {}
): Promise<Response> {
  if (!env.VISION_API_KEY) {
    return jsonResponse(
      { error: "VISION_NOT_CONFIGURED", message: "VISION_API_KEY no configurada en el Worker." },
      503,
      corsHeaders
    );
  }

  let body: { itemId?: string; imageBase64?: string };
  try {
    body = (await request.json()) as { itemId?: string; imageBase64?: string };
  } catch {
    return jsonResponse(
      { error: "INVALID_JSON", message: "El cuerpo debe ser JSON válido." },
      400,
      corsHeaders
    );
  }

  let base64Image = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";

  if (!base64Image) {
    if (!body.itemId || !isValidItemId(body.itemId)) {
      return jsonResponse(
        { error: "INVALID_ITEM_ID", message: "Se requiere itemId UUID válido o imageBase64." },
        400,
        corsHeaders
      );
    }
    if (!env.WARDROBE_BUCKET) {
      return jsonResponse(
        { error: "R2_UNAVAILABLE", message: "Binding WARDROBE_BUCKET no configurado." },
        500,
        corsHeaders
      );
    }

    const r2Key = buildGarmentR2Key(user.uid, body.itemId);
    const object = await env.WARDROBE_BUCKET.get(r2Key);
    if (!object) {
      return jsonResponse(
        { error: "IMAGE_NOT_FOUND", message: "No se encontró la imagen WebP en R2." },
        404,
        corsHeaders
      );
    }

    const buffer = await object.arrayBuffer();
    base64Image = bytesToBase64(new Uint8Array(buffer));
  }

  const fetchImpl = deps.fetchImpl ?? fetch.bind(globalThis);
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${encodeURIComponent(
    env.VISION_API_KEY
  )}`;

  const geminiRes = await fetchImpl(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: VISION_SYSTEM_PROMPT }]
      },
      contents: [
        {
          role: "user",
          parts: [
            { text: "Cataloga esta prenda en el formato JSON solicitado." },
            {
              inlineData: {
                mimeType: "image/webp",
                data: base64Image
              }
            }
          ]
        }
      ],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0.1
      }
    })
  });

  if (geminiRes.status === 429) {
    return jsonResponse(
      { error: "VISION_QUOTA_EXCEEDED", message: "Cuota de Gemini API temporalmente agotada." },
      429,
      corsHeaders
    );
  }

  if (!geminiRes.ok) {
    return jsonResponse(
      {
        error: "VISION_UPSTREAM_ERROR",
        message: `Gemini API respondió con estado HTTP ${geminiRes.status}.`
      },
      502,
      corsHeaders
    );
  }

  try {
    const geminiJson = (await geminiRes.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };
    const rawText = geminiJson.candidates?.[0]?.content?.parts?.[0]?.text ?? "";
    const attributes = parseAndSanitizeVisionResponse(rawText);
    return jsonResponse({ attributes, rawText }, 200, corsHeaders);
  } catch {
    return jsonResponse(
      { error: "VISION_INVALID_RESPONSE", message: "La respuesta de Gemini no es JSON válido." },
      502,
      corsHeaders
    );
  }
}
