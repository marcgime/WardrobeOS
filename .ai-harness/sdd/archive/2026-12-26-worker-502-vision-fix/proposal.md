# Propuesta de cambio: Propagar detalle de error del Worker y endurecer llamadas a Gemini Vision

```yaml
change_id: "2026-12-26-worker-502-vision-fix"
title: "Propagar detalle de error del Worker y endurecer llamadas a Gemini Vision"
module: "MOD-worker"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Marc Giménez / Antigravity"
tier: fast_path
```

---

## 1. Motivación y contexto

Al analizar prendas en producción, el endpoint `/api/ai/analyze-garment` devolvió HTTP 502, pero `WorkerApiClient.request` descartaba el cuerpo JSON `{ error, message }` del Worker y mostraba únicamente `El Worker respondió con estado HTTP 502.`, ocultando el motivo real devuelto por Gemini API. Además, `handleAnalyzeGarment` necesita mayor resiliencia: recortar espacios/saltos en `VISION_API_KEY`, añadir `gemini-2.5-flash-lite` como respaldo gratuito y reintentar sin `thinkingConfig` si Gemini responde HTTP 400.

---

## 2. Delta de especificación (cambios sobre el módulo maestro)

### Contratos afectados
- **[~] Modificado (`MOD-core`):** `CT-02` (`WorkerApiClient.request` y `uploadBinary`) extrae `message` del cuerpo JSON de error del Worker cuando `!response.ok`.
- **[~] Modificado (`MOD-worker`):** `CT-03` (`handleAnalyzeGarment`) limpia `VISION_API_KEY.trim()`, prueba los modelos gratuitos `["gemini-2.5-flash", "gemini-2.5-flash-lite", "gemini-2.0-flash"]` y reintenta sin `thinkingConfig` si el modelo responde HTTP 400.

### Invariantes y reglas afectadas
- Se mantienen intactas todas las reglas `BR-WORKER-*` y `BR-CORE-*`.

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Se mantienen todas las anclas `@sdd` existentes sin huérfanos.
- [x] Se añaden pruebas unitarias para la propagación de `message` en `worker_client.test.ts` y para el reintento sin `thinkingConfig` / fallback a `gemini-2.5-flash-lite` en `ai_routes.test.ts`.

---

## 4. Casos límite y compatibilidad hacia atrás

- Retrocompatible al 100 % con todos los consumidores existentes de `WorkerApiClient` y `/api/ai/analyze-garment`.
- Nunca expone el valor de `VISION_API_KEY` en mensajes de error ni logs.
