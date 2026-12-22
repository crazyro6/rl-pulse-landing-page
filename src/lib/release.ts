// Última versión publicada, leída de GitHub al compilar. Si falla o aún no hay ninguna,
// devuelve null y la página no enseña ni versión ni tamaño exacto.
export const REPO = "https://github.com/crazyro6/Rocket-League-Live-Dashboard";
const FILE = "RL-Match-Pulse-setup.exe";
export const DOWNLOAD = `${REPO}/releases/latest/download/${FILE}`;

export type Release = { version: string; date: string; bytes: number };
let cache: Promise<Release | null> | undefined;
export const getRelease = () => (cache ??= load());

async function load(): Promise<Release | null> {
  try {
    const res = await fetch("https://api.github.com/repos/crazyro6/Rocket-League-Live-Dashboard/releases/latest", {
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = (await res.json()) as { tag_name: string; published_at: string; assets: { name: string; size: number }[] };
    const asset = json.assets.find((a) => a.name === FILE);
    if (!asset) throw new Error(`la release no trae ${FILE}`);
    return { version: json.tag_name.replace(/^v/, ""), date: json.published_at, bytes: asset.size };
  } catch (err) {
    console.warn(`[release] Sin datos de la última versión: ${err}`);
    return null;
  }
}
