import { useEffect, useMemo, useRef, useState } from "react";
import { Check, X } from "lucide-react";
import { getFirebaseAuth, getFirebaseDb } from "@/core/firebase/firebaseApp";
import { WorkerApiClient } from "@/core/api/workerClient";
import type {
  ItemCategory,
  ItemLayer,
  ItemSeason,
  UserProfile,
  WardrobeItem
} from "@/core/types/domain";
import {
  ReviewDraftActions,
  createFirestoreReviewAdapter,
  type DraftEdits
} from "../services/reviewService";
import { DraftThumbnail } from "../components/DraftThumbnail";

interface ReviewPageProps {
  profile: UserProfile;
}

const CATEGORIES: ReadonlyArray<ItemCategory> = [
  "outerwear",
  "top",
  "bottom",
  "full_body",
  "footwear",
  "accessory"
];

const LAYERS: ReadonlyArray<ItemLayer> = ["base", "mid", "outer", "bottom", "feet", "accessory"];
const SEASONS: ReadonlyArray<ItemSeason> = ["spring", "summer", "autumn", "winter"];

export function ReviewPage({ profile }: ReviewPageProps) {
  const [drafts, setDrafts] = useState<WardrobeItem[]>([]);
  const [editsById, setEditsById] = useState<Record<string, DraftEdits>>({});
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const touchStartX = useRef<number | null>(null);

  const workerClient = useMemo(
    () =>
      new WorkerApiClient({
        baseUrl: import.meta.env.VITE_WORKER_URL ?? "http://localhost:8787",
        getIdToken: async () => {
          const user = getFirebaseAuth().currentUser;
          return user ? user.getIdToken() : null;
        }
      }),
    []
  );

  const reviewActions = useMemo(() => {
    const db = getFirebaseDb();
    return new ReviewDraftActions(
      createFirestoreReviewAdapter(db, async (itemId) => {
        const res = await workerClient.request(`/api/r2/object/${itemId}`, { method: "DELETE" });
        if (!res.ok) {
          throw new Error(res.error.message);
        }
      })
    );
  }, [workerClient]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    void reviewActions
      .listDraftItems(profile.uid)
      .then((list) => {
        if (active) {
          setDrafts(list);
          setError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err instanceof Error ? err.message : "No se pudieron cargar los borradores.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [profile.uid, reviewActions]);

  const getDraftValue = (item: WardrobeItem): WardrobeItem => ({
    ...item,
    ...(editsById[item.itemId] ?? {})
  });

  const patchDraft = (itemId: string, patch: DraftEdits) => {
    setEditsById((prev) => ({
      ...prev,
      [itemId]: { ...(prev[itemId] ?? {}), ...patch }
    }));
  };

  const handleApprove = async (item: WardrobeItem) => {
    setBusyId(item.itemId);
    setError(null);
    try {
      await reviewActions.approveDraft(item.itemId, editsById[item.itemId] ?? {});
      setDrafts((prev) => prev.filter((d) => d.itemId !== item.itemId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al aprobar la prenda.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDiscard = async (item: WardrobeItem) => {
    setBusyId(item.itemId);
    setError(null);
    try {
      await reviewActions.discardDraft(item.itemId);
      setDrafts((prev) => prev.filter((d) => d.itemId !== item.itemId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al descartar la prenda.");
    } finally {
      setBusyId(null);
    }
  };

  const activeCard = drafts[0] ? getDraftValue(drafts[0]) : null;

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">
          Revisión rápida
        </h1>
        <p className="text-sm text-ink-secondary">
          {drafts.length} prendas pendientes de confirmar antes de pasar a tu armario activo.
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

      {loading ? (
        <p className="text-sm text-ink-secondary">Cargando borradores…</p>
      ) : drafts.length === 0 ? (
        <div className="rounded-lg border border-border-subtle bg-surface-base p-8 text-center text-sm text-ink-secondary">
          No tienes prendas pendientes de revisión.
        </div>
      ) : (
        <>
          {/* Móvil: cola tipo cartas deslizables (Tinder) */}
          {activeCard ? (
            <div
              className="lg:hidden max-w-sm mx-auto rounded-lg border border-border-subtle bg-surface-elevated p-4 shadow-low space-y-4"
              onTouchStart={(e) => {
                touchStartX.current = e.touches[0]?.clientX ?? null;
              }}
              onTouchEnd={(e) => {
                const startX = touchStartX.current;
                const endX = e.changedTouches[0]?.clientX ?? null;
                touchStartX.current = null;
                if (startX === null || endX === null || busyId) return;
                const delta = endX - startX;
                if (delta > 80) {
                  void handleApprove(activeCard);
                } else if (delta < -80) {
                  void handleDiscard(activeCard);
                }
              }}
            >
              <DraftThumbnail
                imagePath={activeCard.imageUrl}
                alt={activeCard.subcategory || activeCard.category}
                client={workerClient}
                className="w-full"
              />

              <div className="grid grid-cols-2 gap-2">
                <select
                  aria-label="Categoría"
                  value={activeCard.category}
                  onChange={(e) =>
                    patchDraft(activeCard.itemId, { category: e.target.value as ItemCategory })
                  }
                  className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Capa"
                  value={activeCard.layer}
                  onChange={(e) =>
                    patchDraft(activeCard.itemId, { layer: e.target.value as ItemLayer })
                  }
                  className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
                >
                  {LAYERS.map((l) => (
                    <option key={l} value={l}>
                      {l}
                    </option>
                  ))}
                </select>

                <input
                  type="text"
                  aria-label="Subcategoría"
                  placeholder="Subcategoría (ej. camisa)"
                  value={activeCard.subcategory}
                  onChange={(e) => patchDraft(activeCard.itemId, { subcategory: e.target.value })}
                  className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
                />

                <input
                  type="text"
                  aria-label="Color principal"
                  placeholder="Color principal"
                  value={activeCard.primaryColor}
                  onChange={(e) => patchDraft(activeCard.itemId, { primaryColor: e.target.value })}
                  className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {SEASONS.map((season) => {
                  const selected = activeCard.seasons.includes(season);
                  return (
                    <button
                      key={season}
                      type="button"
                      onClick={() => {
                        const next = selected
                          ? activeCard.seasons.filter((s) => s !== season)
                          : [...activeCard.seasons, season];
                        patchDraft(activeCard.itemId, { seasons: next });
                      }}
                      className={[
                        "rounded-full px-2.5 py-1 text-xs border transition-colors",
                        selected
                          ? "bg-accent text-accent-onAccent border-accent"
                          : "bg-surface-canvas text-ink-secondary border-border-subtle"
                      ].join(" ")}
                    >
                      {season}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  disabled={busyId === activeCard.itemId}
                  onClick={() => void handleDiscard(activeCard)}
                  className="flex items-center justify-center gap-2 rounded-md border border-border-strong bg-surface-canvas px-3 py-2.5 text-sm font-medium text-status-error hover:bg-surface-inset disabled:opacity-50"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                  <span>Descartar</span>
                </button>
                <button
                  type="button"
                  disabled={busyId === activeCard.itemId}
                  onClick={() => void handleApprove(activeCard)}
                  className="flex items-center justify-center gap-2 rounded-md bg-accent px-3 py-2.5 text-sm font-medium text-accent-onAccent hover:bg-accent-hover disabled:opacity-50"
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>Guardar y aprobar</span>
                </button>
              </div>
            </div>
          ) : null}

          {/* Escritorio: tabla editable por lotes */}
          <div className="hidden lg:block overflow-x-auto rounded-lg border border-border-subtle bg-surface-elevated">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-border-subtle bg-surface-base text-ink-secondary">
                <tr>
                  <th className="p-3">Prenda</th>
                  <th className="p-3">Categoría</th>
                  <th className="p-3">Subcategoría</th>
                  <th className="p-3">Capa</th>
                  <th className="p-3">Color</th>
                  <th className="p-3">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {drafts.map((raw) => {
                  const item = getDraftValue(raw);
                  const isBusy = busyId === item.itemId;
                  return (
                    <tr key={item.itemId}>
                      <td className="p-3 w-20">
                        <DraftThumbnail
                          imagePath={item.imageUrl}
                          alt={item.subcategory || item.category}
                          client={workerClient}
                          className="w-14"
                        />
                      </td>
                      <td className="p-3">
                        <select
                          aria-label={`Categoría ${item.itemId}`}
                          value={item.category}
                          onChange={(e) =>
                            patchDraft(item.itemId, { category: e.target.value as ItemCategory })
                          }
                          className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1 text-xs"
                        >
                          {CATEGORIES.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          aria-label={`Subcategoría ${item.itemId}`}
                          value={item.subcategory}
                          onChange={(e) => patchDraft(item.itemId, { subcategory: e.target.value })}
                          className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1 text-xs w-36"
                        />
                      </td>
                      <td className="p-3">
                        <select
                          aria-label={`Capa ${item.itemId}`}
                          value={item.layer}
                          onChange={(e) =>
                            patchDraft(item.itemId, { layer: e.target.value as ItemLayer })
                          }
                          className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1 text-xs"
                        >
                          {LAYERS.map((l) => (
                            <option key={l} value={l}>
                              {l}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="p-3">
                        <input
                          type="text"
                          aria-label={`Color ${item.itemId}`}
                          value={item.primaryColor}
                          onChange={(e) =>
                            patchDraft(item.itemId, { primaryColor: e.target.value })
                          }
                          className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1 text-xs w-28"
                        />
                      </td>
                      <td className="p-3">
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleApprove(item)}
                            className="rounded-md bg-accent px-2.5 py-1.5 text-xs font-medium text-accent-onAccent hover:bg-accent-hover disabled:opacity-50"
                          >
                            Aprobar
                          </button>
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDiscard(item)}
                            className="rounded-md border border-border-subtle px-2.5 py-1.5 text-xs text-status-error hover:bg-surface-inset disabled:opacity-50"
                          >
                            Descartar
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </>
      )}
    </section>
  );
}
