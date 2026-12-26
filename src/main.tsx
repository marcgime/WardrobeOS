import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "@/core/theme/tokens.css";
import { App } from "./App";

// Si un despliegue nuevo cambia los hashes de chunks dinámicos mientras una pestaña vieja sigue abierta, recarga una vez
window.addEventListener("vite:preloadError", () => {
  const key = "wardrobeos:chunk-reloaded";
  if (!sessionStorage.getItem(key)) {
    sessionStorage.setItem(key, "1");
    window.location.reload();
  }
});

const rootEl = document.getElementById("root");
if (!rootEl) {
  throw new Error("No se encontró el contenedor #root.");
}

createRoot(rootEl).render(
  <StrictMode>
    <App />
  </StrictMode>
);
