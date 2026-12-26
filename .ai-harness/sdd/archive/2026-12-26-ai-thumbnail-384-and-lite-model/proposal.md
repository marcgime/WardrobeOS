# Propuesta de cambio: Enviar miniatura 384px a IA y priorizar gemini-3.5-flash-lite con timeout por modelo

```yaml
change_id: "2026-12-26-ai-thumbnail-384-and-lite-model"
title: "Enviar miniatura 384px a IA y priorizar gemini-3.5-flash-lite con timeout por modelo"
module: "MOD-ingest"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Marc Giménez / Antigravity"
tier: standard
```

---

## 1. Motivación y contexto

Al subir varias prendas en lote (2 o 6 seguidas), la primera se reconocía pero las siguientes superaban el timeout de 30 s:
1. Sin un timeout por modelo en el Worker, si un modelo de Gemini quedaba colgado o estrangulado por límite de RPM en *Free Tier*, consumía toda la ventana de 30 s sin pasar al siguiente modelo.
2. Enviar la imagen completa `800×800` desde R2 consumía ~4 teselas de visión (~1 000 tokens de entrada) y más latencia en Gemini; una miniatura `384×384` JPEG (`0.65`) entra en 1 sola tesela (~258 tokens, ~75 % menos tokens de imagen) manteniendo la foto `800×800` WebP en R2 para el armario.
3. Priorizar `gemini-3.5-flash-lite` (mayor RPM y menor latencia en capa gratuita) junto con un espaciado breve entre llamadas IA consecutivas (`1200 ms`) evita saturar el límite por minuto en lotes.

---

## 2. Delta de especificación (cambios sobre los módulos maestros)

### Contratos afectados
- **[~] Modificado (`MOD-ingest`):** `CT-01` (`ProcessedGarmentBlob`) incluye opcionalmente `aiThumbnailBase64` y `aiThumbnailMimeType` (`384×384` JPEG `0.65`) generados en cliente para el análisis IA de bajo consumo de tokens.
- **[~] Modificado (`MOD-ingest`):** `CT-02` (`BatchIngestAdapters`) pasa la miniatura opcional a `analyzeGarment(itemId, aiImage)` y añade `aiPacingMs` (por defecto `1200 ms` entre prendas consecutivas en lotes con IA).
- **[~] Modificado (`MOD-worker`):** `CT-03` (`handleAnalyzeGarment`) acepta `mimeType` opcional con `imageBase64`, prioriza `gemini-3.5-flash-lite` antes de `gemini-3.8-flash` / `gemini-3.6-flash` y aplica timeout por intento (`12 000 ms`) para conmutar rápido si un modelo se bloquea.

### Invariantes y reglas afectadas
- Se conservan intactas todas las reglas `BR-INGEST-*` y `BR-WORKER-*`.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Se mantienen todas las anclas `@sdd` existentes sin huérfanos.
- [x] Se añaden pruebas unitarias para `imageBase64` + `mimeType` y conmutación ante timeout por modelo en `ai_routes.test.ts`.

---

## 4. Casos límite y compatibilidad hacia atrás

- Retrocompatible: si no se envía `imageBase64`, el Worker sigue leyendo el WebP `800×800` desde R2.
- Memoria en Safari iOS (FM-001): `createAiThumbnailBase64` libera siempre `URL.revokeObjectURL` y solo procesa 1 imagen a la vez.
