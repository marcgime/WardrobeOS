# Workflow — Sincronización SDD (WardrobeOS)

## Objetivo
Comprobar paridad bidireccional OpenSpec + Spec Anchor (`@sdd`) entre specs, tests y código.

## Protocolo
1. Verificar deriva, rutas, tests y anclas `@sdd`:
```bash
python .ai-harness/skills/sync-sdd/runner.py --check --strict
```
2. Tras completar una implementación aprobada o un `Fast-Path`, fijar la línea base:
```bash
python .ai-harness/skills/sync-sdd/runner.py --baseline
```
