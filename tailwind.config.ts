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
        canvas: "#020304",
        ink: "#f2f3f5",
        muted: "#8d96a6",
        line: "rgba(255, 255, 255, 0.18)",
        accent: "#d7dce6",
      },
      fontFamily: {
        sans: ["Arial", "Helvetica", "sans-serif"],
      },
      boxShadow: {
        card: "0 24px 80px rgba(0, 0, 0, 0.45)",
      },
      backgroundImage: {
        grain:
          "radial-gradient(circle at top, rgba(255,255,255,0.08), transparent 0 42%), radial-gradient(circle at bottom, rgba(255,255,255,0.04), transparent 0 36%)",
      },
      keyframes: {
        pulseHalo: {
          "0%, 100%": { opacity: "0.45", transform: "scale(1)" },
          "50%": { opacity: "0.85", transform: "scale(1.08)" },
        },
      },
      animation: {
        pulseHalo: "pulseHalo 2.8s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
