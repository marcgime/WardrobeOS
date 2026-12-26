import type { AuthorizedUser, WorkerEnv } from "../types";

interface ServiceAccountKey {
  client_email: string;
  private_key: string;
  project_id?: string;
  token_uri?: string;
}

export interface AdminUsersRouteDeps {
  fetchImpl?: typeof fetch;
  getGoogleAccessToken?: (sa: ServiceAccountKey, fetchImpl: typeof fetch) => Promise<string>;
}

function toBase64Url(bytes: Uint8Array): string {
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function encodeJsonBase64Url(value: unknown): string {
  return toBase64Url(new TextEncoder().encode(JSON.stringify(value)));
}

function pemToArrayBuffer(pem: string): ArrayBuffer {
  const base64 = pem
    .replace(/-----BEGIN PRIVATE KEY-----/g, "")
    .replace(/-----END PRIVATE KEY-----/g, "")
    .replace(/\s+/g, "");
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

async function defaultGetGoogleAccessToken(
  sa: ServiceAccountKey,
  fetchImpl: typeof fetch
): Promise<string> {
  const tokenUri = sa.token_uri ?? "https://oauth2.googleapis.com/token";
  const now = Math.floor(Date.now() / 1000);
  const headerSeg = encodeJsonBase64Url({ alg: "RS256", typ: "JWT" });
  const payloadSeg = encodeJsonBase64Url({
    iss: sa.client_email,
    scope:
      "https://www.googleapis.com/auth/identitytoolkit https://www.googleapis.com/auth/datastore",
    aud: tokenUri,
    iat: now,
    exp: now + 3600
  });

  const signingInput = new TextEncoder().encode(`${headerSeg}.${payloadSeg}`);
  const privateKey = await crypto.subtle.importKey(
    "pkcs8",
    pemToArrayBuffer(sa.private_key),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", privateKey, signingInput);
  const assertion = `${headerSeg}.${payloadSeg}.${toBase64Url(new Uint8Array(signature))}`;

  const tokenRes = await fetchImpl(tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion
    }).toString()
  });

  if (!tokenRes.ok) {
    throw new Error(`Error al obtener access token de Google OAuth2 (HTTP ${tokenRes.status}).`);
  }

  const tokenData = (await tokenRes.json()) as { access_token?: string };
  if (!tokenData.access_token) {
    throw new Error("Respuesta OAuth2 de Google sin access_token.");
  }
  return tokenData.access_token;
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

async function deleteFirestoreCollectionByOwner(
  projectId: string,
  collectionId: "items" | "outfits",
  ownerUid: string,
  accessToken: string,
  fetchImpl: typeof fetch
): Promise<number> {
  const queryUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents:runQuery`;

  const queryRes = await fetchImpl(queryUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        where: {
          fieldFilter: {
            field: { fieldPath: "ownerId" },
            op: "EQUAL",
            value: { stringValue: ownerUid }
          }
        }
      }
    })
  });

  if (!queryRes.ok) {
    return 0;
  }

  const rows = (await queryRes.json()) as Array<{ document?: { name?: string } }>;
  let deleted = 0;

  for (const row of rows) {
    const docName = row.document?.name;
    if (!docName) continue;
    const delRes = await fetchImpl(`https://firestore.googleapis.com/v1/${docName}`, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (delRes.ok) {
      deleted += 1;
    }
  }

  return deleted;
}

export async function handleDeleteUserCascade(
  env: WorkerEnv,
  adminUser: AuthorizedUser,
  targetUid: string,
  corsHeaders: Record<string, string>,
  deps: AdminUsersRouteDeps = {}
): Promise<Response> {
  const cleanTargetUid = targetUid.trim();
  if (!cleanTargetUid || cleanTargetUid.includes("/") || cleanTargetUid.includes("..")) {
    return jsonResponse(
      { error: "INVALID_UID", message: "UID de usuario no válido." },
      400,
      corsHeaders
    );
  }

  if (cleanTargetUid === adminUser.uid) {
    return jsonResponse(
      {
        error: "SELF_DELETE_FORBIDDEN",
        message: "El administrador no puede eliminar su propia cuenta."
      },
      400,
      corsHeaders
    );
  }

  if (!env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    return jsonResponse(
      {
        error: "SERVICE_ACCOUNT_NOT_CONFIGURED",
        message:
          "Falta configurar el secreto FIREBASE_SERVICE_ACCOUNT_JSON en Cloudflare Workers para eliminar usuarios de Firebase Authentication."
      },
      503,
      corsHeaders
    );
  }

  let sa: ServiceAccountKey;
  try {
    sa = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON) as ServiceAccountKey;
    if (!sa.client_email || !sa.private_key) {
      throw new Error("Faltan client_email o private_key.");
    }
  } catch {
    return jsonResponse(
      {
        error: "INVALID_SERVICE_ACCOUNT",
        message: "El secreto FIREBASE_SERVICE_ACCOUNT_JSON no contiene un JSON válido."
      },
      500,
      corsHeaders
    );
  }

  const fetchImpl = deps.fetchImpl ?? fetch.bind(globalThis);
  const projectId = sa.project_id ?? env.FIREBASE_PROJECT_ID;

  let accessToken: string;
  try {
    accessToken = await (deps.getGoogleAccessToken ?? defaultGetGoogleAccessToken)(sa, fetchImpl);
  } catch (error) {
    return jsonResponse(
      {
        error: "OAUTH_ERROR",
        message: error instanceof Error ? error.message : "Error de autenticación con Google."
      },
      502,
      corsHeaders
    );
  }

  // 1. Leer email en users/{targetUid} antes de borrar para limpiar también whitelist/{email}
  const userDocUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/users/${encodeURIComponent(cleanTargetUid)}`;
  let targetEmail = "";
  const userDocRes = await fetchImpl(userDocUrl, {
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (userDocRes.ok) {
    const docJson = (await userDocRes.json()) as {
      fields?: { email?: { stringValue?: string } };
    };
    targetEmail = (docJson.fields?.email?.stringValue ?? "").trim().toLowerCase();
  }

  // 2. Eliminar cuenta de Firebase Authentication (idempotente si USER_NOT_FOUND)
  const authDeleteUrl = `https://identitytoolkit.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/accounts:delete`;
  const authDeleteRes = await fetchImpl(authDeleteUrl, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({ localId: cleanTargetUid })
  });

  let authDeleted = authDeleteRes.ok;
  if (!authDeleteRes.ok) {
    const errText = await authDeleteRes.text();
    if (!errText.includes("USER_NOT_FOUND")) {
      return jsonResponse(
        {
          error: "FIREBASE_AUTH_DELETE_FAILED",
          message: `No se pudo eliminar el usuario en Firebase Authentication (HTTP ${authDeleteRes.status}).`
        },
        502,
        corsHeaders
      );
    }
    authDeleted = false;
  }

  // 3. Eliminar todos los binarios WebP del usuario en Cloudflare R2 ({uid}/*)
  let r2ObjectsDeleted = 0;
  if (env.WARDROBE_BUCKET?.list) {
    let cursor: string | undefined;
    let truncated = true;
    while (truncated) {
      const page = await env.WARDROBE_BUCKET.list({
        prefix: `${cleanTargetUid}/`,
        ...(cursor ? { cursor } : {})
      });
      for (const obj of page.objects) {
        await env.WARDROBE_BUCKET.delete(obj.key);
        r2ObjectsDeleted += 1;
      }
      truncated = page.truncated;
      cursor = page.cursor;
    }
  }

  // 4. Eliminar documentos en Firestore (items, outfits, whitelist/{email}, users/{uid})
  let firestoreDocsDeleted = 0;
  firestoreDocsDeleted += await deleteFirestoreCollectionByOwner(
    projectId,
    "items",
    cleanTargetUid,
    accessToken,
    fetchImpl
  );
  firestoreDocsDeleted += await deleteFirestoreCollectionByOwner(
    projectId,
    "outfits",
    cleanTargetUid,
    accessToken,
    fetchImpl
  );

  if (targetEmail) {
    const wlUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
      projectId
    )}/databases/(default)/documents/whitelist/${encodeURIComponent(targetEmail)}`;
    const wlRes = await fetchImpl(wlUrl, {
      method: "DELETE",
      headers: { Authorization: `Bearer ${accessToken}` }
    });
    if (wlRes.ok) {
      firestoreDocsDeleted += 1;
    }
  }

  const delUserRes = await fetchImpl(userDocUrl, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${accessToken}` }
  });
  if (delUserRes.ok) {
    firestoreDocsDeleted += 1;
  }

  return jsonResponse(
    {
      deletedUid: cleanTargetUid,
      authDeleted,
      r2ObjectsDeleted,
      firestoreDocsDeleted
    },
    200,
    corsHeaders
  );
}
