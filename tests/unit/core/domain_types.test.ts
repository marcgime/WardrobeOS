import { describe, expect, it } from "vitest";
import { err, ok, type WardrobeDomainTypes } from "@/core/types/domain";
import { readPublicFirebaseConfig } from "@/core/firebase/firebaseApp";

describe("MOD-core: domain types y configuración pública de Firebase", () => {
  it("expone helpers Result ok/err tipados", () => {
    const success = ok({ id: "item-1" });
    const failure = err({ code: "ERROR" });

    expect(success.ok).toBe(true);
    if (success.ok) {
      expect(success.value.id).toBe("item-1");
    }
    expect(failure.ok).toBe(false);
    if (!failure.ok) {
      expect(failure.error.code).toBe("ERROR");
    }
  });

  it("construye firebaseConfig válido solo con variables públicas VITE_FIREBASE_*", () => {
    const cfg = readPublicFirebaseConfig({
      VITE_FIREBASE_API_KEY: "public-api-key",
      VITE_FIREBASE_AUTH_DOMAIN: "wardrobe-os.firebaseapp.com",
      VITE_FIREBASE_PROJECT_ID: "wardrobe-os",
      VITE_FIREBASE_APP_ID: "1:123:web:abc"
    });

    expect(cfg.projectId).toBe("wardrobe-os");
    expect(cfg.apiKey).toBe("public-api-key");
  });

  it("lanza error explícito si faltan variables públicas obligatorias", () => {
    expect(() => readPublicFirebaseConfig({})).toThrow(/VITE_FIREBASE_API_KEY/);
  });

  it("modela correctamente los tipos canónicos de WardrobeDomainTypes", () => {
    const sample: WardrobeDomainTypes["trends"] = {
      seasonLabel: "Invierno 2026-2027",
      summaryPrompt: "Siluetas relajadas y neutros cálidos.",
      updatedBy: "admin-uid",
      updatedAt: "2026-12-26T10:00:00.000Z"
    };
    expect(sample.seasonLabel).toBe("Invierno 2026-2027");
  });
});
