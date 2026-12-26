---
name: sync-sdd
description: Sensor bidireccional OpenSpec + Spec Anchor (@sdd) para WardrobeOS.
---

# Sync SDD (OpenSpec + Spec Anchor)

Audita la paridad bidireccional entre `modules/*.md`, el código en `target_path`, el `Mapa de Implementación` (rutas y tests), las anclas `@sdd` y las propuestas en `changes/`.

## Comandos

```bash
python .ai-harness/skills/sync-sdd/runner.py --check           # verifica deriva, rutas, tests y anclas
python .ai-harness/skills/sync-sdd/runner.py --check --strict  # falla ante cualquier regla BR-*/CT-* sin @sdd o tarea abierta
python .ai-harness/skills/sync-sdd/runner.py --baseline        # registra la línea base tras consolidar/implementar
python .ai-harness/skills/sync-sdd/runner.py --tier fast       # auditoría informativa rápida para Fast-Path
```

## Estados y Errores

- **PRESENT:** Módulo, código, tests y anclas alineados con la línea base.
- **DIVERGED:** La spec o el código han cambiado respecto a `sync-state.json`.
- **MISSING:** El `target_path` declarado no existe en disco.
- **SDD-ORPHAN-ANCHOR:** Comentario `@sdd` en código cuyo ID ya no existe en `modules/*.md`.
- **SDD-UNANCHORED-SPEC:** Regla `BR-*` (`CRITICAL`/`WARNING`/`INFO`) o contrato `CT-*` sin ancla `@sdd` en código.
