# Scope — Núcleo compartido de la PWA (`block_core`)

> Solo define límites y fronteras de responsabilidad. Contratos, esquemas e implementación se especifican en `.ai-harness/sdd/modules/`.

---

## 1. Identidad

| Campo | Valor |
|---|---|
| Bloque | Núcleo compartido de la PWA |
| Dominio | Configuración pública de Firebase, cliente HTTP autenticado hacia Cloudflare Workers, modelos de dominio compartidos, tokens de tema, enrutador y utilidades. |
| Ruta autorizada | `src/core/` |
| Rutas prohibidas | `src/features/`, `worker/` |
| Estado | Límites estrictos y cerrados |

---

## 2. Propósito y Valor del Bloque

Es la autoridad responsable de **Configuración pública de Firebase, cliente HTTP autenticado hacia Cloudflare Workers, modelos de dominio compartidos, tokens de tema, enrutador y utilidades.** dentro de WardrobeOS.
Garantiza el aislamiento funcional del módulo, encapsulando sus estructuras internas y exponiendo únicamente los contratos declarados en OpenSpec.

---

## 3. Posee (Responsabilidades exclusivas)

- Modelos de datos, reglas de negocio e invariantes específicos de Núcleo compartido de la PWA.
- Lógica, contratos y pruebas de Núcleo compartido de la PWA dentro de `src/core/` siguiendo Modular Feature-First.

---

## 4. No posee (Límites y exclusiones estrictas)

- Reglas de negocio privadas de las features funcionales.
- Componentes visuales específicos de una sola vista.
- Modificación directa de archivos del arnés o de pipelines de CI.

---

## 5. Estructura de rutas

```text
src/core/
├── core/          # Capa de core
├── features/      # Capa de features
└── worker/        # Capa de worker
```

---

## 6. API Pública y Matriz de Dependencias

- **API Pública autorizada:** `src/core/` (símbolos exportados declarados en `MOD-*.md`).
- **Dependencias entrantes:** Solo módulos que consuman los contratos públicos `CT-*` documentados en `modules/`.
- **Prohibido:** Importar archivos internos privados de otro bloque.
