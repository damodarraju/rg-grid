/**
 * tailwind.lib.config.ts
 *
 * Tailwind config used ONLY for the library CSS build (build:css).
 * The Next.js dev server continues to use tailwind.config.ts.
 *
 * KEY DIFFERENCE — `important: '.rg-grid'`
 * Every generated utility is scoped under the .rg-grid ancestor:
 *   .rg-grid .flex    { display: flex }
 *   .rg-grid .text-sm { font-size: 0.875rem }
 *   etc.
 *
 * This guarantees:
 *  • RGGrid styles never leak out into consumer app CSS.
 *  • Consumer app styles never collide with RGGrid internals.
 *  • No global resets (base layer excluded in lib.css).
 */
import type { Config } from "tailwindcss";

export default {
  // Scope ALL generated utilities under the .rg-grid namespace
  important: ".rg-grid",

  darkMode: ["class"],
  content: [
    // Scan component source so only used classes are emitted
    "./src/components/**/*.{js,ts,jsx,tsx}",
    "./src/utils/**/*.{js,ts}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          "100": "#E5F6F6",
          "200": "#D2F0F0",
          "300": "#B0DFDF",
          "400": "#00797D",
          "500": "#016366",
          "600": "#001F2A",
          DEFAULT: "#E5F6F6",
          foreground: "#001F2A",
        },
        white: {
          "100": "#FFFFFF",
          "150": "#F9F9F9",
          "200": "#F4F4F4",
          "300": "#F0F0F0",
          DEFAULT: "#FFFFFF",
        },
        grey: {
          "100": "#E1E1E1",
          "200": "#B9B9B9",
          "300": "#989898",
          "400": "#989898",
          DEFAULT: "#E1E1E1",
        },
        dark: {
          "100": "#575757",
          "200": "#3C3C3C",
          "300": "#282828",
          DEFAULT: "#575757",
        },
        red: {
          "100": "#FF71711F",
          "200": "#F55D5D",
          "300": "#E05252",
          DEFAULT: "#FF71711F",
        },
      },
      fontFamily: {
        inter: "Inter, Inter Fallback",
      },
    },
  },
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  plugins: [require("tailwindcss-animate")],
} satisfies Config;

