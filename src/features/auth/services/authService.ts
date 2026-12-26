// @sdd CT-02
// @sdd BR-AUTH-01
import {
  GoogleAuthProvider,
  signInWithPopup,
  signOut as firebaseSignOut,
  type Auth,
  type User
} from "firebase/auth";
import { doc, getDoc, setDoc, type Firestore } from "firebase/firestore";
import type { UserProfile } from "@/core/types/domain";

export interface AuthUserIdentity {
  uid: string;
  email: string | null;
  displayName: string | null;
}

export interface UserProfileRepository {
  getByUid(uid: string): Promise<UserProfile | null>;
  createInitial(profile: UserProfile): Promise<void>;
}

export function buildInitialUserProfile(
  user: AuthUserIdentity,
  nowIso: string = new Date().toISOString()
): UserProfile {
  return {
    uid: user.uid,
    email: user.email ?? "",
    displayName: user.displayName ?? user.email ?? "Usuario",
    role: "user",
    status: "pending",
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

  async signOut(): Promise<void> {
    await firebaseSignOut(this.auth);
  }

  async ensureUserProfile(user: AuthUserIdentity): Promise<UserProfile> {
    const existing = await this.profiles.getByUid(user.uid);
    if (existing) {
      return existing;
    }
    const initial = buildInitialUserProfile(user);
    await this.profiles.createInitial(initial);
    return initial;
  }
}
