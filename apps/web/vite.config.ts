import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [tailwindcss()],
  server: {
    port: 5173,
    host: "127.0.0.1",
    proxy: {
      "/api": {
        target: "http://127.0.0.1:43210",
        changeOrigin: true,
      },
      "/ws": {
        target: "ws://127.0.0.1:43210",
        ws: true,
      },
    },
  },
});
