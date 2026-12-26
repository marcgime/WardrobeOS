# Propuesta de cambio: Configurar wrangler.toml en raíz con Static Assets para desplegar PWA y API en un único Cloudflare Worker

```yaml
change_id: "2026-12-26-cloudflare-worker-static-assets"
title: "Configurar wrangler.toml en raíz con Static Assets para desplegar PWA y API en un único Cloudflare Worker"
module: "MOD-worker"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: fast_path
```

---

## 1. Motivación y contexto

Para que Cloudflare Workers despliegue automáticamente desde GitHub (`marcgime/WardrobeOS`) tanto el frontend PWA compilado (`dist/`) como los endpoints `/api/*` con el R2 Binding `WARDROBE_BUCKET` en una única URL sin CORS, se añade `wrangler.toml` en la raíz con `[assets]` (`single-page-application`, `run_worker_first = ["/api/*"]`) y fallback al binding `env.ASSETS` en `worker/src/index.ts`.

---

## 2. Delta de especificación

- **[+] Añadido:** `wrangler.toml` en raíz del repositorio con `[assets]` apuntando a `./dist` y `[[r2_buckets]]` apuntando a `wardrobeos`.
- **[~] Modificado:** `worker/src/index.ts` delega rutas no-`/api/*` a `env.ASSETS.fetch(request)`.
- **[~] Modificado:** `IngestPage.tsx`, `ReviewPage.tsx` y `WardrobePage.tsx` usan mismo origen (`""`) por defecto si `VITE_WORKER_URL` no está definida.

---

## 3. Impacto en anclas `@sdd`

- [x] Sin cambios en anclas `@sdd` existentes.

---

## 4. Casos límite y compatibilidad

- En desarrollo local, `.env` mantiene `VITE_WORKER_URL=http://localhost:8787` y `ALLOWED_ORIGINS=http://localhost:5173`.
- En producción sobre Cloudflare Workers, frontend y `/api/*` comparten origen y no requieren `VITE_WORKER_URL`.
