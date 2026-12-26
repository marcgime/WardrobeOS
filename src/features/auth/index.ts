export { AuthGuard, type AuthGuardProps, type AuthViewState } from "./components/AuthGuard";
export { LoginPage } from "./pages/LoginPage";
export { PendingAccessPage } from "./pages/PendingAccessPage";
export {
  AuthService,
  BOOTSTRAP_ADMIN_EMAIL,
  buildInitialUserProfile,
  createFirestoreUserProfileRepository,
  normalizeEmail,
  type AuthUserIdentity,
  type UserProfileRepository
} from "./services/authService";
