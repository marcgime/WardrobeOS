# Tareas de implementación: Eliminar looks guardados desde el apartado de estilista

> Checklist de ejecución técnica asociado a `proposal.md`.

---

## 1. Fase de especificación y diseño
- [x] Validar la propuesta a partir de la petición del usuario.
- [x] Confirmar que no hay colisión con otros cambios en curso en `changes/`.

## 2. Fase de consolidación documental
- [x] Aplicar delta en `.ai-harness/sdd/modules/stylist.md` (`CT-03` y `BR-STYLIST-05`).
- [x] Consolidar y archivar `2026-12-26-stylist-delete-saved-outfits` en `.ai-harness/sdd/archive/`.

## 3. Fase de implementación de código
- [x] Añadir props opcionales `onDelete` y `deleting` y botón accesible de borrado en `src/features/stylist/components/FlatLayCollage.tsx`.
- [x] Conectar `handleDeleteSavedOutfit` con `stylistService.deleteOutfit` y estado de borrado en `src/features/stylist/pages/StylistPage.tsx`.
- [x] Añadir ancla `// @sdd BR-STYLIST-05` en código.

## 4. Fase de pruebas y validación determinista
- [x] Añadir pruebas unitarias para `StylistService.deleteOutfit` y el botón de borrado en `FlatLayCollage`.
- [x] Ejecutar suite de tests (`pnpm test`) y typecheck (`pnpm typecheck`).
- [x] Ejecutar `harness-validator --strict`, `preflight` y `sync-sdd --check --strict`.
- [x] Refrescar línea base con `sync-sdd --baseline`.
