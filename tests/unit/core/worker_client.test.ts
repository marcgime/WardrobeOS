import { describe, expect, it, vi } from "vitest";
import { WorkerApiClient } from "@/core/api/workerClient";

describe("MOD-core: WorkerApiClient", () => {
  it("devuelve UNAUTHENTICATED si no hay Firebase ID Token", async () => {
    const fetchMock = vi.fn();
    const client = new WorkerApiClient({
      baseUrl: "https://worker.example.com",
      getIdToken: async () => null,
      fetchImpl: fetchMock
    });

    const result = await client.request("/api/health");
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("UNAUTHENTICATED");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("adjunta Authorization Bearer y parsea respuesta JSON", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ status: "ok" }), {
        status: 200,
        headers: { "Content-Type": "application/json" }
      })
    );

    const client = new WorkerApiClient({
      baseUrl: "https://worker.example.com/",
      getIdToken: async () => "mock-firebase-jwt",
      fetchImpl: fetchMock
    });

    const result = await client.request<{ status: string }>("/api/health");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value.status).toBe("ok");
    }

    expect(fetchMock).toHaveBeenCalledWith(
      "https://worker.example.com/api/health",
      expect.objectContaining({
        method: "GET",
        headers: expect.objectContaining({
          Authorization: "Bearer mock-firebase-jwt"
        })
      })
    );
  });

  it("devuelve FORBIDDEN ante respuesta 403 sin reintentos", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("Forbidden", { status: 403 }));
    const client = new WorkerApiClient({
      baseUrl: "https://worker.example.com",
      getIdToken: async () => "jwt",
      fetchImpl: fetchMock
    });

    const result = await client.request("/api/r2/presign-upload", { method: "POST" });
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.code).toBe("FORBIDDEN");
      expect(result.error.status).toBe(403);
    }
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
