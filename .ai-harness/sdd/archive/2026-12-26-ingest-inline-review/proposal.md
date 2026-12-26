# Propuesta de cambio: Revisión inline en tiempo real bajo el progreso de ingesta

```yaml
change_id: "2026-12-26-ingest-inline-review"
title: "Revisión inline en tiempo real bajo el progreso de ingesta"
module: "MOD-ingest"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Marc Giménez / Antigravity"
tier: standard
```

---

## 1. Motivación y contexto

Actualmente, al procesar una o varias fotos en la pantalla de añadir prendas (`IngestPage`), el usuario debe pulsar el botón «Ir a revisión rápida» (o «Revisar y aprobar prendas») para navegar a una ruta independiente (`/ingest/review`) y validar los borradores.

Esta fricción rompe el flujo de captura por lotes: el usuario quiere eliminar ese menú intermedio y ver las prendas ya procesadas apareciendo progresivamente justo debajo del mensaje de estado de procesado, listas para editar sus campos, aprobarlas o descartarlas en tiempo real mientras continúan procesándose las restantes.

---

## 2. Delta de especificación (cambios sobre el módulo maestro)

### Contratos afectados
- **[~] Modificado:** `CT-02: Cola secuencial por lotes (BatchIngestQueue)`
  - Se añade el callback opcional `onDraftCreated?: (draft: WardrobeItem) => void` en `BatchIngestAdapters`, invocado inmediatamente tras persistir cada borrador `draft_pending_review` en Firestore para reflejarlo al instante en la UI.

### Invariantes y reglas afectadas
- **[+] Añadido:** `BR-INGEST-06` `[WARNING]`: Los borradores `draft_pending_review` se muestran y editan inline en `IngestPage` justo debajo del indicador de progreso, apareciendo progresivamente en tiempo real conforme finaliza cada imagen sin exigir navegación a un menú separado de revisión rápida.

### Flujos afectados
- Se elimina la pantalla y botón de menú «Ir a revisión rápida» (`ReviewPage` / `/ingest/review` redirige a `/ingest`).
- `IngestPage` carga los borradores pendientes existentes al montarse y añade cada nuevo borrador emitido por `onDraftCreated` inmediatamente debajo del estado de procesado, permitiendo editar, aprobar (`active`) o descartar (borrado R2 + Firestore) en paralelo al avance secuencial de la cola.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Se han localizado todas las anclas `@sdd` en código para los `BR-*` / `CT-*` modificados (`CT-02` en `src/features/ingest/engine/batchQueue.ts`).
- [x] No se deprecan anclas `@sdd` existentes; se conservan `CT-01`, `CT-02`, `CT-03` y `BR-INGEST-01`..`BR-INGEST-05`.
- [x] La nueva regla `BR-INGEST-06` tendrá su ancla `// @sdd BR-INGEST-06` en `src/features/ingest/pages/IngestPage.tsx`.
- [x] Se ha revisado el impacto en `src/App.tsx`: `/ingest/review` pasa a redirigir a `/ingest` y se elimina la importación de `ReviewPage`.

---

## 4. Casos límite y compatibilidad hacia atrás

- **Compatibilidad hacia atrás:** `onDraftCreated` es opcional en `BatchIngestAdapters`, por lo que no rompe consumidores ni tests existentes. La ruta `/ingest/review` redirige automáticamente a `/ingest` mediante `<Navigate to="/ingest" replace />`.
- **Memoria en Safari iOS (FM-001):** las miniaturas se renderizan con `DraftThumbnail` (liberando `URL.revokeObjectURL` al desmontarse) y la cola sigue procesando estrictamente de 1 en 1.
- **Edición concurrente durante el lote:** los borradores recién procesados se añaden al final de la lista para evitar saltos de foco mientras el usuario edita un borrador ya visible.
