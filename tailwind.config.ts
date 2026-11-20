import type { Config } from "tailwindcss";

/**
 * "Cozy storybook" theme. Colours are CSS variables (RGB channels, see globals.css) so the public site
 * can switch to the plum dark mode with the `dark` class, and so opacity modifiers (bg-plum/80) work.
 */
const v = (name: string) => `rgb(var(--c-${name}) / <alpha-value>)`;

export default {
  content: ["./src/**/*.{ts,tsx}"],
  darkMode: "class",
  // hover styles only on devices that can actually hover (no "stuck" hover after a tap on phones)
  future: { hoverOnlyWhenSupported: true },
  theme: {
    extend: {
      colors: {
        // legacy names kept so every component re-themes at once: `white` = page background, `black` = strongest text
        white: v("white"),
        black: v("black"),
        ink: { DEFAULT: v("ink"), soft: v("ink-soft"), faint: v("ink-faint") },
        line: v("line"),
        surface: { DEFAULT: v("surface"), 2: v("surface-2"), 3: v("surface-3") },
        // storybook palette
        cream: { DEFAULT: v("cream"), 2: v("cream-2") },
        green: { DEFAULT: v("green"), dark: v("green-dark"), tint: v("green-tint") },
        plum: { DEFAULT: v("plum"), soft: v("plum-soft"), deep: v("plum-deep") },
        forest: v("forest"),
        amber: { DEFAULT: v("amber"), soft: v("amber-soft"), light: v("amber-light") },
        link: v("link"),
        // public site (Antigravity-style): page background and the single accent colour
        canvas: v("white"),
        accent: v("accent"),
        paper: v("paper"),
        brand: { green: v("green"), gold: v("amber"), highlight: v("highlight"), yellow: v("amber") },
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-display)", "system-ui", "sans-serif"],
      },
      fontWeight: {
        // the whole site tops out at 400 — bold/semibold/medium all render as regular
        light: "300", normal: "400", medium: "400", semibold: "400", bold: "400", extrabold: "400", black: "400",
      },
      letterSpacing: { eyebrow: "0.22em", display: "-0.035em" },
      maxWidth: { article: "680px", feed: "728px", site: "1180px", page: "1200px", reading: "720px" },
      borderRadius: { card: "16px", img: "12px", tile: "24px", media: "16px" },
      keyframes: {
        shimmer: { "0%": { backgroundPosition: "-400px 0" }, "100%": { backgroundPosition: "400px 0" } },
      },
      animation: { shimmer: "shimmer 1.4s linear infinite" },
    },
  },
  plugins: [],
} satisfies Config;
