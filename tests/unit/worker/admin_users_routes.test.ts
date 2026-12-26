import { describe, expect, it, vi } from "vitest";
import { handleDeleteUserCascade } from "../../../worker/src/routes/adminUsers";
import type { AuthorizedUser, R2BucketBinding, WorkerEnv } from "../../../worker/src/types";

const adminUser: AuthorizedUser = { uid: "uid-admin", role: "admin", status: "approved" };

describe("MOD-worker: handleDeleteUserCascade (DELETE /api/admin/users/:uid)", () => {
  it("impide al administrador eliminarse a sí mismo con 400", async () => {
    const env: WorkerEnv = { FIREBASE_PROJECT_ID: "wardrobeos-2d9e0" };
    const res = await handleDeleteUserCascade(env, adminUser, "uid-admin", {});
    expect(res.status).toBe(400);
  });

  it("devuelve 503 si falta el secreto FIREBASE_SERVICE_ACCOUNT_JSON", async () => {
    const env: WorkerEnv = { FIREBASE_PROJECT_ID: "wardrobeos-2d9e0" };
    const res = await handleDeleteUserCascade(env, adminUser, "uid-guest", {});
    expect(res.status).toBe(503);
  });

  it("elimina en cascada Firebase Auth, objetos R2 y documentos Firestore del usuario", async () => {
    const deletedR2Keys: string[] = [];
    const bucket: R2BucketBinding = {
      async get() {
        return null;
      },
      async put() {
        return null;
      },
      async delete(key) {
        deletedR2Keys.push(key);
      },
      async list() {
        return {
          objects: [{ key: "uid-guest/item-1.webp" }, { key: "uid-guest/item-2.webp" }],
          truncated: false
        };
      }
    };

    const fetchMock = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      const url = String(input);
      if (url.endsWith("/documents/users/uid-guest") && (!init?.method || init.method === "GET")) {
        return new Response(
          JSON.stringify({ fields: { email: { stringValue: "invitado@gmail.com" } } }),
          { status: 200 }
        );
      }
      if (url.includes("accounts:delete")) {
        return new Response(JSON.stringify({ kind: "identitytoolkit#DeleteAccountResponse" }), {
          status: 200
        });
      }
      if (url.includes(":runQuery")) {
        return new Response(
          JSON.stringify([
            {
              document: {
                name: "projects/wardrobeos-2d9e0/databases/(default)/documents/items/item-1"
              }
            }
          ]),
          { status: 200 }
        );
      }
      return new Response("{}", { status: 200 });
    });

    const env: WorkerEnv = {
      FIREBASE_PROJECT_ID: "wardrobeos-2d9e0",
      FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
        client_email: "firebase-adminsdk@wardrobeos-2d9e0.iam.gserviceaccount.com",
        private_key: "-----BEGIN PRIVATE KEY-----\nMOCK\n-----END PRIVATE KEY-----\n",
        project_id: "wardrobeos-2d9e0"
      }),
      WARDROBE_BUCKET: bucket
    };

    const res = await handleDeleteUserCascade(env, adminUser, "uid-guest", {}, {
      fetchImpl: fetchMock as unknown as typeof fetch,
      getGoogleAccessToken: async () => "mock-google-oauth-token"
    });

    expect(res.status).toBe(200);
    const body = (await res.json()) as {
      deletedUid: string;
      authDeleted: boolean;
      r2ObjectsDeleted: number;
      firestoreDocsDeleted: number;
    };
    expect(body.deletedUid).toBe("uid-guest");
    expect(body.authDeleted).toBe(true);
    expect(body.r2ObjectsDeleted).toBe(2);
    expect(deletedR2Keys).toEqual(["uid-guest/item-1.webp", "uid-guest/item-2.webp"]);
    expect(body.firestoreDocsDeleted).toBeGreaterThanOrEqual(3);
  });
});
