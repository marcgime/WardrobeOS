# Visión general del producto — WardrobeOS

Describe qué es el sistema, qué pilares lo sostienen, qué módulos lo componen y qué queda fuera de alcance. Es la referencia para decidir si una idea pertenece al producto o no.

---

## 1. Resumen ejecutivo

**WardrobeOS** es una aplicación web progresiva (PWA) minimalista, rápida y multiplataforma (móvil y escritorio) de armario inteligente y estilista con inteligencia artificial.

- **Problema que resuelve:** la gestión del armario personal y la elección diaria de conjuntos suelen ser ineficientes por falta de visibilidad real de las prendas disponibles y bloqueo creativo al combinarlas, frente a aplicaciones saturadas de publicidad, subidas manuales sin procesar o recomendaciones textuales genéricas desconectadas del armario real.
- **Propuesta de valor:**
  1. Digitalizar el armario (individualmente o por lotes) estandarizando automáticamente las fotos en el propio dispositivo (conversión HEIC, redimensionado, recorte de fondo con WebAssembly, normalización de luz/contraste y compresión a WebP).
  2. Etiquetar automáticamente cada prenda mediante un modelo de visión IA (Gemini API *Free Tier*), siempre con validación y edición rápida antes de activarla.
  3. Generar propuestas de looks estrictamente visuales (*flat-lay / collage* por capas) a partir de una prenda base usando el inventario real del usuario, combinando caché de tendencias o combinatoria libre mediante DeepSeek (`deepseek-chat`).
- **Entorno operativo:** PWA en React + Vite + TypeScript + Tailwind CSS desplegada en Cloudflare Pages (con CI desde GitHub `main`), respaldada por Firebase Auth (Google), Cloud Firestore, Cloudflare R2 y Cloudflare Workers como proxy seguro.

---

## 2. Pilares del sistema

1. **Coste operativo cercano a 0 €:** arquitectura *serverless* sobre capas gratuitas (*free tiers*), procesamiento de imagen en el cliente (Canvas + WASM) y LLM económico (DeepSeek) con payloads compactos.
2. **Control total y cero fricción:** sin publicidad, sin funciones sociales innecesarias, sin reglas de exclusión ni contextos forzados en el MVP; el usuario siempre valida cada prenda antes de pasarla a `active`.
3. **Privacidad y aislamiento estricto:** acceso cerrado por lista blanca (*whitelist*) gestionada por un administrador único, aislamiento por `uid` en Firestore y prefijo `/{uid}/{itemId}.webp` en R2, y cero telemetría (`zero_telemetry`).
4. **Salida estrictamente visual:** el resultado principal del estilista es un collage por capas sobre fondo blanco, acompañado solo de un título corto y una explicación de una línea.
5. **Ingeniería gobernada por especificaciones (OpenSpec SDD):** todo cambio pasa por propuesta, consolidación y puertas deterministas (`harness-validator`, `preflight`, `sync-sdd`).

---

## 3. Módulos del sistema

| Módulo | Responsabilidad | Ruta autorizada |
|---|---|---|
| `core` | Configuración pública de Firebase, cliente HTTP autenticado al Worker, tipos de dominio (`UserProfile`, `WardrobeItem`, `Outfit`, `TrendsCache`), tokens de tema y enrutamiento | `src/core/`, `src/shared/` |
| `auth` | Login con Google (Firebase Auth), estados `pending`, `approved` y `rejected`, pantalla de espera y guardias de acceso | `src/features/auth/` |
| `ingest` | Subida individual y por lotes secuencial, pipeline de imagen en cliente (HEIC → Canvas 800×800 → recorte de fondo WASM → luz/contraste → WebP 0.75), llamada a visión IA y revisión rápida tipo cartas (móvil) / tabla (escritorio) | `src/features/ingest/` |
| `wardrobe` | Cuadrícula responsive 1:1 sobre fondo blanco, filtros rápidos (categoría, color, temporada), ficha de detalle, edición y borrado en cascada consistente | `src/features/wardrobe/` |
| `stylist` | Selección de prenda base, modos `trends` y `free_combo`, compactación de catálogo para DeepSeek, validación anti-alucinación de `itemId`, collage visual *flat-lay*, sustitución manual de slots y guardado en `outfits` | `src/features/stylist/` |
| `admin` | Panel exclusivo para `role: "admin"`: aprobación/revocación de usuarios y consulta/edición/refresco del caché global `trends/current_season` | `src/features/admin/` |
| `worker` | Proxy seguro en Cloudflare Workers: verificación de Firebase ID Token y estado `approved`/`admin`, *presigned URLs* y borrado en R2, endpoints de Gemini (visión), DeepSeek (estilista) y refresco de tendencias | `worker/src/` |

---

## 4. Flujo principal del sistema

1. **Acceso y lista blanca:** el usuario inicia sesión con Google; si es nuevo se crea `users/{uid}` con `status: "pending"`. Solo tras aprobación del administrador (`status: "approved"`) accede al armario y al proxy del Worker.
2. **Ingesta y estandarización:** el usuario sube una foto o un lote; el cliente procesa cada imagen secuencialmente (1 en 1) a un WebP cuadrado `800×800` sobre `#FFFFFF`, la sube a R2 mediante *presigned URL* y solicita el etiquetado a `/api/ai/analyze-garment`.
3. **Validación rápida:** la prenda entra como `draft_pending_review`; el usuario la aprueba (`active`), la edita o la descarta (con borrado en cascada en Firestore + R2).
4. **Estilista visual:** desde una prenda `active`, el usuario elige modo `trends` o `free_combo`; el Worker llama a DeepSeek en JSON estricto, el cliente valida que todos los `itemId` existan en su inventario y renderiza 3–4 collages visuales listos para refinar o guardar en `outfits`.
5. **Administración:** el administrador aprueba/revoca usuarios y mantiene vigente `trends/current_season`.

---

## 5. Fuera de alcance (MVP)

- Publicidad, funciones sociales, compartición pública de armarios o feeds comunitarios.
- Reglas de exclusión complejas, planificación por calendario o integración meteorológica forzada en el MVP.
- Servidores GPU propios para recorte de fondo o almacenamiento de secretos en el frontend.
- Telemetría comercial, analítica de comportamiento o rastreadores de terceros.

---

## 6. Actores, límites operativos y SLAs

- **Actores y roles:**
  - **Admin (`role: "admin"`):** acceso total a su armario, aprobación/revocación de usuarios y refresco manual/automático de `trends/current_season`.
  - **Usuario estándar (`role: "user"`):** tras pasar de `pending` a `approved`, solo lee y modifica sus propias colecciones (`items`, `outfits`) y prefijo R2 (`/{uid}/*`).
- **Límites operativos:**
  - **Almacenamiento R2:** capa gratuita de 10 GB/mes con 0 € de *egress*; peso objetivo por prenda WebP: 30 KB – 70 KB (calidad `0.75`, `800×800 px`).
  - **Concurrencia en cliente (iOS Safari):** lotes > 5 fotos deben procesarse estrictamente de 1 en 1 liberando `URL.revokeObjectURL` para evitar OOM o recarga de pestaña.
  - **Optimización de tokens (DeepSeek):** payload compacto sin URLs, timestamps ni `userNotes` largas; caché de tendencias acotado a máximo 400 palabras (`summaryPrompt`).
  - **Resiliencia IA de visión:** ante fallo o cuota agotada de Gemini, la imagen igualmente se sube a R2 y se crea `draft_pending_review` con campos vacíos editables.

---

## 7. Criterios de éxito

- Cumplimiento del 100 % de las puertas deterministas (`harness-validator`, `preflight`, `sync-sdd`).
- Pipeline de imagen operativo en Safari iOS, Android Chrome y navegadores de escritorio sin recargas por memoria.
- Aislamiento verificado por `uid` en reglas de Firestore y Cloudflare Worker.
- Cero alucinaciones renderizadas en el collage del estilista y borrado en cascada sin huérfanos en R2 ni `outfits`.
