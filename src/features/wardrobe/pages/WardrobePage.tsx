import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Trash2 } from "lucide-react";
import { getFirebaseAuth, getFirebaseDb } from "@/core/firebase/firebaseApp";
import { WorkerApiClient } from "@/core/api/workerClient";
import type { ItemCategory, ItemSeason, UserProfile, WardrobeItem } from "@/core/types/domain";
import { filterWardrobeItems, type WardrobeFilterState } from "../services/wardrobeFilters";
import { createFirestoreWardrobeAdapter, WardrobeService } from "../services/wardrobeService";
import { PrivateGarmentImage } from "../components/PrivateGarmentImage";
import { GarmentDetailModal, type GarmentEditablePatch } from "../components/GarmentDetailModal";

interface WardrobePageProps {
  profile: UserProfile;
}

const CATEGORIES: ReadonlyArray<{ value: ItemCategory | "all"; label: string }> = [
  { value: "all", label: "Todas" },
  { value: "outerwear", label: "Abrigos" },
  { value: "top", label: "Partes de arriba" },
  { value: "bottom", label: "Partes de abajo" },
  { value: "full_body", label: "Cuerpo entero" },
  { value: "footwear", label: "Calzado" },
  { value: "accessory", label: "Accesorios" }
];

const SEASONS: ReadonlyArray<{ value: ItemSeason | "all"; label: string }> = [
  { value: "all", label: "Cualquier temporada" },
  { value: "spring", label: "Primavera" },
  { value: "summer", label: "Verano" },
  { value: "autumn", label: "Otoño" },
  { value: "winter", label: "Invierno" }
];

export function WardrobePage({ profile }: WardrobePageProps) {
  const [items, setItems] = useState<WardrobeItem[]>([]);
  const [selectedItem, setSelectedItem] = useState<WardrobeItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<WardrobeFilterState>({
    category: "all",
    season: "all",
    primaryColor: ""
  });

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

  const wardrobeService = useMemo(() => {
    const db = getFirebaseDb();
    return new WardrobeService(
      createFirestoreWardrobeAdapter(db, async (itemId) => {
        const res = await workerClient.request(`/api/r2/object/${itemId}`, { method: "DELETE" });
        if (!res.ok) {
          throw new Error(res.error.message);
        }
      })
    );
  }, [workerClient]);

  useEffect(() => {
    let mounted = true;
    setLoading(true);
    void wardrobeService
      .listActiveItems(profile.uid)
      .then((list) => {
        if (mounted) {
          setItems(list);
          setError(null);
        }
      })
      .catch((err) => {
        if (mounted) {
          setError(err instanceof Error ? err.message : "No se pudo cargar tu armario.");
        }
      })
      .finally(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, [profile.uid, wardrobeService]);

  const visibleItems = useMemo(
    () => filterWardrobeItems(items, profile.uid, filters),
    [items, profile.uid, filters]
  );

  const handleSaveEdit = async (itemId: string, patch: GarmentEditablePatch) => {
    await wardrobeService.updateItem(itemId, patch);
    const updatedAt = new Date().toISOString();
    setItems((prev) =>
      prev.map((item) => (item.itemId === itemId ? { ...item, ...patch, updatedAt } : item))
    );
  };

  const handleDelete = async (itemId: string) => {
    try {
      await wardrobeService.deleteItemCascade(profile.uid, itemId);
      setItems((prev) => prev.filter((item) => item.itemId !== itemId));
      setSelectedItem((current) => (current?.itemId === itemId ? null : current));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Error al eliminar la prenda.");
    }
  };

  return (
    <section className="space-y-6">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold tracking-tight text-ink-primary">Armario</h1>
        <p className="text-sm text-ink-secondary">
          {visibleItems.length} prendas activas en tu inventario privado.
        </p>
      </header>

      <div className="flex flex-wrap gap-2 items-center">
        {CATEGORIES.map((cat) => (
          <button
            key={cat.value}
            type="button"
            onClick={() => setFilters((prev) => ({ ...prev, category: cat.value }))}
            className={[
              "rounded-full px-3 py-1.5 text-xs font-medium border transition-colors",
              filters.category === cat.value
                ? "bg-accent text-accent-onAccent border-accent"
                : "bg-surface-canvas text-ink-secondary border-border-subtle hover:border-border-strong"
            ].join(" ")}
          >
            {cat.label}
          </button>
        ))}

        <select
          aria-label="Filtrar por temporada"
          value={filters.season ?? "all"}
          onChange={(e) =>
            setFilters((prev) => ({ ...prev, season: e.target.value as ItemSeason | "all" }))
          }
          className="rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs text-ink-primary"
        >
          {SEASONS.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </select>

        <input
          type="search"
          aria-label="Filtrar por color principal"
          placeholder="Color…"
          value={filters.primaryColor ?? ""}
          onChange={(e) => setFilters((prev) => ({ ...prev, primaryColor: e.target.value }))}
          className="rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs text-ink-primary placeholder:text-ink-disabled"
        />
      </div>

      {error ? (
        <div
          role="alert"
          className="rounded-md border border-status-error bg-surface-base px-3 py-2 text-xs text-status-error"
        >
          {error}
        </div>
      ) : null}

      {loading ? (
        <p className="text-sm text-ink-secondary">Cargando armario…</p>
      ) : visibleItems.length === 0 ? (
        <div className="rounded-lg border border-border-subtle bg-surface-base p-8 text-center text-sm text-ink-secondary">
          No hay prendas activas que coincidan con los filtros actuales.
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {visibleItems.map((item) => (
            <article key={item.itemId} className="space-y-2 group">
              <button
                type="button"
                onClick={() => setSelectedItem(item)}
                aria-label={`Editar ${item.subcategory || item.category}`}
                className="block w-full text-left rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus cursor-pointer"
              >
                <PrivateGarmentImage
                  imagePath={item.imageUrl}
                  alt={item.subcategory || item.category}
                  client={workerClient}
                />
              </button>
              <div className="flex items-start justify-between gap-2 px-0.5">
                <button
                  type="button"
                  onClick={() => setSelectedItem(item)}
                  className="min-w-0 text-left flex-1 hover:underline"
                >
                  <p className="text-xs font-medium text-ink-primary truncate">
                    {item.subcategory || item.category}
                  </p>
                  <p className="text-xs text-ink-secondary truncate">
                    {item.primaryColor || "Sin color"}
                  </p>
                </button>
                <div className="flex items-center gap-1 shrink-0">
                  <Link
                    to={`/stylist?baseItemId=${encodeURIComponent(item.itemId)}`}
                    aria-label={`Generar look con ${item.subcategory || "prenda"}`}
                    title="Generar look con esta prenda"
                    className="p-1 text-ink-secondary hover:text-ink-primary transition-colors"
                  >
                    <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                  </Link>
                  <button
                    type="button"
                    aria-label={`Eliminar ${item.subcategory || "prenda"}`}
                    onClick={() => void handleDelete(item.itemId)}
                    className="p-1 text-ink-disabled hover:text-status-error transition-colors"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {selectedItem ? (
        <GarmentDetailModal
          item={selectedItem}
          workerClient={workerClient}
          onSave={handleSaveEdit}
          onClose={() => setSelectedItem(null)}
        />
      ) : null}
    </section>
  );
}
