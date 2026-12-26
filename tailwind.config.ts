import type { Config } from "tailwindcss";
import tokens from "./.ai-harness/design-system/tokens.json";

const config: Config = {
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        surface: {
          canvas: tokens.color.surface.canvas,
          base: tokens.color.surface.base,
          elevated: tokens.color.surface.elevated,
          inset: tokens.color.surface.inset,
          garment: tokens.color.surface.garmentCanvas,
          overlay: tokens.color.surface.overlay
        },
        border: {
          subtle: tokens.color.border.subtle,
          strong: tokens.color.border.strong,
          focus: tokens.color.border.focus
        },
        ink: {
          primary: tokens.color.text.primary,
          secondary: tokens.color.text.secondary,
          disabled: tokens.color.text.disabled,
          onAccent: tokens.color.text.onAccent,
          accent: tokens.color.text.accent
        },
        accent: {
          DEFAULT: tokens.color.accent.base,
          hover: tokens.color.accent.hover,
          pressed: tokens.color.accent.pressed,
          soft: tokens.color.accent.soft,
          onAccent: tokens.color.accent.onAccent
        },
        status: {
          success: tokens.color.status.success,
          warning: tokens.color.status.warning,
          error: tokens.color.status.error,
          info: tokens.color.status.info
        }
      },
      fontFamily: {
        sans: [tokens.type.family.primary, "system-ui", "-apple-system", "sans-serif"],
        mono: [tokens.type.family.mono, "ui-monospace", "monospace"]
      },
      borderRadius: {
        sm: `${tokens.radius.sm}px`,
        md: `${tokens.radius.md}px`,
        lg: `${tokens.radius.lg}px`,
        full: `${tokens.radius.full}px`
      },
      boxShadow: {
        low: tokens.elevation.low,
        medium: tokens.elevation.medium,
        high: tokens.elevation.high
      },
      maxWidth: {
        content: `${tokens.layout.maxContentWidth}px`
      }
    }
  },
  plugins: []
};

export default config;
