import { defineConfig } from "vite";

export default defineConfig({
  base: "./",
  define: { global: "globalThis" },
  server: { allowedHosts: true },
});
