import type { AuthorizedUser, WorkerEnv } from "../types";

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_WEBP_BYTES = 2 * 1024 * 1024; // 2 MB
const CACHE_CONTROL_PRIVATE_IMMUTABLE = "private, max-age=31536000, immutable";

export function isValidItemId(itemId: string): boolean {
  return UUID_REGEX.test(itemId);
}

// @sdd BR-WORKER-02
export function buildGarmentR2Key(uid: string, itemId: string): string {
  if (!uid || uid.includes("/") || uid.includes("..")) {
    throw new Error("UID inválido para construir la clave en R2.");
  }
  if (!isValidItemId(itemId)) {
    throw new Error("itemId debe ser un UUID válido.");
  }
  return `${uid}/${itemId}.webp`;
}

function jsonError(
  code: string,
  message: string,
  status: number,
  corsHeaders: Record<string, string>
): Response {
  return new Response(JSON.stringify({ error: code, message }), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      ...corsHeaders
    }
  });
}

// @sdd CT-02
export async function handleUploadObject(
  request: Request,
  env: WorkerEnv,
  user: AuthorizedUser,
  itemId: string,
  corsHeaders: Record<string, string>
): Promise<Response> {
  if (!env.WARDROBE_BUCKET) {
    return jsonError(
      "R2_UNAVAILABLE",
      "Binding WARDROBE_BUCKET no configurado en el Worker.",
      500,
      corsHeaders
    );
  }

  if (!isValidItemId(itemId)) {
    return jsonError("INVALID_ITEM_ID", "itemId debe tener formato UUID válido.", 400, corsHeaders);
  }

  const contentType = (request.headers.get("Content-Type") ?? "").split(";")[0].trim().toLowerCase();
  if (contentType !== "image/webp") {
    return jsonError(
      "UNSUPPORTED_MEDIA_TYPE",
      "Solo se admiten imágenes estandarizadas en formato image/webp.",
      415,
      corsHeaders
    );
  }

  const buffer = await request.arrayBuffer();
  if (buffer.byteLength === 0) {
    return jsonError("EMPTY_BODY", "El binario WebP está vacío.", 400, corsHeaders);
  }
  if (buffer.byteLength > MAX_WEBP_BYTES) {
    return jsonError(
      "PAYLOAD_TOO_LARGE",
      "El binario WebP supera el límite máximo permitido (2 MB).",
      413,
      corsHeaders
    );
  }

  const imageKey = buildGarmentR2Key(user.uid, itemId);
  await env.WARDROBE_BUCKET.put(imageKey, buffer, {
    httpMetadata: {
      contentType: "image/webp",
      cacheControl: CACHE_CONTROL_PRIVATE_IMMUTABLE
    }
  });

  return new Response(
    JSON.stringify({
      itemId,
      imageKey,
      imageUrl: `/api/r2/object/${itemId}`,
      sizeBytes: buffer.byteLength
    }),
    {
      status: 201,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...corsHeaders
      }
    }
  );
}

export async function handleGetObject(
  env: WorkerEnv,
  user: AuthorizedUser,
  itemId: string,
  corsHeaders: Record<string, string>
): Promise<Response> {
  if (!env.WARDROBE_BUCKET) {
    return jsonError(
      "R2_UNAVAILABLE",
      "Binding WARDROBE_BUCKET no configurado en el Worker.",
      500,
      corsHeaders
    );
  }

  if (!isValidItemId(itemId)) {
    return jsonError("INVALID_ITEM_ID", "itemId debe tener formato UUID válido.", 400, corsHeaders);
  }

  const imageKey = buildGarmentR2Key(user.uid, itemId);
  const object = await env.WARDROBE_BUCKET.get(imageKey);
  if (!object) {
    return jsonError("NOT_FOUND", "Imagen no encontrada en el armario del usuario.", 404, corsHeaders);
  }

  const body = await object.arrayBuffer();
  return new Response(body, {
    status: 200,
    headers: {
      "Content-Type": object.httpMetadata?.contentType ?? "image/webp",
      "Cache-Control": object.httpMetadata?.cacheControl ?? CACHE_CONTROL_PRIVATE_IMMUTABLE,
      ...corsHeaders
    }
  });
}

export async function handleDeleteObject(
  env: WorkerEnv,
  user: AuthorizedUser,
  itemId: string,
  corsHeaders: Record<string, string>
): Promise<Response> {
  if (!env.WARDROBE_BUCKET) {
    return jsonError(
      "R2_UNAVAILABLE",
      "Binding WARDROBE_BUCKET no configurado en el Worker.",
      500,
      corsHeaders
    );
  }

  if (!isValidItemId(itemId)) {
    return jsonError("INVALID_ITEM_ID", "itemId debe tener formato UUID válido.", 400, corsHeaders);
  }

  const imageKey = buildGarmentR2Key(user.uid, itemId);
  await env.WARDROBE_BUCKET.delete(imageKey);

  return new Response(
    JSON.stringify({
      deleted: true,
      itemId,
      imageKey
    }),
    {
      status: 200,
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        ...corsHeaders
      }
    }
  );
}
