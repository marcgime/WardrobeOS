# Propuesta de cambio: Corregir análisis IA de prendas y acelerar pipeline de imagen a coste 0

```yaml
change_id: "2026-12-26-ingest-vision-and-speed"
title: "Corregir análisis IA de prendas y acelerar pipeline de imagen a coste 0"
module: "MOD-ingest"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Marc Giménez / Antigravity"
tier: standard
```

---

## 1. Motivación y contexto

Dos fricciones críticas detectadas en uso real:
1. Al escanear prendas, los campos sugeridos por IA aparecían vacíos debido a que `gemini-2.5-flash` incluye partes de pensamiento (*thought parts*) que rompían la lectura directa de `parts[0].text`, carecía de `thinkingBudget: 0` y de modelo de respaldo gratuito, y `BatchIngestQueue` silenciaba el motivo exacto del fallo en `aiFallback`.
2. El procesado de imagen en cliente era muy lento porque `@imgly/background-removal` descargaba y ejecutaba el modelo completo por defecto (`isnet_fp16`) en CPU sin precarga y codificando un PNG intermedio innecesario.

---

## 2. Delta de especificación (cambios sobre los módulos maestros)

### Contratos afectados
- **[~] Modificado (`MOD-ingest`):** `CT-01: Pipeline de estandarización de imagen (ImagePipelineEngine)`
  - Añade opción `skipBackgroundRemoval?: boolean` en `ImagePipelineDeps` y función `preloadBackgroundRemoval()` para precargar en segundo plano el modelo cuantizado `isnet_quint8` con aceleración WebGPU (y respaldo automático a CPU).
- **[~] Modificado (`MOD-ingest`):** `CT-02: Cola secuencial por lotes (BatchIngestQueue)`
  - Expone `aiErrorMessage?: string` en `BatchItemProgress` y `aiFallbackReasons: string[]` en `BatchIngestSummary` para diagnosticar fallos de visión IA sin bloquear la ingesta.
- **[~] Modificado (`MOD-worker`):** `CT-03: Controladores IA y tendencias (handleAnalyzeGarment)`
  - Configura `thinkingConfig: { thinkingBudget: 0 }` en `gemini-2.5-flash`, ignora partes `thought: true`, extrae el bloque JSON de forma resiliente, deduce la capa coherente por categoría y aplica respaldo automático gratuito a `gemini-2.0-flash` si el modelo principal responde con error temporal o cuota.

### Invariantes y reglas afectadas
- **[+] Añadido (`MOD-ingest`):** `BR-INGEST-07` `[INFO]`: El recorte de fondo en cliente usa el modelo cuantizado ligero `isnet_quint8` con aceleración WebGPU (fallback automático a CPU), precarga diferida en `IngestPage` y opción desactivable por el usuario para subidas rápidas a coste 0 €.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Se conservan todas las anclas existentes en `MOD-ingest` y `MOD-worker`.
- [x] Se añade el ancla `// @sdd BR-INGEST-07` en `src/features/ingest/engine/imagePipeline.ts`.
- [x] Se actualizan pruebas unitarias en `tests/unit/worker/ai_routes.test.ts`, `tests/unit/ingest/image_pipeline.test.ts` y `tests/unit/ingest/batch_queue.test.ts`.

---

## 4. Casos límite y compatibilidad hacia atrás

- **Coste 0 €:** todas las mejoras se ejecutan en el dispositivo del cliente (WebGPU/WASM cuantizado) y sobre Gemini API *Free Tier*.
- **Safari iOS / navegadores sin WebGPU:** si `device: "gpu"` falla o no hay soporte WebGPU, el pipeline conmuta automáticamente a `device: "cpu"` y recuerda la selección durante la sesión.
- **Resiliencia IA (FM-004):** si ambos modelos gratuitos fallan o falta `VISION_API_KEY`, la prenda sigue guardándose en R2 y Firestore como `draft_pending_review`, mostrando ahora el motivo exacto del fallo en pantalla.
