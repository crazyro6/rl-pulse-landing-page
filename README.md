# Página de RL Match Pulse

La web de descarga de [RL Match Pulse](https://github.com/crazyro6/Rocket-League-Live-Dashboard),
en `roypara.com/pulse/` (español) y `roypara.com/en/pulse/` (inglés). Astro estático y three.js.

- `pnpm install` y `pnpm dev`: abre <http://localhost:4321/pulse/>.
- `pnpm build`: comprueba los tipos y compila en `dist`.
- `pnpm demo <carpeta de la app>`: vuelve a compilar la app en vivo (`public/pulse/demo`) cuando cambie
  la interfaz. Si la app ha cambiado demasiado, avisa y falla.
- `pnpm run deploy`: compila y publica con wrangler.

Los textos están en `src/lib/text.ts` y el videomarcador en `src/lib/scoreboard.ts`.

## Publicarla

Tiene su propio Worker de Cloudflare. Las rutas de `wrangler.jsonc` mandan sobre el Worker del
portfolio solo en `/pulse` y `/en/pulse`. En Cloudflare: **Workers & Pages → Create application → GitHub**, este repo,
build `pnpm build`, deploy `npx wrangler deploy`.

Antes de publicar:

1. Crear la primera release de la app con un archivo llamado `RL-Match-Pulse-setup.exe`. El botón
   apunta a la última; versión, fecha y tamaño se leen de GitHub al compilar, así que después de
   cada release hay que recompilar (deploy hook).
2. Copiar el aviso literal de la [política de Epic](https://www.epicgames.com/site/fan-art-policy)
   en `legal`, en `src/lib/text.ts`. Ahora hay uno con nuestras palabras.
3. Repetir la medida de rendimiento con el juego real.
4. Enlazarla desde la portada de `roypara.com` y añadirla a su sitemap.
