import { verifyAuthorizedUser, type VerifyTokenDeps } from "./auth/verifyToken";
import { handleDeleteUserCascade, type AdminUsersRouteDeps } from "./routes/adminUsers";
import {
  handleAnalyzeGarment,
  handleGenerateLooks,
  handleRefreshTrends,
  type AnalyzeGarmentDeps
} from "./routes/ai";
import {
  handleDeleteObject,
  handleGetObject,
  handleUploadObject
} from "./routes/r2";
import type { WorkerEnv } from "./types";

function buildCorsHeaders(request: Request, env: WorkerEnv): Record<string, string> {
  const origin = request.headers.get("Origin") ?? "";
  const allowed = (env.ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);

  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": "GET, POST, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type",
    Vary: "Origin"
  };

  if (origin && allowed.includes(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
  }

  return headers;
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

const R2_OBJECT_PATH_PREFIX = "/api/r2/object/";
const ADMIN_USERS_PATH_PREFIX = "/api/admin/users/";

export async function handleWorkerRequest(
  request: Request,
  env: WorkerEnv,
  deps: VerifyTokenDeps & AnalyzeGarmentDeps & AdminUsersRouteDeps = {}
): Promise<Response> {
  const corsHeaders = buildCorsHeaders(request, env);

  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const url = new URL(request.url);
  const method = request.method.toUpperCase();
  const routeKey = `${method} ${url.pathname}`;

  if (!url.pathname.startsWith("/api/")) {
    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }
    return jsonResponse({ error: "NOT_FOUND", message: "Ruta no encontrada." }, 404, corsHeaders);
  }

  if (routeKey === "GET /api/health") {
    return jsonResponse({ status: "ok", service: "wardrobe-os-worker" }, 200, corsHeaders);
  }

  if (url.pathname.startsWith(R2_OBJECT_PATH_PREFIX)) {
    const itemId = url.pathname.slice(R2_OBJECT_PATH_PREFIX.length);
    if (!["PUT", "GET", "DELETE"].includes(method)) {
      return jsonResponse(
        { error: "METHOD_NOT_ALLOWED", message: "Método HTTP no soportado." },
        405,
        corsHeaders
      );
    }

    const auth = await verifyAuthorizedUser(request, env, {}, deps);
    if (!auth.ok) {
      return jsonResponse(
        { error: auth.error.code, message: auth.error.message },
        auth.error.status,
        corsHeaders
      );
    }

    if (method === "PUT") {
      return handleUploadObject(request, env, auth.user, itemId, corsHeaders);
    }
    if (method === "GET") {
      return handleGetObject(env, auth.user, itemId, corsHeaders);
    }
    return handleDeleteObject(env, auth.user, itemId, corsHeaders);
  }

  if (url.pathname.startsWith(ADMIN_USERS_PATH_PREFIX)) {
    if (method !== "DELETE") {
      return jsonResponse(
        { error: "METHOD_NOT_ALLOWED", message: "Método HTTP no soportado." },
        405,
        corsHeaders
      );
    }
    const targetUid = decodeURIComponent(url.pathname.slice(ADMIN_USERS_PATH_PREFIX.length));
    const auth = await verifyAuthorizedUser(request, env, { requireAdmin: true }, deps);
    if (!auth.ok) {
      return jsonResponse(
        { error: auth.error.code, message: auth.error.message },
        auth.error.status,
        corsHeaders
      );
    }
    return handleDeleteUserCascade(env, auth.user, targetUid, corsHeaders, deps);
  }

  if (routeKey === "POST /api/ai/analyze-garment") {
    const auth = await verifyAuthorizedUser(request, env, {}, deps);
    if (!auth.ok) {
      return jsonResponse(
        { error: auth.error.code, message: auth.error.message },
        auth.error.status,
        corsHeaders
      );
    }
    return handleAnalyzeGarment(request, env, auth.user, corsHeaders, deps);
  }

  if (routeKey === "POST /api/ai/generate-looks") {
    const auth = await verifyAuthorizedUser(request, env, {}, deps);
    if (!auth.ok) {
      return jsonResponse(
        { error: auth.error.code, message: auth.error.message },
        auth.error.status,
        corsHeaders
      );
    }
    return handleGenerateLooks(request, env, auth.user, corsHeaders, deps);
  }

  if (routeKey === "POST /api/admin/refresh-trends") {
    const auth = await verifyAuthorizedUser(request, env, { requireAdmin: true }, deps);
    if (!auth.ok) {
      return jsonResponse(
        { error: auth.error.code, message: auth.error.message },
        auth.error.status,
        corsHeaders
      );
    }
    return handleRefreshTrends(request, env, auth.user, corsHeaders, deps);
  }

  return jsonResponse({ error: "NOT_FOUND", message: "Ruta no encontrada." }, 404, corsHeaders);
}

export default {
  async fetch(request: Request, env: WorkerEnv): Promise<Response> {
    return handleWorkerRequest(request, env);
  }
};
