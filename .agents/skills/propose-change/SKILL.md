---
name: propose-change
description: Crea una propuesta de cambio aislada (delta OpenSpec) en .ai-harness/sdd/changes/ para WardrobeOS.
---

# Propose Change

Inicia una nueva propuesta de cambio según la metodología OpenSpec para su revisión en 2 minutos antes de codificar.

## Comandos

```bash
python .ai-harness/skills/propose-change/runner.py <slug> --module <MOD-id> --title "<Título del cambio>"
python .ai-harness/skills/propose-change/runner.py <slug> --module <MOD-id> --bugfix --repro "<comando que falla>"
```
