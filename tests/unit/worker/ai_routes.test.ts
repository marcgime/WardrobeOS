import { describe, expect, it, vi } from "vitest";
import {
  handleAnalyzeGarment,
  handleGenerateLooks,
  handleRefreshTrends,
  parseAndSanitizeVisionResponse
} from "../../../worker/src/routes/ai";
import type { AuthorizedUser, R2BucketBinding, WorkerEnv } from "../../../worker/src/types";

const VALID_UUID = "11111111-2222-4333-8444-555555555555";
const user: AuthorizedUser = { uid: "uid-1", role: "user", status: "approved" };

function mockBucketWithWebp(key: string): R2BucketBinding {
  const bytes = new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4]);
  return {
    async get(requestedKey) {
      if (requestedKey !== key) return null;
      return {
        key: requestedKey,
        size: bytes.byteLength,
        httpMetadata: { contentType: "image/webp" },
        async arrayBuffer() {
          return bytes.slice().buffer;
        }
      };
    },
    async put() {
      return null;
    },
    async delete() {
      return undefined;
    }
  };
}

describe("MOD-worker: Gemini Vision (ai.ts)", () => {
  it("parsea y sanea enums inválidos y bloques markdown en la respuesta de visión", () => {
    const raw = `\`\`\`json
    {
      "category": "outerwear",
      "subcategory": "Sobrecamisa",
      "layer": "inventado",
      "primaryColor": "Azul Marino",
      "secondaryColors": ["Crudo", ""],
      "fit": "relaxed",
      "material": "Algodón",
      "seasons": ["autumn", "winter", "monsoon"],
      "styleTags": ["smart-casual", "invalid-tag"],
      "pattern": "plaid"
    }
    \`\`\``;

    const attrs = parseAndSanitizeVisionResponse(raw);
    expect(attrs.category).toBe("outerwear");
    expect(attrs.layer).toBe("base");
    expect(attrs.primaryColor).toBe("azul marino");
    expect(attrs.secondaryColors).toEqual(["crudo"]);
    expect(attrs.seasons).toEqual(["autumn", "winter"]);
    expect(attrs.styleTags).toEqual(["smart-casual"]);
    expect(attrs.pattern).toBe("plaid");
  });

  it("lee la imagen desde WARDROBE_BUCKET y devuelve atributos saneados de Gemini", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      category: "top",
                      subcategory: "camiseta",
                      layer: "base",
                      primaryColor: "blanco",
                      secondaryColors: [],
                      fit: "regular",
                      material: "algodón",
                      seasons: ["spring", "summer"],
                      styleTags: ["casual"],
                      pattern: "solid"
                    })
                  }
                ]
              }
            }
          ]
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const env: WorkerEnv = {
      FIREBASE_PROJECT_ID: "wardrobeos-2d9e0",
      VISION_API_KEY: "test-gemini-key",
      WARDROBE_BUCKET: mockBucketWithWebp(`uid-1/${VALID_UUID}.webp`)
    };

    const req = new Request("https://worker.test/api/ai/analyze-garment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: VALID_UUID })
    });

    const res = await handleAnalyzeGarment(req, env, user, {}, { fetchImpl: fetchMock });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { attributes: { category: string; primaryColor: string } };
    expect(json.attributes.category).toBe("top");
    expect(json.attributes.primaryColor).toBe("blanco");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, firstInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    const sentBody = JSON.parse(String(firstInit.body)) as {
      generationConfig?: { thinkingConfig?: { thinkingLevel?: string } };
    };
    expect(sentBody.generationConfig?.thinkingConfig?.thinkingLevel).toBe("MINIMAL");
  });

  it("propaga 429 si Gemini agota la cuota gratuita", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("Quota exceeded", { status: 429 }));
    const env: WorkerEnv = {
      FIREBASE_PROJECT_ID: "wardrobeos-2d9e0",
      VISION_API_KEY: "test-gemini-key",
      WARDROBE_BUCKET: mockBucketWithWebp(`uid-1/${VALID_UUID}.webp`)
    };

    const req = new Request("https://worker.test/api/ai/analyze-garment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: VALID_UUID })
    });

    const res = await handleAnalyzeGarment(req, env, user, {}, { fetchImpl: fetchMock });
    expect(res.status).toBe(429);
  });

  it("ignora partes thought de gemini-2.5-flash y usa fallback gratuito a gemini-2.0-flash si falla el primario", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ error: { message: "Model overloaded" } }), { status: 503 })
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    { thought: true, text: "Analizando la zapatilla..." },
                    {
                      text: JSON.stringify({
                        category: "footwear",
                        subcategory: "zapatilla",
                        layer: "feet",
                        primaryColor: "negro",
                        secondaryColors: ["blanco"],
                        fit: "regular",
                        material: "cuero",
                        seasons: ["spring", "autumn"],
                        styleTags: ["casual"],
                        pattern: "solid"
                      })
                    }
                  ]
                }
              }
            ]
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const env: WorkerEnv = {
      FIREBASE_PROJECT_ID: "wardrobeos-2d9e0",
      VISION_API_KEY: "test-gemini-key",
      WARDROBE_BUCKET: mockBucketWithWebp(`uid-1/${VALID_UUID}.webp`)
    };

    const req = new Request("https://worker.test/api/ai/analyze-garment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: VALID_UUID })
    });

    const res = await handleAnalyzeGarment(req, env, user, {}, { fetchImpl: fetchMock });
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const json = (await res.json()) as {
      attributes: { category: string; subcategory: string; primaryColor: string };
    };
    expect(json.attributes.category).toBe("footwear");
    expect(json.attributes.subcategory).toBe("zapatilla");
    expect(json.attributes.primaryColor).toBe("negro");
  });

  it("autodescubre un modelo Flash disponible vía /v1beta/models si todos los estáticos devuelven 404", async () => {
    const fetchMock = vi.fn().mockImplementation(async (url: string) => {
      if (url.includes("/v1beta/models?")) {
        return new Response(
          JSON.stringify({
            models: [
              {
                name: "models/gemini-4.0-flash",
                supportedGenerationMethods: ["generateContent"]
              }
            ]
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      if (url.includes("gemini-4.0-flash:generateContent")) {
        return new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        category: "bottom",
                        subcategory: "pantalón vaquero",
                        layer: "bottom",
                        primaryColor: "azul",
                        secondaryColors: [],
                        fit: "regular",
                        material: "denim",
                        seasons: ["autumn", "winter"],
                        styleTags: ["casual"],
                        pattern: "solid"
                      })
                    }
                  ]
                }
              }
            ]
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        );
      }
      return new Response(JSON.stringify({ error: { message: "Model retired" } }), {
        status: 404
      });
    });

    const env: WorkerEnv = {
      FIREBASE_PROJECT_ID: "wardrobeos-2d9e0",
      VISION_API_KEY: "  test-gemini-key \n",
      WARDROBE_BUCKET: mockBucketWithWebp(`uid-1/${VALID_UUID}.webp`)
    };

    const req = new Request("https://worker.test/api/ai/analyze-garment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ itemId: VALID_UUID })
    });

    const res = await handleAnalyzeGarment(req, env, user, {}, { fetchImpl: fetchMock });
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      attributes: { category: string; primaryColor: string };
    };
    expect(json.attributes.category).toBe("bottom");
    expect(json.attributes.primaryColor).toBe("azul");
  });

  it("salta al siguiente modelo si el primario excede modelTimeoutMs y respeta mimeType de miniatura", async () => {
    const fetchMock = vi
      .fn()
      .mockImplementationOnce((_url: string, init?: RequestInit) => {
        return new Promise((_resolve, reject) => {
          init?.signal?.addEventListener("abort", () => {
            reject(new DOMException("Aborted", "AbortError"));
          });
        });
      })
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            candidates: [
              {
                content: {
                  parts: [
                    {
                      text: JSON.stringify({
                        category: "outerwear",
                        subcategory: "chaqueta",
                        layer: "outer",
                        primaryColor: "azul marino",
                        secondaryColors: [],
                        fit: "regular",
                        material: "algodón",
                        seasons: ["autumn", "winter"],
                        styleTags: ["casual"],
                        pattern: "solid"
                      })
                    }
                  ]
                }
              }
            ]
          }),
          { status: 200, headers: { "Content-Type": "application/json" } }
        )
      );

    const env: WorkerEnv = {
      FIREBASE_PROJECT_ID: "wardrobeos-2d9e0",
      VISION_API_KEY: "test-gemini-key"
    };

    const req = new Request("https://worker.test/api/ai/analyze-garment", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        itemId: VALID_UUID,
        imageBase64: "AAAA",
        mimeType: "image/jpeg"
      })
    });

    const res = await handleAnalyzeGarment(
      req,
      env,
      user,
      {},
      { fetchImpl: fetchMock, modelTimeoutMs: 25 }
    );
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const [, secondInit] = fetchMock.mock.calls[1] as [string, RequestInit];
    expect(String(secondInit.body)).toContain('"mimeType":"image/jpeg"');
  });

  it("genera 3-4 looks en JSON estricto llamando a DeepSeek", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [
            {
              message: {
                content: JSON.stringify({
                  looks: [
                    {
                      title: "Minimalista urbano",
                      slots: {
                        outerwear: null,
                        midLayer: null,
                        top: "item-1",
                        bottom: "item-2",
                        fullBody: null,
                        footwear: null,
                        accessories: []
                      },
                      rationale: "Contraste limpio de neutros."
                    }
                  ]
                })
              }
            }
          ]
        }),
        { status: 200, headers: { "Content-Type": "application/json" } }
      )
    );

    const env: WorkerEnv = {
      FIREBASE_PROJECT_ID: "wardrobeos-2d9e0",
      DEEPSEEK_API_KEY: "test-deepseek-key"
    };

    const req = new Request("https://worker.test/api/ai/generate-looks", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        baseItemId: "item-1",
        mode: "free_combo",
        catalog: [
          { id: "item-1", cat: "top", sub: "camiseta", layer: "base", color: "blanco", fit: "regular", mat: "algodón", tags: ["casual"] }
        ]
      })
    });

    const res = await handleGenerateLooks(req, env, user, {}, { fetchImpl: fetchMock });
    expect(res.status).toBe(200);
    const json = (await res.json()) as { looks: Array<{ title: string }> };
    expect(json.looks[0].title).toBe("Minimalista urbano");

    const [, deepseekInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    const deepseekBody = JSON.parse(String(deepseekInit.body)) as {
      messages: Array<{ role: string; content: string }>;
    };
    const systemPrompt = deepseekBody.messages.find((m) => m.role === "system")?.content ?? "";
    expect(systemPrompt).toContain("midLayer");
    expect(systemPrompt).toContain("outerwear");
    expect(systemPrompt).toContain("5 prendas");
  });

  it("permite refrescar tendencias manualmente en /api/admin/refresh-trends", async () => {
    const env: WorkerEnv = { FIREBASE_PROJECT_ID: "wardrobeos-2d9e0" };
    const req = new Request("https://worker.test/api/admin/refresh-trends", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        mode: "manual",
        seasonLabel: "Invierno 2026-2027",
        summaryPrompt: "Siluetas limpias y tonos piedra."
      })
    });
    const res = await handleRefreshTrends(req, env, { ...user, role: "admin" }, {});
    expect(res.status).toBe(200);
  });
});
