import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { GarmentDetailModal } from "@/features/wardrobe/components/GarmentDetailModal";
import type { WorkerApiClient } from "@/core/api/workerClient";
import type { WardrobeItem } from "@/core/types/domain";

const mockClient = {
  fetchBlob: vi.fn().mockResolvedValue({ ok: false, error: { code: "ERR", message: "offline" } })
} as unknown as WorkerApiClient;

const sampleItem: WardrobeItem = {
  itemId: "item-1",
  ownerId: "uid-1",
  imageUrl: "/api/r2/object/item-1",
  imageKey: "uid-1/item-1.webp",
  status: "active",
  category: "top",
  subcategory: "camisa",
  layer: "base",
  primaryColor: "blanco",
  secondaryColors: [],
  fit: "regular",
  material: "algodón",
  seasons: ["spring"],
  styleTags: ["casual"],
  pattern: "solid",
  userNotes: "",
  createdAt: "2026-12-26T00:00:00.000Z",
  updatedAt: "2026-12-26T00:00:00.000Z"
};

describe("MOD-wardrobe: GarmentDetailModal", () => {
  it("permite editar campos y guardar los cambios invocando onSave y cerrando el modal", async () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <GarmentDetailModal
        item={sampleItem}
        workerClient={mockClient}
        onSave={onSave}
        onClose={onClose}
      />
    );

    fireEvent.change(screen.getByLabelText("Subcategoría"), {
      target: { value: "camisa oxford" }
    });
    fireEvent.change(screen.getByLabelText("Color principal"), {
      target: { value: "azul cielo" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Verano" }));
    fireEvent.click(screen.getByRole("button", { name: "Guardar cambios" }));

    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        "item-1",
        expect.objectContaining({
          subcategory: "camisa oxford",
          primaryColor: "azul cielo",
          seasons: ["spring", "summer"]
        })
      );
    });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("permite descartar los cambios sin invocar onSave", () => {
    const onSave = vi.fn().mockResolvedValue(undefined);
    const onClose = vi.fn();

    render(
      <GarmentDetailModal
        item={sampleItem}
        workerClient={mockClient}
        onSave={onSave}
        onClose={onClose}
      />
    );

    fireEvent.change(screen.getByLabelText("Subcategoría"), {
      target: { value: "chaqueta" }
    });
    fireEvent.click(screen.getByRole("button", { name: "Descartar" }));

    expect(onSave).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
