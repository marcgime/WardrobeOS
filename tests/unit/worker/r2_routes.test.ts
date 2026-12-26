import { describe, expect, it } from "vitest";
import {
  buildGarmentR2Key,
  handleDeleteObject,
  handleGetObject,
  handleUploadObject
} from "../../../worker/src/routes/r2";
import type {
  AuthorizedUser,
  R2BucketBinding,
  R2HttpMetadata,
  R2ObjectLike,
  WorkerEnv
} from "../../../worker/src/types";

function createMemoryR2Bucket(): R2BucketBinding & { keys: () => string[] } {
  const store = new Map<string, { data: Uint8Array; httpMetadata?: R2HttpMetadata }>();

  return {
    keys: () => Array.from(store.keys()),
    async put(key, value, options) {
      const bytes =
        value instanceof Uint8Array
          ? value
          : value instanceof ArrayBuffer
            ? new Uint8Array(value)
            : new TextEncoder().encode(String(value));
      store.set(key, { data: bytes, httpMetadata: options?.httpMetadata });
      const obj: R2ObjectLike = {
        key,
        size: bytes.byteLength,
        httpMetadata: options?.httpMetadata,
        async arrayBuffer() {
          return bytes.slice().buffer;
        }
      };
      return obj;
    },
    async get(key) {
      const entry = store.get(key);
      if (!entry) return null;
      return {
        key,
        size: entry.data.byteLength,
        httpMetadata: entry.httpMetadata,
        async arrayBuffer() {
          return entry.data.slice().buffer;
        }
      };
    },
    async delete(key) {
      store.delete(key);
    }
  };
}

const VALID_UUID = "11111111-2222-4333-8444-555555555555";
const userA: AuthorizedUser = { uid: "uid-alice", role: "user", status: "approved" };
const userB: AuthorizedUser = { uid: "uid-bob", role: "user", status: "approved" };

describe("MOD-worker: R2 Binding privado (r2.ts)", () => {
  it("construye claves estrictas /{uid}/{itemId}.webp y rechaza path traversal", () => {
    expect(buildGarmentR2Key("uid-alice", VALID_UUID)).toBe(`uid-alice/${VALID_UUID}.webp`);
    expect(() => buildGarmentR2Key("uid-alice", "../otro")).toThrow();
    expect(() => buildGarmentR2Key("../admin", VALID_UUID)).toThrow();
  });

  it("sube, lee y borra WebP manteniendo aislamiento estricto por uid", async () => {
    const bucket = createMemoryR2Bucket();
    const env: WorkerEnv = { FIREBASE_PROJECT_ID: "wardrobeos-2d9e0", WARDROBE_BUCKET: bucket };
    const payload = new Uint8Array([82, 73, 70, 70, 1, 2, 3, 4]);

    const uploadReq = new Request(`https://worker.test/api/r2/object/${VALID_UUID}`, {
      method: "PUT",
      headers: { "Content-Type": "image/webp" },
      body: payload
    });

    const uploadRes = await handleUploadObject(uploadReq, env, userA, VALID_UUID, {});
    expect(uploadRes.status).toBe(201);
    expect(bucket.keys()).toEqual([`uid-alice/${VALID_UUID}.webp`]);

    // Otro usuario no puede leer el objeto de userA
    const forbiddenGet = await handleGetObject(env, userB, VALID_UUID, {});
    expect(forbiddenGet.status).toBe(404);

    // El propietario sí puede leerlo con Cache-Control privado inmutable
    const ownGet = await handleGetObject(env, userA, VALID_UUID, {});
    expect(ownGet.status).toBe(200);
    expect(ownGet.headers.get("Content-Type")).toBe("image/webp");
    expect(ownGet.headers.get("Cache-Control")).toContain("immutable");

    // Borrado elimina el objeto del propietario
    const delRes = await handleDeleteObject(env, userA, VALID_UUID, {});
    expect(delRes.status).toBe(200);
    expect(bucket.keys()).toEqual([]);
  });

  it("rechaza Content-Type distinto de image/webp con 415", async () => {
    const bucket = createMemoryR2Bucket();
    const env: WorkerEnv = { FIREBASE_PROJECT_ID: "wardrobeos-2d9e0", WARDROBE_BUCKET: bucket };

    const req = new Request(`https://worker.test/api/r2/object/${VALID_UUID}`, {
      method: "PUT",
      headers: { "Content-Type": "image/jpeg" },
      body: new Uint8Array([1, 2, 3])
    });

    const res = await handleUploadObject(req, env, userA, VALID_UUID, {});
    expect(res.status).toBe(415);
  });
});
