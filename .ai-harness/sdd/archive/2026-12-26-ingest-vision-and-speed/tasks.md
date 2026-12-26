# Tareas de implementación: Corregir análisis IA de prendas y acelerar pipeline de imagen a coste 0

---

## 1. Fase de especificación y diseño
- [x] Validar el diagnóstico de Gemini Vision y del cuello de botella de `@imgly/background-removal`.
- [x] Confirmar que no hay colisión con otros cambios en curso en `changes/`.

## 2. Fase de consolidación documental
- [x] Actualizar `.ai-harness/sdd/modules/ingest.md` y `.ai-harness/sdd/modules/worker.md`.
- [x] Ejecutar `consolidate-change` para archivar `2026-12-26-ingest-vision-and-speed`.

## 3. Fase de implementación de código
- [x] Endurecer `handleAnalyzeGarment` y `parseAndSanitizeVisionResponse` en `worker/src/routes/ai.ts` (`thinkingBudget: 0`, filtrado de `thought`, fallback a `gemini-2.0-flash`, detalle de error).
- [x] Optimizar `src/features/ingest/engine/imagePipeline.ts` (`isnet_quint8`, WebGPU con fallback CPU, JPEG intermedio, `preloadBackgroundRemoval`, opción `skipBackgroundRemoval`, ancla `// @sdd BR-INGEST-07`).
- [x] Propagar `aiFallbackReasons` en `BatchIngestQueue` y mostrar diagnóstico, etiquetas en español y toggle de recorte de fondo en `IngestPage.tsx`.

## 4. Fase de pruebas y validación determinista
- [x] Añadir pruebas unitarias para `thought` parts / fallback de modelo en `ai_routes.test.ts`, `skipBackgroundRemoval` en `image_pipeline.test.ts` y `aiFallbackReasons` en `batch_queue.test.ts`.
- [x] Ejecutar `npm test -- --run`, `npm run build`, `harness-validator --strict`, `preflight` y `sync-sdd`.
