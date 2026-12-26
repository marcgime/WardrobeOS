// @sdd CT-02
// @sdd BR-AUTH-01
import {
  EmailAuthProvider,
  GoogleAuthProvider,
  createUserWithEmailAndPassword,
  linkWithCredential,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut as firebaseSignOut,
  updatePassword,
  type Auth,
  type User
} from "firebase/auth";
import { doc, getDoc, setDoc, type Firestore } from "firebase/firestore";
import type { UserProfile, UserRole, UserStatus } from "@/core/types/domain";

export const BOOTSTRAP_ADMIN_EMAIL = "marcgime@gmail.com";

export interface AuthUserIdentity {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export interface UserProfileRepository {
  getByUid(uid: string): Promise<UserProfile | null>;
  createInitial(profile: UserProfile): Promise<void>;
  updateProfile?(profile: UserProfile): Promise<void>;
  isEmailWhitelisted?(normalizedEmail: string): Promise<boolean>;
}

export function normalizeEmail(email: string | null | undefined): string {
  return (email ?? "").trim().toLowerCase();
}

export function buildInitialUserProfile(
  user: AuthUserIdentity,
  nowIso: string = new Date().toISOString(),
  overrides: { role?: UserRole; status?: UserStatus } = {}
): UserProfile {
  return {
    uid: user.uid,
    email: normalizeEmail(user.email),
    displayName: user.displayName ?? user.email ?? "Usuario",
    role: overrides.role ?? "user",
    status: overrides.status ?? "pending",
    createdAt: nowIso,
    updatedAt: nowIso
  };
}

export function createFirestoreUserProfileRepository(db: Firestore): UserProfileRepository {
  return {
    async getByUid(uid: string): Promise<UserProfile | null> {
      const snap = await getDoc(doc(db, "users", uid));
      if (!snap.exists()) {
        return null;
      }
      return snap.data() as UserProfile;
    },
    async createInitial(profile: UserProfile): Promise<void> {
      await setDoc(doc(db, "users", profile.uid), profile);
    },
    async updateProfile(profile: UserProfile): Promise<void> {
      await setDoc(doc(db, "users", profile.uid), profile, { merge: true });
    },
    async isEmailWhitelisted(email: string): Promise<boolean> {
      if (!email) return false;
      const snap = await getDoc(doc(db, "whitelist", email));
      return snap.exists();
    }
  };
}

export class AuthService {
  private readonly auth: Auth;
  private readonly profiles: UserProfileRepository;

  constructor(auth: Auth, profiles: UserProfileRepository) {
    this.auth = auth;
    this.profiles = profiles;
  }

  async signInWithGoogle(): Promise<User> {
    const provider = new GoogleAuthProvider();
    const credential = await signInWithPopup(this.auth, provider);
    return credential.user;
  }

  async signInWithEmail(email: string, password: string): Promise<User> {
    const credential = await signInWithEmailAndPassword(this.auth, normalizeEmail(email), password);
    return credential.user;
  }

  async signUpWithEmail(email: string, password: string): Promise<User> {
    const credential = await createUserWithEmailAndPassword(
      this.auth,
      normalizeEmail(email),
      password
    );
    return credential.user;
  }

  async sendPasswordReset(email: string): Promise<void> {
    const normalized = normalizeEmail(email);
    if (!normalized || !normalized.includes("@")) {
      throw new Error("Introduce tu correo electrónico para recibir el enlace de recuperación.");
    }
    await sendPasswordResetEmail(this.auth, normalized);
  }

  async setOrUpdatePassword(newPassword: string): Promise<"linked" | "updated"> {
    if (!newPassword || newPassword.length < 6) {
      throw new Error("La contraseña debe tener al menos 6 caracteres.");
    }
    const currentUser = this.auth.currentUser;
    if (!currentUser || !currentUser.email) {
      throw new Error("Debes tener una sesión activa para definir o cambiar tu contraseña.");
    }

    const hasPasswordProvider = currentUser.providerData.some(
      (provider) => provider.providerId === "password"
    );

    if (hasPasswordProvider) {
      await updatePassword(currentUser, newPassword);
      return "updated";
    }

    const credential = EmailAuthProvider.credential(currentUser.email, newPassword);
    await linkWithCredential(currentUser, credential);
    return "linked";
  }

  async signOut(): Promise<void> {
    await firebaseSignOut(this.auth);
  }

  async ensureUserProfile(user: AuthUserIdentity): Promise<UserProfile> {
    const email = normalizeEmail(user.email);
    const isBootstrapAdmin = email === BOOTSTRAP_ADMIN_EMAIL;
    const isWhitelisted =
      !isBootstrapAdmin && email && this.profiles.isEmailWhitelisted
        ? await this.profiles.isEmailWhitelisted(email)
        : false;

    const existing = await this.profiles.getByUid(user.uid);
    const nowIso = new Date().toISOString();

    if (existing) {
      if (isBootstrapAdmin && (existing.role !== "admin" || existing.status !== "approved")) {
        const promoted: UserProfile = {
          ...existing,
          email: email || existing.email,
          role: "admin",
          status: "approved",
          updatedAt: nowIso
        };
        if (this.profiles.updateProfile) {
          await this.profiles.updateProfile(promoted);
        }
        return promoted;
      }

      if (isWhitelisted && existing.status === "pending") {
        const approved: UserProfile = {
          ...existing,
          status: "approved",
          updatedAt: nowIso
        };
        if (this.profiles.updateProfile) {
          await this.profiles.updateProfile(approved);
        }
        return approved;
      }

      return existing;
    }

    const initial = buildInitialUserProfile(user, nowIso, {
      role: isBootstrapAdmin ? "admin" : "user",
      status: isBootstrapAdmin || isWhitelisted ? "approved" : "pending"
    });
    await this.profiles.createInitial(initial);
    return initial;
  }
}
