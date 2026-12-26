# Tareas de implementación: Borrado completo de usuarios (Firebase Auth + Firestore + R2) y restablecimiento de contraseña en /admin

- [x] Validar esta propuesta con el usuario.
- [x] Ampliar `R2BucketBinding` y `WorkerEnv` en `worker/src/types.ts`.
- [x] Implementar `worker/src/routes/adminUsers.ts` y conectar `DELETE /api/admin/users/:uid` en `worker/src/index.ts`.
- [x] Ampliar `src/features/admin/services/adminUsersService.ts`, `AdminPage.tsx`, `src/App.tsx` y `firestore.rules`.
- [x] Escribir pruebas unitarias en `tests/unit/worker/admin_users_routes.test.ts` y `tests/unit/admin/admin_users_service.test.ts`.
- [x] Ejecutar `pnpm typecheck`, `pnpm test`, `pnpm build`, `consolidate-change`, `harness-validator --strict`, `preflight`, `sync-sdd --baseline` y `git-publish push`.
