import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { FlatLayCollage } from "@/features/stylist/components/FlatLayCollage";
import type { WorkerApiClient } from "@/core/api/workerClient";
import type { OutfitSlots, WardrobeItem } from "@/core/types/domain";

const mockClient = {
  fetchBlob: vi.fn().mockResolvedValue({ ok: false, error: { code: "NOT_FOUND", message: "" } })
} as unknown as WorkerApiClient;

const emptySlots: OutfitSlots = {
  outerwear: null,
  midLayer: null,
  top: null,
  bottom: null,
  fullBody: null,
  footwear: null,
  accessories: []
};

const emptyItems: WardrobeItem[] = [];
const emptyMap = new Map<string, WardrobeItem>();

describe("MOD-stylist: FlatLayCollage (eliminar look guardado)", () => {
  it("muestra el botón Eliminar cuando recibe onDelete e invoca el callback al pulsarlo", () => {
    const onDelete = vi.fn();
    render(
      <FlatLayCollage
        title="Look (Libre)"
        rationale="Combinación minimalista."
        slots={emptySlots}
        itemsById={emptyMap}
        activeItems={emptyItems}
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
        itemsById={emptyMap}
        activeItems={emptyItems}
        client={mockClient}
        onDelete={vi.fn()}
        deleting
      />
    );

    const deleteButton = screen.getByRole("button", { name: "Eliminar Look (Tendencias)" });
    expect(deleteButton).toBeDisabled();
    expect(deleteButton).toHaveTextContent("Eliminando…");
  });
});
