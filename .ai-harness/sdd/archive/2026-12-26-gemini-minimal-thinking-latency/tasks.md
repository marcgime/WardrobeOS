# Tareas de implementación: Reducir latencia de Gemini 3 Flash con thinkingLevel MINIMAL

---

## 1. Fase de especificación y diseño
- [x] Confirmar el parámetro oficial `thinkingConfig: { thinkingLevel: "MINIMAL" }` para la familia Gemini 3 Flash.

## 2. Fase de implementación de código
- [x] Añadir `thinkingConfig: { thinkingLevel: "MINIMAL" }` y `maxOutputTokens: 256` en `worker/src/routes/ai.ts` (con reintento sin `thinkingConfig` ante HTTP 400).
- [x] Ampliar `timeoutMs` a `30_000` en la llamada `/api/ai/analyze-garment` de `src/features/ingest/pages/IngestPage.tsx`.

## 3. Fase de pruebas y validación determinista
- [x] Verificar el payload `thinkingLevel: "MINIMAL"` en `tests/unit/worker/ai_routes.test.ts`.
- [x] Ejecutar `npm test -- --run`, `npm run typecheck`, `npm run build`, `consolidate-change`, `harness-validator --strict`, `preflight` y `sync-sdd --baseline`.
