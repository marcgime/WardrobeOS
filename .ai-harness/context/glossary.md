# Glosario — WardrobeOS

Vocabulario compartido del arnés y del dominio de WardrobeOS. Prohibido usar dos nombres distintos para el mismo concepto entre specs y código.

---

## 1. Términos de arnés y OpenSpec

| Término | Definición |
|---|---|
| **Arnés** | Conjunto de reglas, contexto, scopes, specs, memoria y validadores en `.ai-harness/` |
| **Scope** | Límite de escritura de un bloque funcional (`block_<área>.md`) |
| **Módulo vivo (`MOD-slug`)** | Especificación consolidada en `.ai-harness/sdd/modules/<slug>.md` |
| **Propuesta (`changes/`)** | Delta OpenSpec con `proposal.md` y `tasks.md` previo a cualquier cambio de código |
| **Fast-Path** | Nivel ligero para bugfixes o ajustes de < 3 archivos (sigue requiriendo propuesta) |
| **Ancla `@sdd`** | Comentario en código fuente que vincula una regla `BR-*` o contrato `CT-*` con su módulo |
| **Modo de fallo (`FM-NN`)** | Fallo recurrente documentado en `.ai-harness/memory/failure_modes.md` |
| **ADR** | Registro inmutable de una decisión arquitectónica en `.ai-harness/memory/decisions/` |

---

## 2. Términos de producto (WardrobeOS)

| Término | Definición |
|---|---|
| **Prenda (`Item`)** | Artículo del armario almacenado en `items/{itemId}` con su imagen estandarizada WebP en R2 (`/{uid}/{itemId}.webp`) |
| **Estado de prenda (`status`)** | Ciclo de vida de una prenda: `draft_pending_review` (pendiente de validar tras ingesta) o `active` (disponible en armario y estilista) |
| **Categoría (`category`)** | Clasificación principal: `outerwear`, `top`, `bottom`, `full_body`, `footwear`, `accessory` |
| **Capa (`layer`)** | Posición estructural en el conjunto: `base`, `mid`, `outer`, `bottom`, `feet`, `accessory` |
| **Pipeline de estandarización** | Secuencia en cliente que convierte cualquier foto (incluido HEIC) en un WebP `800×800` sobre fondo `#FFFFFF` con recorte de fondo WASM y luz/contraste normalizados |
| **Ingesta por lotes (*batch upload*)** | Subida múltiple de fotos procesada de forma estrictamente secuencial (1 en 1) para proteger la memoria en iOS Safari |
| **Revisión rápida** | Flujo obligatorio para aprobar, editar o descartar prendas `draft_pending_review` (cartas deslizables en móvil, tabla editable en escritorio) |
| **Look (`Outfit`)** | Combinación visual de prendas guardada en `outfits/{outfitId}` con `baseItemId`, `mode`, `slots` y `rationale` |
| **Slot** | Posición nombrada dentro de un look: `outerwear`, `midLayer`, `top`, `bottom`, `fullBody`, `footwear`, `accessories[]` |
| **Collage *flat-lay*** | Representación visual por capas de las imágenes WebP de un look sobre fondo blanco (resultado principal del estilista) |
| **Modo `trends`** | Generación de looks inyectando `trends/current_season` en el prompt de DeepSeek |
| **Modo `free_combo`** | Generación de looks sin bloque de tendencias, priorizando armonía cromática, volúmenes, texturas y capas |
| **Caché de tendencias** | Documento global `trends/current_season` con `seasonLabel` y `summaryPrompt` (máx. 400 palabras) gestionado por el admin |
| **Lista blanca (*whitelist*)** | Control de acceso en `users/{uid}` con estados `pending`, `approved` y `rejected` gestionado por `role: "admin"` |
| **Borrado en cascada** | Eliminación coordinada de una prenda en R2, Firestore (`items`) y limpieza de referencias en `outfits` |

---

## 3. Regla de uso

- Si un término aparece en código o en una spec y no está aquí, se añade o se corrige la inconsistencia.
- Los identificadores de enums del modelo de datos (`draft_pending_review`, `active`, `outerwear`, `free_combo`, etc.) se usan tal cual en inglés en código y JSON, y se documentan con su significado en español.
