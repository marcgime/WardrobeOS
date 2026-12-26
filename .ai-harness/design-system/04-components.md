# 04 — Componentes visuales del sistema (`DS-*`) — WardrobeOS

Inventario canónico de componentes reutilizables de WardrobeOS. Todos consumen exclusivamente tokens de `tokens.json`.

---

## 1. Convención de identificadores

```text
DS-<ÁMBITO>-<NOMBRE>
```

Ámbitos: `LAYOUT`, `NAV`, `INPUT`, `FEEDBACK`, `DATA`, `WARDROBE`, `INGEST`, `STYLIST`, `ADMIN`.

---

## 2. Inventario de componentes canónicos

| ID | Nombre | Propósito | Estados |
|---|---|---|---|
| `DS-LAYOUT-SHELL` | Contenedor adaptativo | Shell con barra inferior fija en móvil y barra lateral compacta en escritorio | `default`, `pending_access` |
| `DS-NAV-ADAPTIVE` | Navegación adaptativa | Acceso a *Armario*, *Añadir*, *Looks* y *Perfil/Admin* (oculta *Admin* si `role != admin`) | `default`, `active`, `focus` |
| `DS-INPUT-BUTTON` | Botón de acción | Disparador primario (acento carbón), secundario (borde sutil) y destructivo | `default`, `hover`, `focus`, `disabled`, `loading` |
| `DS-INPUT-CHIP` | Chip de filtro / atributo | Selección rápida de categoría, color, temporada o edición de tags IA | `default`, `selected`, `editable`, `focus` |
| `DS-FEEDBACK-BANNER` | Banner contextual | Avisos de estado `pending`, fallback manual de IA o errores de red | `info`, `warning`, `error`, `success` |
| `DS-WARDROBE-CARD` | Tarjeta de prenda 1:1 | Miniatura WebP cuadrada sobre `garmentCanvas` con etiqueta discreta | `default`, `hover`, `selected`, `loading` |
| `DS-WARDROBE-FILTER-BAR` | Panel / barra de filtros | Filtros por `category`, `primaryColor` y `seasons` (horizontal móvil / lateral escritorio) | `default`, `filtered`, `empty` |
| `DS-INGEST-QUEUE-PROGRESS` | Indicador de cola secuencial | Progreso `i / N` del pipeline local (HEIC → Canvas → WASM → WebP → R2 → Visión) | `processing`, `fallback_manual`, `done`, `error` |
| `DS-INGEST-REVIEW-CARD` | Carta de revisión (móvil) | Tarjeta deslizable tipo *Tinder* con foto 1:1, chips editables y acciones aprobar/descartar | `default`, `swiping_approve`, `swiping_discard`, `editing` |
| `DS-INGEST-REVIEW-TABLE` | Tabla editable por lotes (escritorio) | Cuadrícula/tabla para revisar, editar y aprobar o descartar múltiples `draft_pending_review` | `default`, `editing`, `saving`, `empty` |
| `DS-STYLIST-FLATLAY` | Collage visual *flat-lay* | Composición espacial por capas sobre fondo blanco con título corto, `rationale` y slots clicables para sustitución manual | `default`, `slot_selecting`, `saving`, `favorite` |
| `DS-ADMIN-USER-LIST` | Tabla de lista blanca | Listado filtrable (`pending`, `approved`, `rejected`) con botones de aprobar/revocar en un clic | `default`, `updating`, `empty` |
| `DS-ADMIN-TRENDS-CARD` | Editor de caché de tendencias | Visualización de `trends/current_season`, fecha de actualización, edición manual y refresco automático | `default`, `editing`, `refreshing` |

---

## 3. Reglas de construcción

1. **Aislamiento funcional:** los componentes `DS-*` reciben props y callbacks; nunca invocan Firebase ni el Worker directamente.
2. **Cero valores literales:** ningún componente hardcodea colores HEX ni espaciados mágicos fuera de las clases/variables mapeadas a `tokens.json`.
3. **Accesibilidad obligatoria:** foco visible (`border.focus`), navegación completa con teclado (`Tab`, `Enter`, `Escape`) y contraste mínimo WCAG AA (4.5:1).
