import type { Config } from "tailwindcss";

const config: Config = {
  content: ["./src/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      colors: {
        main: "var(--paper)",
        ink: "var(--ink)",
        brand: "var(--brand)",
        berry: "var(--berry)",
        muted: "var(--muted)",
      },
      fontFamily: {
        sans: ["Plus Jakarta Sans Variable", "system-ui", "sans-serif"],
      },
    },
  },
};
export default config;
