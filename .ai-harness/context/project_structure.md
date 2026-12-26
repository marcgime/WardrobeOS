# Estructura del proyecto — WardrobeOS

Topología física del repositorio y responsabilidad de cada directorio.

---

## 1. Árbol de directorios

```text
wardrobe-os/
├── .ai-harness/                  # Gobernanza: contexto, scopes, SDD, memoria, skills
│   ├── context/                  # Documentos normativos del producto
│   ├── design-system/            # Tokens (tokens.json) y 6 guías visuales
│   ├── scopes/                   # Límites contractuales de escritura (block_*.md)
│   ├── sdd/                      # Especificaciones OpenSpec (modules, changes, archive)
│   ├── memory/                   # Modos de fallo (FM-*) y registro de ADRs
│   └── skills/                   # Herramientas ejecutables de auditoría
├── .agents/skills/               # Documentación de uso de skills para agentes
├── .clinerules/                  # Reglas de workspace y workflows
├── .github/workflows/            # CI/CD en GitHub Actions
├── src/                          # Frontend PWA (React + Vite + TypeScript + Tailwind)
│   ├── core/                     # Firebase público, cliente HTTP al Worker, modelos de dominio, tema y router
│   ├── shared/                   # Componentes UI atómicos, hooks y utilidades compartidas
│   └── features/
│       ├── auth/                 # Login Google, estado pending/approved/rejected y guardias
│       ├── ingest/               # Pipeline de imagen (HEIC/Canvas/WASM/WebP), visión IA y revisión rápida
│       ├── wardrobe/             # Cuadrícula 1:1, filtros, detalle y borrado en cascada
│       ├── stylist/              # Estilista IA, validación anti-alucinación, collage flat-lay y outfits
│       └── admin/                # Lista blanca de usuarios y caché trends/current_season
├── worker/
│   └── src/                      # Cloudflare Worker proxy (JWT, R2 presign/delete, Gemini, DeepSeek)
├── tests/
│   ├── unit/                     # Pruebas unitarias de contratos, pipeline y validadores
│   ├── integration/              # Pruebas de integración entre módulos y proxy mockeado
│   └── fixtures/                 # Payloads deterministas (JSON de Gemini, DeepSeek y Firestore)
├── AGENTS.md                     # Orquestador maestro del arnés
├── harness.config.yaml           # Configuración estructural del arnés
├── requirements.txt              # Dependencias Python del tooling de gobernanza
└── README.md                     # Presentación y arranque de WardrobeOS
```

---

## 2. Responsabilidades por directorio

- **`src/core/` y `src/shared/`:** configuración pública de Firebase (`firebaseConfig`), cliente HTTP autenticado hacia el Worker, tipos TypeScript canónicos (`UserProfile`, `WardrobeItem`, `Outfit`, `TrendsCache`), tokens de tema, enrutador y primitivas UI reutilizables.
- **`src/features/auth/`:** autenticación con Google, creación inicial del documento `pending`, pantalla de espera/rechazo y guardias de ruta por estado y rol.
- **`src/features/ingest/`:** captura individual y por lotes secuencial, conversión HEIC (`heic2any`), redimensionado en `<canvas>` a `800×800`, recorte de fondo (`@imgly/background-removal`), nivelación de luz/contraste, compresión WebP (`0.75`), subida a R2, análisis con visión IA y revisión tipo cartas (móvil) o tabla (escritorio).
- **`src/features/wardrobe/`:** vista principal del armario en cuadrícula `1:1` sobre fondo blanco, filtros por categoría/color/temporada, ficha de detalle, edición de metadatos y borrado en cascada (R2 + Firestore `items` + limpieza en `outfits`).
- **`src/features/stylist/`:** flujo de selección de prenda base, modos `trends` y `free_combo`, compactación de catálogo para DeepSeek, validación anti-alucinación de `itemId`, renderizado de collage *flat-lay*, sustitución manual de slots y persistencia en `outfits`.
- **`src/features/admin/`:** panel exclusivo para `role: "admin"` con gestión de lista blanca (`pending`/`approved`/`rejected`) y control del documento `trends/current_season`.
- **`worker/src/`:** endpoints seguros de Cloudflare Workers (`/api/r2/presign-upload`, `/api/r2/object`, `/api/ai/analyze-garment`, `/api/ai/generate-looks`, `/api/admin/refresh-trends`) con verificación JWT de Firebase y acceso a Cloudflare Workers Secrets.
- **`tests/`:** pruebas deterministas con Vitest (unidad e integración) y fixtures JSON sin llamadas reales a APIs de producción.
