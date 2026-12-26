# ADR-0003: Persistencia híbrida (Cloud Firestore + Cloudflare R2) y arquitectura dual de IA

- **Estado:** Aceptada
- **Fecha:** 2026-12-26

## Contexto

El proyecto persigue coste operativo cercano a 0 €, almacenamiento de imágenes sin costes de *egress*, aislamiento estricto por usuario en lista blanca y respuestas rápidas tanto al catalogar fotos como al combinar looks.

## Decisión

1. **Metadatos y estado en Cloud Firestore:** colecciones `users/{uid}`, `items/{itemId}`, `outfits/{outfitId}` y `trends/current_season` con reglas de seguridad por `uid` y `status == "approved"`.
2. **Binarios WebP en Cloudflare R2 (100 % privado vía R2 Binding):** ruta obligatoria `/{uid}/{itemId}.webp` (30–70 KB, `800×800`, calidad `0.75`, `Cache-Control: private, max-age=31536000, immutable`), subida, lectura y borrado gestionados directamente por el Worker sobre `env.WARDROBE_BUCKET` sin activar `r2.dev` ni exponer claves S3.
3. **Arquitectura dual de IA en el Worker:**
   - **Visión (`POST /api/ai/analyze-garment`):** Gemini API *Free Tier* (`gemini-2.5-flash`) con salida JSON estructurada y fallback a edición manual sin pérdida de foto.
   - **Estilista (`POST /api/ai/generate-looks`):** DeepSeek (`deepseek-chat`) con catálogo compactado, salida JSON estricta (3–4 looks) y validación anti-alucinación en cliente.

## Consecuencias

- **Positivas:** capa gratuita generosa (10 GB R2 sin *egress*), latencia baja y resiliencia ante cuotas agotadas de visión.
- **Negativas:** el borrado de prendas requiere coordinación explícita (R2 + Firestore `items` + limpieza de slots en `outfits`).
