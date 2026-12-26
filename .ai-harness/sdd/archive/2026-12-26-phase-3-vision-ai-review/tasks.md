# Tareas de implementación: Fase 3 — catalogación con Gemini API de visión y revisión rápida (cartas móvil / tabla escritorio)

> Checklist de ejecución técnica asociado a `proposal.md`.

---

## 1. Fase de especificación y diseño
- [x] Validar esta propuesta de Fase 3 con el usuario.
- [x] Confirmar que no existen colisiones con otras propuestas en `.ai-harness/sdd/changes/`.

## 2. Fase de implementación de código

### 2.1. Endpoint de visión Gemini en Cloudflare Worker (`MOD-worker`, `worker/src/`)
- [x] Implementar `worker/src/routes/ai.ts` con `parseAndSanitizeVisionResponse` y `handleAnalyzeGarment` (lectura de `${auth.uid}/${itemId}.webp` desde `WARDROBE_BUCKET`, llamada a Gemini API `gemini-2.5-flash` en JSON estricto, validación de enums) (`// @sdd CT-03`, `// @sdd BR-WORKER-04`).
- [x] Conectar `POST /api/ai/analyze-garment` en `worker/src/index.ts`.

### 2.2. Resiliencia IA y servicio de revisión (`MOD-ingest`, `src/features/ingest/`)
- [x] Integrar `analyzeGarment` opcional en `src/features/ingest/engine/batchQueue.ts` con fallback sin pérdida de foto ni borrador ante fallos o cuota agotada (`// @sdd BR-INGEST-03`).
- [x] Implementar `src/features/ingest/services/reviewService.ts` (`ReviewDraftActions`: `listDraftItems`, `approveDraft`, `discardDraft` con borrado en cascada R2 + Firestore) (`// @sdd CT-03`, `// @sdd BR-INGEST-04`).
- [x] Crear `src/features/ingest/pages/ReviewPage.tsx` (cartas deslizables con gestos táctiles y botones grandes en móvil; tabla editable por lotes en escritorio) y enlazar `/ingest/review` en `src/App.tsx` y `IngestPage.tsx`.

## 3. Fase de pruebas y validación determinista
- [x] Escribir pruebas unitarias en `tests/unit/worker/ai_routes.test.ts` y `tests/unit/ingest/review_service.test.ts`, más caso de fallback IA en `tests/unit/ingest/batch_queue.test.ts`.
- [x] Ejecutar `pnpm typecheck`, `pnpm test` y `pnpm build` verificando 100 % verde.
- [x] Consolidar con `python .ai-harness/skills/consolidate-change/runner.py 2026-12-26-phase-3-vision-ai-review`.
- [x] Ejecutar `harness-validator --strict`, `preflight` y `sync-sdd --baseline`.
