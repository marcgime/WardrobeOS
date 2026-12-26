# Tareas de implementación: Fase 2 — pipeline de imagen en cliente y almacenamiento privado en Cloudflare R2 vía R2 Binding

> Checklist de ejecución técnica asociado a `proposal.md`.

---

## 1. Fase de especificación y diseño
- [x] Validar esta propuesta de Fase 2 con el usuario.
- [x] Confirmar que no existen colisiones con otras propuestas en `.ai-harness/sdd/changes/`.

## 2. Fase de consolidación documental previa
- [x] Actualizar `MOD-worker` (`worker.md`), `MOD-ingest` (`ingest.md`) y `ADR-0003` reflejando el R2 Binding privado (`WARDROBE_BUCKET`).

## 3. Fase de implementación de código

### 3.1. Dependencias del pipeline de imagen (`pnpm`)
- [x] Añadir `heic2any` y `@imgly/background-removal` en `package.json` (con carga dinámica bajo demanda para mantener el bundle inicial ligero).

### 3.2. Endpoints R2 privados en Cloudflare Worker (`MOD-worker`, `worker/src/`)
- [x] Añadir interfaz `R2BucketBinding` en `worker/src/types.ts` y `WARDROBE_BUCKET` en `WorkerEnv`.
- [x] Implementar `worker/src/routes/r2.ts` con `handleUploadObject`, `handleGetObject` y `handleDeleteObject` validando UUID, `image/webp`, tamaño máximo y prefijo estricto `${auth.uid}/${itemId}.webp` (`// @sdd CT-02`, `// @sdd BR-WORKER-02`).
- [x] Conectar `PUT/GET/DELETE /api/r2/object/:itemId` en `worker/src/index.ts`.

### 3.3. Pipeline de estandarización y cola secuencial (`MOD-ingest`, `src/features/ingest/`)
- [x] Implementar `src/features/ingest/engine/imagePipeline.ts` (`processGarmentImage`: HEIC → max 800 px → recorte fondo WASM → lienzo `800×800` `#FFFFFF` con padding 8–10 % → nivelación luz/contraste → WebP `0.75` + `URL.revokeObjectURL`) (`// @sdd CT-01`, `// @sdd BR-INGEST-02`, `// @sdd BR-INGEST-05`).
- [x] Implementar `src/features/ingest/engine/batchQueue.ts` (`BatchIngestQueue` estrictamente secuencial 1 en 1 con progreso por prenda y subida al Worker) (`// @sdd CT-02`, `// @sdd BR-INGEST-01`).
- [x] Crear vista `/ingest` con selector individual (cámara/galería) y por lotes, progreso visual de cola y subida a R2 + borrador en Firestore.

### 3.4. Servicio de inventario y borrado en cascada (`MOD-wardrobe`, `src/features/wardrobe/`)
- [x] Implementar `src/features/wardrobe/services/wardrobeFilters.ts` (`filterWardrobeItems`) (`// @sdd CT-01`, `// @sdd BR-WARDROBE-02`).
- [x] Implementar `src/features/wardrobe/services/wardrobeService.ts` (`WardrobeService` con `listActiveItems`, `updateItem` y `deleteItemCascade` en R2 + `outfits` + `items`) (`// @sdd CT-02`, `// @sdd BR-WARDROBE-01`).
- [x] Crear cuadrícula `1:1` sobre `bg-surface-garment` en `/wardrobe` con filtros rápidos y carga autenticada de imágenes privadas del Worker (`// @sdd BR-WARDROBE-03`).

## 4. Fase de pruebas y validación determinista
- [x] Escribir pruebas unitarias en `tests/unit/worker/r2_routes.test.ts`, `tests/unit/ingest/image_pipeline.test.ts`, `tests/unit/ingest/batch_queue.test.ts`, `tests/unit/wardrobe/wardrobe_filters.test.ts` y `tests/unit/wardrobe/wardrobe_service.test.ts`.
- [x] Ejecutar `pnpm typecheck`, `pnpm test` y `pnpm build` verificando 100 % verde.
- [x] Consolidar con `python .ai-harness/skills/consolidate-change/runner.py 2026-12-26-phase-2-image-pipeline-r2`.
- [x] Ejecutar `harness-validator --strict`, `preflight` y `sync-sdd --baseline`.
