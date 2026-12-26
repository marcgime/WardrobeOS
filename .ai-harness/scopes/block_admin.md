# Scope — Panel de administración y tendencias (`block_admin`)

> Solo define límites y fronteras de responsabilidad. Contratos, esquemas e implementación se especifican en `.ai-harness/sdd/modules/`.

---

## 1. Identidad

| Campo | Valor |
|---|---|
| Bloque | Panel de administración y tendencias |
| Dominio | Aprobación o revocación de usuarios en la lista blanca y gestión/refresco del caché global trends/current_season (exclusivo para role: admin). |
| Ruta autorizada | `src/features/admin/` |
| Rutas prohibidas | `src/features/wardrobe/`, `src/features/ingest/`, `src/features/stylist/`, `worker/` |
| Estado | Límites estrictos y cerrados |

---

## 2. Propósito y Valor del Bloque

Es la autoridad responsable de **Aprobación o revocación de usuarios en la lista blanca y gestión/refresco del caché global trends/current_season (exclusivo para role: admin).** dentro de WardrobeOS.
Garantiza el aislamiento funcional del módulo, encapsulando sus estructuras internas y exponiendo únicamente los contratos declarados en OpenSpec.

---

## 3. Posee (Responsabilidades exclusivas)

- Modelos de datos, reglas de negocio e invariantes específicos de Panel de administración y tendencias.
- Lógica, contratos y pruebas de Panel de administración y tendencias dentro de `src/features/admin/` siguiendo Modular Feature-First.

---

## 4. No posee (Límites y exclusiones estrictas)

- Infraestructura transversal compartida (vive en `src/core/` o equivalente configurado).
- Entidades, contratos o estado privado pertenecientes a otros módulos.
- Modificación directa de archivos del arnés o de pipelines de CI.

---

## 5. Estructura de rutas

```text
src/features/admin/
├── core/          # Capa de core
├── features/      # Capa de features
└── worker/        # Capa de worker
```

---

## 6. API Pública y Matriz de Dependencias

- **API Pública autorizada:** `src/features/admin/` (símbolos exportados declarados en `MOD-*.md`).
- **Dependencias entrantes:** Solo módulos que consuman los contratos públicos `CT-*` documentados en `modules/`.
- **Prohibido:** Importar archivos internos privados de otro bloque.
