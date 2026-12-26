# Tareas de implementación: Propagar detalle de error del Worker y endurecer llamadas a Gemini Vision

---

## 1. Fase de especificación y diseño
- [x] Diagnosticar la pérdida del mensaje JSON en `WorkerApiClient` y las posibles causas de HTTP 502 en `handleAnalyzeGarment`.

## 2. Fase de implementación de código
- [x] Parsear `message` del cuerpo JSON de error en `src/core/api/workerClient.ts`.
- [x] Endurecer `handleAnalyzeGarment` en `worker/src/routes/ai.ts` (`VISION_API_KEY.trim()`, fallback `gemini-2.5-flash-lite`, reintento sin `thinkingConfig` ante 400).

## 3. Fase de pruebas y validación determinista
- [x] Añadir pruebas unitarias en `tests/unit/core/worker_client.test.ts` y `tests/unit/worker/ai_routes.test.ts`.
- [x] Ejecutar `npm test -- --run`, `npm run typecheck`, `npm run build`, `consolidate-change`, `harness-validator --strict`, `preflight` y `sync-sdd`.
