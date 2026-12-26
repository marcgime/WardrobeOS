# Propuesta de cambio: Añadir recuperación y definición de contraseña mediante Firebase sendPasswordResetEmail

```yaml
change_id: "2026-12-26-auth-password-reset"
title: "Añadir recuperación y definición de contraseña mediante Firebase sendPasswordResetEmail"
module: "MOD-auth"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: fast_path
```

---

## 1. Motivación y contexto

Los usuarios que entran con email y contraseña (incluido el administrador si desea vincular una contraseña propia a su cuenta de Google en Firebase Auth) necesitan poder recuperar o definir su contraseña desde la pantalla de login.

---

## 2. Delta de especificación

- **[~] Modificado (`MOD-auth`):**
  - `AuthService` añade `sendPasswordReset(email)` usando `sendPasswordResetEmail` de Firebase Auth.
  - `LoginPage` añade el botón «¿Has olvidado tu contraseña?» con confirmación visual de envío.

---

## 3. Impacto en anclas `@sdd`

- [x] Sin cambios en anclas `@sdd` existentes.

---

## 4. Casos límite y compatibilidad

- Si el usuario pulsa «¿Has olvidado tu contraseña?» con el campo de email vacío o inválido, se muestra un mensaje claro antes de llamar a Firebase.
