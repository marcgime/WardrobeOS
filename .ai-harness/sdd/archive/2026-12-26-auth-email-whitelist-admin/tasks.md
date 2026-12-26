# Tareas de implementación: Login dual Firebase, auto-admin y lista blanca de emails

- [x] Crear propuesta OpenSpec `2026-12-26-auth-email-whitelist-admin`.
- [x] Actualizar `firestore.rules` con `isBootstrapAdmin()`, `whitelist/{email}` y promoción automática.
- [x] Actualizar `worker/src/auth/verifyToken.ts` para reconocer `marcgime@gmail.com` como admin aprobado.
- [x] Ampliar `src/features/auth/` con Google + Email/contraseña, auto-admin y verificación de `whitelist/{email}`.
- [x] Implementar `src/features/admin/services/adminUsersService.ts` y `AdminPage.tsx` en `/admin`.
- [x] Escribir pruebas unitarias, ejecutar `pnpm typecheck`, `pnpm test`, `pnpm build`, consolidar y publicar en `origin/main`.
