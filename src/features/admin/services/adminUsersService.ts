import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  setDoc,
  updateDoc,
  type Firestore
} from "firebase/firestore";
import type { UserProfile, UserStatus } from "@/core/types/domain";

export interface WhitelistEntry {
  email: string;
  addedBy: string;
  createdAt: string;
}

export interface AdminUsersAdapter {
  listUsers(): Promise<UserProfile[]>;
  updateUserStatus(uid: string, status: "approved" | "rejected", updatedAt: string): Promise<void>;
  listWhitelist(): Promise<WhitelistEntry[]>;
  putWhitelist(entry: WhitelistEntry): Promise<void>;
  deleteWhitelist(email: string): Promise<void>;
  deleteUserCascade?(uid: string): Promise<void>;
  sendPasswordReset?(email: string): Promise<void>;
}

export function normalizeWhitelistEmail(email: string): string {
  return email.trim().toLowerCase();
}

export function createFirestoreAdminUsersAdapter(
  db: Firestore,
  extras: {
    deleteUserCascade?: (uid: string) => Promise<void>;
    sendPasswordReset?: (email: string) => Promise<void>;
  } = {}
): AdminUsersAdapter {
  return {
    async listUsers(): Promise<UserProfile[]> {
      const snap = await getDocs(collection(db, "users"));
      return snap.docs.map((d) => d.data() as UserProfile);
    },
    async updateUserStatus(uid, status, updatedAt): Promise<void> {
      await updateDoc(doc(db, "users", uid), { status, updatedAt });
    },
    async listWhitelist(): Promise<WhitelistEntry[]> {
      const snap = await getDocs(collection(db, "whitelist"));
      return snap.docs.map((d) => d.data() as WhitelistEntry);
    },
    async putWhitelist(entry): Promise<void> {
      await setDoc(doc(db, "whitelist", entry.email), entry);
    },
    async deleteWhitelist(email): Promise<void> {
      await deleteDoc(doc(db, "whitelist", email));
    },
    deleteUserCascade: extras.deleteUserCascade,
    sendPasswordReset: extras.sendPasswordReset
  };
}

// @sdd CT-01
export class AdminUsersService {
  private readonly adapter: AdminUsersAdapter;

  constructor(adapter: AdminUsersAdapter) {
    this.adapter = adapter;
  }

  // @sdd BR-ADMIN-01
  private assertAdmin(actor: UserProfile): void {
    if (actor.role !== "admin" || actor.status !== "approved") {
      throw new Error("Operación restringida exclusivamente a administradores aprobados.");
    }
  }

  async listUsers(actor: UserProfile, statusFilter?: UserStatus | "all"): Promise<UserProfile[]> {
    this.assertAdmin(actor);
    const all = await this.adapter.listUsers();
    if (!statusFilter || statusFilter === "all") {
      return all;
    }
    return all.filter((u) => u.status === statusFilter);
  }

  // @sdd BR-ADMIN-03
  async setUserStatus(
    actor: UserProfile,
    targetUid: string,
    status: "approved" | "rejected"
  ): Promise<void> {
    this.assertAdmin(actor);
    if (actor.uid === targetUid) {
      throw new Error("El administrador no puede revocar o modificar su propio acceso.");
    }
    await this.adapter.updateUserStatus(targetUid, status, new Date().toISOString());
  }

  async listWhitelistEmails(actor: UserProfile): Promise<WhitelistEntry[]> {
    this.assertAdmin(actor);
    return this.adapter.listWhitelist();
  }

  async addWhitelistEmail(actor: UserProfile, rawEmail: string): Promise<WhitelistEntry> {
    this.assertAdmin(actor);
    const email = normalizeWhitelistEmail(rawEmail);
    if (!email || !email.includes("@")) {
      throw new Error("Introduce una dirección de correo electrónico válida.");
    }
    const entry: WhitelistEntry = {
      email,
      addedBy: actor.uid,
      createdAt: new Date().toISOString()
    };
    await this.adapter.putWhitelist(entry);
    return entry;
  }

  async removeWhitelistEmail(actor: UserProfile, rawEmail: string): Promise<void> {
    this.assertAdmin(actor);
    const email = normalizeWhitelistEmail(rawEmail);
    if (email === normalizeWhitelistEmail(actor.email)) {
      throw new Error("No puedes eliminar tu propio correo de administrador.");
    }
    await this.adapter.deleteWhitelist(email);
  }

  async deleteUserCompletely(actor: UserProfile, targetUid: string): Promise<void> {
    this.assertAdmin(actor);
    if (actor.uid === targetUid) {
      throw new Error("El administrador no puede eliminar su propia cuenta.");
    }
    if (!this.adapter.deleteUserCascade) {
      throw new Error("El adaptador de borrado completo de usuarios no está configurado.");
    }
    await this.adapter.deleteUserCascade(targetUid);
  }

  async sendUserPasswordReset(actor: UserProfile, rawEmail: string): Promise<void> {
    this.assertAdmin(actor);
    const email = normalizeWhitelistEmail(rawEmail);
    if (!email || !email.includes("@")) {
      throw new Error("Correo electrónico no válido para restablecer contraseña.");
    }
    if (!this.adapter.sendPasswordReset) {
      throw new Error("El adaptador de restablecimiento de contraseña no está configurado.");
    }
    await this.adapter.sendPasswordReset(email);
  }
}
