import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FlatLayCollage } from "@/features/stylist/components/FlatLayCollage";
import type { WorkerApiClient } from "@/core/api/workerClient";
import type { OutfitSlots, WardrobeItem } from "@/core/types/domain";

const mockClient = {
  fetchBlob: vi.fn().mockResolvedValue({ ok: false, error: { code: "NOT_FOUND", message: "" } })
} as unknown as WorkerApiClient;

function makeItem(partial: Partial<WardrobeItem> & { itemId: string; subcategory: string }): WardrobeItem {
  return {
    ownerId: "uid-1",
    imageUrl: `/api/r2/object/${partial.itemId}`,
    imageKey: `uid-1/${partial.itemId}.webp`,
    status: "active",
    category: "top",
    layer: "base",
    primaryColor: "negro",
    secondaryColors: [],
    fit: "regular",
    material: "algodón",
    seasons: ["autumn", "winter"],
    styleTags: ["casual"],
    pattern: "solid",
    createdAt: "2026-12-26T00:00:00.000Z",
    updatedAt: "2026-12-26T00:00:00.000Z",
    ...partial
  };
}

const outerItem = makeItem({
  itemId: "item-outer",
  category: "outerwear",
  layer: "outer",
  subcategory: "abrigo lana"
});
const midItem = makeItem({
  itemId: "item-mid",
  category: "top",
  layer: "mid",
  subcategory: "jersey punto"
});
const baseItem = makeItem({
  itemId: "item-base",
  category: "top",
  layer: "base",
  subcategory: "camiseta blanca"
});
const bottomItem = makeItem({
  itemId: "item-bottom",
  category: "bottom",
  layer: "bottom",
  subcategory: "vaquero recto"
});
const feetItem = makeItem({
  itemId: "item-feet",
  category: "footwear",
  layer: "feet",
  subcategory: "botín cuero"
});
const accItem = makeItem({
  itemId: "item-acc",
  category: "accessory",
  layer: "accessory",
  subcategory: "bufanda gris"
});

const allItems = [outerItem, midItem, baseItem, bottomItem, feetItem, accItem];
const allItemsMap = new Map(allItems.map((i) => [i.itemId, i]));

const emptySlots: OutfitSlots = {
  outerwear: null,
  midLayer: null,
  top: null,
  bottom: null,
  fullBody: null,
  footwear: null,
  accessories: []
};

describe("MOD-stylist: FlatLayCollage", () => {
  it("muestra el botón Eliminar cuando recibe onDelete e invoca el callback al pulsarlo", () => {
    const onDelete = vi.fn();
    render(
      <FlatLayCollage
        title="Look (Libre)"
        rationale="Combinación minimalista."
        slots={emptySlots}
        itemsById={allItemsMap}
        activeItems={allItems}
        client={mockClient}
        onDelete={onDelete}
      />
    );

    const deleteButton = screen.getByRole("button", { name: "Eliminar Look (Libre)" });
    expect(deleteButton).toBeEnabled();
    fireEvent.click(deleteButton);
    expect(onDelete).toHaveBeenCalledTimes(1);
  });

  it("deshabilita el botón y muestra estado de carga mientras deleting es true", () => {
    render(
      <FlatLayCollage
        title="Look (Tendencias)"
        rationale="Tonos neutros."
        slots={emptySlots}
        itemsById={allItemsMap}
        activeItems={allItems}
        client={mockClient}
        onDelete={vi.fn()}
        deleting
      />
    );

    const deleteButton = screen.getByRole("button", { name: "Eliminar Look (Tendencias)" });
    expect(deleteButton).toBeDisabled();
    expect(deleteButton).toHaveTextContent("Eliminando…");
  });

  it("renderiza simultáneamente las 5 prendas de un look con capas completas sin ocultar capa intermedia ni base", () => {
    const fiveLayerSlots: OutfitSlots = {
      outerwear: outerItem.itemId,
      midLayer: midItem.itemId,
      top: baseItem.itemId,
      bottom: bottomItem.itemId,
      fullBody: null,
      footwear: feetItem.itemId,
      accessories: []
    };

    render(
      <FlatLayCollage
        title="Look invierno completo"
        rationale="Capas equilibradas para frío."
        slots={fiveLayerSlots}
        itemsById={allItemsMap}
        activeItems={allItems}
        client={mockClient}
      />
    );

    expect(screen.getByText("5 prendas")).toBeInTheDocument();
    expect(screen.getByText("Exterior")).toBeInTheDocument();
    expect(screen.getByText("Intermedia")).toBeInTheDocument();
    expect(screen.getByText("Base")).toBeInTheDocument();
    expect(screen.getByText("Inferior")).toBeInTheDocument();
    expect(screen.getByText("Calzado")).toBeInTheDocument();
    expect(screen.getByText("abrigo lana")).toBeInTheDocument();
    expect(screen.getByText("jersey punto")).toBeInTheDocument();
    expect(screen.getByText("camiseta blanca")).toBeInTheDocument();
  });

  it("permite añadir y quitar tipos de prenda y accesorios desde el editor de composición", () => {
    const onUpdateSlots = vi.fn();
    const initialSlots: OutfitSlots = {
      outerwear: null,
      midLayer: null,
      top: baseItem.itemId,
      bottom: bottomItem.itemId,
      fullBody: null,
      footwear: feetItem.itemId,
      accessories: []
    };

    render(
      <FlatLayCollage
        title="Look editable"
        rationale="Editable por capas."
        slots={initialSlots}
        itemsById={allItemsMap}
        activeItems={allItems}
        client={mockClient}
        onUpdateSlots={onUpdateSlots}
      />
    );

    expect(screen.getByText("3 prendas")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Editar prendas" }));

    // Añadir capa intermedia
    fireEvent.click(screen.getByRole("button", { name: "Intermedia" }));
    expect(onUpdateSlots).toHaveBeenLastCalledWith({
      ...initialSlots,
      midLayer: midItem.itemId
    });

    // Añadir accesorio
    fireEvent.click(screen.getByRole("button", { name: "Accesorio" }));
    expect(onUpdateSlots).toHaveBeenLastCalledWith({
      ...initialSlots,
      accessories: [accItem.itemId]
    });

    // Quitar calzado
    fireEvent.click(screen.getByRole("button", { name: "Quitar Calzado" }));
    expect(onUpdateSlots).toHaveBeenLastCalledWith({
      ...initialSlots,
      footwear: null
    });
  });
});
