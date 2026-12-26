# ADR-0002: Organización Modular Feature-First y frontera estricta PWA ↔ Cloudflare Worker

- **Estado:** Aceptada
- **Fecha:** 2026-12-26

## Contexto

WardrobeOS combina una PWA en React + Vite + TypeScript + Tailwind CSS con un proxy ligero en Cloudflare Workers que gestiona firmas R2 y llamadas a proveedores de IA (Gemini y DeepSeek). Sin fronteras explícitas, el código del frontend podría acoplarse entre features o filtrar secretos hacia el bundle de navegador.

## Decisión

Organizar el repositorio con arquitectura **Modular Feature-First** en dos árboles aislados:
- `src/core/` y `src/shared/` para contratos de dominio, configuración pública de Firebase, cliente HTTP al Worker y primitivas UI.
- `src/features/{auth,ingest,wardrobe,stylist,admin}/` como slices verticales autónomos con exportación única en `index.ts`.
- `worker/src/` como runtime aislado de Cloudflare Workers sin importaciones cruzadas desde `src/`.

## Consecuencias

- **Positivas:** cada scope (`block_*.md`) tiene fronteras verificables; cero riesgo de importar secretos del Worker en la PWA; evolución independiente por módulo SDD.
- **Negativas:** los flujos cruzados (como abrir `stylist` desde `wardrobe`) requieren rutas o contratos públicos en `src/core/`.
