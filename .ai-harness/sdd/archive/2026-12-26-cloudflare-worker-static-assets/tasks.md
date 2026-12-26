# Tareas de implementación: Configurar wrangler.toml en raíz con Static Assets

- [x] Crear `wrangler.toml` en raíz con `[assets]` (`./dist`, SPA) y `[[r2_buckets]]` (`WARDROBE_BUCKET`).
- [x] Añadir binding `ASSETS` en `worker/src/types.ts` y delegación en `worker/src/index.ts`.
- [x] Usar mismo origen por defecto para `VITE_WORKER_URL` en frontend.
- [x] Añadir prueba unitaria de delegación a `ASSETS` en `tests/unit/worker/verify_token.test.ts`.
- [x] Ejecutar `pnpm typecheck`, `pnpm test`, `consolidate-change` y `git-publish push`.
