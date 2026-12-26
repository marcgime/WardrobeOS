# Workflow — Construcción End-to-End (WardrobeOS)

## Protocolo
1. Asegurar registro SDD-First en `changes/` y consolidación en `modules/`.
2. Ejecutar verificación de fases y gates:
```bash
python .ai-harness/skills/app-builder/runner.py
```
3. Fijar línea base tras finalizar:
```bash
python .ai-harness/skills/sync-sdd/runner.py --baseline
```
