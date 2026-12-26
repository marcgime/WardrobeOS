import { useEffect, useMemo, useState, type FormEvent } from "react";
import { UserPlus, Trash2, Check, Ban, KeyRound, Mail, Sparkles } from "lucide-react";
import { getFirebaseAuth, getFirebaseDb } from "@/core/firebase/firebaseApp";
import { WorkerApiClient } from "@/core/api/workerClient";
import type { TrendsCache, UserProfile, UserStatus } from "@/core/types/domain";
import {
  AdminUsersService,
  createFirestoreAdminUsersAdapter,
  type WhitelistEntry
} from "../services/adminUsersService";
import {
  AdminTrendsService,
  createFirestoreAdminTrendsAdapter
} from "../services/adminTrendsService";

interface AdminPageProps {
  profile: UserProfile;
  onSetPassword?: (newPassword: string) => Promise<"linked" | "updated">;
  onSendUserPasswordReset?: (email: string) => Promise<void>;
}

export function AdminPage({
  profile,
  onSetPassword,
  onSendUserPasswordReset
}: AdminPageProps) {
  const [whitelist, setWhitelist] = useState<WhitelistEntry[]>([]);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [statusFilter, setStatusFilter] = useState<UserStatus | "all">("all");
  const [newEmail, setNewEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordMessage, setPasswordMessage] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [savingPassword, setSavingPassword] = useState(false);
  const [actionNotice, setActionNotice] = useState<string | null>(null);
  const [busyUid, setBusyUid] = useState<string | null>(null);
  const [seasonLabel, setSeasonLabel] = useState("Invierno 2026-2027");
  const [trendsText, setTrendsText] = useState("");
  const [trendsUpdatedAt, setTrendsUpdatedAt] = useState<string | null>(null);
  const [savingTrends, setSavingTrends] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const workerClient = useMemo(
    () =>
      new WorkerApiClient({
        baseUrl: import.meta.env.VITE_WORKER_URL ?? "",
        getIdToken: async () => {
          const user = getFirebaseAuth().currentUser;
          return user ? user.getIdToken() : null;
        }
      }),
    []
  );

  const service = useMemo(
    () =>
      new AdminUsersService(
        createFirestoreAdminUsersAdapter(getFirebaseDb(), {
          deleteUserCascade: async (uid) => {
            const res = await workerClient.request(`/api/admin/users/${encodeURIComponent(uid)}`, {
              method: "DELETE"
            });
            if (!res.ok) {
              throw new Error(res.error.message);
            }
          },
          sendPasswordReset: onSendUserPasswordReset
        })
      ),
    [workerClient, onSendUserPasswordReset]
  );

  const trendsService = useMemo(
    () =>
      new AdminTrendsService(
        createFirestoreAdminTrendsAdapter(getFirebaseDb(), async (label) => {
          const res = await workerClient.request<TrendsCache>("/api/admin/refresh-trends", {
            method: "POST",
            body: { mode: "auto", seasonLabel: label },
            timeoutMs: 30_000
          });
          if (!res.ok) {
            throw new Error(res.error.message);
          }
          return res.value;
        })
      ),
    [workerClient]
  );

  useEffect(() => {
    let active = true;
    setLoading(true);
    void Promise.all([
      service.listWhitelistEmails(profile),
      service.listUsers(profile, "all"),
      trendsService.getCurrentTrends()
    ])
      .then(([wl, us, currentTrends]) => {
        if (active) {
          setWhitelist(wl);
          setUsers(us);
          if (currentTrends) {
            setSeasonLabel(currentTrends.seasonLabel);
            setTrendsText(currentTrends.summaryPrompt);
            setTrendsUpdatedAt(currentTrends.updatedAt);
          }
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "No se pudo cargar el panel de admin.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile, service, trendsService]);

  const handleRefreshTrends = async (mode: "manual" | "auto") => {
    setError(null);
    setActionNotice(null);
    setSavingTrends(true);
    try {
      const updated = await trendsService.refreshTrends(profile, {
        mode,
        seasonLabel,
        summaryPrompt: trendsText
      });
      setSeasonLabel(updated.seasonLabel);
      setTrendsText(updated.summaryPrompt);
      setTrendsUpdatedAt(updated.updatedAt);
      setActionNotice(
        mode === "auto"
          ? "Caché de tendencias regenerado con IA y guardado en Firestore."
          : "Caché de tendencias actualizado manualmente."
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el caché de tendencias.");
    } finally {
      setSavingTrends(false);
    }
  };

  const handleAddWhitelist = async (e: FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim()) return;
    setError(null);
    try {
      const entry = await service.addWhitelistEmail(profile, newEmail);
      setWhitelist((prev) => [...prev.filter((item) => item.email !== entry.email), entry]);
      setNewEmail("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al añadir el correo.");
    }
  };

  const handleRemoveWhitelist = async (email: string) => {
    setError(null);
    try {
      await service.removeWhitelistEmail(profile, email);
      setWhitelist((prev) => prev.filter((item) => item.email !== email));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al eliminar el correo.");
    }
  };

  const handleUserStatus = async (uid: string, status: "approved" | "rejected") => {
    setError(null);
    setActionNotice(null);
    try {
      await service.setUserStatus(profile, uid, status);
      setUsers((prev) => prev.map((u) => (u.uid === uid ? { ...u, status } : u)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al actualizar el usuario.");
    }
  };

  const handleSendResetToUser = async (target: UserProfile) => {
    setError(null);
    setActionNotice(null);
    setBusyUid(target.uid);
    try {
      await service.sendUserPasswordReset(profile, target.email);
      setActionNotice(`Enlace de restablecimiento enviado a ${target.email}.`);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo enviar el correo de restablecimiento al usuario."
      );
    } finally {
      setBusyUid(null);
    }
  };

  const handleDeleteUser = async (target: UserProfile) => {
    const confirmed = window.confirm(
      `¿Eliminar por completo a ${target.email}? Se borrará de Firebase Authentication, Firestore y todas sus fotos en Cloudflare R2. Esta acción es irreversible.`
    );
    if (!confirmed) return;

    setError(null);
    setActionNotice(null);
    setBusyUid(target.uid);
    try {
      await service.deleteUserCompletely(profile, target.uid);
      setUsers((prev) => prev.filter((u) => u.uid !== target.uid));
      setWhitelist((prev) => prev.filter((w) => w.email !== target.email.trim().toLowerCase()));
      setActionNotice(`Usuario ${target.email} eliminado por completo.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al eliminar el usuario.");
    } finally {
      setBusyUid(null);
    }
  };

  const handleSetPasswordSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!onSetPassword) return;
    setPasswordError(null);
    setPasswordMessage(null);

    if (password.length < 6) {
      setPasswordError("La contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (password !== confirmPassword) {
      setPasswordError("Las contraseñas no coinciden.");
      return;
    }

    setSavingPassword(true);
    try {
      const outcome = await onSetPassword(password);
      setPassword("");
      setConfirmPassword("");
      setPasswordMessage(
        outcome === "linked"
          ? `Contraseña vinculada a ${profile.email}. Ya puedes entrar con Google o con email y contraseña.`
          : "Contraseña actualizada correctamente."
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "No se pudo guardar la contraseña.";
      setPasswordError(
        msg.includes("requires-recent-login")
          ? "Por seguridad de Firebase, cierra sesión y vuelve a entrar con Google antes de cambiar tu contraseña."
          : msg
      );
    } finally {
      setSavingPassword(false);
    }
  };

  const visibleUsers =
    statusFilter === "all" ? users : users.filter((u) => u.status === statusFilter);

  return (
    <section className="space-y-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Administración</h1>
        <p className="text-sm text-ink-secondary">
          Gestiona la lista blanca de correos autorizados y aprueba o revoca usuarios registrados.
        </p>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-status-error bg-surface-base px-3 py-2 text-xs text-status-error"
        >
          {error}
        </div>
      ) : null}

      {actionNotice ? (
        <div
          role="status"
          className="rounded-md border border-status-success bg-surface-base px-3 py-2 text-xs text-status-success"
        >
          {actionNotice}
        </div>
      ) : null}

      {/* Bloque 1: Lista blanca de emails */}
      <div className="rounded-lg border border-border-subtle bg-surface-elevated p-5 space-y-4">
        <div className="space-y-1">
          <h2 className="text-base font-semibold text-ink-primary">Lista blanca de emails</h2>
          <p className="text-xs text-ink-secondary">
            Cualquier correo añadido aquí entrará directamente como aprobado al iniciar sesión con
            Google o con email y contraseña.
          </p>
        </div>

        <form onSubmit={(e) => void handleAddWhitelist(e)} className="flex flex-wrap gap-2">
          <input
            type="email"
            required
            aria-label="Correo a autorizar"
            placeholder="invitado@gmail.com"
            value={newEmail}
            onChange={(e) => setNewEmail(e.target.value)}
            className="flex-1 min-w-[220px] rounded-md border border-border-subtle bg-surface-canvas px-3 py-2 text-sm text-ink-primary placeholder:text-ink-disabled"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-onAccent hover:bg-accent-hover transition-colors"
          >
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Autorizar email</span>
          </button>
        </form>

        {loading ? (
          <p className="text-xs text-ink-secondary">Cargando lista blanca…</p>
        ) : whitelist.length === 0 ? (
          <p className="text-xs text-ink-secondary">
            Aún no hay correos invitados en la lista blanca (solo tú como administrador).
          </p>
        ) : (
          <ul className="divide-y divide-border-subtle border-t border-border-subtle">
            {whitelist.map((entry) => (
              <li key={entry.email} className="flex items-center justify-between py-2.5 text-sm">
                <span className="text-ink-primary">{entry.email}</span>
                <button
                  type="button"
                  aria-label={`Quitar ${entry.email} de la lista blanca`}
                  onClick={() => void handleRemoveWhitelist(entry.email)}
                  className="p-1 text-ink-disabled hover:text-status-error transition-colors"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Bloque 2: Usuarios registrados */}
      <div className="rounded-lg border border-border-subtle bg-surface-elevated p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-ink-primary">Usuarios registrados</h2>
          <div className="flex gap-1.5">
            {(["all", "pending", "approved", "rejected"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={[
                  "rounded-full px-3 py-1 text-xs border transition-colors",
                  statusFilter === status
                    ? "bg-accent text-accent-onAccent border-accent"
                    : "bg-surface-canvas text-ink-secondary border-border-subtle"
                ].join(" ")}
              >
                {status === "all" ? "Todos" : status}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <p className="text-xs text-ink-secondary">Cargando usuarios…</p>
        ) : visibleUsers.length === 0 ? (
          <p className="text-xs text-ink-secondary">No hay usuarios en este filtro.</p>
        ) : (
          <ul className="divide-y divide-border-subtle border-t border-border-subtle">
            {visibleUsers.map((u) => (
              <li key={u.uid} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="text-sm font-medium text-ink-primary truncate">
                    {u.displayName}{" "}
                    <span className="text-xs font-normal text-ink-secondary">({u.role})</span>
                  </p>
                  <p className="text-xs text-ink-secondary truncate">
                    {u.email} · estado: <strong>{u.status}</strong>
                  </p>
                </div>

                {u.uid !== profile.uid ? (
                  <div className="flex flex-wrap items-center gap-2">
                    {u.status !== "approved" ? (
                      <button
                        type="button"
                        disabled={busyUid === u.uid}
                        onClick={() => void handleUserStatus(u.uid, "approved")}
                        className="inline-flex items-center gap-1 rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-accent-onAccent hover:bg-accent-hover disabled:opacity-50"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Aprobar</span>
                      </button>
                    ) : null}
                    {u.status !== "rejected" ? (
                      <button
                        type="button"
                        disabled={busyUid === u.uid}
                        onClick={() => void handleUserStatus(u.uid, "rejected")}
                        className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-2.5 py-1.5 text-xs text-status-warning hover:bg-surface-inset disabled:opacity-50"
                      >
                        <Ban className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Revocar</span>
                      </button>
                    ) : null}
                    {onSendUserPasswordReset && u.email ? (
                      <button
                        type="button"
                        disabled={busyUid === u.uid}
                        onClick={() => void handleSendResetToUser(u)}
                        className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-2.5 py-1.5 text-xs text-ink-secondary hover:bg-surface-inset disabled:opacity-50"
                      >
                        <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Restablecer clave</span>
                      </button>
                    ) : null}
                    <button
                      type="button"
                      disabled={busyUid === u.uid}
                      onClick={() => void handleDeleteUser(u)}
                      className="inline-flex items-center gap-1 rounded-md border border-border-subtle px-2.5 py-1.5 text-xs text-status-error hover:bg-surface-inset disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Eliminar</span>
                    </button>
                  </div>
                ) : (
                  <span className="text-xs text-ink-disabled">Tu cuenta</span>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Bloque 3: Caché global de tendencias */}
      <div className="rounded-lg border border-border-subtle bg-surface-elevated p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-ink-primary">
              Caché global de tendencias
            </h2>
            <p className="text-xs text-ink-secondary">
              Se inyecta en DeepSeek cuando un usuario elige el modo «Tendencias» (máx. 400
              palabras).
            </p>
          </div>
          {trendsUpdatedAt ? (
            <span className="text-xs text-ink-disabled">
              Actualizado: {new Date(trendsUpdatedAt).toLocaleDateString("es-ES")}
            </span>
          ) : null}
        </div>

        <div className="space-y-3">
          <div className="space-y-1">
            <label htmlFor="trends-season" className="block text-xs text-ink-secondary">
              Temporada
            </label>
            <input
              id="trends-season"
              type="text"
              value={seasonLabel}
              onChange={(e) => setSeasonLabel(e.target.value)}
              className="w-full sm:w-72 rounded-md border border-border-subtle bg-surface-canvas px-3 py-2 text-sm text-ink-primary"
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="trends-summary" className="block text-xs text-ink-secondary">
              Resumen de tendencias ({trendsText.trim().split(/\s+/).filter(Boolean).length} / 400
              palabras)
            </label>
            <textarea
              id="trends-summary"
              rows={4}
              value={trendsText}
              onChange={(e) => setTrendsText(e.target.value)}
              placeholder="Siluetas, paletas cromáticas, capas y calzado tendencia…"
              className="w-full rounded-md border border-border-subtle bg-surface-canvas px-3 py-2 text-sm text-ink-primary placeholder:text-ink-disabled"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={savingTrends}
              onClick={() => void handleRefreshTrends("manual")}
              className="rounded-md border border-border-strong bg-surface-canvas px-4 py-2 text-xs font-medium text-ink-primary hover:bg-surface-inset disabled:opacity-50"
            >
              Guardar texto manual
            </button>
            <button
              type="button"
              disabled={savingTrends}
              onClick={() => void handleRefreshTrends("auto")}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-xs font-medium text-accent-onAccent hover:bg-accent-hover disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{savingTrends ? "Actualizando…" : "Refrescar con IA"}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Bloque 4: Contraseña de la cuenta del administrador */}
      {onSetPassword ? (
        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-5 space-y-4">
          <div className="space-y-1">
            <h2 className="text-base font-semibold text-ink-primary">
              Seguridad de mi cuenta ({profile.email})
            </h2>
            <p className="text-xs text-ink-secondary">
              Define o cambia una contraseña propia para entrar también con email y contraseña además
              de Google.
            </p>
          </div>

          {passwordError ? (
            <div
              role="alert"
              className="rounded-md border border-status-error bg-surface-base px-3 py-2 text-xs text-status-error"
            >
              {passwordError}
            </div>
          ) : null}

          {passwordMessage ? (
            <div
              role="status"
              className="rounded-md border border-status-success bg-surface-base px-3 py-2 text-xs text-status-success"
            >
              {passwordMessage}
            </div>
          ) : null}

          <form
            onSubmit={(e) => void handleSetPasswordSubmit(e)}
            className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end"
          >
            <div className="space-y-1">
              <label htmlFor="admin-new-pass" className="block text-xs text-ink-secondary">
                Nueva contraseña
              </label>
              <input
                id="admin-new-pass"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Mínimo 6 caracteres"
                className="w-full rounded-md border border-border-subtle bg-surface-canvas px-3 py-2 text-sm text-ink-primary placeholder:text-ink-disabled"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="admin-confirm-pass" className="block text-xs text-ink-secondary">
                Confirmar contraseña
              </label>
              <input
                id="admin-confirm-pass"
                type="password"
                required
                minLength={6}
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                placeholder="Repite la contraseña"
                className="w-full rounded-md border border-border-subtle bg-surface-canvas px-3 py-2 text-sm text-ink-primary placeholder:text-ink-disabled"
              />
            </div>

            <button
              type="submit"
              disabled={savingPassword}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-onAccent hover:bg-accent-hover disabled:opacity-50 transition-colors"
            >
              <KeyRound className="h-4 w-4" aria-hidden="true" />
              <span>{savingPassword ? "Guardando…" : "Guardar contraseña"}</span>
            </button>
          </form>
        </div>
      ) : null}
    </section>
  );
}
