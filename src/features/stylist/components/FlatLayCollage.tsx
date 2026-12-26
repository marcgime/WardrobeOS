import { useEffect, useState } from "react";
import { Heart, RefreshCw, Trash2 } from "lucide-react";
import type { WorkerApiClient } from "@/core/api/workerClient";
import type { OutfitSlots, WardrobeItem } from "@/core/types/domain";

export type EditableSingleSlotKey =
  | "outerwear"
  | "midLayer"
  | "top"
  | "bottom"
  | "fullBody"
  | "footwear";

interface SlotTileProps {
  label: string;
  item: WardrobeItem | null;
  client: WorkerApiClient;
  onClick?: () => void;
}

function SlotTile({ label, item, client, onClick }: SlotTileProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!item) {
      setUrl(null);
      return;
    }
    let active = true;
    let objectUrl: string | null = null;

    void client.fetchBlob(item.imageUrl).then((res) => {
      if (!active || !res.ok) return;
      objectUrl = URL.createObjectURL(res.value);
      setUrl(objectUrl);
    });

    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [client, item]);

  if (!item) return null;

  return (
    <button
      type="button"
      onClick={onClick}
      title={`Cambiar ${label}: ${item.subcategory || item.category}`}
      className="group relative aspect-square w-full rounded-md bg-surface-garment border border-border-subtle overflow-hidden flex items-center justify-center hover:border-border-strong transition-colors"
    >
      {url ? (
        <img
          src={url}
          alt={item.subcategory || label}
          className="w-full h-full object-contain p-1.5"
        />
      ) : (
        <span className="text-[11px] text-ink-disabled">{label}</span>
      )}
      {onClick ? (
        <span className="absolute bottom-1 right-1 rounded-full bg-surface-elevated border border-border-subtle p-1 opacity-0 group-hover:opacity-100 transition-opacity">
          <RefreshCw className="h-3 w-3 text-ink-secondary" aria-hidden="true" />
        </span>
      ) : null}
    </button>
  );
}

interface FlatLayCollageProps {
  title: string;
  rationale: string;
  slots: OutfitSlots;
  itemsById: ReadonlyMap<string, WardrobeItem>;
  activeItems: ReadonlyArray<WardrobeItem>;
  client: WorkerApiClient;
  onReplaceSlot?: (slotKey: EditableSingleSlotKey, newItemId: string | null) => void;
  onSave?: () => void;
  saved?: boolean;
  onDelete?: () => void;
  deleting?: boolean;
}

// @sdd BR-STYLIST-04
export function FlatLayCollage({
  title,
  rationale,
  slots,
  itemsById,
  activeItems,
  client,
  onReplaceSlot,
  onSave,
  saved = false,
  onDelete,
  deleting = false
}: FlatLayCollageProps) {
  const [editingSlot, setEditingSlot] = useState<EditableSingleSlotKey | null>(null);

  const resolve = (id: string | null): WardrobeItem | null => (id ? itemsById.get(id) ?? null : null);
  const accessoryItems = slots.accessories
    .map((id) => itemsById.get(id))
    .filter((i): i is WardrobeItem => Boolean(i));

  return (
    <article className="rounded-lg border border-border-subtle bg-surface-garment p-4 shadow-low flex flex-col justify-between gap-4">
      <div className="space-y-3">
        {/* Banda superior: abrigo + capa media / parte de arriba */}
        <div className="grid grid-cols-2 gap-2">
          <SlotTile
            label="Abrigo"
            item={resolve(slots.outerwear)}
            client={client}
            onClick={onReplaceSlot ? () => setEditingSlot("outerwear") : undefined}
          />
          <SlotTile
            label="Superior"
            item={resolve(slots.top) ?? resolve(slots.midLayer)}
            client={client}
            onClick={
              onReplaceSlot
                ? () => setEditingSlot(slots.top ? "top" : "midLayer")
                : undefined
            }
          />
        </div>

        {/* Banda central: pantalón / falda o cuerpo entero */}
        <div className="grid grid-cols-2 gap-2">
          <SlotTile
            label="Inferior"
            item={resolve(slots.bottom) ?? resolve(slots.fullBody)}
            client={client}
            onClick={
              onReplaceSlot
                ? () => setEditingSlot(slots.bottom ? "bottom" : "fullBody")
                : undefined
            }
          />
          <SlotTile
            label="Calzado"
            item={resolve(slots.footwear)}
            client={client}
            onClick={onReplaceSlot ? () => setEditingSlot("footwear") : undefined}
          />
        </div>

        {/* Accesorios si existen */}
        {accessoryItems.length > 0 ? (
          <div className="grid grid-cols-3 gap-2">
            {accessoryItems.map((acc) => (
              <SlotTile key={acc.itemId} label="Accesorio" item={acc} client={client} />
            ))}
          </div>
        ) : null}

        {/* Selector rápido para sustituir un slot manualmente */}
        {editingSlot && onReplaceSlot ? (
          <div className="rounded-md border border-border-strong bg-surface-base p-2.5 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink-primary">Sustituir {editingSlot}</span>
              <button
                type="button"
                onClick={() => setEditingSlot(null)}
                className="text-ink-secondary underline"
              >
                Cerrar
              </button>
            </div>
            <select
              aria-label={`Elegir prenda para ${editingSlot}`}
              value={slots[editingSlot] ?? ""}
              onChange={(e) => {
                onReplaceSlot(editingSlot, e.target.value || null);
                setEditingSlot(null);
              }}
              className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
            >
              <option value="">Vaciar slot</option>
              {activeItems.map((candidate) => (
                <option key={candidate.itemId} value={candidate.itemId}>
                  {candidate.subcategory || candidate.category} — {candidate.primaryColor || "sin color"}
                </option>
              ))}
            </select>
          </div>
        ) : null}
      </div>

      <footer className="border-t border-border-subtle pt-3 flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-semibold text-ink-primary truncate">{title}</h3>
          <p className="text-xs text-ink-secondary line-clamp-2">{rationale}</p>
        </div>
        <div className="shrink-0 flex items-center gap-1.5">
          {onSave ? (
            <button
              type="button"
              onClick={onSave}
              disabled={saved}
              aria-label={saved ? "Look guardado" : "Guardar look favorito"}
              className={[
                "inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium border transition-colors",
                saved
                  ? "bg-surface-inset text-ink-secondary border-border-subtle"
                  : "bg-accent text-accent-onAccent border-accent hover:bg-accent-hover"
              ].join(" ")}
            >
              <Heart className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{saved ? "Guardado" : "Guardar"}</span>
            </button>
          ) : null}
          {onDelete ? (
            <button
              type="button"
              onClick={onDelete}
              disabled={deleting}
              aria-label={`Eliminar ${title}`}
              className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface-canvas px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:border-status-error hover:text-status-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus disabled:opacity-50 transition-colors"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{deleting ? "Eliminando…" : "Eliminar"}</span>
            </button>
          ) : null}
        </div>
      </footer>
    </article>
  );
}
