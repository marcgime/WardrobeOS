import { describe, expect, it } from "vitest";
import { verifyAuthorizedUser, type JsonWebKeyWithKid } from "../../../worker/src/auth/verifyToken";
import { handleWorkerRequest } from "../../../worker/src/index";
import type { WorkerEnv } from "../../../worker/src/types";

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) {
    binary += String.fromCharCode(byte);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function encodeJsonBase64Url(value: unknown): string {
  return toBase64Url(new TextEncoder().encode(JSON.stringify(value)));
}

async function createSignedJwt(
  payload: Record<string, unknown>,
  kid = "test-kid-1"
): Promise<{ token: string; publicJwk: JsonWebKeyWithKid }> {
  const keyPair = await crypto.subtle.generateKey(
    {
      name: "RSASSA-PKCS1-v1_5",
      modulusLength: 2048,
      publicExponent: new Uint8Array([1, 0, 1]),
      hash: "SHA-256"
    },
    true,
    ["sign", "verify"]
  );

  const headerSeg = encodeJsonBase64Url({ alg: "RS256", typ: "JWT", kid });
  const payloadSeg = encodeJsonBase64Url(payload);
  const signingInput = new TextEncoder().encode(`${headerSeg}.${payloadSeg}`);
  const signatureBuffer = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5",
    keyPair.privateKey,
    signingInput
  );
  const signatureSeg = toBase64Url(new Uint8Array(signatureBuffer));
  const publicJwk = (await crypto.subtle.exportKey("jwk", keyPair.publicKey)) as JsonWebKeyWithKid;
  publicJwk.kid = kid;

  return { token: `${headerSeg}.${payloadSeg}.${signatureSeg}`, publicJwk };
}

const env: WorkerEnv = {
  FIREBASE_PROJECT_ID: "wardrobe-os-test",
  ALLOWED_ORIGINS: "http://localhost:5173"
};

describe("MOD-worker: verifyAuthorizedUser y enrutador protegido", () => {
  it("rechaza con 401 si falta cabecera Authorization Bearer", async () => {
    const req = new Request("https://worker.test/api/r2/presign-upload", { method: "POST" });
    const result = await verifyAuthorizedUser(req, env);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.status).toBe(401);
      expect(result.error.code).toBe("MISSING_TOKEN");
    }
  });

  it("rechaza con 401 un token expirado", async () => {
    const { token, publicJwk } = await createSignedJwt({
      iss: "https://securetoken.google.com/wardrobe-os-test",
      aud: "wardrobe-os-test",
      sub: "uid-1",
      exp: 1_000
    });

    const req = new Request("https://worker.test/api/r2/presign-upload", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` }
    });

    const result = await verifyAuthorizedUser(req, env, {}, {
      fetchJwks: async () => [publicJwk],
      nowSeconds: () => 2_000
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.status).toBe(401);
      expect(result.error.code).toBe("EXPIRED_TOKEN");
    }
  });

  it("rechaza con 403 si el usuario está en estado pending", async () => {
    const { token, publicJwk } = await createSignedJwt({
      iss: "https://securetoken.google.com/wardrobe-os-test",
      aud: "wardrobe-os-test",
      sub: "uid-pending",
      exp: 9_999_999_999
    });

    const req = new Request("https://worker.test/api/ai/generate-looks", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}` }
    });

    const result = await verifyAuthorizedUser(req, env, {}, {
      fetchJwks: async () => [publicJwk],
      lookupUserAccess: async () => ({ role: "user", status: "pending" }),
      nowSeconds: () => 1_700_000_000
    });

    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.status).toBe(403);
      expect(result.error.code).toBe("USER_NOT_APPROVED");
    }
  });

  it("rechaza con 403 a un usuario aprobado no-admin en /api/admin/refresh-trends", async () => {
    const { token, publicJwk } = await createSignedJwt({
      iss: "https://securetoken.google.com/wardrobe-os-test",
      aud: "wardrobe-os-test",
      sub: "uid-user",
      exp: 9_999_999_999
    });

    const req = new Request("https://worker.test/api/admin/refresh-trends", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        Origin: "http://localhost:5173"
      }
    });

    const res = await handleWorkerRequest(req, env, {
      fetchJwks: async () => [publicJwk],
      lookupUserAccess: async () => ({ role: "user", status: "approved" }),
      nowSeconds: () => 1_700_000_000
    });

    expect(res.status).toBe(403);
    expect(res.headers.get("Access-Control-Allow-Origin")).toBe("http://localhost:5173");
  });

  it("autoriza a un usuario aprobado y responde 200 en /api/health", async () => {
    const healthRes = await handleWorkerRequest(
      new Request("https://worker.test/api/health", { method: "GET" }),
      env
    );
    expect(healthRes.status).toBe(200);

    const { token, publicJwk } = await createSignedJwt({
      iss: "https://securetoken.google.com/wardrobe-os-test",
      aud: "wardrobe-os-test",
      sub: "uid-admin",
      exp: 9_999_999_999
    });

    const res = await handleWorkerRequest(
      new Request("https://worker.test/api/admin/refresh-trends", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          mode: "manual",
          seasonLabel: "Invierno 2026-2027",
          summaryPrompt: "Neutros y lana."
        })
      }),
      env,
      {
        fetchJwks: async () => [publicJwk],
        lookupUserAccess: async () => ({ role: "admin", status: "approved" }),
        nowSeconds: () => 1_700_000_000
      }
    );

    expect(res.status).toBe(200);
  });

  it("delega las rutas no-/api/* al binding ASSETS (PWA Static Assets)", async () => {
    const res = await handleWorkerRequest(
      new Request("https://wardrobe-os.workers.dev/wardrobe", { method: "GET" }),
      {
        ...env,
        ASSETS: {
          async fetch() {
            return new Response("<html>WardrobeOS</html>", {
              status: 200,
              headers: { "Content-Type": "text/html" }
            });
          }
        }
      }
    );

    expect(res.status).toBe(200);
    expect(await res.text()).toContain("WardrobeOS");
  });
});
