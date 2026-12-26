# 06 — Correspondencia con el Código (Web / Tailwind css)

Traza cómo cada token de `tokens.json` llega al código fuente web y se verifica por `preflight`.

---

## 1. Cadena de Trazabilidad

```
tokens.json → tema/variables (Tailwind CSS) → componente web → spec (MOD-stylist) → preflight (04_ui_tokens)
```

| Token (`tokens.json`) | Variable / Clave (Tailwind CSS) | Elemento Web | Spec | Verificación |
|---|---|---|---|---|
| `$schema` | `--$schema` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.surface.canvas` | `--color-surface-canvas` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.surface.base` | `--color-surface-base` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.surface.elevated` | `--color-surface-elevated` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.surface.inset` | `--color-surface-inset` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.surface.overlay` | `--color-surface-overlay` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.border.subtle` | `--color-border-subtle` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.border.strong` | `--color-border-strong` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.border.focus` | `--color-border-focus` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.text.primary` | `--color-text-primary` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.text.secondary` | `--color-text-secondary` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.text.disabled` | `--color-text-disabled` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.text.onAccent` | `--color-text-onAccent` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.text.accent` | `--color-text-accent` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |
| `color.accent.base` | `--color-accent-base` | *(Componente UI)* | `MOD-stylist` | `preflight 04_ui_tokens` |

---

## 2. Reglas de Mapeo

1. **Cero HEX literal en HTML/JS/CSS:** Prohibido escribir códigos de color hexadecimales directos en archivos `.html`, `.vue`, `.tsx`, `.py` o plantillas. Deben consumirse siempre a través de las variables CSS de tokens o clases configuradas.
2. **Actualización atómica:** Cualquier adición o modificación en `tokens.json` debe reflejarse en la hoja de estilos raíz (`tokens.css` o `tailwind.config.js`) y en este documento en el mismo commit.
3. **Verificación automatizada:** El check 04_ui_tokens de `preflight` analiza el código buscando expresiones regulares de color literal y falla la build si se detectan transgresiones.
