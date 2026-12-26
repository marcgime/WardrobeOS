# ADR-0001: Arquitectura PWA serverless con procesamiento de imagen en cliente y proxy en Cloudflare Workers

- **Estado:** Aceptada
- **Fecha:** Inicialización del proyecto
- **Decisores:** Equipo de arquitectura

## Contexto
WardrobeOS necesita un coste operativo cercano a 0 €, experiencia fluida en iOS/Android/escritorio, privacidad estricta por lista blanca y eliminación de fondo sin servidores GPU.

## Decisión
Adoptar React + Vite + TypeScript + Tailwind CSS (PWA en Cloudflare Pages) con estructura Modular Feature-First (src/ + worker/), procesamiento de imagen en cliente (Canvas + heic2any + @imgly/background-removal), persistencia en Cloud Firestore + Cloudflare R2 y proxy seguro en Cloudflare Workers con arquitectura dual de IA (Gemini API Free Tier para visión y DeepSeek API para estilista).

## Consecuencias
Coste operativo prácticamente nulo y cero egress de imágenes en R2; requiere control estricto de memoria secuencial en Safari iOS y validación JWT en cada endpoint del Worker.
