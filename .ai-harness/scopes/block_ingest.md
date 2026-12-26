# Scope — Ingesta de imágenes, pipeline en cliente y revisión rápida (`block_ingest`)

> Solo define límites y fronteras de responsabilidad. Contratos, esquemas e implementación se especifican en `.ai-harness/sdd/modules/`.

---

## 1. Identidad

| Campo | Valor |
|---|---|
| Bloque | Ingesta de imágenes, pipeline en cliente y revisión rápida |
| Dominio | Subida individual y por lotes secuencial, conversión HEIC bajo demanda, redimensionado en canvas 800x800, recorte de fondo WASM, normalización de luz/contraste, compresión WebP, análisis IA de visión y revisión tipo cartas/tabla. |
| Ruta autorizada | `src/features/ingest/` |
| Rutas prohibidas | `src/features/auth/`, `src/features/stylist/`, `src/features/admin/`, `worker/` |
| Estado | Límites estrictos y cerrados |

---

## 2. Propósito y Valor del Bloque

Es la autoridad responsable de **Subida individual y por lotes secuencial, conversión HEIC bajo demanda, redimensionado en canvas 800x800, recorte de fondo WASM, normalización de luz/contraste, compresión WebP, análisis IA de visión y revisión tipo cartas/tabla.** dentro de WardrobeOS.
Garantiza el aislamiento funcional del módulo, encapsulando sus estructuras internas y exponiendo únicamente los contratos declarados en OpenSpec.

---

## 3. Posee (Responsabilidades exclusivas)

- Modelos de datos, reglas de negocio e invariantes específicos de Ingesta de imágenes, pipeline en cliente y revisión rápida.
- Lógica, contratos y pruebas de Ingesta de imágenes, pipeline en cliente y revisión rápida dentro de `src/features/ingest/` siguiendo Modular Feature-First.

---

## 4. No posee (Límites y exclusiones estrictas)

- Infraestructura transversal compartida (vive en `src/core/` o equivalente configurado).
- Entidades, contratos o estado privado pertenecientes a otros módulos.
- Modificación directa de archivos del arnés o de pipelines de CI.

---

## 5. Estructura de rutas

```text
src/features/ingest/
├── core/          # Capa de core
├── features/      # Capa de features
└── worker/        # Capa de worker
```

---

## 6. API Pública y Matriz de Dependencias

- **API Pública autorizada:** `src/features/ingest/` (símbolos exportados declarados en `MOD-*.md`).
- **Dependencias entrantes:** Solo módulos que consuman los contratos públicos `CT-*` documentados en `modules/`.
- **Prohibido:** Importar archivos internos privados de otro bloque.
