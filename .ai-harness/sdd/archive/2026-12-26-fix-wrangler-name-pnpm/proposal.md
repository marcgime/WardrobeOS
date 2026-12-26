# Propuesta de cambio: Alinear nombre del Worker a wardrobeos en wrangler.toml y fijar packageManager pnpm@12.16.1

```yaml
change_id: "2026-12-26-fix-wrangler-name-pnpm"
title: "Alinear nombre del Worker a wardrobeos en wrangler.toml y fijar packageManager pnpm@12.16.1"
module: "MOD-worker"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: fast_path
```

---

## 1. Motivación y contexto

El servicio de Cloudflare Workers creado en la cuenta del propietario se llama `wardrobeos` (sin guion), mientras que `wrangler.toml` declaraba `wardrobe-os`. Además, fijar `packageManager: "pnpm@12.16.1"` en `package.json` garantiza que Cloudflare Workers Builds use la misma versión de pnpm que `pnpm-lock.yaml`. Los secretos (`DEEPSEEK_API_KEY`, `VISION_API_KEY`) nunca se añaden a `wrangler.toml`.

---

## 2. Delta de especificación

- **[~] Modificado:** `wrangler.toml` cambia `name = "wardrobeos"`.
- **[~] Modificado:** `package.json` añade `"packageManager": "pnpm@12.16.1"`.

---

## 3. Impacto en anclas `@sdd`

- [x] Sin impacto en anclas `@sdd` ni contratos `CT-*`.

---

## 4. Casos límite y compatibilidad

- Mantiene `INV-02` intacto: ningún secreto se versiona en `wrangler.toml`.
