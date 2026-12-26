# Propuesta de cambio: Fase 1 — cimientos PWA, autenticación por lista blanca, reglas de Firestore y esqueleto del Worker

```yaml
change_id: "2026-12-26-phase-1-foundations-security"
title: "Fase 1: cimientos PWA, autenticación por lista blanca, reglas de Firestore y esqueleto del Worker"
module: "MOD-core"
related_modules:
  - "MOD-auth"
  - "MOD-worker"
status: CONSOLIDATED
consolidated_at: "2026-12-26"
created_at: "2026-12-26"
author: "Antigravity (Arquitecto WardrobeOS)"
tier: core
adrs:
  - "ADR-0001"
  - "ADR-0002"
  - "ADR-0003"
```

---

## 1. Motivación y contexto

WardrobeOS cuenta con su arnés normativo, sistema de diseño y especificaciones vivas consolidadas, pero aún no tiene código de producto ni infraestructura base. La Fase 1 construye los cimientos mínimos verificables sobre los que se apoyarán las fases 2 a 5:

1. **Proyecto PWA base:** React + Vite + TypeScript + Tailwind CSS + `vite-plugin-pwa` gestionado con `pnpm`, consumiendo los tokens de `.ai-harness/design-system/tokens.json` (tema claro minimalista editorial).
2. **Núcleo compartido (`MOD-core`):** tipos canónicos de dominio (`users`, `items`, `outfits`, `trends/current_season`), inicialización pública de Firebase y cliente HTTP autenticado hacia el Worker.
3. **Autenticación y lista blanca (`MOD-auth`):** inicio de sesión con Google, alta automática en estado `pending`, pantallas `/login` y `/pending`, y `AuthGuard` estricto.
4. **Seguridad en datos (`firestore.rules`):** aislamiento por `uid`, bloqueo de usuarios `pending`/`rejected` y protección de `trends/current_season` y `users`.
5. **Esqueleto del proxy (`MOD-worker`):** Cloudflare Worker con CORS restringido, middleware real de verificación de Firebase ID Token + estado `approved`/`admin` y rutas `/api/*` protegidas listas para las fases siguientes.

---

## 2. Delta de especificación (cambios sobre módulos maestros)

Esta propuesta implementa por primera vez los contratos y reglas ya definidos en `MOD-core`, `MOD-auth` y `MOD-worker`, añadiendo únicamente los artefactos de configuración PWA y `firestore.rules`.

### Contratos afectados (`MOD-core`, `MOD-auth`, `MOD-worker`)
- **[+] Implementado (`MOD-core`):** `CT-01: WardrobeDomainTypes` (`src/core/types/domain.ts`)
  - Interfaces `UserProfile`, `WardrobeItem`, `Outfit`, `OutfitSlots`, `TrendsCache` y tipos de enums del PRD.
- **[+] Implementado (`MOD-core`):** `CT-02: WorkerApiClient` (`src/core/api/workerClient.ts`)
  - `request<T>(path: string, init?: WorkerRequestInit): Promise<Result<T, WorkerApiError>>` con cabecera `Authorization: Bearer <idToken>` y timeout finito.
- **[+] Implementado (`MOD-auth`):** `CT-01: AuthGuard` (`src/features/auth/components/AuthGuard.tsx`) y `CT-02: AuthService` (`src/features/auth/services/authService.ts`)
  - `signInWithGoogle()`, `signOut()`, `ensureUserProfile(firebaseUser)` y guardia por estado (`approved`) y rol (`admin`).
- **[+] Implementado (`MOD-worker`):** `CT-01: verifyAuthorizedUser` (`worker/src/auth/verifyToken.ts`)
  - Verificación criptográfica del Firebase ID Token (RS256 contra claves públicas de Google/Firebase, `aud`, `iss`, `exp`, `sub`) y comprobación de `status == "approved"` (y `role == "admin"` para `/api/admin/*`).
- **[+] Añadido (infraestructura de datos):** `firestore.rules` en raíz del proyecto con las reglas de acceso del PRD §3.2.

### Invariantes y reglas afectadas
- **[+] Anclado (`MOD-core`):** `BR-CORE-01` `[CRITICAL]`, `BR-CORE-02` `[CRITICAL]`, `BR-CORE-03` `[WARNING]`.
- **[+] Anclado (`MOD-auth`):** `BR-AUTH-01` `[CRITICAL]`, `BR-AUTH-02` `[CRITICAL]`, `BR-AUTH-03` `[CRITICAL]`.
- **[+] Anclado (`MOD-worker`):** `BR-WORKER-01` `[CRITICAL]`, `BR-WORKER-03` `[CRITICAL]`. *(Nota: `BR-WORKER-02`, `BR-WORKER-04`, `CT-02` y `CT-03` quedan reservados para las fases 2–4 al implementar R2, Gemini y DeepSeek).*

### Flujos afectados
- **Arranque y acceso:** usuario no autenticado → `/login` → Google Sign-In → creación de `users/{uid}` con `role: "user"` y `status: "pending"` → redirección a `/pending` hasta aprobación del administrador → acceso al shell adaptativo (`/wardrobe`).
- **Petición al Worker:** `PWA` → `WorkerApiClient` adjunta `Bearer <idToken>` → `verifyAuthorizedUser` valida firma y estado en Firestore → `401`/`403` si falla, o paso al handler de ruta (`200` en `/api/health`, `501` en endpoints de fases 2–4).

---

## 3. Impacto en anclas `@sdd` y contratos `CT-*`

- [x] No existen anclas previas que deprecar ni renombrar (primera implementación del codebase).
- [ ] Cada regla `BR-*` y contrato `CT-*` implementado en Fase 1 llevará su comentario `// @sdd <ID>` en el archivo correspondiente dentro de `src/core/`, `src/features/auth/` y `worker/src/`.
- [ ] El `Mapa de implementación` de `MOD-core`, `MOD-auth` y `MOD-worker` reflejará rutas y símbolos exactos en disco.
- [ ] Ningún componente UI introducirá colores HEX literales fuera de `tokens.json` / variables CSS mapeadas.

---

## 4. Casos límite y compatibilidad hacia atrás

- **Compatibilidad:** proyecto en inicio (Fase 1); sin consumidores previos ni migraciones de datos.
- **Variables de entorno ausentes en local:** si faltan `VITE_FIREBASE_*` al arrancar en desarrollo, `firebaseApp.ts` falla de forma explícita y controlada con mensaje claro en lugar de fallar silenciosamente.
- **Usuario `pending` o `rejected` intentando llamar al Worker:** aunque tenga un Firebase ID Token válido, `verifyAuthorizedUser` devuelve `403 Forbidden` al comprobar que `status != "approved"`.
- **Autoaprobación bloqueada:** `firestore.rules` impide que un usuario modifique su propio `role` o `status` al crear o actualizar `users/{uid}`.
- **Secretos protegidos:** se incluirán plantillas `.env.example` y `worker/.dev.vars.example` sin valores reales; los archivos reales permanecen en `.gitignore` y `.aiignore`.
