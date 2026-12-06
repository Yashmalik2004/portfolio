import type { Config } from "tailwindcss";
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: { ink: "#03050b", panel: "#0a1020", line: "#1a2540", violet: "#a78bfa", sky: "#60a5fa", cyan: { DEFAULT: "#22d3ee", 300: "#67e8f9", 400: "#22d3ee", 500: "#06b6d4" } },
      fontFamily: {
        sans: ["'Space Grotesk'", "system-ui", "sans-serif"],
        mono: ["'JetBrains Mono'", "ui-monospace", "monospace"],
      },
    },
  },
  plugins: [],
};
export default config;
