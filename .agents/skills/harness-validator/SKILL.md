---
name: harness-validator
description: Valida contexto, scopes, memoria, SDD y skills del arnés de WardrobeOS.
---

# Harness Validator

Puerta de enlace normativa del arnés. Previene derivas en la configuración, ausencia de documentos obligatorios o inconsistencias de especificaciones.

## Comandos

```bash
# Ejecución estándar (reporte legible)
python .ai-harness/skills/harness-validator/runner.py

# Modo estricto (advertencias tratadas como errores)
python .ai-harness/skills/harness-validator/runner.py --strict

# Salida estructurada para pipelines o agentes
python .ai-harness/skills/harness-validator/runner.py --json
```

## Checks y Verificaciones

1. **Contexto Normativo (`check_context.py`):** Verifica que los 12 documentos canónicos existan y contengan contenido sustantivo sin marcadores pendientes o sin resolver.
2. **Scopes Modulares (`check_context.py`):** Asegura que cada `block_*.md` tenga rutas autorizadas y ninguna prohibida.
3. **Memoria Preventiva (`check_memory.py`):** Comprueba el número mínimo de modos de fallo y la presencia de ADRs requeridos.
4. **Especificaciones SDD (`check_sdd.py`):** Audita las 4 carpetas OpenSpec, cabecera YAML (`module_id: MOD-*`, `target_path`, `version`, `last_updated`), las 5 secciones canónicas, prohibición de rangos `BR-001..010` y propuestas en `changes/`.
5. **Registro de Skills (`check_skills.py`):** Valida que toda skill listada en `registry.yaml` cuente con su runner y su archivo `SKILL.md`.

## Protocolo de resolución de fallos

- Si falla `SDD-MODULE-MISSING-METADATA` o `SDD-MODULE-MISSING-MAP`: Completar la cabecera YAML o las 5 secciones canónicas en `modules/*.md`.
- Si falla `SDD-GROUPED-RULE-RANGE`: Desglosar los rangos `BR-001..010` en reglas individuales con severidad (`CRITICAL`, `WARNING`, `INFO`).
- Si un check falla, **investigar la causa raíz** antes de reejecutar. Prohibido omitir validaciones.
