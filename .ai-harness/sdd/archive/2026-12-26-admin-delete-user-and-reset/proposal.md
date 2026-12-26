# Propuesta de cambio: Borrado completo de usuarios (Firebase Auth + Firestore + R2) y envío de restablecimiento de contraseña desde /admin

```yaml
change_id: "2026-12-26-admin-delete-user-and-reset"
title: "Borrado completo de usuarios (Firebase Auth + Firestore + R2) y envío de restablecimiento de contraseña desde /admin"
module: "MOD-admin"
related_modules:
  - "MOD-worker"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: standard
```

---

## 1. Motivación y contexto

Desde el panel `/admin`, el administrador necesita dos acciones clave sobre los usuarios registrados sin exponer ni almacenar nunca contraseñas en texto plano:

1. **Enviar enlace de restablecimiento de contraseña:** botón junto a cada usuario para disparar el correo oficial de Firebase Auth (`sendPasswordResetEmail`) cuando un invitado olvida su contraseña.
2. **Eliminar usuario por completo en cascada:** borrar al usuario de **Firebase Authentication** (para que desaparezca del listado de usuarios de Firebase y no pueda volver a autenticarse), eliminar sus documentos en **Firestore** (`users/{uid}`, `whitelist/{email}`, `items`, `outfits`) y limpiar sus binarios `.webp` en **Cloudflare R2** (`{uid}/*`).

---

## 2. Delta de especificación

### Contratos afectados
- **[+] Añadido (`MOD-worker`):** `DELETE /api/admin/users/:uid` (`handleDeleteUserCascade` en `worker/src/routes/adminUsers.ts`)
  - Exige `verifyAuthorizedUser(..., { requireAdmin: true })`.
  - Firma un token OAuth2 de Google con Web Crypto API usando el secreto `FIREBASE_SERVICE_ACCOUNT_JSON` (exclusivo de Cloudflare Workers Secrets).
  - Ejecuta borrado en cascada:
    1. **Firebase Auth:** `POST https://identitytoolkit.googleapis.com/v1/projects/{projectId}/accounts:delete` con `{ localId: targetUid }`.
    2. **Cloudflare R2 (`env.WARDROBE_BUCKET`):** lista y elimina cada objeto bajo el prefijo `${targetUid}/`.
    3. **Firestore:** elimina `items` y `outfits` con `ownerId == targetUid`, elimina `whitelist/{email}` y elimina `users/{targetUid}`.
- **[~] Ampliado (`MOD-admin`):** `AdminUsersService` (`src/features/admin/services/adminUsersService.ts`)
  - Añade `deleteUserCompletely(actor, targetUid)` (invoca `DELETE /api/admin/users/:uid` y bloquea auto-eliminación `actor.uid === targetUid`).
  - Añade `sendUserPasswordReset(actor, email)` (invoca `sendPasswordResetEmail` validando rol admin y formato de email).
- **[~] Modificado (`AdminPage.tsx`):** añade botones **«Restablecer contraseña»** y **«Eliminar»** (con confirmación explícita) junto a cada usuario distinto del administrador.
- **[~] Modificado (`firestore.rules`):** en `users/{uid}`, cambia `allow delete: if false;` a `allow delete: if isAdmin() && request.auth.uid != uid;`.

### Invariantes y reglas afectadas
- Refuerza `BR-ADMIN-01` `[CRITICAL]`, `BR-ADMIN-03` `[CRITICAL]` (prohibido auto-revocarse o auto-eliminarse), `BR-WORKER-01` `[CRITICAL]` y `BR-WORKER-03` `[CRITICAL]` (`FIREBASE_SERVICE_ACCOUNT_JSON` reside únicamente en Secrets del Worker).

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] Sin anclas deprecadas ni huérfanas.
- [ ] `handleDeleteUserCascade` queda cubierto por los tests unitarios de `MOD-worker` y `MOD-admin`.

---

## 4. Casos límite y compatibilidad hacia atrás

- **Auto-protección del admin:** tanto el frontend (`AdminUsersService`) como el Worker (`handleDeleteUserCascade`) rechazan borrar el `uid` del propio administrador (`400 Bad Request`).
- **Secreto `FIREBASE_SERVICE_ACCOUNT_JSON` ausente:** el Worker devuelve `503 SERVICE_ACCOUNT_NOT_CONFIGURED` con un mensaje claro indicando cómo configurarlo en Cloudflare Workers Secrets.
- **Idempotencia en Firebase Auth:** si la cuenta ya fue borrada manualmente en Firebase Console (`USER_NOT_FOUND`), el Worker continúa limpiando R2 y Firestore sin fallar.
- **Cero contraseñas en texto plano:** no se almacenan ni visualizan contraseñas en ningún momento (`security_privacy.md`).
