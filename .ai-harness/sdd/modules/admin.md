# Módulo: Panel de administración y tendencias (MOD-admin)

```yaml
module_id: MOD-admin
name: "Panel de administración y tendencias"
target_path: "src/features/admin/"
scope: "block_admin.md"
owner: "Marc Giménez"
version: "1.0.0"
last_updated: "2026-12-26"
```

---

## 1. Propósito y responsabilidades

Permite al propietario de la instancia (`role: "admin"`) gestionar la lista blanca de usuarios (`pending`, `approved`, `rejected`) y mantener actualizado el caché global de tendencias (`trends/current_season`).

### Lo que hace
- Lista usuarios de la colección `users` filtrables por estado (`pending`, `approved`, `rejected`).
- Permite aprobar o revocar acceso en un clic actualizando `users/{uid}.status` y `updatedAt`.
- Muestra el documento `trends/current_season` (`seasonLabel`, `summaryPrompt`, `updatedAt`) y permite editarlo manualmente o lanzar un refresco vía `POST /api/admin/refresh-trends`.

### Lo que no hace
- No es accesible ni visible para usuarios con `role != "admin"`.
- No accede ni visualiza prendas privadas de otros usuarios.

---

## 2. Contratos y tipos públicos (`CT-*`)

### CT-01: Gestión de lista blanca (`AdminUsersService`)
- **Símbolo / Archivo:** `src/features/admin/services/adminUsersService.ts`
- **Operaciones:** `listUsers(statusFilter?)`, `setUserStatus(uid, status: "approved" | "rejected")`.

### CT-02: Gestión del caché de tendencias (`AdminTrendsService`)
- **Símbolo / Archivo:** `src/features/admin/services/adminTrendsService.ts`
- **Operaciones:** `getCurrentTrends()`, `refreshTrends(payload: { mode: "manual" | "auto", seasonLabel?, summaryPrompt? })`.

---

## 3. Reglas de negocio e invariantes (`BR-*`)

- **BR-ADMIN-01** `[CRITICAL]`: Toda operación de administración exige `role == "admin"` y `status == "approved"` tanto en cliente como en Firestore Rules y Cloudflare Worker.
- **BR-ADMIN-02** `[WARNING]`: `trends/current_season.summaryPrompt` se acota a un máximo de 400 palabras para controlar el consumo de tokens del estilista IA.
- **BR-ADMIN-03** `[CRITICAL]`: El administrador no puede revocar su propio acceso accidentalmente desde la UI.

---

## 4. Flujos y ciclos de vida

```mermaid
sequenceDiagram
    Admin->>AdminUsersService: setUserStatus(targetUid, "approved")
    AdminUsersService->>Firestore: update users/{targetUid}
    Admin->>AdminTrendsService: refreshTrends({ mode: "auto" })
    AdminTrendsService->>Worker: POST /api/admin/refresh-trends
    Worker->>Firestore: Sobrescribir trends/current_season
```

---

## 5. Mapa de implementación

| Contrato / Flujo | Símbolo de código | Ruta en disco | Pruebas unitarias |
|---|---|---|---|
| CT-01 | `AdminUsersService` | `src/features/admin/services/adminUsersService.ts` | `tests/unit/admin/admin_users_service.test.ts` |
| CT-02 | `AdminTrendsService` | `src/features/admin/services/adminTrendsService.ts` | `tests/unit/admin/admin_trends_service.test.ts` |
