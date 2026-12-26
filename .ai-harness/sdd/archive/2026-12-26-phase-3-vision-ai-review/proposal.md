# Propuesta de cambio: Fase 3 — catalogación con Gemini API de visión y revisión rápida (cartas móvil / tabla escritorio)

```yaml
change_id: "2026-12-26-phase-3-vision-ai-review"
title: "Fase 3: catalogación con Gemini API de visión y revisión rápida (cartas móvil / tabla escritorio)"
module: "MOD-ingest"
related_modules:
  - "MOD-worker"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: standard
```

---

## 1. Motivación y contexto

Con el pipeline de imagen y el almacenamiento privado R2 ya operativos tras la Fase 2, la Fase 3 completa el ciclo de catalogación del armario:

1. **Etiquetado automático por visión IA (`POST /api/ai/analyze-garment`):** el Cloudflare Worker lee el WebP recién subido directamente desde `env.WARDROBE_BUCKET` (evitando reenviar la imagen desde el móvil) y llama a **Gemini API (`gemini-2.5-flash`)** en JSON estricto para inferir `category`, `subcategory`, `layer`, `primaryColor`, `secondaryColors`, `fit`, `material`, `seasons`, `styleTags` y `pattern`.
2. **Resiliencia total ante fallos o cuotas de Gemini (`FM-004`):** si la API de visión falla o devuelve `429`, el borrador `draft_pending_review` se guarda igualmente en Firestore con la foto ya alojada en R2 para que el usuario pueda etiquetarla manualmente sin perder trabajo.
3. **Revisión obligatoria rápida (`F3`):** ninguna prenda pasa a `active` sin confirmación explícita; en móvil mediante cola de cartas deslizables tipo *Tinder* y en escritorio mediante tabla editable por lotes, con borrado en cascada real al descartar.

---

## 2. Delta de especificación (cambios sobre módulos maestros)

### Contratos afectados
- **[+] Implementado (`MOD-worker`):** `CT-03 (parcial — visión): handleAnalyzeGarment` (`worker/src/routes/ai.ts`)
  - `POST /api/ai/analyze-garment` con cuerpo `{ itemId: string }` (lee `${auth.uid}/${itemId}.webp` desde `WARDROBE_BUCKET`) y respuesta JSON estricta normalizada contra los enums válidos de `WardrobeItem`.
- **[~] Ampliado (`MOD-ingest`):** `CT-02: BatchIngestQueue` (`src/features/ingest/engine/batchQueue.ts`)
  - Añade adaptador opcional `analyzeGarment?: (itemId: string) => Promise<GarmentAiSuggestion>` con fallback silencioso a borrador vacío si la IA falla (`aiFallbackCount` en `BatchIngestSummary`).
- **[+] Implementado (`MOD-ingest`):** `CT-03: ReviewDraftActions` (`src/features/ingest/services/reviewService.ts`)
  - `listDraftItems(uid)`, `approveDraft(itemId, edits)` (pasa a `active`) y `discardDraft(itemId)` (elimina en R2 vía Worker y borra `items/{itemId}` en Firestore).

### Invariantes y reglas afectadas
- **[+] Anclado (`MOD-worker`):** `BR-WORKER-04` `[WARNING]` (salida forzada a JSON estricto y saneamiento de enums antes de devolver al cliente).
- **[+] Anclado (`MOD-ingest`):** `BR-INGEST-03` `[CRITICAL]` (resiliencia ante fallo de visión IA sin pérdida de foto ni borrador) y `BR-INGEST-04` `[CRITICAL]` (confirmación explícita para pasar a `active` y borrado en cascada al descartar).

### Flujos afectados
- **Ingesta asistida:** `ImagePipelineEngine` → `PUT /api/r2/object/:itemId` → `POST /api/ai/analyze-garment` (con fallback a campos vacíos si falla) → guardar `items/{itemId}` como `draft_pending_review` → acceso directo a `/ingest/review`.
- **Revisión rápida:** `/ingest/review` carga `draft_pending_review` → en móvil cartas deslizables con chips editables y botones *Aprobar* / *Descartar*; en escritorio tabla editable por lotes.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] No existen anclas previas de `CT-03`, `BR-INGEST-03`, `BR-INGEST-04` ni `BR-WORKER-04` que deprecar (cero `SDD-ORPHAN-ANCHOR`).
- [ ] Cada nueva regla y contrato llevará su ancla `// @sdd <ID>` junto a la función o guarda correspondiente (sin *anchor stuffing*).
- [ ] Tras Fase 3, `MOD-ingest` quedará 100 % completo y sincronizado en `sync-sdd`.

---

## 4. Casos límite y compatibilidad hacia atrás

- **Cuota agotada (`429`) o `VISION_API_KEY` ausente:** `/api/ai/analyze-garment` devuelve error JSON estructurado; `BatchIngestQueue` lo captura, incrementa `aiFallbackCount` y guarda `draft_pending_review` con campos vacíos editables (`FM-004`).
- **JSON malformado o enums inventados por Gemini:** `parseAndSanitizeVisionResponse` limpia bloques markdown, valida cada enum contra listas cerradas y aplica valores seguros por defecto (`fit: "unknown"`, `pattern: "other"`, etc.).
- **Descarte consistente:** `discardDraft` elimina primero el binario en R2 (`DELETE /api/r2/object/:itemId`) y después el documento en Firestore para no dejar objetos huérfanos (`FM-002`).
- **Accesibilidad en cartas móviles:** además del gesto *swipe* táctil, se ofrecen botones explícitos accesibles por teclado (*Descartar* y *Guardar y aprobar*).
