# Scope — Autenticación y lista blanca (`block_auth`)

> Solo define límites y fronteras de responsabilidad. Contratos, esquemas e implementación se especifican en `.ai-harness/sdd/modules/`.

---

## 1. Identidad

| Campo | Valor |
|---|---|
| Bloque | Autenticación y lista blanca |
| Dominio | Inicio de sesión con Google mediante Firebase Auth, gestión de estado pending/approved/rejected y guardias de acceso en cliente. |
| Ruta autorizada | `src/features/auth/` |
| Rutas prohibidas | `src/features/wardrobe/`, `src/features/ingest/`, `src/features/stylist/`, `src/features/admin/`, `worker/` |
| Estado | Límites estrictos y cerrados |

---

## 2. Propósito y Valor del Bloque

Es la autoridad responsable de **Inicio de sesión con Google mediante Firebase Auth, gestión de estado pending/approved/rejected y guardias de acceso en cliente.** dentro de WardrobeOS.
Garantiza el aislamiento funcional del módulo, encapsulando sus estructuras internas y exponiendo únicamente los contratos declarados en OpenSpec.

---

## 3. Posee (Responsabilidades exclusivas)

- Modelos de datos, reglas de negocio e invariantes específicos de Autenticación y lista blanca.
- Lógica, contratos y pruebas de Autenticación y lista blanca dentro de `src/features/auth/` siguiendo Modular Feature-First.

---

## 4. No posee (Límites y exclusiones estrictas)

- Infraestructura transversal compartida (vive en `src/core/` o equivalente configurado).
- Entidades, contratos o estado privado pertenecientes a otros módulos.
- Modificación directa de archivos del arnés o de pipelines de CI.

---

## 5. Estructura de rutas

```text
src/features/auth/
├── core/          # Capa de core
├── features/      # Capa de features
└── worker/        # Capa de worker
```

---

## 6. API Pública y Matriz de Dependencias

- **API Pública autorizada:** `src/features/auth/` (símbolos exportados declarados en `MOD-*.md`).
- **Dependencias entrantes:** Solo módulos que consuman los contratos públicos `CT-*` documentados en `modules/`.
- **Prohibido:** Importar archivos internos privados de otro bloque.
