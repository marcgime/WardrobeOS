# Módulo: Núcleo compartido de la PWA (MOD-core)

```yaml
module_id: MOD-core
name: "Núcleo compartido de la PWA"
target_path: "src/core/"
scope: "block_core.md"
owner: "Marc Giménez"
version: "1.0.0"
last_updated: "2026-12-26"
```

---

## 1. Propósito y responsabilidades

Concentra la configuración pública de Firebase (`firebaseConfig`), el cliente HTTP autenticado hacia el Cloudflare Worker, los tipos canónicos de dominio (`UserProfile`, `WardrobeItem`, `Outfit`, `TrendsCache`), el sistema de errores tipados y el enrutamiento base.

### Lo que hace
- Inicializa Firebase Auth y Cloud Firestore usando únicamente variables públicas `VITE_FIREBASE_*`.
- Provee un cliente HTTP hacia `VITE_WORKER_URL` que adjunta automáticamente `Authorization: Bearer <Firebase ID Token>`.
- Declara las interfaces TypeScript compartidas de `users`, `items`, `outfits` y `trends/current_season`.
- Expone el mapeo de tokens de `.ai-harness/design-system/tokens.json` y el shell adaptativo.

### Lo que no hace
- No contiene secretos de Cloudflare R2, Gemini ni DeepSeek.
- No importa lógica interna de ninguna feature bajo `src/features/`.
- No importa librerías de analítica o telemetría.

---

## 2. Contratos y tipos públicos (`CT-*`)

### CT-01: Tipos canónicos de dominio (`WardrobeDomainTypes`)
- **Símbolo / Archivo:** `src/core/types/domain.ts`
- **Entidades:** `UserProfile` (`uid`, `email`, `displayName`, `role`, `status`, `createdAt`, `updatedAt`), `WardrobeItem` (`itemId`, `ownerId`, `imageUrl`, `imageKey`, `status`, `category`, `subcategory`, `layer`, `primaryColor`, `secondaryColors`, `hexColor?`, `fit`, `material`, `seasons`, `styleTags`, `pattern`, `userNotes?`, `aiRawResponse?`), `Outfit` (`outfitId`, `ownerId`, `baseItemId`, `mode`, `slots`, `rationale`, `isFavorite`, `createdAt`), `TrendsCache` (`seasonLabel`, `summaryPrompt`, `updatedBy`, `updatedAt`).

### CT-02: Cliente HTTP autenticado del Worker (`WorkerApiClient`)
- **Símbolo / Archivo:** `src/core/api/workerClient.ts`
- **Firma esperada:** `request<T>(path: string, init: WorkerRequestInit) -> Promise<Result<T, WorkerApiError>>`
- **Invariantes:** Adjunta `Authorization: Bearer <idToken>` fresco en cada petición y declara timeout finito.

---

## 3. Reglas de negocio e invariantes (`BR-*`)

- **BR-CORE-01** `[CRITICAL]`: Prohibido almacenar o leer claves privadas (`DEEPSEEK_API_KEY`, `VISION_API_KEY`, credenciales R2) en el frontend; solo `firebaseConfig` y `VITE_WORKER_URL`.
- **BR-CORE-02** `[CRITICAL]`: Toda petición al Worker incluye un Firebase ID Token válido; ante `401`/`403` se devuelve error tipado sin reintento infinito.
- **BR-CORE-03** `[WARNING]`: Ningún archivo en `src/core/` importa módulos de `src/features/` ni `worker/`.

---

## 4. Flujos y ciclos de vida

```mermaid
sequenceDiagram
    Feature->>WorkerApiClient: request("/api/...", payload)
    WorkerApiClient->>FirebaseAuth: getIdToken()
    FirebaseAuth-->>WorkerApiClient: idToken
    WorkerApiClient->>CloudflareWorker: fetch(Authorization: Bearer idToken)
    CloudflareWorker-->>WorkerApiClient: JSON Response
    WorkerApiClient-->>Feature: Result<T, WorkerApiError>
```

---

## 5. Mapa de implementación

| Contrato / Flujo | Símbolo de código | Ruta en disco | Pruebas unitarias |
|---|---|---|---|
| CT-01 | `WardrobeDomainTypes` | `src/core/types/domain.ts` | `tests/unit/core/domain_types.test.ts` |
| CT-02 | `WorkerApiClient` | `src/core/api/workerClient.ts` | `tests/unit/core/worker_client.test.ts` |
