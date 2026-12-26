# Tareas de implementación: Actualizar Gemini Vision a gemini-3.8-flash con autodescubrimiento

---

## 1. Fase de especificación y diseño
- [x] Confirmar el modelo recomendado por Gemini API (`gemini-3.8-flash`) y actualizar `.ai-harness/sdd/modules/worker.md`.

## 2. Fase de implementación de código
- [x] Actualizar `GEMINI_VISION_MODELS` en `worker/src/routes/ai.ts` a `gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite` y `gemini-flash-latest`.
- [x] Añadir autodescubrimiento `discoverGeminiFlashModels` si todos los modelos estáticos devuelven 404.

## 3. Fase de pruebas y validación determinista
- [x] Actualizar pruebas unitarias en `tests/unit/worker/ai_routes.test.ts`.
- [x] Ejecutar `npm test -- --run`, `npm run typecheck`, `npm run build`, `consolidate-change`, `harness-validator --strict`, `preflight` y `sync-sdd --baseline`.
