# Propuesta de cambio: Tarjeta de detalle editable para prendas del armario

```yaml
change_id: "2026-12-26-wardrobe-editable-detail-card"
title: "Tarjeta de detalle editable para prendas del armario"
module: "MOD-wardrobe"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Marc Giménez / Antigravity"
tier: standard
```

---

## 1. Motivación y contexto

Actualmente la cuadrícula del armario (`WardrobePage`) muestra las prendas activas con su miniatura, subcategoría, color y botones rápidos de estilista y borrado, pero no permite pulsar sobre una prenda para abrir su ficha ampliada ni editar sus metadatos una vez aprobada.

El usuario necesita poder clicar en cualquier prenda del armario para abrir una tarjeta grande con la foto arriba y la información editable en la parte inferior, pudiendo guardar los cambios en Firestore o descartarlos sin modificar la prenda.

---

## 2. Delta de especificación (cambios sobre el módulo maestro)

### Contratos afectados
- Sin cambios de firma en `CT-01` ni `CT-02`: se consume el método existente `WardrobeService.updateItem(itemId, patch)`.

### Invariantes y reglas afectadas
- **[+] Añadido:** `BR-WARDROBE-04` `[WARNING]`: Al pulsar sobre una prenda del armario se abre una tarjeta ampliada (`GarmentDetailModal`) con su imagen en la parte superior y un formulario editable en la parte inferior que permite guardar los cambios vía `WardrobeService.updateItem` o descartarlos sin persistir.

### Flujos afectados
- Desde cualquier tarjeta de `WardrobePage`, el usuario pulsa sobre la prenda para abrir `GarmentDetailModal`.
- Puede editar categoría, subcategoría, capa, color principal, corte (*fit*), material, estampado, temporadas, estilos y notas personales.
- Al pulsar «Guardar cambios», se persiste el parche en Firestore y se actualiza el inventario local; al pulsar «Descartar» (o cerrar con `Esc` / botón de cierre), se cierra la tarjeta sin guardar cambios.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] No se modifican ni deprecan anclas existentes (`CT-01`, `CT-02`, `BR-WARDROBE-01`..`BR-WARDROBE-03`).
- [x] Se añade el ancla `// @sdd BR-WARDROBE-04` en `src/features/wardrobe/components/GarmentDetailModal.tsx`.
- [x] Se añade la entrada de `GarmentDetailModal` al `Mapa de implementación` en `.ai-harness/sdd/modules/wardrobe.md`.

---

## 4. Casos límite y compatibilidad hacia atrás

- **Compatibilidad hacia atrás:** totalmente retrocompatible; conserva los botones directos de estilista y borrado en cada tarjeta de la cuadrícula.
- **Manejo de errores:** si falla `updateItem` en Firestore, el modal permanece abierto mostrando un mensaje de error claro para que el usuario no pierda lo editado.
- **Accesibilidad:** diálogo modal con `role="dialog"`, `aria-modal="true"`, cierre por teclado (`Escape`) y consumo exclusivo de tokens semánticos del sistema de diseño.
