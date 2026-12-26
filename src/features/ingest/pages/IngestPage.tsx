import { useEffect, useMemo, useRef, useState } from "react";
import { doc, setDoc } from "firebase/firestore";
import { Camera, Images, CheckCircle2, AlertCircle, Loader2, Check, X } from "lucide-react";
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
  BatchIngestQueue,
  type BatchIngestSummary,
  type BatchItemProgress,
  type BatchItemStage,
  type GarmentAiSuggestion,
  type UploadR2Result
} from "../engine/batchQueue";
import { preloadBackgroundRemoval, processGarmentImage } from "../engine/imagePipeline";
import {
  ReviewDraftActions,
  createFirestoreReviewAdapter,
  type DraftEdits
} from "../services/reviewService";
import { DraftThumbnail } from "../components/DraftThumbnail";

interface IngestPageProps {
  profile: UserProfile;
}

const CATEGORIES: ReadonlyArray<{ value: ItemCategory; label: string }> = [
  { value: "outerwear", label: "Abrigos" },
  { value: "top", label: "Partes de arriba" },
  { value: "bottom", label: "Partes de abajo" },
  { value: "full_body", label: "Cuerpo entero" },
  { value: "footwear", label: "Calzado" },
  { value: "accessory", label: "Accesorios" }
];

const LAYERS: ReadonlyArray<{ value: ItemLayer; label: string }> = [
  { value: "base", label: "Base" },
  { value: "mid", label: "Intermedia" },
  { value: "outer", label: "Exterior" },
  { value: "bottom", label: "Inferior" },
  { value: "feet", label: "Calzado" },
  { value: "accessory", label: "Accesorio" }
];

const SEASONS: ReadonlyArray<{ value: ItemSeason; label: string }> = [
  { value: "spring", label: "Primavera" },
  { value: "summer", label: "Verano" },
  { value: "autumn", label: "Otoño" },
  { value: "winter", label: "Invierno" }
];

const STAGE_LABELS: Record<BatchItemStage, string> = {
  queued: "En cola…",
  processing: "Recortando fondo y estandarizando imagen…",
  uploading: "Subiendo imagen…",
  analyzing: "Analizando prenda con IA…",
  saving: "Guardando borrador…",
  done: "Procesada y lista abajo",
  error: "Error al procesar"
};

// @sdd BR-INGEST-06
export function IngestPage({ profile }: IngestPageProps) {
  const singleInputRef = useRef<HTMLInputElement | null>(null);
  const batchInputRef = useRef<HTMLInputElement | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [removeBgEnabled, setRemoveBgEnabled] = useState(true);
  const [progress, setProgress] = useState<BatchItemProgress | null>(null);
  const [summary, setSummary] = useState<BatchIngestSummary | null>(null);

  const [drafts, setDrafts] = useState<WardrobeItem[]>([]);
  const [editsById, setEditsById] = useState<Record<string, DraftEdits>>({});
  const [loadingDrafts, setLoadingDrafts] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<string | null>(null);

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
    setLoadingDrafts(true);
    void reviewActions
      .listDraftItems(profile.uid)
      .then((list) => {
        if (active) {
          setDrafts(list);
          setReviewError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setReviewError(
            err instanceof Error ? err.message : "No se pudieron cargar los borradores pendientes."
          );
        }
      })
      .finally(() => {
        if (active) setLoadingDrafts(false);
      });

    return () => {
      active = false;
    };
  }, [profile.uid, reviewActions]);

  useEffect(() => {
    if (removeBgEnabled) {
      void preloadBackgroundRemoval();
    }
  }, [removeBgEnabled]);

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
    setReviewError(null);
    try {
      await reviewActions.approveDraft(item.itemId, editsById[item.itemId] ?? {});
      setDrafts((prev) => prev.filter((d) => d.itemId !== item.itemId));
      setEditsById((prev) => {
        const next = { ...prev };
        delete next[item.itemId];
        return next;
      });
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Error al aprobar la prenda.");
    } finally {
      setBusyId(null);
    }
  };

  const handleDiscard = async (item: WardrobeItem) => {
    setBusyId(item.itemId);
    setReviewError(null);
    try {
      await reviewActions.discardDraft(item.itemId);
      setDrafts((prev) => prev.filter((d) => d.itemId !== item.itemId));
      setEditsById((prev) => {
        const next = { ...prev };
        delete next[item.itemId];
        return next;
      });
    } catch (err) {
      setReviewError(err instanceof Error ? err.message : "Error al descartar la prenda.");
    } finally {
      setBusyId(null);
    }
  };

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || isRunning) return;
    const files = Array.from(fileList);

    setIsRunning(true);
    setSummary(null);
    setReviewError(null);

    const db = getFirebaseDb();

    const queue = new BatchIngestQueue({
      ownerId: profile.uid,
      processImage: (file) =>
        processGarmentImage(file, { skipBackgroundRemoval: !removeBgEnabled }),
      uploadToR2: async (itemId, webpBlob) => {
        const res = await workerClient.uploadBinary<UploadR2Result>(
          `/api/r2/object/${itemId}`,
          webpBlob,
          "image/webp"
        );
        if (!res.ok) {
          throw new Error(res.error.message);
        }
        return res.value;
      },
      aiPacingMs: 1200,
      analyzeGarment: async (itemId, aiImage) => {
        const res = await workerClient.request<{ attributes: GarmentAiSuggestion; rawText?: string }>(
          "/api/ai/analyze-garment",
          {
            method: "POST",
            body: aiImage
              ? { itemId, imageBase64: aiImage.imageBase64, mimeType: aiImage.mimeType }
              : { itemId },
            timeoutMs: 30_000
          }
        );
        if (!res.ok) {
          throw new Error(res.error.message);
        }
        return { ...res.value.attributes, raw: { rawText: res.value.rawText } };
      },
      saveDraftItem: async (draft) => {
        await setDoc(doc(db, "items", draft.itemId), draft);
      },
      onDraftCreated: (draft) => {
        setDrafts((prev) =>
          prev.some((existing) => existing.itemId === draft.itemId) ? prev : [...prev, draft]
        );
      },
      onProgress: (p) => setProgress(p)
    });

    try {
      const result = await queue.enqueueFiles(files);
      setSummary(result);
    } finally {
      setIsRunning(false);
      if (singleInputRef.current) singleInputRef.current.value = "";
      if (batchInputRef.current) batchInputRef.current.value = "";
    }
  };

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Añadir prendas</h1>
        <p className="text-sm text-ink-secondary">
          Cada foto se estandariza en tu dispositivo (recorte de fondo, 800×800 sobre blanco y
          WebP) y aparece abajo lista para editar y aprobar en cuanto termina.
        </p>
      </header>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <button
          type="button"
          disabled={isRunning}
          onClick={() => singleInputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border-subtle bg-surface-elevated p-8 hover:border-border-strong hover:bg-surface-base disabled:opacity-50 transition-colors"
        >
          <Camera className="h-7 w-7 text-ink-primary" aria-hidden="true" />
          <div className="text-center">
            <p className="text-sm font-medium text-ink-primary">Captura individual</p>
            <p className="text-xs text-ink-secondary">Cámara móvil o una foto de galería</p>
          </div>
        </button>

        <button
          type="button"
          disabled={isRunning}
          onClick={() => batchInputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-3 rounded-lg border border-border-subtle bg-surface-elevated p-8 hover:border-border-strong hover:bg-surface-base disabled:opacity-50 transition-colors"
        >
          <Images className="h-7 w-7 text-ink-primary" aria-hidden="true" />
          <div className="text-center">
            <p className="text-sm font-medium text-ink-primary">Subida por lotes</p>
            <p className="text-xs text-ink-secondary">Varias fotos procesadas 1 en 1</p>
          </div>
        </button>
      </div>

      <div className="rounded-lg border border-border-subtle bg-surface-base px-4 py-3 flex items-center justify-between gap-4">
        <div className="space-y-0.5">
          <p className="text-xs font-medium text-ink-primary">Recortar fondo automáticamente</p>
          <p className="text-xs text-ink-secondary">
            Usa el modelo ligero en tu dispositivo. Desactívalo para subir fotos al instante sin
            recortar el fondo.
          </p>
        </div>
        <label className="inline-flex items-center gap-2 text-xs font-medium text-ink-primary shrink-0 cursor-pointer">
          <input
            type="checkbox"
            checked={removeBgEnabled}
            disabled={isRunning}
            onChange={(e) => setRemoveBgEnabled(e.target.checked)}
            className="h-4 w-4 rounded border-border-strong accent-accent"
          />
          <span>{removeBgEnabled ? "Activado" : "Rápido"}</span>
        </label>
      </div>

      <input
        ref={singleInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleFilesSelected(e.target.files)}
      />
      <input
        ref={batchInputRef}
        type="file"
        accept="image/*,.heic,.heif"
        multiple
        className="hidden"
        onChange={(e) => void handleFilesSelected(e.target.files)}
      />

      {progress ? (
        <div
          role="status"
          aria-live="polite"
          className="rounded-lg border border-border-subtle bg-surface-base p-4 space-y-2"
        >
          <div className="flex items-center justify-between text-sm">
            <span className="font-medium text-ink-primary flex items-center gap-2">
              {isRunning ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <CheckCircle2 className="h-4 w-4 text-status-success" aria-hidden="true" />
              )}
              {progress.fileName}
            </span>
            <span className="text-xs text-ink-secondary">
              {progress.index + 1} / {progress.total}
            </span>
          </div>
          <p className="text-xs text-ink-secondary">{STAGE_LABELS[progress.stage]}</p>
        </div>
      ) : null}

      {summary ? (
        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4 space-y-2">
          <p className="text-sm font-medium text-ink-primary">
            Procesado finalizado: {summary.succeeded} de {summary.total} prendas listas para
            revisar abajo.
          </p>
          {summary.aiFallbackCount > 0 ? (
            <div className="space-y-1 text-xs text-status-warning">
              <p>
                {summary.aiFallbackCount} prendas se guardaron sin etiquetas IA (puedes completarlas
                directamente abajo).
              </p>
              {summary.aiFallbackReasons.length > 0 ? (
                <p className="text-ink-secondary">
                  Motivo: {summary.aiFallbackReasons.join(" · ")}
                </p>
              ) : null}
            </div>
          ) : null}
          {summary.errors.length > 0 ? (
            <ul className="space-y-1 text-xs text-status-error">
              {summary.errors.map((item) => (
                <li key={item.fileName} className="flex items-center gap-1.5">
                  <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {item.fileName}: {item.message}
                  </span>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {/* Revisión inline en tiempo real justo debajo del mensaje de procesado */}
      <div className="space-y-4">
        {drafts.length > 0 || loadingDrafts ? (
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink-primary">
              Prendas procesadas listas para revisar ({drafts.length})
            </h2>
            {isRunning ? (
              <span className="text-xs text-ink-secondary">
                Apareciendo a medida que terminan…
              </span>
            ) : null}
          </div>
        ) : null}

        {reviewError ? (
          <div
            role="alert"
            className="rounded-md border border-status-error bg-surface-base px-3 py-2 text-xs text-status-error"
          >
            {reviewError}
          </div>
        ) : null}

        {loadingDrafts && drafts.length === 0 ? (
          <p className="text-sm text-ink-secondary">Cargando borradores pendientes…</p>
        ) : drafts.length === 0 ? null : (
          <>
            {/* Móvil y tablet: lista de tarjetas editables apareciendo progresivamente */}
            <div className="lg:hidden space-y-4">
              {drafts.map((raw) => {
                const item = getDraftValue(raw);
                const isBusy = busyId === item.itemId;
                return (
                  <article
                    key={item.itemId}
                    className="rounded-lg border border-border-subtle bg-surface-elevated p-4 shadow-low space-y-4"
                  >
                    <DraftThumbnail
                      imagePath={item.imageUrl}
                      alt={item.subcategory || item.category}
                      client={workerClient}
                      className="w-full max-w-xs mx-auto"
                    />

                    <div className="grid grid-cols-2 gap-2">
                      <select
                        aria-label={`Categoría ${item.itemId}`}
                        value={item.category}
                        onChange={(e) =>
                          patchDraft(item.itemId, { category: e.target.value as ItemCategory })
                        }
                        className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>

                      <select
                        aria-label={`Capa ${item.itemId}`}
                        value={item.layer}
                        onChange={(e) =>
                          patchDraft(item.itemId, { layer: e.target.value as ItemLayer })
                        }
                        className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
                      >
                        {LAYERS.map((l) => (
                          <option key={l.value} value={l.value}>
                            {l.label}
                          </option>
                        ))}
                      </select>

                      <input
                        type="text"
                        aria-label={`Subcategoría ${item.itemId}`}
                        placeholder="Subcategoría (ej. camisa)"
                        value={item.subcategory}
                        onChange={(e) => patchDraft(item.itemId, { subcategory: e.target.value })}
                        className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
                      />

                      <input
                        type="text"
                        aria-label={`Color principal ${item.itemId}`}
                        placeholder="Color principal"
                        value={item.primaryColor}
                        onChange={(e) => patchDraft(item.itemId, { primaryColor: e.target.value })}
                        className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
                      />
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {SEASONS.map((season) => {
                        const selected = item.seasons.includes(season.value);
                        return (
                          <button
                            key={season.value}
                            type="button"
                            onClick={() => {
                              const next = selected
                                ? item.seasons.filter((s) => s !== season.value)
                                : [...item.seasons, season.value];
                              patchDraft(item.itemId, { seasons: next });
                            }}
                            className={[
                              "rounded-full px-2.5 py-1 text-xs border transition-colors",
                              selected
                                ? "bg-accent text-accent-onAccent border-accent"
                                : "bg-surface-canvas text-ink-secondary border-border-subtle"
                            ].join(" ")}
                          >
                            {season.label}
                          </button>
                        );
                      })}
                    </div>

                    <div className="grid grid-cols-2 gap-3 pt-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDiscard(item)}
                        className="flex items-center justify-center gap-2 rounded-md border border-border-strong bg-surface-canvas px-3 py-2 text-sm font-medium text-status-error hover:bg-surface-inset disabled:opacity-50"
                      >
                        <X className="h-4 w-4" aria-hidden="true" />
                        <span>Descartar</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleApprove(item)}
                        className="flex items-center justify-center gap-2 rounded-md bg-accent px-3 py-2 text-sm font-medium text-accent-onAccent hover:bg-accent-hover disabled:opacity-50"
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>Aprobar</span>
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Escritorio: tabla editable por lotes actualizándose en tiempo real */}
            <div className="hidden lg:block overflow-x-auto rounded-lg border border-border-subtle bg-surface-elevated">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-border-subtle bg-surface-base text-ink-secondary">
                  <tr>
                    <th className="p-3">Prenda</th>
                    <th className="p-3">Categoría</th>
                    <th className="p-3">Subcategoría</th>
                    <th className="p-3">Capa</th>
                    <th className="p-3">Color</th>
                    <th className="p-3">Temporadas</th>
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
                              <option key={c.value} value={c.value}>
                                {c.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3">
                          <input
                            type="text"
                            aria-label={`Subcategoría ${item.itemId}`}
                            placeholder="Subcategoría"
                            value={item.subcategory}
                            onChange={(e) =>
                              patchDraft(item.itemId, { subcategory: e.target.value })
                            }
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
                              <option key={l.value} value={l.value}>
                                {l.label}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="p-3">
                          <input
                            type="text"
                            aria-label={`Color ${item.itemId}`}
                            placeholder="Color"
                            value={item.primaryColor}
                            onChange={(e) =>
                              patchDraft(item.itemId, { primaryColor: e.target.value })
                            }
                            className="rounded-md border border-border-subtle bg-surface-canvas px-2 py-1 text-xs w-28"
                          />
                        </td>
                        <td className="p-3">
                          <div className="flex flex-wrap gap-1">
                            {SEASONS.map((season) => {
                              const selected = item.seasons.includes(season.value);
                              return (
                                <button
                                  key={season.value}
                                  type="button"
                                  onClick={() => {
                                    const next = selected
                                      ? item.seasons.filter((s) => s !== season.value)
                                      : [...item.seasons, season.value];
                                    patchDraft(item.itemId, { seasons: next });
                                  }}
                                  className={[
                                    "rounded-full px-2 py-0.5 text-xs border transition-colors",
                                    selected
                                      ? "bg-accent text-accent-onAccent border-accent"
                                      : "bg-surface-canvas text-ink-secondary border-border-subtle"
                                  ].join(" ")}
                                >
                                  {season.label}
                                </button>
                              );
                            })}
                          </div>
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
      </div>
    </section>
  );
}
