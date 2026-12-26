import { useEffect, useMemo, useState } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { onAuthStateChanged } from "firebase/auth";
import { getFirebaseAuth, getFirebaseDb } from "@/core/firebase/firebaseApp";
import { AppShell } from "@/core/components/AppShell";
import {
  AuthGuard,
  AuthService,
  LoginPage,
  PendingAccessPage,
  createFirestoreUserProfileRepository,
  type AuthViewState
} from "@/features/auth";
import { IngestPage, ReviewPage } from "@/features/ingest";
import { WardrobePage } from "@/features/wardrobe";
import { AdminPage } from "@/features/admin";

function SectionPlaceholder({ title, description }: { title: string; description: string }) {
  return (
    <section className="space-y-2">
      <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">{title}</h1>
      <p className="text-sm text-ink-secondary">{description}</p>
    </section>
  );
}

export function App() {
  const [authState, setAuthState] = useState<AuthViewState>({ status: "loading" });
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const authService = useMemo(() => {
    try {
      const auth = getFirebaseAuth();
      const db = getFirebaseDb();
      return new AuthService(auth, createFirestoreUserProfileRepository(db));
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Error de configuración de Firebase.");
      return null;
    }
  }, []);

  useEffect(() => {
    if (!authService) {
      setAuthState({ status: "unauthenticated" });
      return;
    }

    const auth = getFirebaseAuth();
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setAuthState({ status: "unauthenticated" });
        return;
      }

      try {
        const profile = await authService.ensureUserProfile({
          uid: firebaseUser.uid,
          email: firebaseUser.email,
          displayName: firebaseUser.displayName
        });
        setAuthState({ status: "authenticated", profile });
      } catch (error) {
        setAuthError(
          error instanceof Error ? error.message : "No se pudo cargar tu perfil de usuario."
        );
        setAuthState({ status: "unauthenticated" });
      }
    });

    return () => unsubscribe();
  }, [authService]);

  const handleSignInGoogle = async () => {
    if (!authService) return;
    setAuthError(null);
    setIsSubmitting(true);
    try {
      await authService.signInWithGoogle();
    } catch (error) {
      setAuthError(error instanceof Error ? error.message : "Error al iniciar sesión con Google.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignInEmail = async (email: string, password: string) => {
    if (!authService) return;
    setAuthError(null);
    setIsSubmitting(true);
    try {
      await authService.signInWithEmail(email, password);
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "Credenciales inválidas al iniciar sesión."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignUpEmail = async (email: string, password: string) => {
    if (!authService) return;
    setAuthError(null);
    setAuthInfo(null);
    setIsSubmitting(true);
    try {
      await authService.signUpWithEmail(email, password);
    } catch (error) {
      setAuthError(
        error instanceof Error ? error.message : "No se pudo crear la cuenta con ese correo."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    if (!authService) return;
    setAuthError(null);
    setAuthInfo(null);
    setIsSubmitting(true);
    try {
      await authService.sendPasswordReset(email);
      setAuthInfo(
        "Hemos enviado un correo para restablecer o definir tu contraseña. Revisa tu bandeja de entrada (y spam)."
      );
    } catch (error) {
      setAuthError(
        error instanceof Error
          ? error.message
          : "No se pudo enviar el correo de recuperación de contraseña."
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    if (!authService) return;
    await authService.signOut();
  };

  return (
    <BrowserRouter>
      <Routes>
        <Route
          path="/login"
          element={
            authState.status === "authenticated" ? (
              <Navigate
                to={authState.profile.status === "approved" ? "/wardrobe" : "/pending"}
                replace
              />
            ) : (
              <LoginPage
                onSignInGoogle={handleSignInGoogle}
                onSignInEmail={handleSignInEmail}
                onSignUpEmail={handleSignUpEmail}
                onResetPassword={handleResetPassword}
                errorMessage={authError}
                infoMessage={authInfo}
                isSubmitting={isSubmitting}
              />
            )
          }
        />

        <Route
          path="/pending"
          element={
            authState.status === "authenticated" ? (
              authState.profile.status === "approved" ? (
                <Navigate to="/wardrobe" replace />
              ) : (
                <PendingAccessPage profile={authState.profile} onSignOut={handleSignOut} />
              )
            ) : (
              <Navigate to="/login" replace />
            )
          }
        />

        <Route
          path="/wardrobe"
          element={
            <AuthGuard authState={authState}>
              {authState.status === "authenticated" ? (
                <AppShell profile={authState.profile} onSignOut={() => void handleSignOut()}>
                  <WardrobePage profile={authState.profile} />
                </AppShell>
              ) : null}
            </AuthGuard>
          }
        />

        <Route
          path="/ingest"
          element={
            <AuthGuard authState={authState}>
              {authState.status === "authenticated" ? (
                <AppShell profile={authState.profile} onSignOut={() => void handleSignOut()}>
                  <IngestPage profile={authState.profile} />
                </AppShell>
              ) : null}
            </AuthGuard>
          }
        />

        <Route
          path="/ingest/review"
          element={
            <AuthGuard authState={authState}>
              {authState.status === "authenticated" ? (
                <AppShell profile={authState.profile} onSignOut={() => void handleSignOut()}>
                  <ReviewPage profile={authState.profile} />
                </AppShell>
              ) : null}
            </AuthGuard>
          }
        />

        <Route
          path="/stylist"
          element={
            <AuthGuard authState={authState}>
              {authState.status === "authenticated" ? (
                <AppShell profile={authState.profile} onSignOut={() => void handleSignOut()}>
                  <SectionPlaceholder
                    title="Looks"
                    description="Agente estilista IA y collage visual flat-lay (disponible en Fase 4)."
                  />
                </AppShell>
              ) : null}
            </AuthGuard>
          }
        />

        <Route
          path="/admin"
          element={
            <AuthGuard authState={authState} requireAdmin>
              {authState.status === "authenticated" ? (
                <AppShell profile={authState.profile} onSignOut={() => void handleSignOut()}>
                  <AdminPage
                    profile={authState.profile}
                    onSetPassword={
                      authService
                        ? (newPassword) => authService.setOrUpdatePassword(newPassword)
                        : undefined
                    }
                    onSendUserPasswordReset={
                      authService ? (email) => authService.sendPasswordReset(email) : undefined
                    }
                  />
                </AppShell>
              ) : null}
            </AuthGuard>
          }
        />

        <Route path="*" element={<Navigate to="/wardrobe" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
