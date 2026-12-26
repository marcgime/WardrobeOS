# Propuesta de cambio: Instalar Node.js y pnpm en GitHub Actions CI antes de preflight

```yaml
change_id: "2026-12-26-fix-ci-node-pnpm"
title: "Instalar Node.js y pnpm en GitHub Actions CI antes de preflight"
module: "MOD-core"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: fast_path
```

---

## 1. Motivación y contexto

El workflow `.github/workflows/harness-ci.yml` generado inicialmente solo instalaba Python (`requirements.txt`), por lo que `preflight` fallaba en GitHub Actions con `tsc: not found` y `vitest: not found` al no existir `node_modules`.

---

## 2. Delta de especificación

- **[~] Modificado (CI):** `.github/workflows/harness-ci.yml` añade `pnpm/action-setup@v4` (v12), `actions/setup-node@v4` (Node 22 con caché `pnpm`), `pnpm install --frozen-lockfile` y `pnpm build`.
- Sin cambios en contratos `CT-*` ni reglas `BR-*` de `MOD-core`.

---

## 3. Impacto en anclas `@sdd`

- [x] Sin impacto en anclas `@sdd` ni contratos `CT-*`.

---

## 4. Casos límite y compatibilidad

- `pnpm` v12 en GitHub Actions coincide con el `pnpm-lock.yaml` y `pnpm-workspace.yaml` (`allowBuilds`) locales.
