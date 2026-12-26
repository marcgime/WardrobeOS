# Arquitectura y guardarraíles — WardrobeOS

Define la topología arquitectónica, la dirección de dependencias, las fronteras entre PWA y Cloudflare Worker y las invariantes no negociables del sistema.

---

## 1. Enfoque arquitectónico

WardrobeOS adopta **Modular Feature-First** con separación física entre el frontend PWA (`src/`) y el proxy *serverless* (`worker/src/`):

```text
wardrobe-os/
├── src/
│   ├── core/            # Firebase público, cliente HTTP al Worker, modelos de dominio, tema, router
│   ├── shared/          # Componentes UI atómicos, hooks y utilidades sin lógica de negocio
│   └── features/
│       ├── auth/        # Login Google, estado pending/approved/rejected y guardias
│       ├── ingest/      # Pipeline de imagen en cliente (Canvas/WASM), visión IA y revisión rápida
│       ├── wardrobe/    # Inventario 1:1, filtros, detalle y borrado en cascada
│       ├── stylist/     # Estilista IA, validación anti-alucinación, collage flat-lay y outfits
│       └── admin/       # Gestión de lista blanca y caché trends/current_season
└── worker/
    └── src/             # Cloudflare Worker: verificación JWT, R2 presign/delete, Gemini y DeepSeek
```

Reglas de organización:
- Cada feature bajo `src/features/<feature>/` encapsula su propia UI, estado y servicios, y expone únicamente su superficie pública en `index.ts`.
- `src/core/` y `src/shared/` concentran contratos de dominio, configuración pública de Firebase, cliente autenticado al Worker y utilidades comunes.
- `worker/src/` es un runtime aislado (Cloudflare Workers) que nunca importa código de `src/` ni se empaqueta en el bundle cliente.

---

## 2. Dirección de dependencias

```text
src/features/*  ──▶  src/core/  ──▶  Firebase Auth / Cloud Firestore (SDK cliente público)
       │                  │
       │                  └──▶  HTTP + Bearer Firebase ID Token  ──▶  worker/src/
       │                                                                  │
       └──▶  src/shared/                                                  ├──▶ Cloudflare R2 (presign / delete)
                                                                          ├──▶ Gemini API (visión)
                                                                          └──▶ DeepSeek API (estilista)
```

Reglas de dependencia:
- Prohibidas las dependencias circulares entre features o entre `core/` y `features/`.
- Una feature no importa archivos internos de otra feature; si necesita invocar un flujo cruzado (por ejemplo, lanzar `stylist` desde `wardrobe`), lo hace mediante ruta o contrato público en `src/core/`.
- El frontend (`src/`) nunca llama directamente a Gemini, DeepSeek ni a las APIs administrativas de R2; toda operación privilegiada cruza por `worker/src/`.

---

## 3. Invariantes del sistema

- **INV-01 (Aislamiento estricto por `uid` y lista blanca):** ninguna operación sobre `items`, `outfits` o R2 se ejecuta sin autenticación válida y `status == "approved"`. El Worker deriva el `uid` únicamente del Firebase ID Token verificado y aplica el prefijo obligatorio `/{uid}/{itemId}.webp`.
- **INV-02 (Secretos solo en Cloudflare Workers):** `DEEPSEEK_API_KEY`, `VISION_API_KEY` y las credenciales de R2 residen exclusivamente en Cloudflare Workers Secrets. El frontend solo contiene `firebaseConfig` público.
- **INV-03 (Procesamiento secuencial en cliente):** las colas de conversión HEIC, `<canvas>` y `@imgly/background-removal` se ejecutan estrictamente de 1 en 1, pre-redimensionando a máximo `800 px` y liberando `URL.revokeObjectURL` tras cada imagen.
- **INV-04 (Validación anti-alucinación en estilista):** todo `itemId` devuelto por DeepSeek en `/api/ai/generate-looks` se contrasta contra el inventario `active` del usuario antes de renderizar; cualquier ID inexistente se descarta o se marca como `null`.
- **INV-05 (Consistencia en borrado en cascada):** eliminar una prenda borra su objeto WebP en R2 (vía Worker), elimina el documento en `items` y limpia las referencias en `outfits` (marcando el slot como `null` o eliminándolo de `accessories`).
- **INV-06 (Resiliencia de ingesta):** un fallo o cuota agotada de la IA de visión no impide guardar la imagen en R2 ni crear `draft_pending_review` para edición manual.
- **INV-07 (Revisión obligatoria):** ninguna prenda entra directamente en `active`; toda ingesta pasa por `draft_pending_review` y confirmación explícita del usuario.
- **INV-08 (Privacidad `zero_telemetry`):** prohibida cualquier librería de analítica, seguimiento de usuario o telemetría comercial.

---

## 4. Endpoints del proxy (`worker/src/`)

| Método | Ruta | Autorización | Responsabilidad |
|---|---|---|---|
| `POST` | `/api/r2/presign-upload` | Usuario `approved` | Genera *presigned URL* para `PUT /{uid}/{itemId}.webp` |
| `DELETE` | `/api/r2/object` | Usuario `approved` | Elimina `/{uid}/{itemId}.webp` verificando propiedad por `uid` |
| `POST` | `/api/ai/analyze-garment` | Usuario `approved` | Llama a Gemini API (visión) y devuelve JSON compatible con `items` |
| `POST` | `/api/ai/generate-looks` | Usuario `approved` | Compacta catálogo, inyecta `trends/current_season` si `mode == "trends"` y llama a DeepSeek en JSON estricto |
| `POST` | `/api/admin/refresh-trends` | Solo `admin` | Actualiza `trends/current_season` (texto manual o generación asistida) |

---

## 5. Paquetes prohibidos por diseño

Queda formalmente prohibida la inclusión de las siguientes dependencias en `package.json`:
- `firebase/analytics`
- `@firebase/analytics`
- `posthog-js`
- `mixpanel-browser`
- `@amplitude/analytics-browser`
- `react-ga4`
- `@sentry/browser`
