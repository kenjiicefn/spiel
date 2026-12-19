import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

const target = process.env.API_URL ?? "http://localhost:3000";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    proxy: {
      "/api": { target, changeOrigin: true },
      "/mcp": { target, changeOrigin: true },
      "/socket.io": { target, ws: true },
      // Öffentliche Seiten (Formulare, Kundenportal) liefert der Server aus
      "^/f/": { target, changeOrigin: true },
      "^/portal(/|$)": { target, changeOrigin: true },
      "^/pub/": { target, changeOrigin: true },
    },
  },
  build: { chunkSizeWarningLimit: 2000 },
});
