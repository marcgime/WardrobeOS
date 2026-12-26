# 03 — Layout y distribución espacial — WardrobeOS

Define la distribución responsive (móvil *touch-first* frente a escritorio panorámico), la navegación adaptativa y las proporciones de rejilla para WardrobeOS.

---

## 1. Breakpoints y conmutación de layout

| Breakpoint | Rango | Navegación | Armario | Revisión | Looks |
|---|---|---|---|---|---|
| **Móvil (`compact`)** | `< 640 px` | Barra inferior fija (*Armario*, *Añadir*, *Looks*, *Perfil/Admin*) con `safe-area-inset-bottom` | 2–3 columnas `1:1` sobre `color.surface.garmentCanvas` | Cartas apiladas tipo *Tinder* con swipe y botones grandes | Carrusel horizontal de 1 collage vertical por pantalla |
| **Tablet (`medium`)** | `640–1023 px` | Barra inferior fija o lateral compacta | 3–4 columnas `1:1` + barra de filtros superior | Cartas centradas o cuadrícula editable | 2 looks en paralelo |
| **Escritorio (`expanded` / `large`)** | `≥ 1024 px` | Barra lateral izquierda compacta fija + área principal ancha (`maxContentWidth`) | 5–6 columnas `1:1` + panel lateral de filtros siempre visible | Tabla/cuadrícula editable por lotes (10–20 prendas visibles) | Cuadrícula comparativa de 2–4 looks simultáneos |

---

## 2. Rejilla, densidad y proporción de prendas

- **Unidad modular:** múltiplos de `layout.unit` (4 px / 8 px) mediante los tokens `space.*`.
- **Tarjetas de prenda:** proporción estricta `1:1` (`aspect-square`) sobre `color.surface.garmentCanvas` con respiro interno para que la silueta recortada destaque sin ruido visual.
- **Collage *flat-lay*:** composición vertical en 3 bandas lógicas (superior: `outerwear` + `midLayer`/`top`; centro: `bottom` o `fullBody`; inferior/lateral: `footwear` + `accessories[]`), con pie compacto reservado únicamente al título corto y `rationale` de 1 línea.

---

## 3. Comportamiento de scroll y áreas seguras

- Sin scroll horizontal accidental fuera de carruseles explícitos (chips de filtro en móvil o carrusel de looks).
- En modo PWA `standalone` (iOS/Android), las barras fija superior e inferior respetan `env(safe-area-inset-top)` y `env(safe-area-inset-bottom)`.
