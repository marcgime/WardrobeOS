# Propuesta de cambio: Reducir latencia de Gemini 3 Flash con thinkingLevel MINIMAL

```yaml
change_id: "2026-12-26-gemini-minimal-thinking-latency"
title: "Reducir latencia de Gemini 3 Flash con thinkingLevel MINIMAL"
module: "MOD-worker"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Marc Giménez / Antigravity"
tier: fast_path
```

---

## 1. Motivación y contexto

`gemini-3.8-flash` ejecuta por defecto razonamiento interno en nivel `MEDIUM`, haciendo que una catalogación simple de prenda tarde más de 15 segundos y supere el timeout del cliente (`15000 ms`). Configurar `thinkingConfig: { thinkingLevel: "MINIMAL" }` junto con `maxOutputTokens: 256` reduce drásticamente la latencia (1–3 s por prenda) sin coste adicional, y ampliar `timeoutMs` a `30000` en `/api/ai/analyze-garment` evita cancelaciones prematuras en arranques en frío.

---

## 2. Delta de especificación (cambios sobre el módulo maestro)

### Contratos afectados
- **[~] Modificado (`MOD-worker`):** `CT-03` (`handleAnalyzeGarment`) envía `thinkingConfig: { thinkingLevel: "MINIMAL" }` y `maxOutputTokens: 256` a los modelos Gemini 3 Flash (con reintento sin `thinkingConfig` ante 400).
- **[~] Modificado (`MOD-ingest`):** `IngestPage` invoca `/api/ai/analyze-garment` con `timeoutMs: 30_000`.

### Invariantes y reglas afectadas
- Se conservan intactas todas las reglas `BR-WORKER-*` y `BR-INGEST-*`.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Sin cambios ni huérfanos en anclas `@sdd`.
- [x] Se añade verificación unitaria en `tests/unit/worker/ai_routes.test.ts` de `thinkingLevel: "MINIMAL"`.

---

## 4. Casos límite y compatibilidad hacia atrás

- Coste 0 €: reducir el pensamiento a `MINIMAL` además consume menos tokens de cuota gratuita de Gemini.
- Si un modelo de respaldo no soporta `thinkingLevel`, el Worker reintenta automáticamente sin `thinkingConfig`.
