# AGENTS.md — Orquestador del arnés para WardrobeOS

Punto de entrada obligatorio para cualquier agente de IA en este repositorio.
Este archivo solo enruta: no duplica reglas de producto, arquitectura ni
implementación.

---

## 1. Carga inicial obligatoria (JIT)

Antes de leer código, proponer cambios o escribir archivos, selecciona el perfil de la tarea y carga **solo** los pasos indicados en ese orden:

| Perfil | Cuándo aplica | Pasos a cargar |
|---|---|---|
| `feature` | Nueva funcionalidad o cambio de contrato | 1–9 (completo) |
| `bugfix` | Corrección de fallo puntual (`--bugfix`) | 1, 4, 6, 8, 9 (añadir 5 solo si toca UI) |
| `refactor` | Poda, simplificación o limpieza interna | 1, 4, 6, 8 (aplicando *podar antes de añadir*) |
| `audit` | Revisión, diagnóstico o validación | 1, 2, 7, 8 |

1. `.ai-harness/context/system_identity.md` — rol, postura y poda activa.
2. `.ai-harness/context/harness_governance.md` — reglas del propio arnés.
3. `.ai-harness/context/project_overview.md` — visión y módulos del producto.
4. `.ai-harness/context/architecture_rules.md` — fronteras e invariantes.
5. `.ai-harness/context/ui-design-system.md` y `.ai-harness/design-system/README.md`.
6. `.ai-harness/scopes/block_*.md` — scope del área que se va a tocar (`block_core.md`, `block_auth.md`, `block_ingest.md`, `block_wardrobe.md`, `block_stylist.md`, `block_admin.md`, `block_worker.md`).
7. `.ai-harness/context/sdd_framework.md` — metodología OpenSpec (modules, changes, archive).
8. El módulo vivo `.ai-harness/sdd/modules/<modulo>.md` y la propuesta en `changes/` activa, si existe.
9. `.ai-harness/memory/failure_modes.md` — fallos que no deben repetirse.

Si falta el scope o la definición del módulo, detenerse y pedir la definición antes
de implementar.

---

## 2. Enrutamiento por tarea

| Tarea | Fuente de verdad | Herramienta |
|---|---|---|
| Inicialización del arnés | `.agents/skills/bootstrap-harness/SKILL.md` | `python .ai-harness/skills/bootstrap-harness/runner.py` |
| Configuración estructural | `harness.config.yaml` | — |
| Descubrimiento de skills | `.ai-harness/skills/registry.yaml` | — |
| Visión de producto | `context/project_overview.md` | — |
| Arquitectura y fronteras | `context/architecture_rules.md` | — |
| Estructura de código | `context/project_structure.md` | — |
| Estándares de código | `context/coding_standards.md` | — |
| Diseño y tokens | `context/ui-design-system.md` y `design-system/` | — |
| Seguridad y privacidad | `context/security_privacy.md` | — |
| Glosario | `context/glossary.md` | — |
| Plataformas | `context/platform_matrix.md` | — |
| Testing | `context/testing_guidelines.md` | — |
| Límites de escritura | `scopes/block_*.md` | — |
| Módulos consolidados | `.ai-harness/sdd/modules/` | — |
| Propuesta de cambio (delta) | `.agents/skills/propose-change/SKILL.md` | `python .ai-harness/skills/propose-change/runner.py` |
| Consolidación de cambio | `.agents/skills/consolidate-change/SKILL.md` | `python .ai-harness/skills/consolidate-change/runner.py` |
| Validación de producto | `.agents/skills/preflight/SKILL.md` | `python .ai-harness/skills/preflight/runner.py` |
| Validación del arnés | `.agents/skills/harness-validator/SKILL.md` | `python .ai-harness/skills/harness-validator/runner.py --strict` |
| Auditoría spec↔código | `.agents/skills/sync-sdd/SKILL.md` | `python .ai-harness/skills/sync-sdd/runner.py --check --strict` |
| Panel de salud | `.agents/skills/harness-status/SKILL.md` | `python .ai-harness/skills/harness-status/runner.py` |
| Construcción end-to-end | `.agents/skills/app-builder/SKILL.md` | `python .ai-harness/skills/app-builder/runner.py` |
| Arranque de la app | `.agents/skills/launch-app/SKILL.md` | `python .ai-harness/skills/launch-app/runner.py` |
| Publicación Git | `.agents/skills/git-publish/SKILL.md` | `python .ai-harness/skills/git-publish/runner.py` solo bajo demanda |

Los workflows se descubren en `.clinerules/workflows/`; el nombre del comando
incluye la extensión `.md`. Si no aparecen en el menú `/`, recargar la ventana.

---

## 3. Reglas de trabajo

- **OpenSpec-First absoluto (Regla #1 — Cero cambios sin registro):** está terminantemente prohibido crear, editar o borrar código sin registro previo en `.ai-harness/sdd/changes/` (`propose-change`). Aplica **siempre**, tanto si el usuario aporta una propuesta como si pide cualquier cambio o hotfix directamente desde el chat: primero se registra la propuesta, se consolida en `modules/` y luego se implementa.
- **Sin invención:** si falta un dato, se registra como pregunta abierta y se detiene la implementación.
- **Configuración primero:** un cambio de estructura del arnés empieza en `harness.config.yaml`, no en el código de un validador.
- **Inmutabilidad del arnés:** el agente no debe modificar scripts en `.ai-harness/skills/`, `.ai-harness/context/` ni `harness.config.yaml` durante tareas de desarrollo de producto.
- **Privacidad:** zero_telemetry.
- **Accesibilidad:** interfaces responsivas, contraste AA y controles navegables con teclado según WCAG.
- **Diseño:** solo tokens de `design-system/tokens.json`; prohibido HEX literal.
- **Git:** `git push` solo con instrucción explícita del usuario.
- **Sin residuos:** no introducir referencias ni tecnologías de otro proyecto.

---

## 4. Cierre de tarea

Antes de declarar una tarea terminada:

1. Ejecutar `python .ai-harness/skills/consolidate-change/runner.py <change_id>` para archivar toda propuesta terminada de `.ai-harness/sdd/changes/` en `.ai-harness/sdd/archive/` (no dejar propuestas completadas en `changes/`).
2. Ejecutar `python .ai-harness/skills/harness-validator/runner.py --strict`.
3. Ejecutar `python .ai-harness/skills/preflight/runner.py`.
4. Ejecutar `python .ai-harness/skills/sync-sdd/runner.py --check --strict` (en `--strict` falla si quedan propuestas `READY_TO_CONSOLIDATE` sin archivar).
5. Corregir la causa raíz de cualquier fallo; no reejecutar a ciegas.
6. Actualizar el módulo maestro, anclas `@sdd`, `Mapa de Implementación` y refrescar con `sync-sdd --baseline`.
