import { useEffect, useState } from "react";
import { Check, X } from "lucide-react";
import type { WorkerApiClient } from "@/core/api/workerClient";
import type {
  ItemCategory,
  ItemFit,
  ItemLayer,
  ItemPattern,
  ItemSeason,
  ItemStyleTag,
  WardrobeItem
} from "@/core/types/domain";
import { PrivateGarmentImage } from "./PrivateGarmentImage";

export type GarmentEditablePatch = Pick<
  WardrobeItem,
  | "category"
  | "subcategory"
  | "layer"
  | "primaryColor"
  | "fit"
  | "material"
  | "pattern"
  | "seasons"
  | "styleTags"
  | "userNotes"
>;

interface GarmentDetailModalProps {
  item: WardrobeItem;
  workerClient: WorkerApiClient;
  onSave: (itemId: string, patch: GarmentEditablePatch) => Promise<void>;
  onClose: () => void;
}

const CATEGORY_OPTIONS: ReadonlyArray<{ value: ItemCategory; label: string }> = [
  { value: "outerwear", label: "Abrigos" },
  { value: "top", label: "Partes de arriba" },
  { value: "bottom", label: "Partes de abajo" },
  { value: "full_body", label: "Cuerpo entero" },
  { value: "footwear", label: "Calzado" },
  { value: "accessory", label: "Accesorios" }
];

const LAYER_OPTIONS: ReadonlyArray<{ value: ItemLayer; label: string }> = [
  { value: "base", label: "Base" },
  { value: "mid", label: "Intermedia" },
  { value: "outer", label: "Exterior" },
  { value: "bottom", label: "Inferior" },
  { value: "feet", label: "Calzado" },
  { value: "accessory", label: "Accesorio" }
];

const FIT_OPTIONS: ReadonlyArray<{ value: ItemFit; label: string }> = [
  { value: "slim", label: "Slim" },
  { value: "regular", label: "Regular" },
  { value: "relaxed", label: "Relaxed" },
  { value: "oversize", label: "Oversize" },
  { value: "wide", label: "Wide" },
  { value: "unknown", label: "Sin especificar" }
];

const PATTERN_OPTIONS: ReadonlyArray<{ value: ItemPattern; label: string }> = [
  { value: "solid", label: "Liso" },
  { value: "striped", label: "Rayas" },
  { value: "plaid", label: "Cuadros" },
  { value: "graphic", label: "Gráfico" },
  { value: "textured", label: "Textura" },
  { value: "other", label: "Otro" }
];

const SEASON_OPTIONS: ReadonlyArray<{ value: ItemSeason; label: string }> = [
  { value: "spring", label: "Primavera" },
  { value: "summer", label: "Verano" },
  { value: "autumn", label: "Otoño" },
  { value: "winter", label: "Invierno" }
];

const STYLE_OPTIONS: ReadonlyArray<{ value: ItemStyleTag; label: string }> = [
  { value: "casual", label: "Casual" },
  { value: "smart-casual", label: "Smart-casual" },
  { value: "formal", label: "Formal" },
  { value: "sport", label: "Sport" },
  { value: "streetwear", label: "Streetwear" }
];

// @sdd BR-WARDROBE-04
export function GarmentDetailModal({
  item,
  workerClient,
  onSave,
  onClose
}: GarmentDetailModalProps) {
  const [category, setCategory] = useState<ItemCategory>(item.category);
  const [subcategory, setSubcategory] = useState(item.subcategory);
  const [layer, setLayer] = useState<ItemLayer>(item.layer);
  const [primaryColor, setPrimaryColor] = useState(item.primaryColor);
  const [fit, setFit] = useState<ItemFit>(item.fit);
  const [material, setMaterial] = useState(item.material);
  const [pattern, setPattern] = useState<ItemPattern>(item.pattern);
  const [seasons, setSeasons] = useState<ItemSeason[]>(item.seasons);
  const [styleTags, setStyleTags] = useState<ItemStyleTag[]>(item.styleTags);
  const [userNotes, setUserNotes] = useState(item.userNotes ?? "");
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !isSaving) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isSaving, onClose]);

  const toggleSeason = (season: ItemSeason) => {
    setSeasons((prev) =>
      prev.includes(season) ? prev.filter((s) => s !== season) : [...prev, season]
    );
  };

  const toggleStyle = (tag: ItemStyleTag) => {
    setStyleTags((prev) => (prev.includes(tag) ? prev.filter((t) => t !== tag) : [...prev, tag]));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSaving(true);
    setSaveError(null);
    try {
      await onSave(item.itemId, {
        category,
        subcategory: subcategory.trim(),
        layer,
        primaryColor: primaryColor.trim(),
        fit,
        material: material.trim(),
        pattern,
        seasons,
        styleTags,
        userNotes: userNotes.trim()
      });
      onClose();
    } catch (err) {
      setSaveError(err instanceof Error ? err.message : "No se pudieron guardar los cambios.");
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-surface-overlay p-4"
      onClick={() => {
        if (!isSaving) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="garment-detail-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90dvh] flex flex-col rounded-lg border border-border-subtle bg-surface-elevated shadow-high overflow-hidden"
      >
        <div className="flex items-center justify-between border-b border-border-subtle bg-surface-base px-4 sm:px-5 py-3">
          <h2 id="garment-detail-title" className="text-base font-semibold text-ink-primary">
            Editar prenda
          </h2>
          <button
            type="button"
            aria-label="Cerrar"
            disabled={isSaving}
            onClick={onClose}
            className="rounded-md p-1 text-ink-secondary hover:bg-surface-inset hover:text-ink-primary disabled:opacity-50 transition-colors"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="flex flex-col min-h-0 flex-1">
          <div className="overflow-y-auto p-4 sm:p-5 space-y-5">
            <div className="max-w-xs mx-auto w-full">
              <PrivateGarmentImage
                imagePath={item.imageUrl}
                alt={subcategory || category}
                client={workerClient}
              />
            </div>

            {saveError ? (
              <div
                role="alert"
                className="rounded-md border border-status-error bg-surface-base px-3 py-2 text-xs text-status-error"
              >
                {saveError}
              </div>
            ) : null}

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-ink-secondary">Categoría</span>
                  <select
                    aria-label="Categoría"
                    value={category}
                    onChange={(e) => setCategory(e.target.value as ItemCategory)}
                    className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-2 text-xs text-ink-primary"
                  >
                    {CATEGORY_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-ink-secondary">Capa</span>
                  <select
                    aria-label="Capa"
                    value={layer}
                    onChange={(e) => setLayer(e.target.value as ItemLayer)}
                    className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-2 text-xs text-ink-primary"
                  >
                    {LAYER_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-ink-secondary">Subcategoría</span>
                  <input
                    type="text"
                    aria-label="Subcategoría"
                    placeholder="Ej. camisa oxford"
                    value={subcategory}
                    onChange={(e) => setSubcategory(e.target.value)}
                    className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-2 text-xs text-ink-primary placeholder:text-ink-disabled"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-ink-secondary">Color principal</span>
                  <input
                    type="text"
                    aria-label="Color principal"
                    placeholder="Ej. blanco, azul marino"
                    value={primaryColor}
                    onChange={(e) => setPrimaryColor(e.target.value)}
                    className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-2 text-xs text-ink-primary placeholder:text-ink-disabled"
                  />
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-ink-secondary">Corte (fit)</span>
                  <select
                    aria-label="Corte"
                    value={fit}
                    onChange={(e) => setFit(e.target.value as ItemFit)}
                    className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-2 text-xs text-ink-primary"
                  >
                    {FIT_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1 block">
                  <span className="text-xs font-medium text-ink-secondary">Estampado</span>
                  <select
                    aria-label="Estampado"
                    value={pattern}
                    onChange={(e) => setPattern(e.target.value as ItemPattern)}
                    className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-2 text-xs text-ink-primary"
                  >
                    {PATTERN_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-ink-secondary">Material</span>
                <input
                  type="text"
                  aria-label="Material"
                  placeholder="Ej. algodón, lino, lana"
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-2 text-xs text-ink-primary placeholder:text-ink-disabled"
                />
              </label>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-ink-secondary block">Temporadas</span>
                <div className="flex flex-wrap gap-1.5">
                  {SEASON_OPTIONS.map((opt) => {
                    const selected = seasons.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => toggleSeason(opt.value)}
                        className={[
                          "rounded-full px-3 py-1 text-xs border transition-colors",
                          selected
                            ? "bg-accent text-accent-onAccent border-accent"
                            : "bg-surface-canvas text-ink-secondary border-border-subtle hover:border-border-strong"
                        ].join(" ")}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-1.5">
                <span className="text-xs font-medium text-ink-secondary block">Estilos</span>
                <div className="flex flex-wrap gap-1.5">
                  {STYLE_OPTIONS.map((opt) => {
                    const selected = styleTags.includes(opt.value);
                    return (
                      <button
                        key={opt.value}
                        type="button"
                        onClick={() => toggleStyle(opt.value)}
                        className={[
                          "rounded-full px-3 py-1 text-xs border transition-colors",
                          selected
                            ? "bg-accent text-accent-onAccent border-accent"
                            : "bg-surface-canvas text-ink-secondary border-border-subtle hover:border-border-strong"
                        ].join(" ")}
                      >
                        {opt.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <label className="space-y-1 block">
                <span className="text-xs font-medium text-ink-secondary">Notas personales</span>
                <textarea
                  aria-label="Notas personales"
                  rows={2}
                  placeholder="Añade detalles o preferencias de uso…"
                  value={userNotes}
                  onChange={(e) => setUserNotes(e.target.value)}
                  className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-2 text-xs text-ink-primary placeholder:text-ink-disabled resize-none"
                />
              </label>
            </div>
          </div>

          <div className="border-t border-border-subtle bg-surface-base px-4 sm:px-5 py-3 flex items-center justify-end gap-3">
            <button
              type="button"
              disabled={isSaving}
              onClick={onClose}
              className="rounded-md border border-border-strong bg-surface-canvas px-3.5 py-2 text-xs font-medium text-ink-primary hover:bg-surface-inset disabled:opacity-50 transition-colors"
            >
              Descartar
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 rounded-md bg-accent px-4 py-2 text-xs font-medium text-accent-onAccent hover:bg-accent-hover disabled:opacity-50 transition-colors"
            >
              <Check className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{isSaving ? "Guardando…" : "Guardar cambios"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
