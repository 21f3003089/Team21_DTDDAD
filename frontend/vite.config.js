import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";

/** Frontend only — there is no API to proxy to any more. */
export default defineConfig({
  plugins: [react()],
  server: { port: 5173, host: true },
  build: { outDir: "dist" },
});
