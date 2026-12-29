import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/app/**/*.{ts,tsx}",
    "./src/components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        paper: {
          DEFAULT: "#f3ecdf",
          soft: "#efe6d5",
          deep: "#e6d8c0",
        },
        ink: {
          DEFAULT: "#241b15",
          muted: "#5b4a3d",
          soft: "#7a6656",
        },
        terracotta: {
          DEFAULT: "#b4462c",
          dark: "#8c331e",
        },
        ochre: {
          DEFAULT: "#c58f32",
          soft: "#dfbe78",
        },
        shutter: {
          DEFAULT: "#335b59",
          dark: "#23403f",
        },
        night: {
          bg: "#161b26",
          card: "#1f2635",
          ink: "#ece4d5",
          muted: "#a99f91",
        },
      },
      fontFamily: {
        sans: ["var(--font-be-vietnam-pro)", "system-ui", "sans-serif"],
        serif: ["var(--font-newsreader)", "Georgia", "serif"],
        mono: ["var(--font-jetbrains-mono)", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};

export default config;
