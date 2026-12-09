import type { Config } from "tailwindcss";
import tailwindcssAnimate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
    "./app/**/*.{ts,tsx}",
    "./src/**/*.{ts,tsx}",
  ],
  prefix: "",
  theme: {
    container: {
      center: true,
      padding: {
        DEFAULT: "1rem",
        md: "1.25rem",
        lg: "1.5rem",
      },
      screens: {
        "2xl": "1280px",
      },
    },
    extend: {
      fontFamily: {
        // DESIGN.md §3: PT Sans body, Crimson Pro display, Spline Sans Mono metrics.
        // Kannada falls back to Noto Sans Kannada only for glyphs the Latin faces lack.
        sans: ["'PT Sans'", "'Noto Sans Kannada'", "sans-serif"],
        display: ["'Crimson Pro'", "'Noto Sans Kannada'", "serif"],
        serif: ["'Crimson Pro'", "'Noto Sans Kannada'", "serif"],
        mono: ["'Spline Sans Mono'", "'Noto Sans Kannada'", "monospace"],
      },
      // Named micro-type for badges, uppercase labels and meta rows, replacing
      // ad-hoc text-[10px] / text-[11px] (DESIGN.md §3).
      fontSize: {
        label: ["10px", { lineHeight: "1.2", letterSpacing: "0.04em" }],
        meta: ["11px", { lineHeight: "1.35" }],
      },
      colors: {
        border: "var(--outline-variant)",
        input: "var(--outline-variant)",
        ring: "var(--primary)",
        background: "var(--background)",
        foreground: "var(--on-background)",
        primary: {
          DEFAULT: "var(--primary)",
          foreground: "var(--on-primary)",
          container: "var(--primary-container)",
          "on-container": "var(--on-primary-container)",
        },
        secondary: {
          DEFAULT: "var(--secondary)",
          foreground: "var(--on-secondary)",
          container: "var(--secondary-container)",
          "on-container": "var(--on-secondary-container)",
        },
        tertiary: {
          DEFAULT: "var(--tertiary)",
          foreground: "var(--on-tertiary)",
          container: "var(--tertiary-container)",
          "on-container": "var(--on-tertiary-container)",
        },
        destructive: {
          DEFAULT: "var(--error)",
          foreground: "var(--on-error)",
          container: "var(--error-container)",
          "on-container": "var(--on-error-container)",
        },
        success: {
          DEFAULT: "var(--success)",
          foreground: "var(--on-success)",
          container: "var(--success-container)",
          "on-container": "var(--on-success-container)",
        },
        warning: {
          DEFAULT: "var(--warning)",
          foreground: "var(--on-warning)",
          container: "var(--warning-container)",
          "on-container": "var(--on-warning-container)",
        },
        upi: {
          DEFAULT: "var(--upi)",
          foreground: "var(--on-upi)",
          container: "var(--upi-container)",
          "on-container": "var(--on-upi-container)",
        },
        muted: {
          DEFAULT: "var(--surface-container-high)",
          foreground: "var(--on-surface-variant)",
        },
        accent: {
          DEFAULT: "var(--surface-container-high)",
          foreground: "var(--on-surface)",
        },
        popover: {
          DEFAULT: "var(--surface-container-lowest)",
          foreground: "var(--on-surface)",
        },
        card: {
          DEFAULT: "var(--surface-container-lowest)",
          foreground: "var(--on-surface)",
        },
        surface: {
          DEFAULT: "var(--surface)",
          dim: "var(--surface-dim)",
          bright: "var(--surface-bright)",
          lowest: "var(--surface-container-lowest)",
          low: "var(--surface-container-low)",
          container: "var(--surface-container)",
          high: "var(--surface-container-high)",
          highest: "var(--surface-container-highest)",
          variant: "var(--surface-variant)",
        },
        "surface-container": {
          DEFAULT: "var(--surface-container)",
          lowest: "var(--surface-container-lowest)",
          low: "var(--surface-container-low)",
          high: "var(--surface-container-high)",
          highest: "var(--surface-container-highest)",
        },
        "on-surface": {
          DEFAULT: "var(--on-surface)",
          variant: "var(--on-surface-variant)",
        },
        outline: {
          DEFAULT: "var(--outline)",
          variant: "var(--outline-variant)",
        },
        inverse: {
          surface: "var(--inverse-surface)",
          "on-surface": "var(--inverse-on-surface)",
          primary: "var(--inverse-primary)",
        },
      },
      borderRadius: {
        sm: "4px",
        DEFAULT: "8px",
        md: "12px",
        lg: "16px",
        xl: "20px",
        "2xl": "20px",
        full: "9999px",
      },
      boxShadow: {
        tactile: "0 1px 2px rgba(16, 30, 26, 0.05), 0 4px 12px rgba(16, 30, 26, 0.04)",
        sheet: "0 12px 32px -4px rgba(3, 17, 13, 0.22)",
        soft: "0 2px 12px -2px rgba(16, 30, 26, 0.06)",
        medium: "0 4px 20px -4px rgba(16, 30, 26, 0.09)",
      },
      transitionTimingFunction: {
        "botanical-enter": "cubic-bezier(0.2, 0, 0, 1)",
        "botanical-exit": "cubic-bezier(0.3, 0, 1, 1)",
        "botanical-spring": "cubic-bezier(0.34, 1.56, 0.64, 1)",
      },
      keyframes: {
        "accordion-down": {
          from: { height: "0" },
          to: { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to: { height: "0" },
        },
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        marquee: {
          "0%": { transform: "translateX(100%)" },
          "100%": { transform: "translateX(-100%)" },
        },
      },
      animation: {
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up": "accordion-up 0.2s ease-out",
        "fade-in": "fade-in 0.24s cubic-bezier(0.2, 0, 0, 1)",
        marquee: "marquee 24s linear infinite",
      },
    },
  },
  plugins: [tailwindcssAnimate],
} satisfies Config;
