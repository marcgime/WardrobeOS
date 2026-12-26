# Propuesta de cambio: Actualizar Gemini Vision a gemini-3.8-flash con autodescubrimiento

```yaml
change_id: "2026-12-26-gemini-3-8-flash-vision"
title: "Actualizar Gemini Vision a gemini-3.8-flash con autodescubrimiento"
module: "MOD-worker"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Marc Giménez / Antigravity"
tier: fast_path
```

---

## 1. Motivación y contexto

Google retiró los modelos `gemini-2.5-flash` y `gemini-2.0-flash`, devolviendo HTTP 404 y recomendando migrar a `models/gemini-3.8-flash`. Se actualiza la lista de modelos de visión a la familia Gemini 3 Flash (`gemini-3.8-flash`, `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemini-flash-latest`) y se añade autodescubrimiento automático vía `GET /v1beta/models` si algún día todos los modelos estáticos devolvieran 404, evitando futuras roturas por retiradas de modelos.

---

## 2. Delta de especificación (cambios sobre el módulo maestro)

### Contratos afectados
- **[~] Modificado (`MOD-worker`):** `CT-03` (`handleAnalyzeGarment`) usa `gemini-3.8-flash` como modelo principal gratuito con respaldo en `gemini-3.6-flash`, `gemini-3.5-flash-lite`, `gemini-flash-latest` y autodescubrimiento de modelos Flash compatibles con `generateContent`.

### Invariantes y reglas afectadas
- Se conservan todas las reglas `BR-WORKER-01`..`BR-WORKER-04`.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Se mantienen intactas todas las anclas `@sdd` de `MOD-worker`.
- [x] Se actualizan las pruebas unitarias en `tests/unit/worker/ai_routes.test.ts` para cubrir `gemini-3.8-flash`, fallback y autodescubrimiento.

---

## 4. Casos límite y compatibilidad hacia atrás

- Coste 0 €: todos los modelos pertenecen a la capa gratuita de Gemini API y `deepseek-chat` (solo texto) no se toca.
- Si en el futuro Google retira `gemini-3.8-flash`, el autodescubrimiento consulta `GET /v1beta/models` y selecciona automáticamente el modelo `flash` más reciente compatible con `generateContent`.
