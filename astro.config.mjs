// @ts-check
import { defineConfig } from "astro/config";

// La web vive en roypara.com/pulse, con su propio Worker (wrangler.jsonc). Cloudflare busca
// los archivos por la ruta completa, así que se compila dentro de dist/pulse.
export default defineConfig({
  site: "https://roypara.com",
  base: "/pulse",
  outDir: "./dist/pulse",
  trailingSlash: "ignore",
  build: { inlineStylesheets: "always" },
  vite: { build: { chunkSizeWarningLimit: 800 } },
});
