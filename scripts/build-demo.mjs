// Compila la app de escritorio para la web (public/pulse/demo), con su modo demo y sin Tauri.
//   pnpm demo <carpeta de Rocket-League-Live-Dashboard>   (con sus node_modules instalados)
// No escribe nada en la carpeta de la app.
import { cpSync, existsSync, mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const app = resolve(process.argv[2] ?? '')
if (!process.argv[2] || !existsSync(join(app, 'src/demo.js'))) {
  console.error('Uso: pnpm demo <carpeta de Rocket-League-Live-Dashboard>')
  process.exit(1)
}
const out = join(dirname(fileURLToPath(import.meta.url)), '../public/pulse/demo')
const require = createRequire(join(app, 'package.json'))
const load = async (name) => import(pathToFileURL(require.resolve(name)))
const { build } = await load('vite')
const { default: react } = await load('@vitejs/plugin-react')

// Lo que en la app hace Rust, aquí no hace nada.
const TAURI = `
  export class Channel {}
  export const invoke = async () => null
  export const fetch = async () => { throw new Error('demo') }
  export const openUrl = () => {}
  export const getVersion = async () => ''
  export const enable = async () => {}, disable = async () => {}, isEnabled = async () => false
`
// Los botones viven en la landing, que llama a window.pulse.
const PANEL = `
  import { demo } from '../demo'
  let size = 6
  window.pulse = { ...demo, newMatch(n = size) { size = n; demo.newMatch(n) } }
  export default () => null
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
        if (file.endsWith('/src/demo.js')) return patch(patch(patch(code, 'newMatch(4)', 'newMatch(6)'), 'if (st) leave()', ''), // cambiar de modo no es abandonar
           'Math.random() < 0.15 ? 0 : ', '') // la web promete que el MMR cambia
        // Al volver a un modo ya jugado, el panel de sesión se quedaba con el anterior.
        if (file.endsWith('/src/session.js')) {
          const at = '  if (track ? track.current === mmr'
          return patch(code, at, '  if (active && track && session.mmrActivePlaylist !== playlistId) commit({ ...session, mmrActivePlaylist: playlistId })\n' + at)
        }
        if (file.endsWith('/src/i18n.js')) return patch(code, 'localStorage.getItem(KEY)', "new URLSearchParams(location.search).get('lang')")
        // Fuera los ajustes, que son de la app de escritorio, y el enlace al perfil de cada jugador.
        if (file.endsWith('/src/index.css')) return `${code}\nnav.tabs .tab:nth-child(3), .pcard-link { display: none !important; }\n@media (max-width: 480px) { .conn, .sb-name { display: none !important; } }\n`
      },
      transformIndexHtml: (html) => html.replace('</head>', '<meta name="robots" content="noindex" /></head>').replace('/favicon.svg', '/pulse/demo/logo.svg'),
    },
    react(),
  ],
  build: { outDir: out, emptyOutDir: true },
})
mkdirSync(join(out, 'ranks'), { recursive: true })
cpSync(join(app, 'public/ranks'), join(out, 'ranks'), { recursive: true })
cpSync(join(app, 'public/logo.svg'), join(out, 'logo.svg'))
