import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

export default defineConfig({
  plugins: [react()],

  server: {
    port: 5174,
    strictPort: true,
    headers: { "Access-Control-Allow-Origin": "http://localhost:5173" },
  },
  build: {
    outDir: "../../dist/traceguard-desk",
    emptyOutDir: true,
    rollupOptions: {
      preserveEntrySignatures: "strict",
      input: { main: "index.html", review: "review.ts" },
      output: {
        entryFileNames: (chunk) =>
          chunk.name === "review" ? "review.js" : "assets/[name]-[hash].js",
      },
    },
  },
});
