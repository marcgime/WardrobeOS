import { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { doc, setDoc } from "firebase/firestore";
import { Camera, Images, CheckCircle2, AlertCircle, Loader2 } from "lucide-react";
import { getFirebaseAuth, getFirebaseDb } from "@/core/firebase/firebaseApp";
import { WorkerApiClient } from "@/core/api/workerClient";
import type { UserProfile } from "@/core/types/domain";
import {
  BatchIngestQueue,
  type BatchIngestSummary,
  type BatchItemProgress,
  type GarmentAiSuggestion,
  type UploadR2Result
} from "../engine/batchQueue";

interface IngestPageProps {
  profile: UserProfile;
}

export function IngestPage({ profile }: IngestPageProps) {
  const singleInputRef = useRef<HTMLInputElement | null>(null);
  const batchInputRef = useRef<HTMLInputElement | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState<BatchItemProgress | null>(null);
  const [summary, setSummary] = useState<BatchIngestSummary | null>(null);

  const handleFilesSelected = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0 || isRunning) return;
    const files = Array.from(fileList);

    setIsRunning(true);
    setSummary(null);

    const workerBaseUrl = import.meta.env.VITE_WORKER_URL ?? "http://localhost:8787";
    const client = new WorkerApiClient({
      baseUrl: workerBaseUrl,
      getIdToken: async () => {
        const user = getFirebaseAuth().currentUser;
        return user ? user.getIdToken() : null;
      }
    });
    const db = getFirebaseDb();

    const queue = new BatchIngestQueue({
      ownerId: profile.uid,
      uploadToR2: async (itemId, webpBlob) => {
        const res = await client.uploadBinary<UploadR2Result>(
          `/api/r2/object/${itemId}`,
          webpBlob,
          "image/webp"
        );
        if (!res.ok) {
          throw new Error(res.error.message);
        }
        return res.value;
      },
      analyzeGarment: async (itemId) => {
        const res = await client.request<{ attributes: GarmentAiSuggestion; rawText?: string }>(
          "/api/ai/analyze-garment",
          {
            method: "POST",
            body: { itemId }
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
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Añadir prendas</h1>
          <p className="text-sm text-ink-secondary">
            Cada foto se estandariza en tu dispositivo (recorte de fondo, 800×800 sobre blanco y
            WebP) y se cataloga con visión IA antes de pasar a revisión.
          </p>
        </div>
        <Link
          to="/ingest/review"
          className="rounded-md border border-border-strong bg-surface-canvas px-3 py-2 text-xs font-medium text-ink-primary hover:bg-surface-inset transition-colors"
        >
          Ir a revisión rápida
        </Link>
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
          <p className="text-xs text-ink-secondary">Estado: {progress.stage}</p>
        </div>
      ) : null}

      {summary ? (
        <div className="rounded-lg border border-border-subtle bg-surface-elevated p-4 space-y-2">
          <p className="text-sm font-medium text-ink-primary">
            Lote finalizado: {summary.succeeded} de {summary.total} prendas guardadas como borrador.
          </p>
          {summary.aiFallbackCount > 0 ? (
            <p className="text-xs text-status-warning">
              {summary.aiFallbackCount} prendas se guardaron sin etiquetas IA (puedes completarlas
              en revisión rápida).
            </p>
          ) : null}
          {summary.succeeded > 0 ? (
            <Link
              to="/ingest/review"
              className="inline-flex rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-accent-onAccent hover:bg-accent-hover"
            >
              Revisar y aprobar prendas
            </Link>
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
    </section>
  );
}
