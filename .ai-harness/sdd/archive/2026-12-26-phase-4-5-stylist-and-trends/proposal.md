# Propuesta de cambio: Fases 4 y 5 — agente estilista IA DeepSeek, collage visual flat-lay y caché global de tendencias en /admin

```yaml
change_id: "2026-12-26-phase-4-5-stylist-and-trends"
title: "Fases 4 y 5: agente estilista IA DeepSeek, collage visual flat-lay y caché global de tendencias en /admin"
module: "MOD-stylist"
related_modules:
  - "MOD-admin"
  - "MOD-worker"
  - "MOD-wardrobe"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: standard
```

---

## 1. Motivación y contexto

Con las Fases 1–3 y la gestión de usuarios/lista blanca ya desplegadas y probadas con prendas reales, esta propuesta completa las **Fases 4 y 5** del MVP de WardrobeOS:

1. **Agente estilista IA con DeepSeek (`POST /api/ai/generate-looks`):** genera 3–4 looks distintos en JSON estricto a partir de una prenda base `active`, en modo `trends` (inyectando `trends/current_season`) o `free_combo`, recibiendo únicamente un catálogo ultracompacto para optimizar tokens.
2. **Validación anti-alucinación y collage visual *flat-lay* (`MOD-stylist`):** contrasta cada `itemId` devuelto por DeepSeek contra el inventario real del usuario (`FM-003`), renderiza un collage visual por capas sobre fondo blanco con título corto y `rationale` de 1 línea, permite sustituir cualquier slot manualmente y guardar looks favoritos en `outfits`.
3. **Caché global de tendencias en `/admin` (`MOD-admin` + `POST /api/admin/refresh-trends`):** permite ver, editar manualmente o refrescar con IA el documento `trends/current_season` acotado a un máximo de 400 palabras.
4. **Acceso directo desde el armario:** botón «Generar look» en cada prenda de `/wardrobe` que abre `/stylist?baseItemId=<id>`.

---

## 2. Delta de especificación

### Contratos afectados
- **[+] Implementado (`MOD-worker`):** `handleGenerateLooks` (`POST /api/ai/generate-looks`) y `handleRefreshTrends` (`POST /api/admin/refresh-trends`) en `worker/src/routes/ai.ts`.
- **[+] Implementado (`MOD-stylist`):**
  - `CT-01`: `compactCatalogForStylist` (`src/features/stylist/engine/catalogCompactor.ts`)
  - `CT-02`: `sanitizeGeneratedLooks` (`src/features/stylist/engine/lookSanitizer.ts`)
  - `CT-03`: `StylistService` (`src/features/stylist/services/stylistService.ts`)
  - UI `StylistPage.tsx` + `FlatLayCollage.tsx` en `/stylist` (con pestaña de generador y pestaña de looks guardados/favoritos).
- **[+] Implementado (`MOD-admin`):**
  - `CT-02`: `AdminTrendsService` (`src/features/admin/services/adminTrendsService.ts`) + bloque de caché de tendencias en `AdminPage.tsx`.

### Invariantes y reglas afectadas
- **[+] Anclado (`MOD-stylist`):** `BR-STYLIST-01` `[CRITICAL]`, `BR-STYLIST-02` `[CRITICAL]`, `BR-STYLIST-03` `[WARNING]`, `BR-STYLIST-04` `[INFO]`.
- **[+] Anclado (`MOD-admin`):** `BR-ADMIN-02` `[WARNING]` (`summaryPrompt` <= 400 palabras).

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Sin anclas deprecadas ni huérfanas.
- [ ] Al cerrar esta propuesta, los **7 de 7 módulos SDD** (`MOD-core`, `MOD-auth`, `MOD-ingest`, `MOD-wardrobe`, `MOD-stylist`, `MOD-admin`, `MOD-worker`) quedarán **100 % implementados, anclados y sincronizados**.

---

## 4. Casos límite y compatibilidad

- **Alucinación de `itemId` (`FM-003`):** cualquier `itemId` devuelto por DeepSeek que no exista en `activeItemsById` se reemplaza por `null` (o se retira de `accessories[]`) antes de renderizar o guardar.
- **Límite de 400 palabras en tendencias (`BR-ADMIN-02`):** tanto `AdminTrendsService` como `handleRefreshTrends` validan y acotan `summaryPrompt` a un máximo de 400 palabras.
- **Aislamiento de features:** `stylist` y `wardrobe` se comunican únicamente mediante ruta `/stylist?baseItemId=<id>` sin importar archivos internos entre sí.
