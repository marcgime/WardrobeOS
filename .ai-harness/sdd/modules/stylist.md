# Módulo: Agente estilista IA y generador visual de looks (MOD-stylist)

```yaml
module_id: MOD-stylist
name: "Agente estilista IA y generador visual de looks"
target_path: "src/features/stylist/"
scope: "block_stylist.md"
owner: "Marc Giménez"
version: "1.2.0"
last_updated: "2026-12-26"
```

---

## 1. Propósito y responsabilidades

Genera 3–4 propuestas de looks estrictamente visuales (*flat-lay / collage* por capas) a partir de una prenda base `active`, en modo `trends` o `free_combo`, optimizando tokens para DeepSeek, validando anti-alucinación en cliente y permitiendo guardar o refinar slots manualmente.

### Lo que hace
- Compacta el inventario `active` del usuario (`id`, `cat`, `sub`, `layer`, `color`, `fit`, `mat`, `tags`) excluyendo URLs, timestamps y notas largas.
- Invoca `POST /api/ai/generate-looks` con `baseItemId`, `mode` (`trends | free_combo`) y catálogo compacto.
- Valida que todos los `itemId` devueltos existan en el inventario real del usuario antes de renderizar (descartando o vaciando cualquier ID inventado).
- Renderiza el collage *flat-lay* sobre fondo blanco con título corto y `rationale` de 1 línea (máx. 20 palabras), permitiendo sustituir manualmente cualquier slot y guardar el look en `outfits`.

### Lo que no hace
- No renderiza recomendaciones puramente textuales sin collage visual.
- No confía en `itemId` devueltos por el LLM sin validación contra el inventario del usuario.

---

## 2. Contratos y tipos públicos (`CT-*`)

### CT-01: Compactador de catálogo (`compactCatalogForStylist`)
- **Símbolo / Archivo:** `src/features/stylist/engine/catalogCompactor.ts`
- **Salida por prenda:** `{ id, cat, sub, layer, color, fit, mat, tags }`.

### CT-02: Validador anti-alucinación (`sanitizeGeneratedLooks`)
- **Símbolo / Archivo:** `src/features/stylist/engine/lookSanitizer.ts`
- **Invariante:** Cada `itemId` en `slots` (`outerwear`, `midLayer`, `top`, `bottom`, `fullBody`, `footwear`, `accessories[]`) debe existir en `activeItemsById`; cualquier ID ausente se reemplaza por `null` o se elimina de `accessories`.

### CT-03: Servicio de estilista y looks guardados (`StylistService`)
- **Símbolo / Archivo:** `src/features/stylist/services/stylistService.ts`
- **Operaciones:** `generateLooks(baseItemId, mode, activeItems)`, `saveOutfit(outfit)`, `listSavedOutfits(uid)`, `toggleFavorite(outfitId, nextValue)`, `deleteOutfit(outfitId)`.

---

## 3. Reglas de negocio e invariantes (`BR-*`)

- **BR-STYLIST-01** `[CRITICAL]`: Validación anti-alucinación obligatoria: ningún `itemId` inexistente en el inventario `active` del usuario llega al componente de collage ni se guarda en `outfits`.
- **BR-STYLIST-02** `[CRITICAL]`: El payload enviado a `/api/ai/generate-looks` excluye URLs de imagen, timestamps, `aiRawResponse` y `userNotes` largas para minimizar tokens.
- **BR-STYLIST-03** `[WARNING]`: Se solicitan entre 3 y 4 propuestas por llamada con `rationale` acotado a un máximo de 20 palabras.
- **BR-STYLIST-04** `[INFO]`: El usuario puede editar la composición completa del look sugerido: añadir o quitar prendas/capas (incluyendo accesorios), elegir qué tipos de prenda forman el look y sustituir cualquier slot por otra prenda del armario.
- **BR-STYLIST-05** `[INFO]`: El usuario puede eliminar cualquier look guardado desde la pestaña de guardados, borrando su documento en `outfits` y actualizando la lista visible de inmediato.
- **BR-STYLIST-06** `[WARNING]`: El collage visual `FlatLayCollage` renderiza de forma independiente todas las capas activas del look (`outerwear`, `midLayer`, `top`, `fullBody`, `bottom`, `footwear` y `accessories`), soportando looks completos de 5 o más prendas sin ocultar la capa intermedia ni la capa base.

---

## 4. Flujos y ciclos de vida

```mermaid
sequenceDiagram
    User->>StylistService: Elegir prenda base + mode (trends | free_combo)
    StylistService->>CatalogCompactor: compactCatalogForStylist(activeItems)
    StylistService->>Worker: POST /api/ai/generate-looks
    Worker-->>StylistService: JSON { looks: [...] }
    StylistService->>LookSanitizer: sanitizeGeneratedLooks(looks, activeItemsById)
    LookSanitizer-->>User: Render collage flat-lay (3-4 looks)
```

---

## 5. Mapa de implementación

| Contrato / Flujo | Símbolo de código | Ruta en disco | Pruebas unitarias |
|---|---|---|---|
| CT-01 | `compactCatalogForStylist` | `src/features/stylist/engine/catalogCompactor.ts` | `tests/unit/stylist/catalog_compactor.test.ts` |
| CT-02 | `sanitizeGeneratedLooks` | `src/features/stylist/engine/lookSanitizer.ts` | `tests/unit/stylist/look_sanitizer.test.ts` |
| CT-03 | `StylistService` | `src/features/stylist/services/stylistService.ts` | `tests/unit/stylist/stylist_service.test.ts` |
