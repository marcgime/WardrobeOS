// @sdd CT-02
// @sdd BR-CORE-02
import { err, ok, type Result } from "@/core/types/domain";

export type WorkerApiErrorCode =
  | "UNAUTHENTICATED"
  | "FORBIDDEN"
  | "TIMEOUT"
  | "NETWORK_ERROR"
  | "HTTP_ERROR"
  | "INVALID_JSON";

export interface WorkerApiError {
  code: WorkerApiErrorCode;
  status?: number;
  message: string;
}

export interface WorkerRequestInit {
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: unknown;
  timeoutMs?: number;
  headers?: Record<string, string>;
}

export interface WorkerApiClientOptions {
  baseUrl: string;
  getIdToken: () => Promise<string | null>;
  fetchImpl?: typeof fetch;
  defaultTimeoutMs?: number;
}

export class WorkerApiClient {
  private readonly baseUrl: string;
  private readonly getIdToken: () => Promise<string | null>;
  private readonly fetchImpl: typeof fetch;
  private readonly defaultTimeoutMs: number;

  constructor(options: WorkerApiClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/+$/, "");
    this.getIdToken = options.getIdToken;
    this.fetchImpl = options.fetchImpl ?? fetch.bind(globalThis);
    this.defaultTimeoutMs = options.defaultTimeoutMs ?? 15_000;
  }

  async request<T>(
    path: string,
    init: WorkerRequestInit = {}
  ): Promise<Result<T, WorkerApiError>> {
    const token = await this.getIdToken();
    if (!token) {
      return err({
        code: "UNAUTHENTICATED",
        status: 401,
        message: "No hay sesión activa para autenticar la petición al Worker."
      });
    }

    const controller = new AbortController();
    const timeoutMs = init.timeoutMs ?? this.defaultTimeoutMs;
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const normalizedPath = path.startsWith("/") ? path : `/${path}`;
      const response = await this.fetchImpl(`${this.baseUrl}${normalizedPath}`, {
        method: init.method ?? "GET",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
          ...(init.headers ?? {})
        },
        body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
        signal: controller.signal
      });

      if (response.status === 401) {
        return err({
          code: "UNAUTHENTICATED",
          status: 401,
          message: "Token de Firebase inválido o expirado."
        });
      }

      if (response.status === 403) {
        return err({
          code: "FORBIDDEN",
          status: 403,
          message: "Acceso denegado: tu cuenta no está aprobada o carece de permisos."
        });
      }

      if (!response.ok) {
        let serverMessage = "";
        try {
          const errJson = (await response.json()) as { message?: string; error?: string };
          serverMessage =
            typeof errJson.message === "string" && errJson.message.trim()
              ? errJson.message.trim()
              : typeof errJson.error === "string" && errJson.error.trim()
                ? errJson.error.trim()
                : "";
        } catch {
          serverMessage = "";
        }
        return err({
          code: "HTTP_ERROR",
          status: response.status,
          message: serverMessage || `El Worker respondió con estado HTTP ${response.status}.`
        });
      }

      try {
        const data = (await response.json()) as T;
        return ok(data);
      } catch {
        return err({
          code: "INVALID_JSON",
          status: response.status,
          message: "La respuesta del Worker no contiene JSON válido."
        });
      }
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return err({
          code: "TIMEOUT",
          message: `La petición al Worker superó el tiempo límite (${timeoutMs} ms).`
        });
      }
      return err({
        code: "NETWORK_ERROR",
        message: error instanceof Error ? error.message : "Error de red al contactar con el Worker."
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async uploadBinary<T>(
    path: string,
    blob: Blob,
    contentType = "image/webp",
    timeoutMs = 30_000
  ): Promise<Result<T, WorkerApiError>> {
    const token = await this.getIdToken();
    if (!token) {
      return err({
        code: "UNAUTHENTICATED",
        status: 401,
        message: "No hay sesión activa para subir binarios al Worker."
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const normalizedPath = path.startsWith("/") ? path : `/${path}`;
      const response = await this.fetchImpl(`${this.baseUrl}${normalizedPath}`, {
        method: "PUT",
        headers: {
          "Content-Type": contentType,
          Authorization: `Bearer ${token}`
        },
        body: blob,
        signal: controller.signal
      });

      if (response.status === 401) {
        return err({ code: "UNAUTHENTICATED", status: 401, message: "Token de Firebase inválido." });
      }
      if (response.status === 403) {
        return err({ code: "FORBIDDEN", status: 403, message: "Usuario no aprobado." });
      }
      if (!response.ok) {
        let serverMessage = "";
        try {
          const errJson = (await response.json()) as { message?: string; error?: string };
          serverMessage =
            typeof errJson.message === "string" && errJson.message.trim()
              ? errJson.message.trim()
              : "";
        } catch {
          serverMessage = "";
        }
        return err({
          code: "HTTP_ERROR",
          status: response.status,
          message: serverMessage || `Error al subir binario al Worker (HTTP ${response.status}).`
        });
      }

      const data = (await response.json()) as T;
      return ok(data);
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return err({
          code: "TIMEOUT",
          message: `La subida al Worker superó el tiempo límite (${timeoutMs} ms).`
        });
      }
      return err({
        code: "NETWORK_ERROR",
        message: error instanceof Error ? error.message : "Error de red al subir binario."
      });
    } finally {
      clearTimeout(timer);
    }
  }

  async fetchBlob(path: string, timeoutMs = 15_000): Promise<Result<Blob, WorkerApiError>> {
    const token = await this.getIdToken();
    if (!token) {
      return err({
        code: "UNAUTHENTICATED",
        status: 401,
        message: "No hay sesión activa para descargar la imagen."
      });
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const normalizedPath = path.startsWith("/") ? path : `/${path}`;
      const response = await this.fetchImpl(`${this.baseUrl}${normalizedPath}`, {
        method: "GET",
        headers: {
          Authorization: `Bearer ${token}`
        },
        signal: controller.signal
      });

      if (response.status === 401) {
        return err({ code: "UNAUTHENTICATED", status: 401, message: "Token inválido." });
      }
      if (response.status === 403) {
        return err({ code: "FORBIDDEN", status: 403, message: "Acceso denegado." });
      }
      if (!response.ok) {
        return err({
          code: "HTTP_ERROR",
          status: response.status,
          message: `Error al obtener binario del Worker (HTTP ${response.status}).`
        });
      }

      return ok(await response.blob());
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return err({
          code: "TIMEOUT",
          message: `La descarga de imagen superó el tiempo límite (${timeoutMs} ms).`
        });
      }
      return err({
        code: "NETWORK_ERROR",
        message: error instanceof Error ? error.message : "Error de red al obtener imagen."
      });
    } finally {
      clearTimeout(timer);
    }
  }
}
