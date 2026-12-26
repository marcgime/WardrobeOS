# Plataformas y matriz de soporte — WardrobeOS

Plataformas soportadas, modos de interacción, requisitos PWA y restricciones del entorno operativo.

---

## 1. Matriz de plataformas

| Plataforma | Entrada principal | Navegación / Layout | Restricciones críticas |
|---|---|---|---|
| **Web PWA (iOS Safari)** | Táctil (*touch-first*) | Barra inferior fija; cuadrícula 2–3 columnas; revisión tipo cartas; carrusel de looks | Memoria estricta en Canvas/WASM: lotes > 5 fotos en cola secuencial (1 en 1) con `URL.revokeObjectURL`; soporte HEIC/HEIF mediante `heic2any` |
| **Web PWA (Android Chrome)** | Táctil (*touch-first*) | Barra inferior fija; cuadrícula 2–3 columnas; revisión tipo cartas; carrusel de looks | Instalación `standalone` vía `vite-plugin-pwa`; caché offline de assets y WebP visitados |
| **Web escritorio (Chrome, Edge, Safari, Firefox)** | Ratón y teclado | Barra lateral izquierda compacta; cuadrícula 5–6 columnas + filtros fijos; revisión en tabla por lotes; 2–4 looks en paralelo | Navegación completa por teclado (Tab/Enter/Esc) y foco visible |
| **Cloudflare Pages** | Hosting estático CI/CD | Despliegue continuo desde GitHub (`main`) | Sin secretos privados en variables `VITE_*` |
| **Cloudflare Workers** | Runtime *edge* HTTP | Proxy API (`/api/r2/*`, `/api/ai/*`, `/api/admin/*`) | Tiempo de CPU acotado; secretos gestionados vía Wrangler Secrets; validación JWT en cada petición |

---

## 2. Requisitos PWA y caché offline

- Configurar `vite-plugin-pwa` con manifest completo (`display: "standalone"`, iconos `192×192` y `512×512`, `theme_color` blanco/neutro coherente con `tokens.json`).
- Cachear assets estáticos de la aplicación y las imágenes WebP de R2 ya visitadas (que sirven cabecera `Cache-Control: public, max-age=31536000, immutable`) para apertura instantánea desde la pantalla de inicio móvil.

---

## 3. Reglas transversales y accesibilidad

- **Degradación elegante:** si el navegador no soporta un formato o falla un proveedor de IA externo, el sistema informa con un mensaje claro y permite continuar manualmente sin perder datos.
- **Accesibilidad universal:** todos los controles interactivos (filtros, cartas de revisión, slots del collage, acciones de admin) deben ser navegables con teclado estándar y mantener contraste mínimo WCAG AA.
- **Área segura móvil:** respetar `env(safe-area-inset-top)` y `env(safe-area-inset-bottom)` en la barra inferior y cabeceras en modo PWA `standalone` en iOS.
