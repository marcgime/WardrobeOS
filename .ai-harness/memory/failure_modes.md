# Catálogo de modos de fallo — WardrobeOS

Memoria preventiva de errores, sesgos y asunciones incorrectas que los agentes de IA no deben repetir.

---

## FM-001: Recarga forzada o OOM en Safari iOS durante procesamiento por lotes

- **Síntoma observable:** Safari en iOS recarga la pestaña o se congela al subir más de 5 fotos simultáneamente.
- **Causa raíz técnica:** ejecutar múltiples instancias paralelas de `@imgly/background-removal` (ONNX/WASM) y `<canvas>` sin liberar `ObjectURL`s.
- **Mitigación obligatoria y verificación:** procesar lotes estrictamente de forma secuencial (1 en 1), pre-redimensionar a máximo `800 px` antes del recorte y llamar a `URL.revokeObjectURL` tras cada prenda.

## FM-002: Objetos huérfanos en Cloudflare R2 o referencias rotas en `outfits` tras eliminar una prenda

- **Síntoma observable:** la prenda desaparece del armario, pero su WebP sigue ocupando cuota en R2 o los looks guardados muestran imágenes rotas.
- **Causa raíz técnica:** borrar solo el documento de Firestore `items/{itemId}` sin ejecutar el borrado en cascada en R2 ni limpiar las referencias en `outfits`.
- **Mitigación obligatoria y verificación:** el borrado de una prenda elimina `/{uid}/{itemId}.webp` vía `DELETE /api/r2/object`, elimina el documento en `items` y pone a `null` (o retira de `accessories`) el `itemId` en `outfits`.

## FM-003: Alucinación de `itemId` por parte del estilista IA (DeepSeek)

- **Síntoma observable:** el collage intenta renderizar una prenda inexistente o falla al resolver la URL de imagen.
- **Causa raíz técnica:** confiar en los IDs devueltos en el JSON de `deepseek-chat` sin contrastarlos contra el inventario `active` del usuario.
- **Mitigación obligatoria y verificación:** validar todos los `itemId` devueltos contra el inventario local/Firestore del usuario; descartar o vaciar cualquier slot con ID inexistente antes de renderizar.

## FM-004: Pérdida de imagen procesada si falla o se agota la cuota de la IA de visión (Gemini)

- **Síntoma observable:** el usuario pierde la foto recortada y debe repetir la subida si `/api/ai/analyze-garment` devuelve `429` o error de red.
- **Causa raíz técnica:** acoplar la subida a R2 y la creación del borrador al éxito obligatorio de la llamada de visión IA.
- **Mitigación obligatoria y verificación:** subir siempre el WebP a R2 y crear el documento `draft_pending_review` incluso si falla la visión IA, dejando los campos vacíos editables manualmente.

## FM-005: Exposición de claves privadas o bypass de aislamiento por `uid`

- **Síntoma observable:** claves de DeepSeek, Gemini o R2 aparecen en el bundle cliente, o un usuario `pending`/ajeno intenta firmar URLs de otro `uid`.
- **Causa raíz técnica:** llamar a proveedores de IA desde el frontend o aceptar `uid` desde el cuerpo HTTP en lugar del token verificado.
- **Mitigación obligatoria y verificación:** todas las claves residen únicamente en Cloudflare Workers Secrets; el Worker deriva `uid` exclusivamente del Firebase ID Token verificado y exige `status == "approved"`.

## FM-006: Valores visuales literales fuera del sistema de tokens

- **Síntoma observable:** colores HEX arbitrarios o espaciados mágicos rompen la estética minimalista editorial de WardrobeOS.
- **Causa raíz técnica:** escribir colores HEX directos en componentes React/Tailwind en lugar de consumir `tokens.json`.
- **Mitigación obligatoria y verificación:** todo componente UI consume exclusivamente tokens de `.ai-harness/design-system/tokens.json` (única excepción técnica: el blanco `#FFFFFF` dentro del pipeline de `<canvas>` en `ingest`).
