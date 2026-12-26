# Tareas de implementación: Tarjeta de detalle editable para prendas del armario

---

## 1. Fase de especificación y diseño
- [x] Validar la propuesta con el usuario / equipo de producto.
- [x] Confirmar que no hay colisión con otros cambios en curso en `changes/`.

## 2. Fase de consolidación documental
- [x] Aplicar delta en `.ai-harness/sdd/modules/wardrobe.md`.
- [x] Ejecutar `consolidate-change` para archivar `2026-12-26-wardrobe-editable-detail-card`.

## 3. Fase de implementación de código
- [x] Crear `GarmentDetailModal` en `src/features/wardrobe/components/GarmentDetailModal.tsx` con ancla `// @sdd BR-WARDROBE-04`.
- [x] Conectar la apertura y guardado/descarte en `src/features/wardrobe/pages/WardrobePage.tsx`.
- [x] Exportar `GarmentDetailModal` en `src/features/wardrobe/index.ts`.

## 4. Fase de pruebas y validación determinista
- [x] Añadir pruebas unitarias para `WardrobeService.updateItem` y `GarmentDetailModal` (guardar y descartar).
- [x] Ejecutar `npm test -- --run` y `npm run build` y verificar 100 % verde.
- [x] Ejecutar `harness-validator --strict`, `preflight`, `sync-sdd --baseline` y `sync-sdd --check --strict`.
