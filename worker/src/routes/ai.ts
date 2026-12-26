import { buildGarmentR2Key, isValidItemId } from "./r2";
import type { AuthorizedUser, WorkerEnv } from "../types";

const GEMINI_VISION_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-3.6-flash",
  "gemini-flash-latest"
] as const;

const DEFAULT_MODEL_TIMEOUT_MS = 12_000;

const EXCLUDED_MODEL_KEYWORDS = ["tts", "audio", "embedding", "live", "image", "robotics"];

async function discoverGeminiFlashModels(
  apiKey: string,
  fetchImpl: typeof fetch
): Promise<string[]> {
  try {
    const res = await fetchImpl(
      `https://generativelanguage.googleapis.com/v1beta/models?key=${encodeURIComponent(apiKey)}`,
      { method: "GET" }
    );
    if (!res.ok) return [];
    const data = (await res.json()) as {
      models?: Array<{ name?: string; supportedGenerationMethods?: string[] }>;
    };
    const candidates = (data.models ?? [])
      .filter((m) => {
        const name = (m.name ?? "").toLowerCase();
        const methods = m.supportedGenerationMethods ?? [];
        return (
          name.includes("gemini") &&
          name.includes("flash") &&
          methods.includes("generateContent") &&
          !EXCLUDED_MODEL_KEYWORDS.some((kw) => name.includes(kw))
        );
      })
      .map((m) => (m.name ?? "").replace(/^models\//, ""))
      .filter(Boolean);
    return candidates.sort((a, b) => b.localeCompare(a));
  } catch {
    return [];
  }
}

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
  modelTimeoutMs?: number;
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
  const unfenced = trimmed.startsWith("```")
    ? trimmed.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "").trim()
    : trimmed;
  const firstBrace = unfenced.indexOf("{");
  const lastBrace = unfenced.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return unfenced.slice(firstBrace, lastBrace + 1);
  }
  return unfenced;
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
  const visionApiKey = (env.VISION_API_KEY ?? "").trim();
  if (!visionApiKey) {
    return jsonResponse(
      { error: "VISION_NOT_CONFIGURED", message: "VISION_API_KEY no configurada en el Worker." },
      503,
      corsHeaders
    );
  }

  let body: { itemId?: string; imageBase64?: string; mimeType?: string };
  try {
    body = (await request.json()) as { itemId?: string; imageBase64?: string; mimeType?: string };
  } catch {
    return jsonResponse(
      { error: "INVALID_JSON", message: "El cuerpo debe ser JSON válido." },
      400,
      corsHeaders
    );
  }

  let base64Image = typeof body.imageBase64 === "string" ? body.imageBase64.trim() : "";
  const imageMimeType =
    body.mimeType === "image/jpeg" || body.mimeType === "image/webp" || body.mimeType === "image/png"
      ? body.mimeType
      : "image/webp";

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
  const modelTimeoutMs = deps.modelTimeoutMs ?? DEFAULT_MODEL_TIMEOUT_MS;
  let lastStatus = 502;
  let lastUpstreamDetail = "";
  let allReturned404 = true;

  const callGeminiModel = async (
    model: string,
    includeMinimalThinking: boolean
  ): Promise<Response | null> => {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(
      visionApiKey
    )}`;

    const generationConfig: Record<string, unknown> = {
      responseMimeType: "application/json",
      temperature: 0.1,
      maxOutputTokens: 256
    };
    if (includeMinimalThinking && model.startsWith("gemini-3")) {
      // Minimiza el razonamiento interno de Gemini 3 Flash para respuestas rápidas (1-3 s)
      generationConfig.thinkingConfig = { thinkingLevel: "MINIMAL" };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), modelTimeoutMs);
    try {
      return await fetchImpl(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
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
                    mimeType: imageMimeType,
                    data: base64Image
                  }
                }
              ]
            }
          ],
          generationConfig
        })
      });
    } catch {
      lastStatus = 504;
      lastUpstreamDetail = `Tiempo de espera agotado en ${model} (${modelTimeoutMs} ms).`;
      allReturned404 = false;
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  const tryModels = async (models: ReadonlyArray<string>): Promise<Response | null> => {
    for (const model of models) {
      let geminiRes = await callGeminiModel(model, true);
      if (!geminiRes) {
        continue;
      }

      if (geminiRes.status === 400 && model.startsWith("gemini-3")) {
        geminiRes = await callGeminiModel(model, false);
        if (!geminiRes) {
          continue;
        }
      }

      if (!geminiRes.ok) {
        lastStatus = geminiRes.status;
        if (geminiRes.status !== 404) {
          allReturned404 = false;
        }
        try {
          const errBody = (await geminiRes.json()) as { error?: { message?: string } };
          lastUpstreamDetail = errBody.error?.message ?? "";
        } catch {
          lastUpstreamDetail = "";
        }
        // Reintenta con el siguiente modelo gratuito ante 404/429/5xx
        if (geminiRes.status === 404 || geminiRes.status === 429 || geminiRes.status >= 500) {
          continue;
        }
        return jsonResponse(
          {
            error: "VISION_UPSTREAM_ERROR",
            message: lastUpstreamDetail
              ? `Gemini API (${geminiRes.status}): ${lastUpstreamDetail}`
              : `Gemini API respondió con estado HTTP ${geminiRes.status}.`
          },
          502,
          corsHeaders
        );
      }

      allReturned404 = false;
      try {
        const geminiJson = (await geminiRes.json()) as {
          candidates?: Array<{
            content?: { parts?: Array<{ text?: string; thought?: boolean }> };
          }>;
        };
        const parts = geminiJson.candidates?.[0]?.content?.parts ?? [];
        const rawText =
          parts.find((part) => !part.thought && typeof part.text === "string" && part.text.trim() !== "")
            ?.text ??
          parts.find((part) => typeof part.text === "string")?.text ??
          "";
        const attributes = parseAndSanitizeVisionResponse(rawText);
        return jsonResponse({ attributes, rawText }, 200, corsHeaders);
      } catch {
        lastStatus = 502;
        lastUpstreamDetail = "La respuesta de Gemini no contiene un JSON válido.";
      }
    }
    return null;
  };

  const primaryResponse = await tryModels(GEMINI_VISION_MODELS);
  if (primaryResponse) {
    return primaryResponse;
  }

  if (allReturned404) {
    const discovered = (await discoverGeminiFlashModels(visionApiKey, fetchImpl)).filter(
      (m) => !(GEMINI_VISION_MODELS as ReadonlyArray<string>).includes(m)
    );
    if (discovered.length > 0) {
      const discoveredResponse = await tryModels(discovered.slice(0, 3));
      if (discoveredResponse) {
        return discoveredResponse;
      }
    }
  }

  if (lastStatus === 429) {
    return jsonResponse(
      { error: "VISION_QUOTA_EXCEEDED", message: "Cuota de Gemini API temporalmente agotada." },
      429,
      corsHeaders
    );
  }

  return jsonResponse(
    {
      error: "VISION_UPSTREAM_ERROR",
      message: lastUpstreamDetail
        ? `Gemini API (${lastStatus}): ${lastUpstreamDetail}`
        : `Gemini API respondió con estado HTTP ${lastStatus}.`
    },
    502,
    corsHeaders
  );
}

export interface CompactCatalogEntry {
  id: string;
  cat: string;
  sub: string;
  layer: string;
  color: string;
  fit: string;
  mat: string;
  tags: string[];
}

export interface RawGeneratedLook {
  title?: string;
  slots?: {
    outerwear?: string | null;
    midLayer?: string | null;
    top?: string | null;
    bottom?: string | null;
    fullBody?: string | null;
    footwear?: string | null;
    accessories?: string[];
  };
  rationale?: string;
}

const DEEPSEEK_API_URL = "https://api.deepseek.com/chat/completions";

// @sdd BR-WORKER-05
const STYLIST_SYSTEM_PROMPT = `Eres un estilista personal minimalista y experto en moda.
Debes crear entre 3 y 4 propuestas distintas de looks a partir de la prenda base indicada usando ÚNICAMENTE los IDs reales del catálogo proporcionado.
NUNCA inventes un ID que no esté en el catálogo ni repitas el mismo ID en dos slots distintos del mismo look.

Reglas estrictas de apilado de capas y completitud del look:
1. Cada slot debe corresponder al tipo/capa de la prenda: outerwear (layer "outer" o cat "outerwear"), midLayer (layer "mid"), top (capa base: layer "base" o cat "top"), bottom (cat "bottom" o layer "bottom"), fullBody (cat "full_body"), footwear (cat "footwear" o layer "feet"), accessories (cat "accessory").
2. Si recomiendas una capa intermedia (midLayer), DEBES recomendar también una capa base (top) compatible del catálogo (salvo si el look usa fullBody o no existe ninguna prenda base en el catálogo).
3. Si recomiendas una capa exterior (outerwear), DEBES recomendar también una capa intermedia (midLayer) y una capa base (top), además de parte inferior (bottom) y calzado (footwear), formando un look completo de 5 prendas (salvo si usas fullBody o si el catálogo no tiene prendas de alguna de esas capas).
4. Salvo que el catálogo carezca de ellas, todo look debe incluir parte inferior (bottom) —o cuerpo entero (fullBody)— y calzado (footwear).

Responde ÚNICAMENTE con un objeto JSON válido con exactamente esta estructura:
{
  "looks": [
    {
      "title": "Nombre corto del look",
      "slots": {
        "outerwear": "itemId_o_null",
        "midLayer": "itemId_o_null",
        "top": "itemId_o_null",
        "bottom": "itemId_o_null",
        "fullBody": "itemId_o_null",
        "footwear": "itemId_o_null",
        "accessories": ["itemId"]
      },
      "rationale": "Frase breve en español (máx. 20 palabras) explicando por qué funciona."
    }
  ]
}`;

export function clampWords(text: string, maxWords: number): string {
  const words = text.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) {
    return words.join(" ");
  }
  return words.slice(0, maxWords).join(" ");
}

export async function handleGenerateLooks(
  request: Request,
  env: WorkerEnv,
  _user: AuthorizedUser,
  corsHeaders: Record<string, string>,
  deps: AnalyzeGarmentDeps = {}
): Promise<Response> {
  if (!env.DEEPSEEK_API_KEY) {
    return jsonResponse(
      { error: "DEEPSEEK_NOT_CONFIGURED", message: "DEEPSEEK_API_KEY no configurada en el Worker." },
      503,
      corsHeaders
    );
  }

  let body: {
    baseItemId?: string;
    mode?: "trends" | "free_combo";
    catalog?: CompactCatalogEntry[];
    trendsSummary?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(
      { error: "INVALID_JSON", message: "El cuerpo debe ser JSON válido." },
      400,
      corsHeaders
    );
  }

  if (
    !body.baseItemId ||
    (body.mode !== "trends" && body.mode !== "free_combo") ||
    !Array.isArray(body.catalog) ||
    body.catalog.length === 0
  ) {
    return jsonResponse(
      {
        error: "INVALID_PAYLOAD",
        message: "Se requiere baseItemId, mode (trends | free_combo) y catalog no vacío."
      },
      400,
      corsHeaders
    );
  }

  const trendsBlock =
    body.mode === "trends" && body.trendsSummary?.trim()
      ? `\n\nTendencias actuales a priorizar:\n${clampWords(body.trendsSummary, 400)}`
      : "\n\nModo combinatoria libre: ignora tendencias y prioriza armonía cromática, contraste de volúmenes, texturas y coherencia de capas.";

  const userPrompt = `Prenda base obligatoria (debe aparecer en cada look): ${body.baseItemId}${trendsBlock}\n\nCatálogo compacto disponible:\n${JSON.stringify(
    body.catalog
  )}`;

  const fetchImpl = deps.fetchImpl ?? fetch.bind(globalThis);
  const deepseekRes = await fetchImpl(DEEPSEEK_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      temperature: 0.4,
      response_format: { type: "json_object" },
      messages: [
        { role: "system", content: STYLIST_SYSTEM_PROMPT },
        { role: "user", content: userPrompt }
      ]
    })
  });

  if (!deepseekRes.ok) {
    return jsonResponse(
      {
        error: "DEEPSEEK_UPSTREAM_ERROR",
        message: `DeepSeek API respondió con estado HTTP ${deepseekRes.status}.`
      },
      502,
      corsHeaders
    );
  }

  try {
    const completion = (await deepseekRes.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
    };
    const rawContent = completion.choices?.[0]?.message?.content ?? "";
    const parsed = JSON.parse(stripJsonFences(rawContent)) as { looks?: RawGeneratedLook[] };
    if (!Array.isArray(parsed.looks)) {
      throw new Error("Formato sin array looks.");
    }
    return jsonResponse({ looks: parsed.looks.slice(0, 4) }, 200, corsHeaders);
  } catch {
    return jsonResponse(
      {
        error: "DEEPSEEK_INVALID_RESPONSE",
        message: "La respuesta de DeepSeek no contiene el JSON esperado de looks."
      },
      502,
      corsHeaders
    );
  }
}

export async function handleRefreshTrends(
  request: Request,
  env: WorkerEnv,
  adminUser: AuthorizedUser,
  corsHeaders: Record<string, string>,
  deps: AnalyzeGarmentDeps = {}
): Promise<Response> {
  let body: { mode?: "auto" | "manual"; seasonLabel?: string; summaryPrompt?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return jsonResponse(
      { error: "INVALID_JSON", message: "El cuerpo debe ser JSON válido." },
      400,
      corsHeaders
    );
  }

  const seasonLabel = (body.seasonLabel ?? "Invierno 2026-2027").trim() || "Invierno 2026-2027";
  const nowIso = new Date().toISOString();

  if (body.mode === "manual") {
    const summary = clampWords(body.summaryPrompt ?? "", 400);
    if (!summary) {
      return jsonResponse(
        { error: "EMPTY_TRENDS", message: "El texto de tendencias no puede estar vacío." },
        400,
        corsHeaders
      );
    }
    return jsonResponse(
      {
        seasonLabel,
        summaryPrompt: summary,
        updatedBy: adminUser.uid,
        updatedAt: nowIso
      },
      200,
      corsHeaders
    );
  }

  if (!env.DEEPSEEK_API_KEY) {
    return jsonResponse(
      { error: "DEEPSEEK_NOT_CONFIGURED", message: "DEEPSEEK_API_KEY no configurada en el Worker." },
      503,
      corsHeaders
    );
  }

  const fetchImpl = deps.fetchImpl ?? fetch.bind(globalThis);
  const deepseekRes = await fetchImpl(DEEPSEEK_API_URL, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.DEEPSEEK_API_KEY}`
    },
    body: JSON.stringify({
      model: "deepseek-chat",
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content:
            "Sintetiza en español y en máximo 350 palabras las tendencias actuales de moda (siluetas, paletas cromáticas, combinaciones de capas, materiales y calzado) para guiar a un estilista IA. Sin markdown ni listas largas."
        },
        {
          role: "user",
          content: `Genera el resumen de tendencias para la temporada: ${seasonLabel}.`
        }
      ]
    })
  });

  if (!deepseekRes.ok) {
    return jsonResponse(
      {
        error: "DEEPSEEK_UPSTREAM_ERROR",
        message: `DeepSeek API respondió con estado HTTP ${deepseekRes.status}.`
      },
      502,
      corsHeaders
    );
  }

  const completion = (await deepseekRes.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  const content = clampWords(completion.choices?.[0]?.message?.content ?? "", 400);

  return jsonResponse(
    {
      seasonLabel,
      summaryPrompt: content,
      updatedBy: adminUser.uid,
      updatedAt: nowIso
    },
    200,
    corsHeaders
  );
}
