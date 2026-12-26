import type {
  AuthVerificationResult,
  UserAccessRecord,
  WorkerEnv
} from "../types";

const FIREBASE_JWKS_URL =
  "https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com";

export interface JsonWebKeyWithKid extends JsonWebKey {
  kid?: string;
}

export interface VerifyTokenDeps {
  fetchJwks?: () => Promise<JsonWebKeyWithKid[]>;
  lookupUserAccess?: (
    uid: string,
    idToken: string,
    projectId: string
  ) => Promise<UserAccessRecord | null>;
  nowSeconds?: () => number;
}

interface JwtHeader {
  alg?: string;
  kid?: string;
}

interface JwtPayload {
  iss?: string;
  aud?: string;
  sub?: string;
  email?: string;
  exp?: number;
  iat?: number;
}

function base64UrlToUint8Array(input: string): Uint8Array {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(input.length / 4) * 4, "=");
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function decodeBase64UrlJson<T>(segment: string): T | null {
  try {
    const bytes = base64UrlToUint8Array(segment);
    const text = new TextDecoder().decode(bytes);
    return JSON.parse(text) as T;
  } catch {
    return null;
  }
}

async function defaultFetchJwks(): Promise<JsonWebKeyWithKid[]> {
  const res = await fetch(FIREBASE_JWKS_URL);
  if (!res.ok) {
    throw new Error(`No se pudieron obtener las claves JWKS de Firebase (${res.status}).`);
  }
  const data = (await res.json()) as { keys?: JsonWebKeyWithKid[] };
  return data.keys ?? [];
}

async function defaultLookupUserAccess(
  uid: string,
  idToken: string,
  projectId: string
): Promise<UserAccessRecord | null> {
  const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(
    projectId
  )}/databases/(default)/documents/users/${encodeURIComponent(uid)}`;

  const res = await fetch(url, {
    headers: {
      Authorization: `Bearer ${idToken}`
    }
  });

  if (!res.ok) {
    return null;
  }

  const doc = (await res.json()) as {
    fields?: {
      role?: { stringValue?: string };
      status?: { stringValue?: string };
    };
  };

  const role = doc.fields?.role?.stringValue;
  const status = doc.fields?.status?.stringValue;

  if (
    (role === "admin" || role === "user") &&
    (status === "pending" || status === "approved" || status === "rejected")
  ) {
    return { role, status };
  }

  return null;
}

// @sdd CT-01
export async function verifyAuthorizedUser(
  request: Request,
  env: WorkerEnv,
  options: { requireAdmin?: boolean } = {},
  deps: VerifyTokenDeps = {}
): Promise<AuthVerificationResult> {
  const authHeader = request.headers.get("Authorization") ?? "";
  if (!authHeader.startsWith("Bearer ")) {
    return {
      ok: false,
      error: {
        status: 401,
        code: "MISSING_TOKEN",
        message: "Falta cabecera Authorization Bearer."
      }
    };
  }

  const token = authHeader.slice("Bearer ".length).trim();
  const parts = token.split(".");
  if (parts.length !== 3) {
    return {
      ok: false,
      error: {
        status: 401,
        code: "INVALID_TOKEN",
        message: "Formato de Firebase ID Token inválido."
      }
    };
  }

  const [headerSeg, payloadSeg, signatureSeg] = parts;
  const header = decodeBase64UrlJson<JwtHeader>(headerSeg);
  const payload = decodeBase64UrlJson<JwtPayload>(payloadSeg);

  if (!header || !payload || header.alg !== "RS256" || !header.kid) {
    return {
      ok: false,
      error: {
        status: 401,
        code: "INVALID_TOKEN",
        message: "Cabecera o algoritmo de token no válido."
      }
    };
  }

  const now = (deps.nowSeconds ?? (() => Math.floor(Date.now() / 1000)))();
  if (typeof payload.exp !== "number" || payload.exp <= now) {
    return {
      ok: false,
      error: {
        status: 401,
        code: "EXPIRED_TOKEN",
        message: "El Firebase ID Token ha expirado."
      }
    };
  }

  const expectedIss = `https://securetoken.google.com/${env.FIREBASE_PROJECT_ID}`;
  if (
    payload.iss !== expectedIss ||
    payload.aud !== env.FIREBASE_PROJECT_ID ||
    typeof payload.sub !== "string" ||
    payload.sub.trim() === ""
  ) {
    return {
      ok: false,
      error: {
        status: 401,
        code: "INVALID_TOKEN",
        message: "Claims de emisor, audiencia o sujeto inválidos."
      }
    };
  }

  const keys = await (deps.fetchJwks ?? defaultFetchJwks)();
  const jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    return {
      ok: false,
      error: {
        status: 401,
        code: "INVALID_TOKEN",
        message: "Clave pública de firma no encontrada."
      }
    };
  }

  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"]
  );

  const signingInput = new TextEncoder().encode(`${headerSeg}.${payloadSeg}`);
  const signature = base64UrlToUint8Array(signatureSeg);
  const validSignature = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    signature as BufferSource,
    signingInput
  );

  if (!validSignature) {
    return {
      ok: false,
      error: {
        status: 401,
        code: "INVALID_TOKEN",
        message: "Firma criptográfica del token inválida."
      }
    };
  }

  const bootstrapAdminEmail = (env.ADMIN_EMAIL ?? "marcgime@gmail.com").trim().toLowerCase();
  const tokenEmail = typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";

  if (tokenEmail && tokenEmail === bootstrapAdminEmail) {
    return {
      ok: true,
      user: {
        uid: payload.sub,
        role: "admin",
        status: "approved"
      }
    };
  }

  const access = await (deps.lookupUserAccess ?? defaultLookupUserAccess)(
    payload.sub,
    token,
    env.FIREBASE_PROJECT_ID
  );

  // @sdd BR-WORKER-01
  if (!access || access.status !== "approved") {
    return {
      ok: false,
      error: {
        status: 403,
        code: "USER_NOT_APPROVED",
        message: "Usuario no aprobado en la lista blanca."
      }
    };
  }

  if (options.requireAdmin && access.role !== "admin") {
    return {
      ok: false,
      error: {
        status: 403,
        code: "ADMIN_REQUIRED",
        message: "Esta operación requiere privilegios de administrador."
      }
    };
  }

  return {
    ok: true,
    user: {
      uid: payload.sub,
      role: access.role,
      status: "approved"
    }
  };
}
