# Scope — Agente estilista IA y generador visual de looks (`block_stylist`)

> Solo define límites y fronteras de responsabilidad. Contratos, esquemas e implementación se especifican en `.ai-harness/sdd/modules/`.

---

## 1. Identidad

| Campo | Valor |
|---|---|
| Bloque | Agente estilista IA y generador visual de looks |
| Dominio | Selección de prenda base, modos trends y free_combo, compactación del inventario, validación anti-alucinación de itemId, collage visual flat-lay, edición manual de slots y guardado en outfits. |
| Ruta autorizada | `src/features/stylist/` |
| Rutas prohibidas | `src/features/auth/`, `src/features/ingest/`, `src/features/admin/`, `worker/` |
| Estado | Límites estrictos y cerrados |

---

## 2. Propósito y Valor del Bloque

Es la autoridad responsable de **Selección de prenda base, modos trends y free_combo, compactación del inventario, validación anti-alucinación de itemId, collage visual flat-lay, edición manual de slots y guardado en outfits.** dentro de WardrobeOS.
Garantiza el aislamiento funcional del módulo, encapsulando sus estructuras internas y exponiendo únicamente los contratos declarados en OpenSpec.

---

## 3. Posee (Responsabilidades exclusivas)

- Modelos de datos, reglas de negocio e invariantes específicos de Agente estilista IA y generador visual de looks.
- Lógica, contratos y pruebas de Agente estilista IA y generador visual de looks dentro de `src/features/stylist/` siguiendo Modular Feature-First.

---

## 4. No posee (Límites y exclusiones estrictas)

- Infraestructura transversal compartida (vive en `src/core/` o equivalente configurado).
- Entidades, contratos o estado privado pertenecientes a otros módulos.
- Modificación directa de archivos del arnés o de pipelines de CI.

---

## 5. Estructura de rutas

```text
src/features/stylist/
├── core/          # Capa de core
├── features/      # Capa de features
└── worker/        # Capa de worker
```

---

## 6. API Pública y Matriz de Dependencias

- **API Pública autorizada:** `src/features/stylist/` (símbolos exportados declarados en `MOD-*.md`).
- **Dependencias entrantes:** Solo módulos que consuman los contratos públicos `CT-*` documentados en `modules/`.
- **Prohibido:** Importar archivos internos privados de otro bloque.
