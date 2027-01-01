// Compila la app de escritorio para la web (public/pulse/demo), con su modo demo y sin Tauri.
//   pnpm demo <carpeta de rl-match-pulse>   (con sus node_modules instalados)
// Necesita Rust con `rustup target add wasm32-unknown-unknown`: la partida la lleva core/, que aquí va
// en WebAssembly. No escribe nada en la carpeta de la app, salvo core/Cargo.lock.
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const app = resolve(process.argv[2] ?? '')
if (!process.argv[2] || !existsSync(join(app, 'src/demo.js'))) {
  console.error('Uso: pnpm demo <carpeta de rl-match-pulse>')
  process.exit(1)
}
const out = join(dirname(fileURLToPath(import.meta.url)), '../public/pulse/demo')
const require = createRequire(join(app, 'package.json'))
const load = async (name) => import(pathToFileURL(require.resolve(name)))
const { build } = await load('vite')
const { default: react } = await load('@vitejs/plugin-react')

// core/, sin nada de Tauri.
const target = join(tmpdir(), 'pulse-demo-core')
execFileSync('cargo', ['rustc', '--release', '--target', 'wasm32-unknown-unknown', '--lib', '--crate-type', 'cdylib', '--target-dir', target], { cwd: join(app, 'core'), stdio: 'inherit' })
const core = readFileSync(join(target, 'wasm32-unknown-unknown/release/rl_core.wasm'))
// Con la huella en el nombre, como el resto: el navegador no mezcla versiones.
const coreFile = `assets/core-${createHash('sha256').update(core).digest('hex').slice(0, 8)}.wasm`

// En la app, la orden «demo» la contesta Rust; aquí, el mismo código en WebAssembly (core/src/wasm.rs).
// Lo demás de Tauri no hace nada.
const TAURI = `
  const wasm = fetch(import.meta.env.BASE_URL + '${coreFile}').then((r) => WebAssembly.instantiateStreaming(r)).then((w) => w.instance.exports)
  async function demo({ request, now }) {
    const { memory, alloc, call } = await wasm
    const text = new TextEncoder().encode(JSON.stringify(request))
    const ptr = alloc(text.length)
    new Uint8Array(memory.buffer, ptr, text.length).set(text)
    const at = BigInt.asUintN(64, call(ptr, text.length, now))
    const { Ok, Err } = JSON.parse(new TextDecoder().decode(new Uint8Array(memory.buffer, Number(at >> 32n), Number(at & 0xffffffffn))))
    if (Err) throw new Error(Err)
    return Ok
  }
  export class Channel {}
  export const invoke = async (command, args) => (command === 'demo' ? demo(args) : null)
  export const listen = async () => () => {}
  export const openUrl = () => {}, revealItemInDir = () => {}
  export const getVersion = async () => ''
  export const enable = async () => {}, disable = async () => {}, isEnabled = async () => false
`
// Los botones viven en la landing, que llama a window.pulse.
const PANEL = `
  import { demo } from '../live'
  let size = 6
  window.pulse = { ...demo, newMatch(n = size) { size = n; demo.newMatch(n) } }
  export default () => null
`
// En un móvil la app cabe entera si cada jugador ocupa una línea. `fit` lo pone la landing.
const SMALL = `
.fit, .fit body { overflow: hidden; }
.fit #root, .fit body { min-height: 0; }
@media (max-width: 480px) {
  .conn, .feed, .pcard-career, .pcard-plat, .pcard-link, .pcard-stats, .boost, .me-btn:not(.on) { display: none !important; }
  .app { padding: 10px 12px 14px; }
  .topbar { gap: 10px; padding-bottom: 12px; }
  .brand, .brand b { font-size: 0; }
  .sb-team { min-height: 64px; }
  .live, .teams { gap: 10px; }
  .team { gap: 6px; }
  .pcard { --plate: 50px; gap: 22px; padding: 7px 12px 7px 4px; }
  .pcard::before { clip-path: polygon(0 0, 100% 0, calc(100% - 12px) 100%, 0 100%); }
  .pcard-rank { grid-row: auto; width: 36px; height: 36px; }
  .me-btn { min-height: 0; padding: 0 8px; }
  .pcard-rankline { flex-wrap: nowrap; gap: 6px; white-space: nowrap; }
  .pcard-tier { font-size: 14px; }
}
`
// Cada cambio exige encontrar el texto: si la app cambia, falla aquí y no en la web.
const patch = (code, from, to) => {
  if (!code.includes(from)) throw new Error(`build-demo: la app ha cambiado, no encuentro ${from}`)
  return code.replaceAll(from, to)
}

await build({
  root: app,
  base: '/pulse/demo/',
  configFile: false,
  publicDir: false,
  plugins: [
    {
      name: 'landing-demo',
      enforce: 'pre',
      resolveId: (id) => (id.startsWith('@tauri-apps/') ? '\0tauri' : null),
      load: (id) => (id === '\0tauri' ? TAURI : null),
      transform(code, id) {
        const file = id.replaceAll('\\', '/')
        if (file.endsWith('/components/DemoPanel.jsx')) return PANEL
        if (file.endsWith('/src/App.jsx')) {
          // En la app las pestañas eligen qué rangos ver; aquí empiezan una partida de ese modo.
          const tabs = patch(code, 'setPlaylistPick(p.id === detectedPlaylistId ? null : p.id)', 'window.pulse.newMatch({ 10: 2, 11: 4, 13: 6 }[p.id])')
          return patch(tabs, '"/logo.svg"', '"/pulse/demo/logo.svg"')
        }
        // Se empieza con un 3v3, y como se espera en la web: el MMR cambia siempre y pasar a otro modo no es abandonar.
        if (file.endsWith('/src/live.js')) return patch(code, 'size: 4, web: false', 'size: 6, web: true')
        if (file.endsWith('/src/i18n.js')) return patch(code, 'localStorage.getItem(KEY)', "new URLSearchParams(location.search).get('lang')")
        // «Cambiar de jugador» lleva a los ajustes, que aquí no están.
        if (file.endsWith('/components/Profile.jsx')) return patch(code, `<button type="button" className="btn" onClick={onChangePlayer}>{t('prof.change')}</button>`, 'null')
        // Fuera los ajustes, que son de la app de escritorio, y el enlace a Tracker: los jugadores son inventados.
        if (file.endsWith('/src/index.css')) return `${code}\nnav.tabs .tab:nth-child(4), .profile .phead a.btn { display: none !important; }\n`
        if (file.endsWith('/src/App.css')) return code + SMALL
      },
      transformIndexHtml: (html) => html.replace('</head>', '<meta name="robots" content="noindex" /></head>').replace('/favicon.svg', '/pulse/demo/logo.svg'),
    },
    react(),
  ],
  build: { outDir: out, emptyOutDir: true },
})
mkdirSync(join(out, 'ranks'), { recursive: true })
cpSync(join(app, 'public/ranks'), join(out, 'ranks'), { recursive: true })
writeFileSync(join(out, coreFile), core)
cpSync(join(app, 'public/logo.svg'), join(out, 'logo.svg'))
