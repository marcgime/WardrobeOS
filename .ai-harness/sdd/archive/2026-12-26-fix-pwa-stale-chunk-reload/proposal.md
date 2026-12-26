# Propuesta de cambio: Prevenir error MIME text/html en chunks dinámicos tras nuevos despliegues PWA

```yaml
change_id: "2026-12-26-fix-pwa-stale-chunk-reload"
title: "Prevenir error MIME text/html en chunks dinámicos tras nuevos despliegues PWA"
module: "MOD-core"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: fast_path
```

---

## 1. Motivación y contexto

Cuando una pestaña abierta conserva un `index.html` anterior en el Service Worker y se despliega una versión nueva en Cloudflare Workers, el import dinámico de `@imgly/background-removal` pide el hash anterior (`/assets/dist-*.js`), que ya no existe y recibe `index.html` (`text/html`) por el fallback SPA.

---

## 2. Delta de especificación

- **[~] Modificado (`vite.config.ts`):** añade `cleanupOutdatedCaches: true`, `skipWaiting: true`, `clientsClaim: true` y `navigateFallbackDenylist: [/^\/api\//, /^\/assets\//]` en Workbox.
- **[~] Modificado (`src/main.tsx`):** añade listener `vite:preloadError` con recarga segura única si falta un chunk tras un despliegue.
- **[~] Modificado (`wrangler.toml`):** añade `https://wardrobeos.marcgime.workers.dev` a `ALLOWED_ORIGINS`.

---

## 3. Impacto en anclas `@sdd`

- [x] Sin cambios en anclas `@sdd` ni contratos `CT-*`.

---

## 4. Casos límite y compatibilidad

- Evita bucles de recarga usando una bandera por sesión (`sessionStorage`).
