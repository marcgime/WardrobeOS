# Módulo: Proxy seguro en Cloudflare Workers (MOD-worker)

```yaml
module_id: MOD-worker
name: "Proxy seguro en Cloudflare Workers"
target_path: "worker/src/"
scope: "block_worker.md"
owner: "Marc Giménez"
version: "1.1.0"
last_updated: "2026-12-26"
```

---

## 1. Propósito y responsabilidades

Actúa como frontera de seguridad *serverless* entre la PWA y los servicios privados (Cloudflare R2, Gemini API de visión y DeepSeek API de estilista), validando el Firebase ID Token y el estado `approved`/`admin` en cada petición.

### Lo que hace
- Verifica el JWT de Firebase enviado en `Authorization: Bearer <token>` y comprueba `status == "approved"` (y `role == "admin"` en `/api/admin/*`).
- Gestiona CORS estricto para Cloudflare Pages y desarrollo local.
- Gestiona subida (`PUT /api/r2/object/:itemId`), lectura privada (`GET /api/r2/object/:itemId`) y borrado (`DELETE /api/r2/object/:itemId`) mediante R2 Binding (`env.WARDROBE_BUCKET`) exclusivamente bajo el prefijo `/{uid}/{itemId}.webp`.
- Orquesta `POST /api/ai/analyze-garment` con Gemini API *Free Tier* (`gemini-3.5-flash-lite` como principal rápido y de alto RPM, respaldo en `gemini-3.8-flash` / `gemini-3.6-flash`, timeout por intento y autodescubrimiento de modelos Flash) devolviendo JSON estricto compatible con `items`.
- Orquesta `POST /api/ai/generate-looks` con DeepSeek (`deepseek-chat`) en JSON estricto, inyectando `trends/current_season` cuando `mode == "trends"`.
- Expone `POST /api/admin/refresh-trends` para actualizar `trends/current_season` (solo `admin`).

### Lo que no hace
- No confía en un `uid` proporcionado en el cuerpo HTTP; siempre usa el `uid` verificado del token.
- No devuelve secretos ni trazas con cabeceras `Authorization` en respuestas o logs.

---

## 2. Contratos y tipos públicos (`CT-*`)

### CT-01: Middleware de autenticación y lista blanca (`verifyAuthorizedUser`)
- **Símbolo / Archivo:** `worker/src/auth/verifyToken.ts`
- **Salida:** `{ uid: string, role: "admin" | "user", status: "approved" }` o error HTTP `401`/`403`.

### CT-02: Controladores R2 privados (`handleUploadObject`, `handleGetObject`, `handleDeleteObject`)
- **Símbolo / Archivo:** `worker/src/routes/r2.ts`
- **Invariante:** Clave construida siempre como `${auth.uid}/${itemId}.webp` validando formato UUID en `itemId`, `Content-Type: image/webp` y tamaño máximo (2 MB) sobre `env.WARDROBE_BUCKET`.

### CT-03: Controladores IA y tendencias (`handleAnalyzeGarment`, `handleGenerateLooks`, `handleRefreshTrends`)
- **Símbolo / Archivo:** `worker/src/routes/ai.ts`
- **Invariantes:** Respuestas JSON validadas contra esquema estricto antes de retornar al cliente.

---

## 3. Reglas de negocio e invariantes (`BR-*`)

- **BR-WORKER-01** `[CRITICAL]`: Toda ruta `/api/*` valida criptográficamente el Firebase ID Token y verifica `status == "approved"`; `/api/admin/*` exige además `role == "admin"`.
- **BR-WORKER-02** `[CRITICAL]`: Las operaciones sobre R2 aplican estrictamente el prefijo `/{uid}/{itemId}.webp` derivado del token verificado; prohibido firmar o borrar rutas fuera de ese prefijo.
- **BR-WORKER-03** `[CRITICAL]`: Las claves `DEEPSEEK_API_KEY`, `VISION_API_KEY` y credenciales R2 se leen únicamente de `env` (Cloudflare Workers Secrets).
- **BR-WORKER-04** `[WARNING]`: Las respuestas de Gemini y DeepSeek se fuerzan a JSON estricto y se validan antes de enviarse al frontend.
- **BR-WORKER-05** `[WARNING]`: El prompt del estilista (`/api/ai/generate-looks`) exige coherencia de capas: si incluye `midLayer`, incluye también `top` (capa base); si incluye `outerwear`, incluye `midLayer`, `top`, `bottom` y `footwear` (5 prendas, salvo `fullBody` o ausencia en catálogo), sin repetir `itemId`.

---

## 4. Flujos y ciclos de vida

```mermaid
sequenceDiagram
    PWA->>Worker: Request + Bearer Firebase ID Token
    Worker->>VerifyToken: Validar firma JWT y status == approved
    alt No autorizado o pending
        Worker-->>PWA: 401 / 403 JSON Error
    else Autorizado
        Worker->>Downstream: R2 / Gemini / DeepSeek
        Downstream-->>Worker: Resultado validado
        Worker-->>PWA: 200 OK JSON
    end
```

---

## 5. Mapa de implementación

| Contrato / Flujo | Símbolo de código | Ruta en disco | Pruebas unitarias |
|---|---|---|---|
| CT-01 | `verifyAuthorizedUser` | `worker/src/auth/verifyToken.ts` | `tests/unit/worker/verify_token.test.ts` |
| CT-02 | `handleUploadObject` | `worker/src/routes/r2.ts` | `tests/unit/worker/r2_routes.test.ts` |
| CT-03 | `handleGenerateLooks` | `worker/src/routes/ai.ts` | `tests/unit/worker/ai_routes.test.ts` |
