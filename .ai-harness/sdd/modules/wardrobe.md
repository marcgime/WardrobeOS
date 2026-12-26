# Módulo: Gestión del armario e inventario (MOD-wardrobe)

```yaml
module_id: MOD-wardrobe
name: "Gestión del armario e inventario"
target_path: "src/features/wardrobe/"
scope: "block_wardrobe.md"
owner: "Marc Giménez"
version: "1.0.0"
last_updated: "2026-12-26"
```

---

## 1. Propósito y responsabilidades

Presenta el inventario de prendas `active` del usuario en una cuadrícula limpia `1:1` sobre fondo blanco con filtros rápidos, ficha de detalle editable, acceso directo al estilista y borrado en cascada consistente.

### Lo que hace
- Muestra únicamente prendas del usuario autenticado con `status == "active"`.
- Permite filtrar por `category`, `primaryColor` y `seasons` (2–3 columnas en móvil, 5–6 columnas con panel lateral en escritorio).
- Abre la ficha de detalle para editar metadatos, lanzar «Generar look con esta prenda» (`stylist`) o eliminar la prenda.
- Ejecuta borrado en cascada real: elimina el WebP en R2 (`DELETE /api/r2/object`), elimina `items/{itemId}` en Firestore y limpia las referencias de ese `itemId` en `outfits`.

### Lo que no hace
- No muestra prendas `draft_pending_review` (pertenecen a `ingest/review`).
- No accede a prendas de otros usuarios.

---

## 2. Contratos y tipos públicos (`CT-*`)

### CT-01: Filtros y consulta del inventario (`WardrobeFilterState`, `filterWardrobeItems`)
- **Símbolo / Archivo:** `src/features/wardrobe/services/wardrobeFilters.ts`
- **Campos filtrables:** `category?`, `primaryColor?`, `season?`.

### CT-02: Servicio de inventario y borrado en cascada (`WardrobeService`)
- **Símbolo / Archivo:** `src/features/wardrobe/services/wardrobeService.ts`
- **Operaciones:** `listActiveItems(uid)`, `updateItem(itemId, patch)`, `deleteItemCascade(uid, itemId, imageKey)`.

---

## 3. Reglas de negocio e invariantes (`BR-*`)

- **BR-WARDROBE-01** `[CRITICAL]`: El borrado de una prenda ejecuta siempre los tres pasos en cascada: `DELETE /api/r2/object` en R2, borrado de `items/{itemId}` en Firestore y limpieza a `null` (o eliminación en `accessories[]`) de las referencias en `outfits`.
- **BR-WARDROBE-02** `[CRITICAL]`: El inventario principal solo lista prendas con `ownerId == currentUser.uid` y `status == "active"`.
- **BR-WARDROBE-03** `[INFO]`: La cuadrícula mantiene proporción estricta `1:1` sobre `color.surface.garmentCanvas`.
- **BR-WARDROBE-04** `[WARNING]`: Al pulsar sobre una prenda del armario se abre una tarjeta ampliada (`GarmentDetailModal`) con su imagen en la parte superior y un formulario editable en la parte inferior que permite guardar los cambios vía `WardrobeService.updateItem` o descartarlos sin persistir.

---

## 4. Flujos y ciclos de vida

```mermaid
sequenceDiagram
    User->>WardrobeService: deleteItemCascade(uid, itemId, imageKey)
    WardrobeService->>Worker: DELETE /api/r2/object { itemId }
    Worker-->>WardrobeService: 200 OK
    WardrobeService->>Firestore: Actualizar outfits afectados (slot -> null)
    WardrobeService->>Firestore: Eliminar items/{itemId}
    WardrobeService-->>User: Prenda eliminada consistentemente
```

---

## 5. Mapa de implementación

| Contrato / Flujo | Símbolo de código | Ruta en disco | Pruebas unitarias |
|---|---|---|---|
| CT-01 | `filterWardrobeItems` | `src/features/wardrobe/services/wardrobeFilters.ts` | `tests/unit/wardrobe/wardrobe_filters.test.ts` |
| CT-02 | `WardrobeService` | `src/features/wardrobe/services/wardrobeService.ts` | `tests/unit/wardrobe/wardrobe_service.test.ts` |
| UI Ficha editable | `GarmentDetailModal` | `src/features/wardrobe/components/GarmentDetailModal.tsx` | `tests/unit/wardrobe/garment_detail_modal.test.tsx` |
