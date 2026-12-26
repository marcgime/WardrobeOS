# Tareas de implementación: Enviar miniatura 384px a IA y priorizar gemini-3.5-flash-lite con timeout por modelo

---

## 1. Fase de especificación y diseño
- [x] Actualizar `.ai-harness/sdd/modules/ingest.md` y `.ai-harness/sdd/modules/worker.md`.

## 2. Fase de implementación de código
- [x] Generar miniatura ligera `384×384` JPEG (`0.65`) en `src/features/ingest/engine/imagePipeline.ts` para reducir ~75 % los tokens de imagen.
- [x] Pasar la miniatura y aplicar espaciado suave (`1200 ms`) entre llamadas IA en lotes en `src/features/ingest/engine/batchQueue.ts` y `IngestPage.tsx`.
- [x] Priorizar `gemini-3.5-flash-lite`, aceptar `mimeType` opcional y añadir timeout por intento (`12 000 ms`) en `worker/src/routes/ai.ts`.

## 3. Fase de pruebas y validación determinista
- [x] Añadir prueba unitaria de fallback ante timeout por modelo y `mimeType` en `tests/unit/worker/ai_routes.test.ts`.
- [x] Ejecutar `npm test -- --run`, `npm run typecheck`, `npm run build`, `consolidate-change`, `harness-validator --strict`, `preflight` y `sync-sdd --baseline`.
