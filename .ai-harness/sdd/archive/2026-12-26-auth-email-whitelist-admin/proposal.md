# Propuesta de cambio: Login dual Firebase (Google + Email/contraseña), auto-admin marcgime@gmail.com y lista blanca de emails en /admin

```yaml
change_id: "2026-12-26-auth-email-whitelist-admin"
title: "Login dual Firebase (Google + Email/contraseña), auto-admin marcgime@gmail.com y lista blanca de emails en /admin"
module: "MOD-auth"
related_modules:
  - "MOD-admin"
  - "MOD-worker"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: standard
```

---

## 1. Motivación y contexto

El propietario (`marcgime@gmail.com`) requiere:
1. Soportar tanto **Google Sign-In** como **Email y contraseña** mediante Firebase Authentication.
2. Que `marcgime@gmail.com` entre automáticamente como `role: "admin"` y `status: "approved"` sin quedar bloqueado en `/pending`.
3. Poder preautorizar emails en una **lista blanca** (`whitelist/{email}` en Firestore) desde `/admin`, de modo que cualquier invitado cuyo email esté en la lista blanca acceda directamente como `approved` al iniciar sesión.

---

## 2. Delta de especificación

- **[~] Modificado (`MOD-auth`):**
  - `AuthService` añade `signInWithEmail(email, password)`, `signUpWithEmail(email, password)` y comprobación automática de `BOOTSTRAP_ADMIN_EMAIL` (`marcgime@gmail.com`) y `whitelist/{email}` en `ensureUserProfile`.
  - `LoginPage` ofrece inicio de sesión con Google y formulario Email/contraseña (acceso o registro).
- **[+] Implementado (`MOD-admin`):**
  - `AdminUsersService` (`src/features/admin/services/adminUsersService.ts`): gestión de `whitelist/{email}` (`listWhitelistEmails`, `addWhitelistEmail`, `removeWhitelistEmail`) y usuarios registrados (`listUsers`, `setUserStatus`) bloqueando la auto-revocación del admin (`BR-ADMIN-01`, `BR-ADMIN-03`).
  - `AdminPage.tsx` en `/admin` conectado en `src/App.tsx`.
- **[~] Modificado (`firestore.rules` y `MOD-worker`):**
  - `firestore.rules` reconoce `marcgime@gmail.com` como administrador raíz, protege la colección `whitelist/{email}` (lectura del propio email o admin; escritura solo admin) y permite alta directa en `approved` si el email existe en `whitelist/{email}`.
  - `worker/src/auth/verifyToken.ts` reconoce al administrador raíz (`marcgime@gmail.com`) desde el claim `email` del Firebase ID Token verificado.

---

## 3. Impacto en anclas `@sdd`

- [x] Se mantienen todas las anclas de `MOD-auth` y `MOD-worker`; se añaden `CT-01`, `BR-ADMIN-01` y `BR-ADMIN-03` en `src/features/admin/`.

---

## 4. Casos límite y compatibilidad

- Normalización estricta de emails a minúsculas y sin espacios (`email.trim().toLowerCase()`).
- Si un usuario ya existía en `users/{uid}` con `status: "pending"` para `marcgime@gmail.com`, `ensureUserProfile` lo promociona automáticamente a `role: "admin"`, `status: "approved"`.
- El administrador no puede revocar su propio `uid` ni eliminar `marcgime@gmail.com` de sus privilegios (`BR-ADMIN-03`).
