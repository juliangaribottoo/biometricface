import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./app/**/*.{ts,tsx}",
    "./components/**/*.{ts,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#f0f4ff",
          100: "#e0e9ff",
          200: "#c2d2ff",
          300: "#9bb3ff",
          400: "#6f8bff",
          500: "#4a63f5",
          600: "#3646db",
          700: "#2a35ab",
          800: "#232c85",
          900: "#1b2263",
          950: "#0d1233",
        },
        surface: {
          DEFAULT: "#0b0e14",
          card: "#12151d",
          border: "#1f2430",
        },
      },
      borderRadius: {
        xl: "1rem",
        "2xl": "1.5rem",
        "3xl": "2rem",
      },
      boxShadow: {
        premium: "0 8px 30px rgba(0,0,0,0.35)",
        glow: "0 0 0 1px rgba(74,99,245,0.25), 0 8px 30px rgba(74,99,245,0.15)",
      },
      fontFamily: {
        sans: ["ui-sans-serif", "system-ui", "-apple-system", "Segoe UI", "Roboto", "sans-serif"],
      },
      keyframes: {
        "fade-in": {
          from: { opacity: "0", transform: "translateY(8px)" },
          to: { opacity: "1", transform: "translateY(0)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.4s ease-out",
      },
    },
  },
  plugins: [require("tailwindcss-animate")],
};

export default config;
