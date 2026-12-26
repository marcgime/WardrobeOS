# Tareas de implementación: Revisión inline en tiempo real bajo el progreso de ingesta

---

## 1. Fase de especificación y diseño
- [x] Validar la propuesta con el usuario / equipo de producto.
- [x] Confirmar que no hay colisión con otros cambios en curso en `changes/`.

## 2. Fase de consolidación documental
- [x] Aplicar delta en `.ai-harness/sdd/modules/ingest.md`.
- [x] Ejecutar `consolidate-change` para archivar `2026-12-26-ingest-inline-review`.

## 3. Fase de implementación de código
- [x] Añadir callback opcional `onDraftCreated` en `BatchIngestQueue` (`src/features/ingest/engine/batchQueue.ts`).
- [x] Integrar la revisión inline de borradores en tiempo real debajo del indicador de progreso en `IngestPage.tsx` (ancla `// @sdd BR-INGEST-06`) y eliminar botones/enlaces a revisión rápida.
- [x] Retirar `ReviewPage.tsx`, actualizar `src/features/ingest/index.ts` y redirigir `/ingest/review` a `/ingest` en `src/App.tsx`.

## 4. Fase de pruebas y validación determinista
- [x] Añadir prueba unitaria para `onDraftCreated` en `tests/unit/ingest/batch_queue.test.ts`.
- [x] Ejecutar suite de tests del proyecto y verificar 100 % verde.
- [x] Ejecutar `harness-validator --strict`, `preflight` y `sync-sdd --check --strict`.
- [x] Actualizar línea base tras consolidar: `python .ai-harness/skills/sync-sdd/runner.py --baseline`.
