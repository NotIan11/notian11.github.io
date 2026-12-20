import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./data/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        canvas: "#05070b",
        ink: "#f4f6f8",
        muted: "rgba(244, 246, 248, 0.62)",
        faint: "rgba(244, 246, 248, 0.40)",
        line: "rgba(244, 246, 248, 0.10)",
        accent: "#5b9bff",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        mono: ["var(--font-mono)", "ui-monospace", "monospace"],
        serif: ["var(--font-serif)", "serif"],
      },
      boxShadow: {
        card: "0 32px 100px -28px rgba(0, 0, 0, 0.8)",
      },
    },
  },
  plugins: [],
};

export default config;
