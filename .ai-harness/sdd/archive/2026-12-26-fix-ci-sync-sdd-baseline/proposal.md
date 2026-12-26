# Propuesta de cambio: Usar sync-sdd --baseline en GitHub Actions al ser sync-state.json local e ignorado por Git

```yaml
change_id: "2026-12-26-fix-ci-sync-sdd-baseline"
title: "Usar sync-sdd --baseline en GitHub Actions al ser sync-state.json local e ignorado por Git"
module: "MOD-core"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: fast_path
```

---

## 1. Motivación y contexto

`.ai-harness/memory/sync-state.json` es estado local ignorado por `.gitignore` (y sus hashes dependen de bytes crudos CRLF/LF). En un runner limpio de GitHub Actions (`ubuntu-latest`), ejecutar `sync-sdd --check` falla con `Sin línea base previa`. Cambiar el paso CI a `sync-sdd --baseline` sigue validando rutas del `Mapa de implementación`, tests, anclas `@sdd` huérfanas y propuestas pendientes sin exigir un `sync-state.json` previo.

---

## 2. Delta de especificación

- **[~] Modificado (CI):** `.github/workflows/harness-ci.yml` ejecuta `python .ai-harness/skills/sync-sdd/runner.py --baseline`.

---

## 3. Impacto en anclas `@sdd`

- [x] Sin impacto en anclas `@sdd` ni contratos `CT-*`.

---

## 4. Casos límite y compatibilidad

- Mantiene intactas las validaciones de rutas rotas, tests ausentes, anclas huérfanas y tareas abiertas en CI.
