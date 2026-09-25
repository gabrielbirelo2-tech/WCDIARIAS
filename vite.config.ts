import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { defineConfig } from "vite";

const ROOT = import.meta.dirname;

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      "@": path.resolve(ROOT, "client", "src"),
    },
  },
  envDir: ROOT,
  root: path.resolve(ROOT, "client"),
  // Em desenvolvimento, encaminha /api para o monólito (Express + PostgreSQL).
  server: {
    proxy: {
      "/api": {
        target: process.env.VITE_API_URL || "http://localhost:8082",
        changeOrigin: true,
        rewrite: (p) => p.replace(/^\/api/, "/api"),
      },
    },
  },
  build: {
    outDir: path.resolve(ROOT, "dist/public"),
    emptyOutDir: true,
    sourcemap: false,
  },
});
