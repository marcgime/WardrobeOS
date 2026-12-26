# Tareas de implementación: Fase 1 — cimientos PWA, autenticación por lista blanca, reglas de Firestore y esqueleto del Worker

> Checklist de ejecución técnica asociado a `proposal.md`.

---

## 1. Fase de especificación y diseño
- [x] Validar esta propuesta de Fase 1 con el usuario.
- [x] Confirmar que no existen colisiones con otras propuestas en `.ai-harness/sdd/changes/`.

## 2. Fase de consolidación documental previa
- [x] Confirmar alineación de `MOD-core`, `MOD-auth` y `MOD-worker` con los archivos planificados.

## 3. Fase de implementación de código

### 3.1. Scaffolding PWA (`pnpm`, React, Vite, TypeScript, Tailwind, PWA)
- [x] Crear `package.json`, `tsconfig.json`, `vite.config.ts` (con `vite-plugin-pwa`, manifest `standalone` e iconos PWA), `vitest.config.ts` y configuración de Tailwind CSS mapeada a `.ai-harness/design-system/tokens.json`.
- [x] Crear `index.html`, `src/main.tsx`, `src/App.tsx`, `src/core/theme/tokens.css` y `.env.example`.

### 3.2. Núcleo compartido (`MOD-core`, `src/core/`)
- [x] Implementar `src/core/types/domain.ts` con `UserProfile`, `WardrobeItem`, `Outfit`, `OutfitSlots` y `TrendsCache` (`// @sdd CT-01`).
- [x] Implementar `src/core/firebase/firebaseApp.ts` leyendo únicamente `VITE_FIREBASE_*` (`// @sdd BR-CORE-01`).
- [x] Implementar `src/core/api/workerClient.ts` con inyección de `Authorization: Bearer <idToken>`, timeout finito y errores tipados (`// @sdd CT-02`, `// @sdd BR-CORE-02`, `// @sdd BR-CORE-03`).
- [x] Crear shell adaptativo base en `src/shared/components/AppShell.tsx` (barra inferior móvil / barra lateral compacta escritorio, accesible con teclado).

### 3.3. Autenticación y lista blanca (`MOD-auth`, `src/features/auth/`)
- [x] Implementar `src/features/auth/services/authService.ts` (`signInWithGoogle`, `signOut`, `ensureUserProfile` en estado `pending`) (`// @sdd CT-02`, `// @sdd BR-AUTH-01`).
- [x] Implementar `src/features/auth/components/AuthGuard.tsx`, vistas `/login` y `/pending` (`// @sdd CT-01`, `// @sdd BR-AUTH-02`, `// @sdd BR-AUTH-03`).
- [x] Exportar superficie pública en `src/features/auth/index.ts`.

### 3.4. Reglas de seguridad Firestore (`firestore.rules`)
- [x] Crear `firestore.rules` restringiendo lectura/escritura a `request.auth != null`, bloqueando autoaprobación en `users/{uid}`, exigiendo `status == "approved"` y `ownerId == request.auth.uid` en `items` y `outfits`, y reservando escritura de `trends/current_season` a `role == "admin"`.

### 3.5. Esqueleto de Cloudflare Worker (`MOD-worker`, `worker/src/`)
- [x] Crear `worker/tsconfig.json`, `worker/wrangler.toml` y `worker/.dev.vars.example`.
- [x] Implementar `worker/src/auth/verifyToken.ts` validando Firebase ID Token (RS256) y comprobando `status == "approved"` / `role == "admin"` (`// @sdd CT-01`, `// @sdd BR-WORKER-01`, `// @sdd BR-WORKER-03`).
- [x] Implementar `worker/src/index.ts` con CORS restringido, `/api/health` y enrutado protegido hacia los endpoints de fases 2–4.

## 4. Fase de pruebas y validación determinista
- [x] Escribir pruebas unitarias en `tests/unit/core/`, `tests/unit/auth/` y `tests/unit/worker/`.
- [x] Ejecutar `pnpm test` y `pnpm build` (frontend + typecheck de worker) verificando 100 % verde.
- [x] Ejecutar `python .ai-harness/skills/consolidate-change/runner.py 2026-12-26-phase-1-foundations-security`.
- [x] Ejecutar `python .ai-harness/skills/harness-validator/runner.py --strict`.
- [x] Ejecutar `python .ai-harness/skills/preflight/runner.py`.
- [x] Ejecutar `python .ai-harness/skills/sync-sdd/runner.py --check` y refrescar línea base con `python .ai-harness/skills/sync-sdd/runner.py --baseline`.
