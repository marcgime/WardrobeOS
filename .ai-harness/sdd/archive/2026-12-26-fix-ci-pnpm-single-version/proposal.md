# Propuesta de cambio: Eliminar versión duplicada de pnpm en harness-ci.yml

```yaml
change_id: "2026-12-26-fix-ci-pnpm-single-version"
title: "Eliminar version duplicada de pnpm en harness-ci.yml (leer packageManager)"
module: "MOD-core"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: fast_path
```

---

## 1. Motivación y contexto

Al fijar `"packageManager": "pnpm@12.16.1"` en `package.json`, `pnpm/action-setup@v4` falla si también se declara `with: version: 12` en `.github/workflows/harness-ci.yml`. Se elimina `version: 12` del workflow para usar `packageManager` como fuente única de verdad.

---

## 2. Delta de especificación

- **[~] Modificado (CI):** `.github/workflows/harness-ci.yml` elimina `with: version: 12` en `pnpm/action-setup@v4`.

---

## 3. Impacto en anclas `@sdd`

- [x] Sin impacto en anclas `@sdd` ni contratos `CT-*`.

---

## 4. Casos límite y compatibilidad

- Tanto GitHub Actions como Cloudflare Builds leen `pnpm@12.16.1` desde `package.json`.
