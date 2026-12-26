# Propuesta de cambio: Fase 2 — pipeline de imagen en cliente y almacenamiento privado en Cloudflare R2 vía R2 Binding

```yaml
change_id: "2026-12-26-phase-2-image-pipeline-r2"
title: "Fase 2: pipeline de imagen en cliente y almacenamiento privado en Cloudflare R2 vía R2 Binding"
module: "MOD-ingest"
related_modules:
  - "MOD-worker"
  - "MOD-wardrobe"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: standard
```

---

## 1. Motivación y contexto

Con los cimientos de Fase 1 (`MOD-core`, `MOD-auth`, `firestore.rules` y autenticación JWT en `MOD-worker`) ya verificados, la Fase 2 habilita el núcleo técnico de digitalización de prendas:

1. **Almacenamiento 100 % privado en Cloudflare R2 vía R2 Binding (`env.WARDROBE_BUCKET`):** siguiendo la decisión confirmada por el propietario, el bucket `wardrobeos` permanece privado (sin activar `r2.dev` ni generar claves S3). El Worker lee, escribe y elimina objetos exclusivamente bajo `${auth.uid}/${itemId}.webp`.
2. **Pipeline determinista de imagen en cliente (`MOD-ingest`):** conversión HEIC/HEIF bajo demanda (`heic2any`), pre-redimensionado a máximo `800 px`, eliminación de fondo local (`@imgly/background-removal`), composición en lienzo `800×800` sobre `#FFFFFF` con padding 8–10 %, nivelación conservadora de luz/contraste y exportación a WebP (`0.75`).
3. **Cola secuencial anti-OOM (`FM-001`):** ejecución estricta 1 en 1 con liberación de `URL.revokeObjectURL` tras cada prenda para proteger Safari iOS.
4. **Borrado en cascada consistente (`MOD-wardrobe`, `FM-002`):** eliminación coordinada en R2, limpieza de referencias en `outfits` y borrado del documento en `items`.

---

## 2. Delta de especificación (cambios sobre módulos maestros)

### Contratos afectados
- **[+] Implementado (`MOD-ingest`):** `CT-01: ImagePipelineEngine` (`src/features/ingest/engine/imagePipeline.ts`)
  - `processGarmentImage(file: File, deps?): Promise<ProcessedGarmentBlob>` (`blob: Blob`, `width: 800`, `height: 800`, `mimeType: "image/webp"`).
- **[+] Implementado (`MOD-ingest`):** `CT-02: BatchIngestQueue` (`src/features/ingest/engine/batchQueue.ts`)
  - `enqueueFiles(files: File[], callbacks): Promise<BatchIngestSummary>` con ejecución secuencial estricta 1 en 1 y creación de borrador `draft_pending_review`.
- **[~] Modificado (`MOD-worker`):** `CT-02: Controladores R2` (`worker/src/routes/r2.ts`)
  - Se adopta **R2 Binding privado (`env.WARDROBE_BUCKET`)** en lugar de *presigned URLs* S3 + `r2.dev`:
    - `PUT /api/r2/object/:itemId` (`handleUploadObject`): sube binario `image/webp` a `${auth.uid}/${itemId}.webp` validando UUID y límite de tamaño (2 MB).
    - `GET /api/r2/object/:itemId` (`handleGetObject`): sirve el WebP al propietario autenticado con `Cache-Control: private, max-age=31536000, immutable`.
    - `DELETE /api/r2/object/:itemId` (`handleDeleteObject`): elimina `${auth.uid}/${itemId}.webp`.
- **[+] Implementado (`MOD-wardrobe`):** `CT-01: filterWardrobeItems` (`src/features/wardrobe/services/wardrobeFilters.ts`) y `CT-02: WardrobeService` (`src/features/wardrobe/services/wardrobeService.ts`)
  - `listActiveItems(uid)`, `updateItem(itemId, patch)` y `deleteItemCascade(uid, itemId)` (R2 → limpieza `outfits` → Firestore `items`).

### Invariantes y reglas afectadas
- **[+] Anclado (`MOD-ingest`):** `BR-INGEST-01` `[CRITICAL]`, `BR-INGEST-02` `[CRITICAL]`, `BR-INGEST-05` `[WARNING]`.
- **[+] Anclado (`MOD-worker`):** `BR-WORKER-02` `[CRITICAL]` (prefijo estricto `${auth.uid}/${itemId}.webp` validando formato UUID en `itemId`).
- **[+] Anclado (`MOD-wardrobe`):** `BR-WARDROBE-01` `[CRITICAL]`, `BR-WARDROBE-02` `[CRITICAL]`, `BR-WARDROBE-03` `[INFO]`.

### Flujos afectados
- **Subida de prenda:** `File` → `ImagePipelineEngine` (HEIC → 800 px → WASM → `#FFFFFF` 800×800 → brillo/contraste → WebP 0.75) → `PUT /api/r2/object/:itemId` (Bearer JWT) → Worker guarda en `WARDROBE_BUCKET` bajo `${uid}/${itemId}.webp` → cliente crea `items/{itemId}` con `status: "draft_pending_review"` y `imageUrl: "/api/r2/object/${itemId}"`.
- **Borrado en cascada:** `WardrobeService.deleteItemCascade` → `DELETE /api/r2/object/:itemId` → actualización de slots afectados en `outfits` (`null` / filtrado en `accessories`) → borrado de `items/{itemId}`.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Se revisó el cambio en `MOD-worker` (`CT-02` de *presigned URL* a R2 Binding privado): no existen anclas previas de `CT-02` ni `BR-WORKER-02` en código (cero `SDD-ORPHAN-ANCHOR`).
- [ ] Cada nueva regla `BR-*` y contrato `CT-*` implementado llevará su ancla `// @sdd <ID>` junto a la función o guarda que la implementa (sin apilar anclas en cabecera).
- [ ] Se actualizará `MOD-worker` (`worker.md`), `MOD-ingest` (`ingest.md`) y `ADR-0003` para reflejar el uso de R2 Binding privado en `WARDROBE_BUCKET`.

---

## 4. Casos límite y compatibilidad hacia atrás

- **Safari iOS (`FM-001`):** `BatchIngestQueue` nunca usa `Promise.all` sobre el pipeline de imagen; procesa estrictamente con `for...of` secuencial y libera `URL.revokeObjectURL` en bloque `finally`.
- **Validación de `itemId` en Worker:** cualquier `itemId` que no cumpla UUID v4/estricto (`^[0-9a-f-]{36}$`) o contenga `/` o `..` se rechaza con `400 Bad Request` para impedir *path traversal*.
- **Tipo MIME y tamaño:** `PUT /api/r2/object/:itemId` rechaza cualquier cuerpo que no sea `image/webp` o supere 2 MB (`413 Payload Too Large`).
- **Tests deterministas sin navegador real ni red:** `ImagePipelineEngine` admite inyección de adaptadores de `heic2any`, `@imgly/background-removal` y `<canvas>` para probar toda la lógica en Vitest sin descargar modelos ONNX en CI.
