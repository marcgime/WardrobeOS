# Seguridad y privacidad — WardrobeOS

Política de privacidad, control de acceso por lista blanca, reglas de Firestore/R2 y gestión segura de secretos.

---

## 1. Política de privacidad (`zero_telemetry`)

- **Cero telemetría de usuario:** prohibida la integración de SDKs de analítica comercial, píxeles de seguimiento, mapas de calor o telemetría de comportamiento.
- **Datos mínimos necesarios:** solo se almacenan los datos de perfil de Google imprescindibles (`uid`, `email`, `displayName`, `role`, `status`), las prendas digitalizadas del usuario (`items`) y sus looks guardados (`outfits`).
- **Privacidad por aislamiento:** no existen perfiles públicos ni visibilidad cruzada entre usuarios.

---

## 2. Control de acceso y lista blanca (*whitelist*)

- **Registro restringido:** al iniciar sesión con Google por primera vez, se crea `users/{uid}` con `role: "user"` y `status: "pending"`.
- **Bloqueo por defecto:** los usuarios `pending` o `rejected` solo pueden leer su propio documento `users/{uid}`. Tienen bloqueada toda lectura/escritura sobre `items`, `outfits`, `trends` y todos los endpoints del Cloudflare Worker.
- **Aislamiento por propietario:** un usuario `approved` solo puede leer, crear, editar y eliminar documentos donde `request.auth.uid == resource.data.ownerId`.
- **Privilegios de administrador:** solo el usuario con `role: "admin"` puede leer/actualizar el estado de otros usuarios en `users` y llamar a `POST /api/admin/refresh-trends`.

---

## 3. Reglas de seguridad en Cloudflare Worker y R2

- Cada petición al Worker exige cabecera `Authorization: Bearer <Firebase ID Token>`.
- El Worker verifica criptográficamente el JWT de Firebase (emisor, audiencia, expiración y firma) y comprueba en Firestore (o caché de vida muy corta) que el `uid` posee `status == "approved"` (y `role == "admin"` para `/api/admin/*`).
- Las claves en R2 siguen estrictamente el prefijo `/{uid}/{itemId}.webp`, construidas siempre desde el `uid` verificado del token (nunca desde el cuerpo de la petición).
- CORS restringido al dominio de producción de Cloudflare Pages y `localhost` en desarrollo.

---

## 4. Gestión y rotación de secretos

- **Cloudflare Workers Secrets:** `DEEPSEEK_API_KEY`, `VISION_API_KEY`, credenciales de R2 y claves de verificación/acceso a Firestore residen exclusivamente en los *Secrets* de Cloudflare Workers (y `.dev.vars` local ignorado por Git).
- **Frontend sin secretos:** la PWA en `src/` solo conoce la configuración pública de Firebase (`VITE_FIREBASE_*`) y la URL pública del Worker (`VITE_WORKER_URL`).
- **Protección en repositorio:** `.env`, `.env.*` y `.dev.vars` están registrados en `.gitignore` y `.aiignore`.
- **Rotación inmediata:** ante cualquier exposición accidental de una clave, se revoca de inmediato en el proveedor y se registra un ADR de remediación.

---

## 5. Clasificación de datos (PII) y política de logs

- Nunca se registran tokens Bearer, cabeceras `Authorization`, claves de API ni imágenes base64 completas en logs ni en `.ai-harness/memory/ephemeral_feedback/`.
- Toda entrada HTTP recibida por el Worker y toda respuesta JSON externa (Gemini, DeepSeek) se valida con esquema estricto antes de procesarse o persistirse.
