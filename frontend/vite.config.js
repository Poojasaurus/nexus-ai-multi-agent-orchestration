import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  // Use repository subpath when deployed to GitHub Pages; root '/' everywhere else
  base: process.env.GITHUB_PAGES === "true" ? "/nexus-ai-multi-agent-orchestration/" : "/",
  plugins: [react(), tailwindcss()],
  server: {
    port: 5174,
    proxy: {
      "/api": {
        target: "http://127.0.0.1:8001",
        changeOrigin: true,
      },
    },
  },
});
