import type { Config } from "tailwindcss";

const withAlpha = (variable: string) => `rgb(var(${variable}) / <alpha-value>)`;

const config: Config = {
  darkMode: ["class"],
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./hooks/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        // Semantic theme-aware tokens (automatically swap between Dark & Light)
        temple: {
          walnut: withAlpha("--bg-canvas"),
          rosewood: withAlpha("--bg-surface"),
          elevated: withAlpha("--bg-elevated"),
          shyama: withAlpha("--bg-shyama-wash"),
          divider: withAlpha("--border-divider"),
          brass: withAlpha("--border-brass"),
          gold: withAlpha("--accent-gold"),
          saffron: withAlpha("--accent-saffron"),
          saffronInk: withAlpha("--accent-saffron-ink"),
          marigold: withAlpha("--accent-marigold"),
          tulsi: withAlpha("--tulsi-resting"),
          tulsiActive: withAlpha("--tulsi-active"),
          teal: withAlpha("--accent-teal"),
          emerald: withAlpha("--accent-emerald"),
          cobalt: withAlpha("--accent-cobalt"),
          celestial: withAlpha("--accent-celestial"),
          vermilion: withAlpha("--accent-vermilion"),
          lavender: withAlpha("--accent-lavender"),
        },
        ink: {
          primary: withAlpha("--text-primary"),
          secondary: withAlpha("--text-secondary"),
          muted: withAlpha("--text-muted"),
        },
      },
      fontFamily: {
        display: ["var(--font-cinzel)", "Cinzel", "Georgia", "serif"],
        editorial: ["var(--font-cormorant)", "Cormorant Garamond", "Georgia", "serif"],
        sanskrit: ["var(--font-devanagari)", "Noto Serif Devanagari", "serif"],
        iast: ["var(--font-eb-garamond)", "EB Garamond", "Gentium Plus", "Georgia", "serif"],
        body: ["var(--font-plus-jakarta)", "Plus Jakarta Sans", "DM Sans", "system-ui", "sans-serif"],
      },
      boxShadow: {
        "temple-card":
          "0 12px 36px -18px rgb(0 0 0 / 0.55), inset 0 1px 0 rgb(230 184 77 / 0.08)",
        "lamp-glow":
          "0 0 28px rgb(242 183 5 / 0.28), 0 0 8px rgb(255 243 214 / 0.4)",
        "bead-active":
          "0 0 16px rgb(242 183 5 / 0.65), 0 0 5px rgb(255 243 214 / 0.9)",
        "arch-halo": "0 0 90px rgb(230 184 77 / 0.16)",
      },
      borderRadius: {
        arch: "9999px 9999px 1rem 1rem",
      },
      transitionTimingFunction: {
        meditative: "cubic-bezier(0.22, 1, 0.36, 1)",
      },
      transitionDuration: {
        hover: "200ms",
        bead: "240ms",
        bloom: "1200ms",
      },
      animation: {
        "halo-spin": "stippled-halo-spin 90s linear infinite",
        "bead-glow": "mala-bead-glow 2.8s cubic-bezier(0.22, 1, 0.36, 1) infinite",
        "lamp-bloom": "temple-lamp-bloom 1200ms cubic-bezier(0.22, 1, 0.36, 1) 1",
        "presence-pulse": "gentle-pulse 3.2s ease-in-out infinite",
        "tassel-sway": "tassel-sway 6s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
