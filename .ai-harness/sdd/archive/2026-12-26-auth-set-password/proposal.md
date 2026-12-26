# Propuesta de cambio: Permitir definir o cambiar contraseña desde la app con linkWithCredential y updatePassword

```yaml
change_id: "2026-12-26-auth-set-password"
title: "Permitir definir o cambiar contraseña desde la app con linkWithCredential y updatePassword"
module: "MOD-auth"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: fast_path
```

---

## 1. Motivación y contexto

Cuando la cuenta del administrador (`marcgime@gmail.com`) se registra inicialmente mediante Google Sign-In, Firebase Auth no envía correo de recuperación con `sendPasswordResetEmail` porque aún no existe el proveedor `password` vinculado. Añadir `setOrUpdatePassword` (`linkWithCredential` / `updatePassword`) en `AuthService` y el bloque «Seguridad de mi cuenta» en `AdminPage` permite vincular o actualizar una contraseña propia al instante desde la app.

---

## 2. Delta de especificación

- **[~] Modificado (`MOD-auth`):** `AuthService` añade `setOrUpdatePassword(newPassword)` usando `linkWithCredential` (si la cuenta solo tenía Google) o `updatePassword` (si ya tenía contraseña).
- **[~] Modificado (`MOD-admin`):** `AdminPage` añade bloque opcional «Seguridad de mi cuenta» recibiendo el callback `onSetPassword` desde `App.tsx` (sin acoplar `admin` a `auth`).

---

## 3. Impacto en anclas `@sdd`

- [x] Sin cambios en anclas `@sdd` existentes.

---

## 4. Casos límite y compatibilidad

- Valida longitud mínima de 6 caracteres y coincidencia de confirmación.
- Captura `auth/requires-recent-login` con mensaje claro en español.
