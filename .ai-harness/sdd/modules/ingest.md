# Módulo: Ingesta, pipeline de imagen y revisión rápida (MOD-ingest)

```yaml
module_id: MOD-ingest
name: "Ingesta, pipeline de imagen y revisión rápida"
target_path: "src/features/ingest/"
scope: "block_ingest.md"
owner: "Marc Giménez"
version: "1.0.0"
last_updated: "2026-12-26"
```

---

## 1. Propósito y responsabilidades

Gestiona la captura individual o por lotes de prendas, el pipeline determinista de estandarización de imagen en cliente (HEIC → Canvas `800×800` → recorte de fondo WASM → normalización de luz/contraste → WebP `0.75`), la subida a R2, el etiquetado con Gemini API y la revisión obligatoria (`draft_pending_review` → `active`).

### Lo que hace
- Admite subida individual (cámara o galería) y por lotes (*batch upload*).
- Procesa lotes estrictamente de forma secuencial (1 en 1) liberando `URL.revokeObjectURL` tras cada imagen.
- Convierte `image/heic` y `image/heif` bajo demanda con `heic2any`.
- Pre-redimensiona a lado mayor máximo `800 px`, elimina el fondo con `@imgly/background-removal`, compone en lienzo `800×800` sobre `#FFFFFF` con padding 8–10 %, normaliza brillo/contraste y exporta WebP calidad `0.75`.
- Sube el binario mediante `PUT /api/r2/object/:itemId` al bucket privado R2 vía Worker, invoca `/api/ai/analyze-garment` (Fase 3) y crea `draft_pending_review` (incluso con campos vacíos si la IA falla).
- Integra la revisión rápida inline directamente en la pantalla de ingesta justo debajo del indicador de progreso, mostrando cada prenda procesada en tiempo real (tarjetas editables en móvil y tabla editable en escritorio) sin requerir un menú separado.

### Lo que no hace
- Nunca pasa una prenda a `active` sin confirmación explícita del usuario.
- Nunca procesa en paralelo múltiples ejecuciones de `@imgly/background-removal` en móvil.

---

## 2. Contratos y tipos públicos (`CT-*`)

### CT-01: Pipeline de estandarización de imagen (`ImagePipelineEngine`)
- **Símbolo / Archivo:** `src/features/ingest/engine/imagePipeline.ts`
- **Firma esperada:** `processGarmentImage(file: File) -> Promise<ProcessedGarmentBlob>` (`blob: Blob`, `width: 800`, `height: 800`, `mimeType: "image/webp"`).

### CT-02: Cola secuencial por lotes (`BatchIngestQueue`)
- **Símbolo / Archivo:** `src/features/ingest/engine/batchQueue.ts`
- **Firma esperada:** `enqueueFiles(files: File[]) -> Promise<BatchIngestSummary>` con callbacks opcionales `onProgress` y `onDraftCreated(draft: WardrobeItem)` en `BatchIngestAdapters`.

### CT-03: Flujo de revisión rápida (`ReviewDraftActions`)
- **Símbolo / Archivo:** `src/features/ingest/services/reviewService.ts`
- **Operaciones:** `approveDraft(itemId, edits)`, `discardDraft(itemId, imageKey)` (borrado en cascada Firestore + R2).

---

## 3. Reglas de negocio e invariantes (`BR-*`)

- **BR-INGEST-01** `[CRITICAL]`: Los lotes se ejecutan estrictamente de 1 en 1 y liberan todos los `ObjectURL` tras cada prenda para prevenir OOM en Safari iOS.
- **BR-INGEST-02** `[CRITICAL]`: El pre-redimensionado limita el lado mayor a `800 px` antes de ejecutar `@imgly/background-removal`; la salida es WebP `800×800` sobre `#FFFFFF` con calidad `0.75` y cabecera `Cache-Control: public, max-age=31536000, immutable`.
- **BR-INGEST-03** `[CRITICAL]`: Si `/api/ai/analyze-garment` falla o agota cuota, la imagen igualmente se sube a R2 y se crea el documento `draft_pending_review` con campos vacíos editables.
- **BR-INGEST-04** `[CRITICAL]`: Ninguna prenda pasa a `active` sin aprobación explícita del usuario; descartar un borrador elimina tanto el documento de Firestore como el objeto `.webp` en R2.
- **BR-INGEST-05** `[WARNING]`: `heic2any` se carga dinámicamente bajo demanda solo cuando el archivo es `image/heic` o `image/heif`.
- **BR-INGEST-06** `[WARNING]`: Los borradores `draft_pending_review` se muestran y editan inline en `IngestPage` justo debajo del indicador de progreso, apareciendo progresivamente en tiempo real conforme finaliza cada imagen sin exigir navegación a un menú separado de revisión rápida.
- **BR-INGEST-07** `[INFO]`: El recorte de fondo en cliente usa el modelo cuantizado ligero `isnet_quint8` con aceleración WebGPU (fallback automático a CPU), precarga diferida en `IngestPage` y opción desactivable por el usuario para subidas rápidas a coste 0 €.

---

## 4. Flujos y ciclos de vida

```mermaid
sequenceDiagram
    User->>BatchIngestQueue: Selecciona 1..N fotos
    loop Secuencial (1 en 1)
        BatchIngestQueue->>ImagePipelineEngine: HEIC -> 800px -> WASM -> #FFFFFF -> WebP 0.75
        BatchIngestQueue->>Worker: PUT /api/r2/object/{itemId} (WebP + Bearer JWT)
        Worker->>R2: WARDROBE_BUCKET.put("{uid}/{itemId}.webp")
        BatchIngestQueue->>Worker: POST /api/ai/analyze-garment
        BatchIngestQueue->>Firestore: Crear items/{itemId} (draft_pending_review)
    end
    User->>ReviewDraftActions: Aprobar (active) o Descartar (borrar Firestore + R2)
```

---

## 5. Mapa de implementación

| Contrato / Flujo | Símbolo de código | Ruta en disco | Pruebas unitarias |
|---|---|---|---|
| CT-01 | `ImagePipelineEngine` | `src/features/ingest/engine/imagePipeline.ts` | `tests/unit/ingest/image_pipeline.test.ts` |
| CT-02 | `BatchIngestQueue` | `src/features/ingest/engine/batchQueue.ts` | `tests/unit/ingest/batch_queue.test.ts` |
| CT-03 | `ReviewDraftActions` | `src/features/ingest/services/reviewService.ts` | `tests/unit/ingest/review_service.test.ts` |
| UI Ingesta + Revisión inline | `IngestPage` | `src/features/ingest/pages/IngestPage.tsx` | `tests/unit/ingest/batch_queue.test.ts` |
