# Scope — Gestión del armario e inventario (`block_wardrobe`)

> Solo define límites y fronteras de responsabilidad. Contratos, esquemas e implementación se especifican en `.ai-harness/sdd/modules/`.

---

## 1. Identidad

| Campo | Valor |
|---|---|
| Bloque | Gestión del armario e inventario |
| Dominio | Cuadrícula responsive 1:1 sobre fondo blanco, filtros rápidos por categoría/color/temporada, ficha de detalle, edición de metadatos y borrado en cascada consistente. |
| Ruta autorizada | `src/features/wardrobe/` |
| Rutas prohibidas | `src/features/auth/`, `src/features/admin/`, `worker/` |
| Estado | Límites estrictos y cerrados |

---

## 2. Propósito y Valor del Bloque

Es la autoridad responsable de **Cuadrícula responsive 1:1 sobre fondo blanco, filtros rápidos por categoría/color/temporada, ficha de detalle, edición de metadatos y borrado en cascada consistente.** dentro de WardrobeOS.
Garantiza el aislamiento funcional del módulo, encapsulando sus estructuras internas y exponiendo únicamente los contratos declarados en OpenSpec.

---

## 3. Posee (Responsabilidades exclusivas)

- Modelos de datos, reglas de negocio e invariantes específicos de Gestión del armario e inventario.
- Lógica, contratos y pruebas de Gestión del armario e inventario dentro de `src/features/wardrobe/` siguiendo Modular Feature-First.

---

## 4. No posee (Límites y exclusiones estrictas)

- Infraestructura transversal compartida (vive en `src/core/` o equivalente configurado).
- Entidades, contratos o estado privado pertenecientes a otros módulos.
- Modificación directa de archivos del arnés o de pipelines de CI.

---

## 5. Estructura de rutas

```text
src/features/wardrobe/
├── core/          # Capa de core
├── features/      # Capa de features
└── worker/        # Capa de worker
```

---

## 6. API Pública y Matriz de Dependencias

- **API Pública autorizada:** `src/features/wardrobe/` (símbolos exportados declarados en `MOD-*.md`).
- **Dependencias entrantes:** Solo módulos que consuman los contratos públicos `CT-*` documentados en `modules/`.
- **Prohibido:** Importar archivos internos privados de otro bloque.
