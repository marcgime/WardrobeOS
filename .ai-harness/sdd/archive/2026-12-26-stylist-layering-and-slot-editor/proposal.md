# Propuesta de cambio: Reglas de apilado de capas (5+ prendas) y editor completo de slots en sugerencias

```yaml
change_id: "2026-12-26-stylist-layering-and-slot-editor"
title: "Reglas de apilado de capas (5+ prendas) y editor completo de slots en sugerencias"
module: "MOD-stylist"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity"
tier: standard
```

---

## 1. Motivación y contexto

Actualmente existen dos limitaciones en las sugerencias del estilista IA:

1. **Coherencia y visualización de capas (5+ prendas):** El prompt de DeepSeek en `worker/src/routes/ai.ts` no indica que una capa intermedia (`midLayer`) requiera capa base (`top`), ni que una capa exterior (`outerwear`) requiera capa intermedia (`midLayer`) y capa base (`top`) además de parte inferior (`bottom`) y calzado (`footwear`) (5 prendas en total). Además, `FlatLayCollage` solo tenía 4 huecos y fusionaba `top` con `midLayer` (`resolve(slots.top) ?? resolve(slots.midLayer)`), ocultando la capa intermedia cuando existía capa base.
2. **Edición del número y tipo de prendas en sugerencias:** El usuario solo podía hacer clic sobre una prenda ya presente para cambiarla o vaciarla, sin poder añadir nuevas capas/tipos al look (como añadir abrigo, capa intermedia, capa base o accesorios) ni gestionar el número total de prendas y sus tipos desde la tarjeta de sugerencia.

---

## 2. Delta de especificación (cambios sobre los módulos maestros)

### Contratos afectados
- **[~] Modificado:** `FlatLayCollage` (`src/features/stylist/components/FlatLayCollage.tsx`, `MOD-stylist`)
  - Soporta `onUpdateSlots?: (nextSlots: OutfitSlots) => void` (manteniendo compatibilidad) para añadir, sustituir o quitar cualquier slot simple o accesorio.
- **[~] Modificado:** `CT-03` (`handleGenerateLooks` en `worker/src/routes/ai.ts`, `MOD-worker`)
  - Refuerza `STYLIST_SYSTEM_PROMPT` con las reglas explícitas de apilado de capas y unicidad de `itemId`.

### Invariantes y reglas afectadas
- **[~] Modificado:** `BR-STYLIST-04` `[INFO]` (`MOD-stylist`): El usuario puede editar la composición completa del look sugerido: añadir o quitar prendas/capas (incluyendo accesorios), elegir qué tipos de prenda forman el look y sustituir cualquier slot por otra prenda del armario.
- **[+] Añadido:** `BR-STYLIST-06` `[WARNING]` (`MOD-stylist`): El collage visual `FlatLayCollage` renderiza de forma independiente todas las capas activas del look (`outerwear`, `midLayer`, `top`, `fullBody`, `bottom`, `footwear` y `accessories`), soportando looks completos de 5 o más prendas sin ocultar la capa intermedia ni la capa base.
- **[+] Añadido:** `BR-WORKER-05` `[WARNING]` (`MOD-worker`): El prompt del estilista (`/api/ai/generate-looks`) exige coherencia de capas: si incluye `midLayer`, incluye también `top` (capa base); si incluye `outerwear`, incluye `midLayer`, `top`, `bottom` y `footwear` (5 prendas, salvo `fullBody` o ausencia en catálogo), sin repetir `itemId`.

### Flujos afectados
- Al generar looks, el Worker solicita a DeepSeek combinaciones completas por capas (3 capas superiores + inferior + calzado = 5 prendas cuando hay capa exterior, o 2 capas superiores + inferior + calzado = 4 prendas cuando hay capa intermedia).
- En `FlatLayCollage`, las 3 capas superiores (`outerwear`, `midLayer`, `top`) se renderizan como celdas independientes con etiqueta de capa, seguidas de la banda inferior/calzado y accesorios.
- En cada sugerencia, un panel de edición de prendas permite ver el contador de prendas, añadir cualquier tipo/capa ausente (`+ Exterior`, `+ Intermedia`, `+ Base`, `+ Cuerpo entero`, `+ Inferior`, `+ Calzado`, `+ Accesorio`), cambiar la prenda asignada a cada tipo (priorizando prendas compatibles del catálogo) o quitar prendas para ajustar el total.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Se han localizado las anclas existentes (`BR-STYLIST-04` en `FlatLayCollage.tsx`, `CT-03` en `worker/src/routes/ai.ts`).
- [x] No hay reglas ni contratos deprecados (`[-]`).
- [x] Se añadirán las anclas `// @sdd BR-STYLIST-06` en `FlatLayCollage.tsx` y `// @sdd BR-WORKER-05` en `worker/src/routes/ai.ts`.
- [x] Sin ruptura en otros módulos (`MOD-*`).

---

## 4. Casos límite y compatibilidad hacia atrás

- **Looks guardados existentes:** Siguen renderizándose con el mismo esquema `OutfitSlots` de Firestore sin migración de datos.
- **Catálogos parciales:** Si el armario del usuario no tiene ninguna prenda de `midLayer`, el prompt indica completar las capas disponibles en el catálogo sin inventar IDs.
- **Prendas de cuerpo entero (`fullBody`):** Compatibles con `outerwear` y `footwear` sin exigir `bottom`.
