import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  plugins: [tailwindcss()],
  build: {
    outDir: "dist-ui",
    emptyOutDir: true,
    assetsInlineLimit: 0,
  },
});
