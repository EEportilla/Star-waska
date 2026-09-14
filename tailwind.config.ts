import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        background: "var(--background)",
        foreground: "var(--foreground)",
        brand: {
          50: "#fff8eb",
          100: "#fdecc8",
          200: "#fcd88d",
          300: "#fabf4d",
          400: "#f8a81d",
          500: "#f0890a",
          600: "#d46805",
          700: "#a94807",
          800: "#86390d",
          900: "#6e300f",
          950: "#3e1704",
        }
      },
    },
  },
  plugins: [],
};
export default config;
