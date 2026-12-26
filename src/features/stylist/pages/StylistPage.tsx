import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Sparkles, Loader2 } from "lucide-react";
import { getFirebaseAuth, getFirebaseDb } from "@/core/firebase/firebaseApp";
import { WorkerApiClient } from "@/core/api/workerClient";
import type { Outfit, UserProfile, WardrobeItem } from "@/core/types/domain";
import type { RawLookCandidate, SanitizedLookProposal } from "../engine/lookSanitizer";
import { createFirestoreStylistAdapter, StylistService } from "../services/stylistService";
import { FlatLayCollage, type EditableSingleSlotKey } from "../components/FlatLayCollage";

interface StylistPageProps {
  profile: UserProfile;
}

export function StylistPage({ profile }: StylistPageProps) {
  const [searchParams] = useSearchParams();
  const initialBaseId = searchParams.get("baseItemId") ?? "";

  const [tab, setTab] = useState<"generator" | "saved">("generator");
  const [activeItems, setActiveItems] = useState<WardrobeItem[]>([]);
  const [savedOutfits, setSavedOutfits] = useState<Outfit[]>([]);
  const [baseItemId, setBaseItemId] = useState<string>(initialBaseId);
  const [mode, setMode] = useState<"trends" | "free_combo">("free_combo");
  const [looks, setLooks] = useState<SanitizedLookProposal[]>([]);
  const [savedOutfitIdsByLook, setSavedOutfitIdsByLook] = useState<Record<number, string>>({});
  const [deletingOutfitIds, setDeletingOutfitIds] = useState<Set<string>>(new Set());
  const [loadingCatalog, setLoadingCatalog] = useState(true);
  const [generating, setGenerating] = useState(false);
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

  const stylistService = useMemo(() => {
    const db = getFirebaseDb();
    return new StylistService(
      createFirestoreStylistAdapter(db, async (payload) => {
        const res = await workerClient.request<{ looks: RawLookCandidate[] }>(
          "/api/ai/generate-looks",
          {
            method: "POST",
            body: payload,
            timeoutMs: 35_000
          }
        );
        if (!res.ok) {
          throw new Error(res.error.message);
        }
        return res.value.looks;
      })
    );
  }, [workerClient]);

  useEffect(() => {
    let mounted = true;
    setLoadingCatalog(true);
    void Promise.all([
      stylistService.listActiveItems(profile.uid),
      stylistService.listSavedOutfits(profile.uid)
    ])
      .then(([items, outfits]) => {
        if (!mounted) return;
        setActiveItems(items);
        setSavedOutfits(outfits);
        if (!baseItemId && items[0]) {
          setBaseItemId(items[0].itemId);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : "Error al cargar el armario.");
        }
      })
      .finally(() => {
        if (mounted) setLoadingCatalog(false);
      });
    return () => {
      mounted = false;
    };
  }, [profile.uid, stylistService, baseItemId]);

  const itemsById = useMemo(() => {
    const map = new Map<string, WardrobeItem>();
    for (const item of activeItems) {
      map.set(item.itemId, item);
    }
    return map;
  }, [activeItems]);

  const handleGenerate = async () => {
    if (!baseItemId) return;
    setError(null);
    setGenerating(true);
    setSavedOutfitIdsByLook({});
    try {
      const proposals = await stylistService.generateLooks(baseItemId, mode, activeItems);
      setLooks(proposals);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudieron generar looks.");
    } finally {
      setGenerating(false);
    }
  };

  const handleReplaceSlot = (
    lookIdx: number,
    slotKey: EditableSingleSlotKey,
    newItemId: string | null
  ) => {
    setLooks((prev) =>
      prev.map((look, idx) =>
        idx === lookIdx ? { ...look, slots: { ...look.slots, [slotKey]: newItemId } } : look
      )
    );
  };

  const handleSaveLook = async (lookIdx: number) => {
    const look = looks[lookIdx];
    if (!look) return;
    try {
      const created = await stylistService.saveOutfit({
        ownerId: profile.uid,
        baseItemId,
        mode,
        slots: look.slots,
        rationale: look.rationale,
        isFavorite: true
      });
      setSavedOutfits((prev) => [created, ...prev]);
      setSavedOutfitIdsByLook((prev) => ({ ...prev, [lookIdx]: created.outfitId }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo guardar el look.");
    }
  };

  // @sdd BR-STYLIST-05
  const handleDeleteSavedOutfit = async (outfitId: string) => {
    setError(null);
    setDeletingOutfitIds((prev) => new Set(prev).add(outfitId));
    try {
      await stylistService.deleteOutfit(outfitId);
      setSavedOutfits((prev) => prev.filter((outfit) => outfit.outfitId !== outfitId));
      setSavedOutfitIdsByLook((prev) => {
        const next: Record<number, string> = {};
        for (const [idx, id] of Object.entries(prev)) {
          if (id !== outfitId) {
            next[Number(idx)] = id;
          }
        }
        return next;
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el look guardado.");
    } finally {
      setDeletingOutfitIds((prev) => {
        const next = new Set(prev);
        next.delete(outfitId);
        return next;
      });
    }
  };

  return (
    <section className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Estilista IA</h1>
          <p className="text-sm text-ink-secondary">
            Elige una prenda base y genera collages visuales con tu armario real.
          </p>
        </div>

        <div className="flex gap-1.5">
          <button
            type="button"
            onClick={() => setTab("generator")}
            className={[
              "rounded-full px-3 py-1.5 text-xs font-medium border",
              tab === "generator"
                ? "bg-accent text-accent-onAccent border-accent"
                : "bg-surface-canvas text-ink-secondary border-border-subtle"
            ].join(" ")}
          >
            Generar looks
          </button>
          <button
            type="button"
            onClick={() => setTab("saved")}
            className={[
              "rounded-full px-3 py-1.5 text-xs font-medium border",
              tab === "saved"
                ? "bg-accent text-accent-onAccent border-accent"
                : "bg-surface-canvas text-ink-secondary border-border-subtle"
            ].join(" ")}
          >
            Guardados ({savedOutfits.length})
          </button>
        </div>
      </header>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-status-error bg-surface-base px-3 py-2 text-xs text-status-error"
        >
          {error}
        </div>
      ) : null}

      {tab === "generator" ? (
        <>
          <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-end">
            <div className="space-y-1">
              <label htmlFor="stylist-base-item" className="block text-xs text-ink-secondary">
                Prenda base
              </label>
              <select
                id="stylist-base-item"
                disabled={loadingCatalog || activeItems.length === 0}
                value={baseItemId}
                onChange={(e) => setBaseItemId(e.target.value)}
                className="w-full rounded-md border border-border-subtle bg-surface-canvas px-3 py-2 text-sm text-ink-primary"
              >
                {activeItems.length === 0 ? (
                  <option value="">Sin prendas activas todavía</option>
                ) : (
                  activeItems.map((item) => (
                    <option key={item.itemId} value={item.itemId}>
                      {item.subcategory || item.category} — {item.primaryColor || "sin color"}
                    </option>
                  ))
                )}
              </select>
            </div>

            <div className="space-y-1">
              <span className="block text-xs text-ink-secondary">Modo de combinación</span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setMode("free_combo")}
                  className={[
                    "rounded-md px-3 py-2 text-xs font-medium border transition-colors",
                    mode === "free_combo"
                      ? "bg-accent text-accent-onAccent border-accent"
                      : "bg-surface-canvas text-ink-secondary border-border-subtle"
                  ].join(" ")}
                >
                  Combinatoria libre
                </button>
                <button
                  type="button"
                  onClick={() => setMode("trends")}
                  className={[
                    "rounded-md px-3 py-2 text-xs font-medium border transition-colors",
                    mode === "trends"
                      ? "bg-accent text-accent-onAccent border-accent"
                      : "bg-surface-canvas text-ink-secondary border-border-subtle"
                  ].join(" ")}
                >
                  Tendencias
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={generating || !baseItemId || activeItems.length === 0}
              onClick={() => void handleGenerate()}
              className="inline-flex items-center justify-center gap-2 rounded-md bg-accent px-4 py-2 text-sm font-medium text-accent-onAccent hover:bg-accent-hover disabled:opacity-50 transition-colors"
            >
              {generating ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{generating ? "Combinando…" : "Generar looks"}</span>
            </button>
          </div>

          {looks.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {looks.map((look, idx) => (
                <FlatLayCollage
                  key={`${look.title}-${idx}`}
                  title={look.title}
                  rationale={look.rationale}
                  slots={look.slots}
                  itemsById={itemsById}
                  activeItems={activeItems}
                  client={workerClient}
                  onReplaceSlot={(slotKey, newId) => handleReplaceSlot(idx, slotKey, newId)}
                  onSave={() => void handleSaveLook(idx)}
                  saved={Boolean(savedOutfitIdsByLook[idx])}
                />
              ))}
            </div>
          ) : (
            <div className="rounded-lg border border-border-subtle bg-surface-base p-8 text-center text-sm text-ink-secondary">
              Selecciona una prenda base y pulsa <strong>Generar looks</strong> para ver propuestas
              visuales con tu armario.
            </div>
          )}
        </>
      ) : savedOutfits.length === 0 ? (
        <div className="rounded-lg border border-border-subtle bg-surface-base p-8 text-center text-sm text-ink-secondary">
          Todavía no has guardado ningún look favorito.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {savedOutfits.map((outfit) => (
            <FlatLayCollage
              key={outfit.outfitId}
              title={`Look (${outfit.mode === "trends" ? "Tendencias" : "Libre"})`}
              rationale={outfit.rationale}
              slots={outfit.slots}
              itemsById={itemsById}
              activeItems={activeItems}
              client={workerClient}
              onDelete={() => void handleDeleteSavedOutfit(outfit.outfitId)}
              deleting={deletingOutfitIds.has(outfit.outfitId)}
            />
          ))}
        </div>
      )}
    </section>
  );
}
