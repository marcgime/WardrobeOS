# Scope — Proxy seguro en Cloudflare Workers (`block_worker`)

> Solo define límites y fronteras de responsabilidad. Contratos, esquemas e implementación se especifican en `.ai-harness/sdd/modules/`.

---

## 1. Identidad

| Campo | Valor |
|---|---|
| Bloque | Proxy seguro en Cloudflare Workers |
| Dominio | Validación de Firebase ID Token y estado approved/admin, presigned URLs y borrado en R2 con prefijo estricto /{uid}/{itemId}.webp, integración segura con Gemini API (visión) y DeepSeek API (estilista). |
| Ruta autorizada | `worker/src/` |
| Rutas prohibidas | `src/` |
| Estado | Límites estrictos y cerrados |

---

## 2. Propósito y Valor del Bloque

Es la autoridad responsable de **Validación de Firebase ID Token y estado approved/admin, presigned URLs y borrado en R2 con prefijo estricto /{uid}/{itemId}.webp, integración segura con Gemini API (visión) y DeepSeek API (estilista).** dentro de WardrobeOS.
Garantiza el aislamiento funcional del módulo, encapsulando sus estructuras internas y exponiendo únicamente los contratos declarados en OpenSpec.

---

## 3. Posee (Responsabilidades exclusivas)

- Modelos de datos, reglas de negocio e invariantes específicos de Proxy seguro en Cloudflare Workers.
- Lógica, contratos y pruebas de Proxy seguro en Cloudflare Workers dentro de `worker/src/` siguiendo Modular Feature-First.

---

## 4. No posee (Límites y exclusiones estrictas)

- Infraestructura transversal compartida (vive en `src/core/` o equivalente configurado).
- Entidades, contratos o estado privado pertenecientes a otros módulos.
- Modificación directa de archivos del arnés o de pipelines de CI.

---

## 5. Estructura de rutas

```text
worker/src/
├── core/          # Capa de core
├── features/      # Capa de features
└── worker/        # Capa de worker
```

---

## 6. API Pública y Matriz de Dependencias

- **API Pública autorizada:** `worker/src/` (símbolos exportados declarados en `MOD-*.md`).
- **Dependencias entrantes:** Solo módulos que consuman los contratos públicos `CT-*` documentados en `modules/`.
- **Prohibido:** Importar archivos internos privados de otro bloque.
