# Módulo: Autenticación y lista blanca (MOD-auth)

```yaml
module_id: MOD-auth
name: "Autenticación y lista blanca"
target_path: "src/features/auth/"
scope: "block_auth.md"
owner: "Marc Giménez"
version: "1.0.0"
last_updated: "2026-12-26"
```

---

## 1. Propósito y responsabilidades

Gestiona el inicio de sesión con Google (Firebase Auth), el alta inicial de usuarios con `status: "pending"` y el bloqueo de acceso mediante lista blanca hasta aprobación del administrador.

### Lo que hace
- Inicia y cierra sesión con proveedor Google en Firebase Auth.
- Crea el documento `users/{uid}` con `role: "user"` y `status: "pending"` en el primer inicio de sesión si no existe.
- Bloquea la navegación a rutas protegidas para usuarios `pending` o `rejected` y muestra la pantalla de estado correspondiente.
- Restringe las rutas `/admin` exclusivamente a `role == "admin"` y `status == "approved"`.

### Lo que no hace
- No modifica su propio `role` ni `status` a `approved` desde el cliente.
- No accede a `items`, `outfits` ni endpoints del Worker cuando `status != "approved"`.

---

## 2. Contratos y tipos públicos (`CT-*`)

### CT-01: Estado de sesión y guardias (`AuthState`, `AuthGuard`)
- **Símbolo / Archivo:** `src/features/auth/index.ts`
- **Estados:** `unauthenticated | loading | pending | rejected | approved` con `role: "admin" | "user"`.

### CT-02: Servicio de autenticación (`AuthService`)
- **Símbolo / Archivo:** `src/features/auth/services/authService.ts`
- **Operaciones:** `signInWithGoogle()`, `signOut()`, `ensureUserProfile(firebaseUser)`.

---

## 3. Reglas de negocio e invariantes (`BR-*`)

- **BR-AUTH-01** `[CRITICAL]`: Cada usuario nuevo se registra con `role: "user"` y `status: "pending"`; nunca se autoaprueba.
- **BR-AUTH-02** `[CRITICAL]`: Un usuario `pending` o `rejected` solo puede leer su propio documento `users/{uid}` y tiene bloqueado cualquier acceso a `items`, `outfits` o el Worker.
- **BR-AUTH-03** `[CRITICAL]`: Solo `role == "admin"` con `status == "approved"` puede acceder al módulo `admin`.

---

## 4. Flujos y ciclos de vida

```mermaid
stateDiagram-v2
    [*] --> unauthenticated
    unauthenticated --> pending: Login Google (primera vez)
    pending --> approved: Aprobación del Admin
    pending --> rejected: Rechazo del Admin
    approved --> rejected: Revocación del Admin
    approved --> unauthenticated: Cerrar sesión
```

---

## 5. Mapa de implementación

| Contrato / Flujo | Símbolo de código | Ruta en disco | Pruebas unitarias |
|---|---|---|---|
| CT-01 | `AuthGuard` | `src/features/auth/components/AuthGuard.tsx` | `tests/unit/auth/auth_guard.test.tsx` |
| CT-02 | `AuthService` | `src/features/auth/services/authService.ts` | `tests/unit/auth/auth_service.test.ts` |
