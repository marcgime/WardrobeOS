import { useEffect, useMemo, useState } from "react";
import { Heart, Plus, RefreshCw, SlidersHorizontal, Trash2, X } from "lucide-react";
import type { WorkerApiClient } from "@/core/api/workerClient";
import type { OutfitSlots, WardrobeItem } from "@/core/types/domain";

export type EditableSingleSlotKey =
  | "outerwear"
  | "midLayer"
  | "top"
  | "bottom"
  | "fullBody"
  | "footwear";

interface SlotMeta {
  key: EditableSingleSlotKey;
  label: string;
  shortLabel: string;
  matches: (item: WardrobeItem) => boolean;
}

const SINGLE_SLOT_DEFS: ReadonlyArray<SlotMeta> = [
  {
    key: "outerwear",
    label: "Capa exterior",
    shortLabel: "Exterior",
    matches: (item) => item.category === "outerwear" || item.layer === "outer"
  },
  {
    key: "midLayer",
    label: "Capa intermedia",
    shortLabel: "Intermedia",
    matches: (item) => item.layer === "mid"
  },
  {
    key: "top",
    label: "Capa base",
    shortLabel: "Base",
    matches: (item) => item.category === "top" && item.layer !== "mid" && item.layer !== "outer"
  },
  {
    key: "fullBody",
    label: "Cuerpo entero",
    shortLabel: "Cuerpo entero",
    matches: (item) => item.category === "full_body"
  },
  {
    key: "bottom",
    label: "Parte inferior",
    shortLabel: "Inferior",
    matches: (item) => item.category === "bottom" || item.layer === "bottom"
  },
  {
    key: "footwear",
    label: "Calzado",
    shortLabel: "Calzado",
    matches: (item) => item.category === "footwear" || item.layer === "feet"
  }
];

const UPPER_SLOT_KEYS: ReadonlyArray<EditableSingleSlotKey> = ["outerwear", "midLayer", "top"];
const LOWER_SLOT_KEYS: ReadonlyArray<EditableSingleSlotKey> = ["fullBody", "bottom", "footwear"];

const SLOT_META_BY_KEY: Readonly<Record<EditableSingleSlotKey, SlotMeta>> = SINGLE_SLOT_DEFS.reduce(
  (acc, def) => {
    acc[def.key] = def;
    return acc;
  },
  {} as Record<EditableSingleSlotKey, SlotMeta>
);

function formatItemLabel(item: WardrobeItem): string {
  return `${item.subcategory || item.category} — ${item.primaryColor || "sin color"}`;
}

function getUsedItemIds(slots: OutfitSlots): Set<string> {
  const used = new Set<string>();
  for (const def of SINGLE_SLOT_DEFS) {
    const id = slots[def.key];
    if (id) used.add(id);
  }
  for (const id of slots.accessories) {
    if (id) used.add(id);
  }
  return used;
}

interface SlotTileProps {
  label: string;
  shortLabel: string;
  item: WardrobeItem;
  client: WorkerApiClient;
  onClick?: () => void;
}

function SlotTile({ label, shortLabel, item, client, onClick }: SlotTileProps) {
  const [url, setUrl] = useState<string | null>(null);

  useEffect(() => {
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

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!onClick}
      title={onClick ? `Editar ${label}: ${item.subcategory || item.category}` : `${label}: ${item.subcategory || item.category}`}
      className="group relative aspect-square w-full rounded-md bg-surface-garment border border-border-subtle overflow-hidden flex items-center justify-center enabled:hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus transition-colors"
    >
      {url ? (
        <img
          src={url}
          alt={item.subcategory || label}
          className="w-full h-full object-contain p-1.5"
        />
      ) : (
        <span className="text-[11px] text-ink-disabled px-1 text-center">
          {item.subcategory || label}
        </span>
      )}
      <span className="absolute top-1 left-1 rounded bg-surface-elevated border border-border-subtle px-1.5 py-0.5 text-[10px] font-medium text-ink-secondary leading-none">
        {shortLabel}
      </span>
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
  onUpdateSlots?: (nextSlots: OutfitSlots) => void;
  onSave?: () => void;
  saved?: boolean;
  onDelete?: () => void;
  deleting?: boolean;
}

// @sdd BR-STYLIST-04
// @sdd BR-STYLIST-06
export function FlatLayCollage({
  title,
  rationale,
  slots,
  itemsById,
  activeItems,
  client,
  onReplaceSlot,
  onUpdateSlots,
  onSave,
  saved = false,
  onDelete,
  deleting = false
}: FlatLayCollageProps) {
  const [editorOpen, setEditorOpen] = useState(false);
  const [focusedSlot, setFocusedSlot] = useState<EditableSingleSlotKey | "accessories" | null>(null);

  const canEdit = Boolean(onUpdateSlots || onReplaceSlot);

  const resolve = (id: string | null): WardrobeItem | null =>
    id ? itemsById.get(id) ?? null : null;

  const upperEntries = useMemo(
    () =>
      UPPER_SLOT_KEYS.map((key) => ({ key, item: resolve(slots[key]) })).filter(
        (entry): entry is { key: EditableSingleSlotKey; item: WardrobeItem } => entry.item !== null
      ),
    [slots, itemsById]
  );

  const lowerEntries = useMemo(
    () =>
      LOWER_SLOT_KEYS.map((key) => ({ key, item: resolve(slots[key]) })).filter(
        (entry): entry is { key: EditableSingleSlotKey; item: WardrobeItem } => entry.item !== null
      ),
    [slots, itemsById]
  );

  const accessoryItems = useMemo(
    () =>
      slots.accessories
        .map((id) => itemsById.get(id))
        .filter((i): i is WardrobeItem => Boolean(i)),
    [slots.accessories, itemsById]
  );

  const totalGarments = upperEntries.length + lowerEntries.length + accessoryItems.length;

  const applySingleSlotChange = (slotKey: EditableSingleSlotKey, newItemId: string | null) => {
    if (onUpdateSlots) {
      onUpdateSlots({ ...slots, [slotKey]: newItemId });
    } else if (onReplaceSlot) {
      onReplaceSlot(slotKey, newItemId);
    }
  };

  const handleAddSingleSlot = (slotKey: EditableSingleSlotKey) => {
    if (!canEdit) return;
    const def = SLOT_META_BY_KEY[slotKey];
    const used = getUsedItemIds(slots);
    const preferred =
      activeItems.find((item) => def.matches(item) && !used.has(item.itemId)) ??
      activeItems.find((item) => def.matches(item)) ??
      activeItems.find((item) => !used.has(item.itemId)) ??
      activeItems[0];

    if (preferred) {
      applySingleSlotChange(slotKey, preferred.itemId);
    }
    setEditorOpen(true);
    setFocusedSlot(slotKey);
  };

  const handleAddAccessory = () => {
    if (!onUpdateSlots) return;
    const used = getUsedItemIds(slots);
    const candidate =
      activeItems.find(
        (item) => (item.category === "accessory" || item.layer === "accessory") && !used.has(item.itemId)
      ) ?? activeItems.find((item) => !used.has(item.itemId));

    if (!candidate) return;
    onUpdateSlots({
      ...slots,
      accessories: [...slots.accessories, candidate.itemId]
    });
    setEditorOpen(true);
    setFocusedSlot("accessories");
  };

  const handleReplaceAccessory = (index: number, newItemId: string) => {
    if (!onUpdateSlots) return;
    if (!newItemId) {
      onUpdateSlots({
        ...slots,
        accessories: slots.accessories.filter((_, idx) => idx !== index)
      });
      return;
    }
    onUpdateSlots({
      ...slots,
      accessories: slots.accessories.map((id, idx) => (idx === index ? newItemId : id))
    });
  };

  const handleRemoveAccessory = (index: number) => {
    if (!onUpdateSlots) return;
    onUpdateSlots({
      ...slots,
      accessories: slots.accessories.filter((_, idx) => idx !== index)
    });
  };

  const activeSingleSlots = SINGLE_SLOT_DEFS.filter((def) => Boolean(slots[def.key]));
  const missingSingleSlots = SINGLE_SLOT_DEFS.filter((def) => !slots[def.key]);

  const openEditorForSlot = (slotKey: EditableSingleSlotKey | "accessories") => {
    setEditorOpen(true);
    setFocusedSlot(slotKey);
  };

  const renderOptionsForSlot = (matcher: (item: WardrobeItem) => boolean) => {
    const compatible = activeItems.filter(matcher);
    const others = activeItems.filter((item) => !matcher(item));

    if (compatible.length === 0) {
      return activeItems.map((candidate) => (
        <option key={candidate.itemId} value={candidate.itemId}>
          {formatItemLabel(candidate)}
        </option>
      ));
    }

    return (
      <>
        <optgroup label="Compatibles">
          {compatible.map((candidate) => (
            <option key={candidate.itemId} value={candidate.itemId}>
              {formatItemLabel(candidate)}
            </option>
          ))}
        </optgroup>
        {others.length > 0 ? (
          <optgroup label="Resto del armario">
            {others.map((candidate) => (
              <option key={candidate.itemId} value={candidate.itemId}>
                {formatItemLabel(candidate)}
              </option>
            ))}
          </optgroup>
        ) : null}
      </>
    );
  };

  return (
    <article className="rounded-lg border border-border-subtle bg-surface-garment p-4 shadow-low flex flex-col justify-between gap-4">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <span className="text-[11px] font-medium text-ink-secondary">
            {totalGarments} {totalGarments === 1 ? "prenda" : "prendas"}
          </span>
          {canEdit ? (
            <button
              type="button"
              onClick={() => {
                setEditorOpen((prev) => !prev);
                setFocusedSlot(null);
              }}
              aria-expanded={editorOpen}
              className="inline-flex items-center gap-1 rounded-md border border-border-subtle bg-surface-canvas px-2 py-1 text-[11px] font-medium text-ink-secondary hover:border-border-strong hover:text-ink-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-focus transition-colors"
            >
              <SlidersHorizontal className="h-3 w-3" aria-hidden="true" />
              <span>{editorOpen ? "Cerrar editor" : "Editar prendas"}</span>
            </button>
          ) : null}
        </div>

        {/* Banda superior: capas independientes (Exterior + Intermedia + Base) */}
        {upperEntries.length > 0 ? (
          <div
            className={[
              "grid gap-2",
              upperEntries.length >= 3 ? "grid-cols-3" : "grid-cols-2"
            ].join(" ")}
          >
            {upperEntries.map(({ key, item }) => (
              <SlotTile
                key={key}
                label={SLOT_META_BY_KEY[key].label}
                shortLabel={SLOT_META_BY_KEY[key].shortLabel}
                item={item}
                client={client}
                onClick={canEdit ? () => openEditorForSlot(key) : undefined}
              />
            ))}
          </div>
        ) : null}

        {/* Banda inferior: cuerpo entero / parte inferior + calzado */}
        {lowerEntries.length > 0 ? (
          <div
            className={[
              "grid gap-2",
              lowerEntries.length >= 3 ? "grid-cols-3" : "grid-cols-2"
            ].join(" ")}
          >
            {lowerEntries.map(({ key, item }) => (
              <SlotTile
                key={key}
                label={SLOT_META_BY_KEY[key].label}
                shortLabel={SLOT_META_BY_KEY[key].shortLabel}
                item={item}
                client={client}
                onClick={canEdit ? () => openEditorForSlot(key) : undefined}
              />
            ))}
          </div>
        ) : null}

        {/* Accesorios si existen */}
        {accessoryItems.length > 0 ? (
          <div className="grid grid-cols-3 gap-2">
            {accessoryItems.map((acc, idx) => (
              <SlotTile
                key={`${acc.itemId}-${idx}`}
                label="Accesorio"
                shortLabel="Accesorio"
                item={acc}
                client={client}
                onClick={onUpdateSlots ? () => openEditorForSlot("accessories") : undefined}
              />
            ))}
          </div>
        ) : null}

        {/* Panel de edición de composición: número de prendas, tipos y selección */}
        {editorOpen && canEdit ? (
          <div className="rounded-md border border-border-strong bg-surface-base p-3 space-y-3">
            <div className="flex items-center justify-between text-xs">
              <span className="font-medium text-ink-primary">Composición del look</span>
              <button
                type="button"
                onClick={() => {
                  setEditorOpen(false);
                  setFocusedSlot(null);
                }}
                className="text-ink-secondary underline"
              >
                Listo
              </button>
            </div>

            {activeSingleSlots.length > 0 || slots.accessories.length > 0 ? (
              <div className="space-y-2">
                {activeSingleSlots.map((def) => {
                  const isFocused = focusedSlot === def.key;
                  return (
                    <div
                      key={def.key}
                      className={[
                        "space-y-1 rounded-md p-1.5",
                        isFocused ? "bg-surface-elevated border border-border-strong" : ""
                      ].join(" ")}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-medium text-ink-secondary">
                          {def.label}
                        </span>
                        <button
                          type="button"
                          onClick={() => applySingleSlotChange(def.key, null)}
                          aria-label={`Quitar ${def.label}`}
                          className="inline-flex items-center gap-0.5 text-[11px] text-ink-secondary hover:text-status-error transition-colors"
                        >
                          <X className="h-3 w-3" aria-hidden="true" />
                          <span>Quitar</span>
                        </button>
                      </div>
                      <select
                        aria-label={`Elegir prenda para ${def.label}`}
                        value={slots[def.key] ?? ""}
                        onChange={(e) => applySingleSlotChange(def.key, e.target.value || null)}
                        className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
                      >
                        <option value="">Vaciar slot</option>
                        {renderOptionsForSlot(def.matches)}
                      </select>
                    </div>
                  );
                })}

                {onUpdateSlots
                  ? slots.accessories.map((accId, idx) => (
                      <div
                        key={`acc-${idx}`}
                        className={[
                          "space-y-1 rounded-md p-1.5",
                          focusedSlot === "accessories"
                            ? "bg-surface-elevated border border-border-strong"
                            : ""
                        ].join(" ")}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-medium text-ink-secondary">
                            Accesorio {slots.accessories.length > 1 ? idx + 1 : ""}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleRemoveAccessory(idx)}
                            aria-label={`Quitar Accesorio ${idx + 1}`}
                            className="inline-flex items-center gap-0.5 text-[11px] text-ink-secondary hover:text-status-error transition-colors"
                          >
                            <X className="h-3 w-3" aria-hidden="true" />
                            <span>Quitar</span>
                          </button>
                        </div>
                        <select
                          aria-label={`Elegir prenda para Accesorio ${idx + 1}`}
                          value={accId}
                          onChange={(e) => handleReplaceAccessory(idx, e.target.value)}
                          className="w-full rounded-md border border-border-subtle bg-surface-canvas px-2 py-1.5 text-xs text-ink-primary"
                        >
                          {renderOptionsForSlot(
                            (item) => item.category === "accessory" || item.layer === "accessory"
                          )}
                        </select>
                      </div>
                    ))
                  : null}
              </div>
            ) : (
              <p className="text-xs text-ink-secondary">
                No hay prendas en este look. Añade un tipo abajo.
              </p>
            )}

            {activeItems.length > 0 && (missingSingleSlots.length > 0 || onUpdateSlots) ? (
              <div className="border-t border-border-subtle pt-2.5 space-y-1.5">
                <span className="block text-[11px] font-medium text-ink-secondary">
                  Añadir tipo de prenda
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {missingSingleSlots.map((def) => (
                    <button
                      key={def.key}
                      type="button"
                      onClick={() => handleAddSingleSlot(def.key)}
                      className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface-canvas px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-border-strong hover:text-ink-primary transition-colors"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>{def.shortLabel}</span>
                    </button>
                  ))}
                  {onUpdateSlots ? (
                    <button
                      type="button"
                      onClick={handleAddAccessory}
                      className="inline-flex items-center gap-1 rounded-full border border-border-subtle bg-surface-canvas px-2.5 py-1 text-[11px] font-medium text-ink-secondary hover:border-border-strong hover:text-ink-primary transition-colors"
                    >
                      <Plus className="h-3 w-3" aria-hidden="true" />
                      <span>Accesorio</span>
                    </button>
                  ) : null}
                </div>
              </div>
            ) : null}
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
