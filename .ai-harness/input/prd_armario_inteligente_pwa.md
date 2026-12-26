# PRD — Aplicación Web Progresiva (PWA) de Armario Inteligente y Estilista IA

**Versión del documento:** 1.0  
**Fecha:** 24 de diciembre de 2026  
**Estado:** Aprobado para inicio de desarrollo (MVP)  
**Nombre provisional:** *WardrobeOS*
---

## 1. Visión del Producto y Objetivos

### 1.1. Problema que resuelve
La gestión del armario personal y la elección diaria de conjuntos suelen ser ineficientes por falta de visibilidad real de las prendas disponibles y por bloqueo creativo al combinarlas. La mayoría de aplicaciones del mercado están saturadas de publicidad, obligan a subir fotos manualmente sin procesar o generan recomendaciones textuales genéricas desconectadas de las prendas reales del usuario.

### 1.2. Propuesta de valor
Una **PWA minimalista, rápida y multiplataforma (móvil y escritorio)** que permite:
1. Digitalizar el armario (individualmente o por lotes) estandarizando automáticamente las fotos en el propio dispositivo (recorte de fondo + normalización de luz/contraste + compresión extrema a WebP).
2. Etiquetar automáticamente cada prenda mediante un modelo de IA de visión, con validación y edición rápida por parte del usuario.
3. Generar propuestas de looks **estrictamente visuales** (collage por capas) a partir de una prenda base, combinando el inventario real del usuario con un caché de tendencias actuales o combinatorias libres, a través de un agente IA de bajo coste.

### 1.3. Principios de diseño y negocio
* **Coste operativo cercano a 0 €:** Arquitectura serverless en capas gratuitas (*free tiers*), procesamiento de imagen en el cliente (WebAssembly/Canvas) y uso de LLM económico (DeepSeek) para la lógica de recomendación.
* **Control total y cero fricción:** Sin publicidad, sin funciones sociales innecesarias, sin reglas de exclusión ni contextos forzados en el MVP.
* **Privacidad y aislamiento:** Acceso restringido por lista blanca (*whitelist*) gestionada por un administrador único.

---

## 2. Arquitectura Técnica y Stack

### 2.1. Diagrama lógico de componentes
* **Frontend (PWA):** React + Vite + TypeScript + Tailwind CSS. Desplegada en **Cloudflare Pages** con integración continua desde GitHub (`main`).
* **Autenticación y Base de Datos:** **Firebase Auth** (proveedor Google) y **Cloud Firestore** (modo producción con reglas de seguridad estrictas por `uid`).
* **Almacenamiento de Imágenes:** **Cloudflare R2** (10 GB gratuitos/mes, cero costes de salida/*egress*).
* **Backend ligero / Proxy seguro:** **Cloudflare Workers** (evita exponer claves privadas en el frontend y gestiona CORS, firmas de subida/borrado en R2 y llamadas seguras a APIs de IA).
* **Pipeline de Imagen (Cliente):** `<canvas>` HTML5 + conversor HEIC (ej. `heic2any` cargado bajo demanda) + librería de eliminación de fondo en cliente (`@imgly/background-removal` con ONNX/WebAssembly).
* **Proveedores de IA (Arquitectura Dual):**
  * **IA de Visión (Catalogación de fotos):** API con capacidad multimodal de bajo coste o capa gratuita (ej. Gemini API *Free Tier* u OpenRouter VLM como Qwen-VL).
  * **IA de Texto / Estilista (Combinatoria de looks):** **DeepSeek API** (`deepseek-chat`) con salida forzada en JSON estricto.

---

## 3. Roles, Seguridad y Control de Acceso

### 3.1. Roles de usuario
1. **Admin (propietario de la instancia):**
   * Acceso total a su armario y configuración.
   * Acceso al panel de administración para aprobar, rechazar o revocar usuarios pendientes.
   * Botón manual para refrescar el caché global de tendencias (`trends/current_season`).
2. **Usuario Estándar (amigos autorizados):**
   * Al iniciar sesión con Google por primera vez, se crea su documento con `status: "pending"`.
   * No puede leer ni escribir prendas ni llamar a los Workers de IA hasta que el Admin cambie su estado a `approved`.
   * Una vez aprobado, solo puede leer, crear, modificar y eliminar **sus propias prendas y looks**.

### 3.2. Reglas de seguridad (Firestore & R2)
* **Firestore Rules:**
  * Toda operación sobre `items`, `outfits` y `users/{uid}` requiere `request.auth != null`.
  * Los usuarios `pending` o `rejected` solo pueden leer su propio documento `users/{uid}`.
  * Para operar sobre `items` o `outfits`, el usuario debe tener `status == "approved"` y cumplir `request.auth.uid == resource.data.ownerId`.
* **Cloudflare Worker (Proxy R2 & IA):**
  * El Worker valida en cada petición el **Firebase ID Token** enviado en la cabecera `Authorization: Bearer <token>`.
  * Comprueba contra Firestore (o caché corto) que el `uid` tiene `status == "approved"`.
  * Las rutas en R2 siguen estrictamente el prefijo `/{uid}/{itemId}.webp`. Ningún usuario puede firmar una URL fuera de su prefijo.

---

## 4. Modelo de Datos (Cloud Firestore)

### 4.1. Colección `users/{uid}`
```json
{
  "uid": "string",
  "email": "string",
  "displayName": "string",
  "role": "admin | user",
  "status": "pending | approved | rejected",
  "createdAt": "timestamp",
  "updatedAt": "timestamp"
}
```

### 4.2. Colección `items/{itemId}`
```json
{
  "itemId": "string (UUID)",
  "ownerId": "string (uid)",
  "imageUrl": "string (URL pública/firmada en R2)",
  "imageKey": "string ({uid}/{itemId}.webp)",
  "status": "draft_pending_review | active",
  "category": "outerwear | top | bottom | full_body | footwear | accessory",
  "subcategory": "string (ej. camiseta, sobrecamisa, vaquero, zapatilla, abrigo)",
  "layer": "base | mid | outer | bottom | feet | accessory",
  "primaryColor": "string (ej. azul marino, crudo, negro)",
  "secondaryColors": ["string"],
  "hexColor": "string (opcional, estimado)",
  "fit": "slim | regular | relaxed | oversize | wide | unknown",
  "material": "string (ej. algodón, lana, denim, cuero, lino)",
  "seasons": ["spring", "summer", "autumn", "winter"],
  "styleTags": ["casual", "smart-casual", "formal", "sport", "streetwear"],
  "pattern": "solid | striped | plaid | graphic | textured | other",
  "userNotes": "string (opcional)",
  "aiRawResponse": "object (auditoría opcional)",
  "createdAt": "timestamp",
  "updatedAt": "timestamp"
}
```

### 4.3. Colección `outfits/{outfitId}` (Looks guardados)
```json
{
  "outfitId": "string (UUID)",
  "ownerId": "string (uid)",
  "baseItemId": "string",
  "mode": "trends | free_combo | manual",
  "slots": {
    "outerwear": "itemId | null",
    "midLayer": "itemId | null",
    "top": "itemId | null",
    "bottom": "itemId | null",
    "fullBody": "itemId | null",
    "footwear": "itemId | null",
    "accessories": ["itemId"]
  },
  "rationale": "string (1-2 líneas explicativas de la IA)",
  "isFavorite": "boolean",
  "createdAt": "timestamp"
}
```

### 4.4. Colección `trends/current_season` (Caché global)
```json
{
  "seasonLabel": "string (ej. Invierno 2026-2027)",
  "summaryPrompt": "string (máx. 400 palabras sintetizando siluetas, paletas, combinaciones de capas y calzado tendencia)",
  "updatedBy": "string (uid del admin)",
  "updatedAt": "timestamp"
}
```

---

## 5. Especificación Funcional Detallada

### F1. Ingesta de Imágenes y Pipeline de Estandarización (Cliente)
El usuario puede añadir prendas de dos formas siempre disponibles:
* **Modo Individual:** Captura directa con cámara del móvil o selección de un único archivo de galería.
* **Modo por Lotes (*Batch Upload*):** Selección múltiple de fotos desde la galería o explorador de archivos del escritorio.

**Pipeline técnico paso a paso en el cliente (para cada imagen):**
1. **Detección y conversión de formato:**
   * Si el archivo es `image/heic` o `image/heif` (típico de iPhone sin conversión previa del navegador), se convierte dinámicamente a `image/jpeg` mediante librería en cliente (`heic2any`).
   * Si el archivo ya es JPEG/PNG/WebP, pasa directamente al paso 2.
2. **Pre-redimensionado (prevención de *crash* en iOS):**
   * Se dibuja la imagen en un `<canvas>` escalándola proporcionalmente para que el **lado mayor sea máximo de 800 px**.
3. **Eliminación de fondo:**
   * Se ejecuta el recorte de fondo en cliente (`@imgly/background-removal`).
   * Se coloca el resultado sobre un lienzo cuadrado (`800x800 px`, proporción `1:1`) con fondo blanco puro (`#FFFFFF`) y margen de respiro (*padding* del 8-10% alrededor de la prenda).
4. **Nivelación de luz y contraste:**
   * Ajuste automático por código en `<canvas>` (normalización de brillo/contraste y ligera saturación conservadora para evitar prendas apagadas o grisáceas).
5. **Compresión final:**
   * Exportación a **WebP** con calidad `0.75` (peso objetivo estimado: **30 KB – 70 KB** por prenda).
6. **Subida segura:**
   * Petición al Cloudflare Worker para obtener una *presigned URL* de subida a R2 en `/{uid}/{itemId}.webp`.
   * Subida directa `PUT` del binario WebP al bucket R2.
   * Cabecera `Cache-Control: public, max-age=31536000, immutable`.

### F2. Análisis de Prenda por IA de Visión
Una vez obtenida la imagen estandarizada en WebP:
1. El frontend llama al endpoint `/api/analyze-garment` del Cloudflare Worker enviando la imagen en base64 (o la referencia en R2) junto al ID token de Firebase.
2. El Worker llama al **modelo de visión** con un *system prompt* estricto que devuelve únicamente JSON compatible con la colección `items` (`category`, `subcategory`, `layer`, `primaryColor`, `secondaryColors`, `fit`, `material`, `seasons`, `styleTags`, `pattern`).
3. La prenda se guarda inicialmente en Firestore con estado `draft_pending_review` (especialmente útil en subida por lotes).

### F3. Validación y Revisión Rápida (Flujo tipo *Tinder* + Formulario)
Ninguna prenda pasa al estado `active` sin confirmación del usuario:
* **En Móvil (Cola de revisión tipo cartas / *Tinder*):**
  * Se muestra la foto recortada sobre fondo blanco en la parte superior.
  * Debajo, los atributos detectados por la IA en chips/selectores compactos editables con un toque.
  * Acciones principales:
    * **Deslizar derecha / Botón "Guardar y aprobar":** Pasa a `active`.
    * **Deslizar izquierda / Botón "Descartar":** Borra el documento en Firestore y elimina el archivo `.webp` de R2 en cascada.
    * **Editar:** Permite ajustar cualquier campo antes de aprobar.
* **En Escritorio (Vista de panel / tabla):**
  * Permite revisar múltiples `draft_pending_review` en cuadrícula o tabla editable para acelerar la catalogación inicial.

### F4. Gestión del Armario (Inventario)
* Visualización en cuadrícula limpia con fondo blanco y filtros rápidos por:
  * Categoría (`outerwear`, `top`, `bottom`, `footwear`, etc.).
  * Color principal.
  * Temporada.
* Al pulsar una prenda se abre su ficha de detalle con dos acciones principales:
  1. **Editar / Eliminar prenda** (con borrado en cascada real en Firestore + R2).
  2. **Generar look con esta prenda** (lanza directamente el módulo F5).

### F5. Agente Estilista IA y Generador Visual de Looks
1. **Selección de prenda base:** El usuario elige cualquier prenda `active` de su armario.
2. **Selección de modo:**
   * **Modo Tendencias:** El Worker inyecta el documento `trends/current_season` en el *prompt* de DeepSeek para alinear el conjunto con las tendencias actuales.
   * **Modo Combinatoria Libre:** DeepSeek ignora el bloque de tendencias y prioriza armonía cromática, contraste de volúmenes, texturas y coherencia de capas usando todo el armario.
3. **Optimización de tokens (filtrado previo):**
   * Antes de llamar a DeepSeek, el Worker (o el frontend) envía un resumen ultra compacto de las prendas `active` del usuario (`id`, `cat`, `sub`, `layer`, `color`, `fit`, `mat`, `tags`), excluyendo URLs de imagen, timestamps o notas largas.
4. **Respuesta en JSON estricto (contrato):**
   Se solicita a DeepSeek **entre 3 y 4 propuestas distintas** en formato:
   ```json
   {
     "looks": [
       {
         "title": "Nombre corto del look",
         "slots": {
           "outerwear": "itemId_o_null",
           "midLayer": "itemId_o_null",
           "top": "itemId_o_null",
           "bottom": "itemId_o_null",
           "fullBody": "itemId_o_null",
           "footwear": "itemId_o_null",
           "accessories": ["itemId"]
         },
         "rationale": "Frase breve (máx. 20 palabras) explicando por qué funciona."
       }
     ]
   }
   ```
5. **Validación anti-alucinación en cliente:**
   * El frontend verifica que **todos los `itemId` devueltos** existan en el estado local/Firestore del usuario. Si falta algún ID obligatorio o está inventado, ese slot se descarta o se marca como vacío antes de renderizar.
6. **Renderizado Visual (*Flat-Lay / Collage*):**
   * El resultado principal **no es un bloque de texto**, sino una tarjeta visual que compone las imágenes WebP sobre fondo blanco siguiendo una disposición espacial intuitiva (arriba: chaqueta/capa exterior + parte superior; centro: pantalón/falda o cuerpo entero; abajo/lateral: calzado y accesorios).
   * Debajo del collage aparece únicamente el título corto y la frase de 1 línea.
   * Botón para **Guardar look** en `outfits` (favoritos) o **Refinar/Cambiar una prenda** manualmente tocando un slot para sustituirla por otra compatible del armario.

### F6. Panel de Administración (Solo `role: "admin"`)
* Listado de usuarios en `users` filtrable por estado (`pending`, `approved`, `rejected`).
* Botones de un clic para aprobar o revocar acceso.
* Bloque de **Caché de Tendencias**: muestra el texto actual, la fecha de la última actualización y un botón para editarlo manualmente o lanzar una actualización automática con búsqueda web (que sobrescribe `trends/current_season`).

---

## 6. Experiencia de Usuario Responsive (Móvil vs. Escritorio)

| Aspecto | Móvil (Vertical, *touch-first*) | Escritorio (Panorámico, ratón/teclado) |
| :--- | :--- | :--- |
| **Navegación** | Barra inferior fija (*Armario*, *Añadir*, *Looks*, *Perfil/Admin*). | Barra lateral izquierda compacta + área principal ancha. |
| **Cuadrícula Armario** | 2–3 columnas con tarjetas cuadradas `1:1`. | 5–6 columnas + panel lateral de filtros siempre visible. |
| **Revisión post-escaneo** | Cartas apiladas tipo *Tinder* con deslizamiento y botones grandes. | Tabla/cuadrícula editable por lotes para revisar 10-20 prendas a la vez. |
| **Visualización de Looks** | Carrusel horizontal deslizable de collages verticales (1 look por pantalla). | Cuadrícula comparativa (2–4 looks visibles simultáneamente) o lienzo de combinación manual (*moodboard*). |

---

## 7. Endpoints del Cloudflare Worker (Proxy API)

| Método | Ruta | Auth | Función |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/r2/presign-upload` | User `approved` | Devuelve *presigned URL* para subir `{uid}/{itemId}.webp` a R2. |
| `DELETE` | `/api/r2/object` | User `approved` | Elimina `{uid}/{itemId}.webp` de R2 verificando propiedad por `uid`. |
| `POST` | `/api/ai/analyze-garment` | User `approved` | Envía imagen a la IA de visión y devuelve el JSON estructurado de atributos. |
| `POST` | `/api/ai/generate-looks` | User `approved` | Recibe `baseItemId`, `mode` y catálogo compacto; consulta `trends/current_season` si aplica y llama a DeepSeek. |
| `POST` | `/api/admin/refresh-trends` | Solo `admin` | Actualiza el caché `trends/current_season` (vía prompt de búsqueda o texto manual). |

---

## 8. Casos Límite y Requisitos No Funcionales

1. **Rendimiento en Safari iOS (PWA):**
   * Al procesar lotes de más de 5 fotos en móvil, la cola de `canvas` + `@imgly/background-removal` debe ejecutarse **de forma secuencial (1 en 1)** liberando memoria (`URL.revokeObjectURL`) tras cada imagen para evitar que Safari recargue la pestaña.
2. **Borrado en cascada consistente:**
   * Eliminar una prenda implica: borrar el objeto en R2, borrar el documento en `items`, y en `outfits` marcar ese `itemId` como `null` (o avisar si el look queda incompleto).
3. **Resiliencia ante fallos de IA:**
   * Si la IA de visión falla o supera la cuota, la foto igualmente se sube a R2 y se crea el documento `draft_pending_review` con campos vacíos para que el usuario no pierda la foto ni el recorte y pueda etiquetarla manualmente.
4. **Caché offline / PWA:**
   * Configurar `vite-plugin-pwa` con manifest completo (iconos `192x192`, `512x512`, `display: standalone`, `theme_color` blanco/neutro).
   * Cachear los assets estáticos de la app y las imágenes WebP ya visitadas para apertura instantánea desde la pantalla de inicio del móvil.
5. **Privacidad de variables de entorno:**
   * Las claves `DEEPSEEK_API_KEY`, `VISION_API_KEY`, y las credenciales de R2 residen **únicamente** en los *Secrets* de Cloudflare Workers. El frontend solo conoce la configuración pública de Firebase (`firebaseConfig`).

---

## 9. Hoja de Ruta de Implementación (Fases sugeridas)

* **Fase 1 — Cimientos y Seguridad:** Repositorio GitHub, proyecto React/Vite/Tailwind + PWA en Cloudflare Pages, Firebase Auth (Google) + flujo `pending/approved` + reglas de Firestore + esqueleto de Cloudflare Worker con validación de JWT.
* **Fase 2 — Pipeline de Imagen y R2:** Conversión HEIC, redimensionado en `<canvas>` a `800x800`, recorte de fondo local, ajuste de brillo/contraste, exportación WebP, subida por *presigned URL* a R2 y borrado en cascada.
* **Fase 3 — Catalogación IA y Revisión:** Integración del endpoint de visión, subida individual y por lotes secuencial, UI de revisión tipo *Tinder* en móvil y tabla en escritorio.
* **Fase 4 — Agente Estilista Visual:** Caché de tendencias (`trends/current_season`), endpoint DeepSeek en JSON estricto, validación anti-alucinación, componente de collage visual (*flat-lay*) y guardado de looks favoritos.
* **Fase 5 — Pulido y Panel Admin:** Vista de aprobación de usuarios, actualización de caché de tendencias desde UI, pruebas reales en iOS Safari y optimización de caché de la PWA.