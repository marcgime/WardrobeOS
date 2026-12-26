# Propuesta de cambio: Eliminar looks guardados desde el apartado de estilista

```yaml
change_id: "2026-12-26-stylist-delete-saved-outfits"
title: "Eliminar looks guardados desde el apartado de estilista"
module: "MOD-stylist"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity"
tier: fast_path
```

---

## 1. Motivación y contexto

En la pestaña **Guardados** del apartado **Estilista IA**, el usuario puede consultar los looks que ha marcado como guardados, pero actualmente la interfaz no ofrece ninguna opción para eliminarlos. El método `StylistService.deleteOutfit(outfitId)` y las reglas de Firestore (`allow delete` sobre `outfits/{outfitId}` para el propietario aprobado) ya existen, por lo que solo falta exponer la acción en `FlatLayCollage` y conectarla desde `StylistPage`.

---

## 2. Delta de especificación (cambios sobre el módulo maestro)

### Contratos afectados
- **[~] Modificado:** `CT-03` (`StylistService` en `src/features/stylist/services/stylistService.ts`)
  - Documentar explícitamente las operaciones `listSavedOutfits(uid)` y `deleteOutfit(outfitId)` junto a `generateLooks`, `saveOutfit` y `toggleFavorite`.

### Invariantes y reglas afectadas
- **[+] Añadido:** `BR-STYLIST-05` `[INFO]`: El usuario puede eliminar cualquier look guardado desde la pestaña de guardados, borrando su documento en `outfits` y actualizando la lista visible y el estado de guardado en la sesión actual de inmediato.

### Flujos afectados
- En la pestaña **Guardados** de `StylistPage`, cada `FlatLayCollage` recibe `onDelete` y `deleting`. Al pulsar **Eliminar**, se invoca `StylistService.deleteOutfit(outfitId)`, se elimina de `savedOutfits` en el estado local y, si ese look correspondía a uno recién guardado en la pestaña del generador, se desmarca para permitir guardarlo de nuevo si se desea.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Se han localizado todas las anclas `@sdd` en código para los `BR-*` / `CT-*` modificados (`CT-03` en `stylistService.ts`).
- [x] No hay reglas ni contratos deprecados (`[-]`), por lo que no se generan `SDD-ORPHAN-ANCHOR`.
- [x] La nueva regla `BR-STYLIST-05` tendrá su ancla `// @sdd BR-STYLIST-05` en código.
- [x] Sin impacto disruptivo en otros módulos consumidores (`MOD-*`).

---

## 4. Casos límite y compatibilidad hacia atrás

- **Compatibilidad:** Las nuevas props `onDelete` y `deleting` en `FlatLayCollage` son opcionales, por lo que no rompen ningún uso existente.
- **Persistencia:** Elimina únicamente el documento `outfits/{outfitId}` del usuario propietario; no afecta a las prendas (`items`) ni a sus imágenes en R2.
- **Manejo de errores:** Si falla `deleteOutfit`, se muestra el mensaje de error en la alerta de `StylistPage` y el look permanece en la lista sin perder sincronía con Firestore.
