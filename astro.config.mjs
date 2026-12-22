// @ts-check
import { defineConfig } from "astro/config";

// La web vive en roypara.com/pulse y /en/pulse, con su propio Worker (wrangler.jsonc), que solo
// recibe esas rutas: todos los archivos tienen que colgar de /pulse.
export default defineConfig({
  site: "https://roypara.com",
  trailingSlash: "ignore",
  build: { inlineStylesheets: "always", assets: "pulse/_astro" },
  vite: { build: { chunkSizeWarningLimit: 800 } },
});
