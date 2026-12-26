# 02 — Tokens Semánticos — WardrobeOS

Semántica y reglas de uso de los tokens. **Este documento no contiene valores**: los valores viven en `tokens.json`.

---

## 1. Convención de Nombres

```
<grupo>.<subgrupo>.<rol>
```

Ejemplos: `colors.background.primary`, `spacing.md`, `typography.font_family_sans`, `radius.lg`.

Reglas de nomenclatura:
- Los identificadores describen el **rol semántico**, nunca el valor literal (`primary`, no `blue600`).
- Un token nuevo no puede duplicar el propósito de otro existente.
- Prohibido renombrar un token sin actualizar simultáneamente `06-code-mapping.md` y la capa de estilos.

---

## 2. Grupos de Tokens

| Grupo | Contenido Semántico | Prohibición |
|---|---|---|
| `colors` | Superficies, texto, bordes, marcas y estados | Valores sueltos sin rol asignado |
| `typography` | Familias, escala de tamaños, pesos e interlineados | Tamaños puntuales inventados para una sola vista |
| `spacing` | Escala modular de márgenes y paddings | Márgenes asimétricos no justificados |
| `radius` | Curvaturas de borde estandarizadas | Radios caprichosos por elemento |
| `motion` | Duraciones y curvas de transición | Animaciones bloqueantes o infinitas |

---

## 3. Anti-Patrones Estrictamente Prohibidos

- Códigos HEX (`#...`) o valores RGB literales hardcodeados en HTML, componentes o estilos en línea.
- Clases utilitarias con valores arbitrarios (ej. `text-[17px]` o `bg-[#0B0E14]`) fuera de la escala de `tokens.json`.
- Margen o espaciado arbitrario fuera de la escala `space.*`.
- Uso de colores de marca para fondos de grandes bloques de texto afectando la legibilidad.
