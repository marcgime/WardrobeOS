# Tareas de implementación: Reglas de apilado de capas (5+ prendas) y editor completo de slots en sugerencias

> Checklist de ejecución técnica asociado a `proposal.md`.

---

## 1. Fase de especificación y diseño
- [x] Validar requisitos del usuario (apilado de capas 5+ prendas y edición de número/tipo de prendas).
- [x] Actualizar `.ai-harness/sdd/modules/stylist.md` y `.ai-harness/sdd/modules/worker.md`.

## 2. Fase de implementación de código
- [x] Actualizar `STYLIST_SYSTEM_PROMPT` en `worker/src/routes/ai.ts` con reglas de capas y ancla `// @sdd BR-WORKER-05`.
- [x] Actualizar `src/features/stylist/components/FlatLayCollage.tsx` para mostrar de forma independiente las 5+ capas (`// @sdd BR-STYLIST-06`) y añadir editor completo de número y tipo de prendas (`// @sdd BR-STYLIST-04`).
- [x] Conectar `onUpdateSlots` en `src/features/stylist/pages/StylistPage.tsx` y ajustar el grid para dar espacio cómodo a collages de 5+ prendas.

## 3. Fase de pruebas y validación determinista
- [x] Añadir pruebas en `tests/unit/worker/ai_routes.test.ts` verificando las reglas de capas en el prompt enviado a DeepSeek.
- [x] Añadir pruebas en `tests/unit/stylist/flat_lay_collage.test.tsx` verificando renderizado simultáneo de 5 prendas (`outerwear` + `midLayer` + `top` + `bottom` + `footwear`), adición de capas/accesorios y eliminación de prendas del look.
- [x] Ejecutar `pnpm test`, `pnpm typecheck`, `consolidate-change`, `harness-validator --strict`, `preflight` y `sync-sdd --baseline` / `--check --strict`.
