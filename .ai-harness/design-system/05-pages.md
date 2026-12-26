# 05 — Blueprint de páginas y vistas — WardrobeOS

Arquitectura de vistas y flujos de pantalla de WardrobeOS, sin repetir valores visuales literales.

---

## 1. Mapa de vistas

| Ruta | Vista | Acceso | Componentes principales |
|---|---|---|---|
| `/login` | Acceso con Google | Público | `DS-INPUT-BUTTON`, `DS-FEEDBACK-BANNER` |
| `/pending` | Espera de aprobación / acceso denegado | Autenticado (`pending` o `rejected`) | `DS-FEEDBACK-BANNER`, botón de cierre de sesión |
| `/wardrobe` | Armario principal (inventario `active`) | `approved` | `DS-LAYOUT-SHELL`, `DS-WARDROBE-FILTER-BAR`, `DS-WARDROBE-CARD` |
| `/wardrobe/:itemId` | Ficha de detalle de prenda | `approved` | Imagen 1:1, atributos editables, acción «Generar look con esta prenda» y borrado en cascada |
| `/ingest` | Subida individual / por lotes + cola secuencial | `approved` | Selector cámara/galería/lotes, `DS-INGEST-QUEUE-PROGRESS` |
| `/ingest/review` | Revisión rápida de `draft_pending_review` | `approved` | `DS-INGEST-REVIEW-CARD` (móvil) / `DS-INGEST-REVIEW-TABLE` (escritorio) |
| `/stylist` | Estilista IA y generador de looks | `approved` | Selector de prenda base, conmutador `trends` / `free_combo`, carrusel o cuadrícula de `DS-STYLIST-FLATLAY` |
| `/looks` | Looks guardados (`outfits`) | `approved` | Cuadrícula/lista de `DS-STYLIST-FLATLAY` con filtro de favoritos |
| `/admin` | Panel de administración | Solo `role: "admin"` | `DS-ADMIN-USER-LIST`, `DS-ADMIN-TRENDS-CARD` |

---

## 2. Principios de interacción

- **Cero fricción visual:** las fotos recortadas sobre lienzo blanco son las protagonistas; los metadatos se muestran con tipografía limpia y chips compactos.
- **Feedback inmediato y no bloqueante:** el pipeline de imagen muestra fase exacta por prenda y nunca pierde una foto si falla la IA de visión.
- **Acciones destructivas seguras:** descartar un borrador o eliminar una prenda en cascada (R2 + Firestore + `outfits`) informa claramente del impacto.
