# Propuesta de cambio: Sincronizar pnpm-lock.yaml con packageManager pnpm@12.16.1

```yaml
change_id: "2026-12-26-sync-pnpm-lockfile"
title: "Sincronizar pnpm-lock.yaml con packageManager pnpm@12.16.1"
module: "MOD-core"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: fast_path
```

---

## 1. Motivación y contexto

Al declarar `"packageManager": "pnpm@12.16.1"` en `package.json`, pnpm v12 requiere registrar `packageManagerDependencies` en `pnpm-lock.yaml` para que `pnpm install --frozen-lockfile` pase en CI y Cloudflare Workers Builds.

---

## 2. Delta de especificación

- **[~] Modificado:** `pnpm-lock.yaml` actualizado con `pnpm install` y verificado con `pnpm install --frozen-lockfile`.

---

## 3. Impacto en anclas `@sdd`

- [x] Sin impacto en anclas `@sdd` ni contratos `CT-*`.

---

## 4. Casos límite y compatibilidad

- `pnpm install --frozen-lockfile` verificado localmente con exit code 0.
