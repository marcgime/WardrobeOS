---
name: app-builder
description: Construye WardrobeOS end-to-end siguiendo SDD-First, OpenSpec + Spec Anchor (@sdd), TDD y puertas deterministas (TypeScript).
---

# App Builder

Orquestador de construcción end-to-end sobre el chasis de **WardrobeOS**.

## Reglas clave
1. **SDD-First absoluto:** Nada sin registro previo en `changes/` (`propose-change` → `consolidate-change`).
2. **Verdad viva:** `.ai-harness/sdd/modules/*.md` (no `.ai-harness/input/`).
3. **Spec Anchor (`@sdd`):** Anclar todas las reglas `BR-*` y contratos `CT-*` en código y actualizar el `Mapa de Implementación`.
4. **Early Stop:** Si falta un dato o un token es `PROVISIONAL`, detenerse y consultar al usuario.

## Comandos

```bash
python .ai-harness/skills/app-builder/runner.py
python .ai-harness/skills/app-builder/runner.py --phase 1
python .ai-harness/skills/app-builder/runner.py --status
```
