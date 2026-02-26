import type { Config } from "tailwindcss";

export default {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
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
