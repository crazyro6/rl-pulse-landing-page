// Literal de la política de contenido de fans de Epic (punto 1.10): no traducir ni retocar.
export const EPIC =
  "Portions of the materials used are trademarks and/or copyrighted works of Epic Games, Inc. All rights reserved by Epic. This material is not official and is not endorsed by Epic.";

export type Lang = "es" | "en";

const es = {
  title: "RL Match Pulse: rangos y MMR en directo para Rocket League",
  description: "Marcador, rango de los seis jugadores y tu MMR de la sesión, en directo en tu otra pantalla. App gratis para Windows.",
  skip: "Saltar al contenido",
  code: "GitHub",
  other: "English",
  board: { blue: "AZUL", orange: "NARANJA" },
  h1: "Tu partida de Rocket League, en la otra pantalla.",
  lead: "Tú juegas en el monitor principal. RL Match Pulse te enseña en el otro el marcador, el rango de los seis y tu MMR, en directo.",
  download: "Descargar para Windows",
  phone: { send: "Enviar a mi PC", note: "Es una app para Windows. Mándate el enlace y ábrelo en el ordenador.", copied: "Enlace copiado" },
  free: "Gratis",
  systems: "Windows 10 y 11",
  size: "Instalador de 4 MB",
  unsigned: "Windows avisará de que no conoce la app.",
  unsignedLink: "Qué hacer",
  ranks: {
    h: "Seis jugadores, seis rangos.",
    p: "Tier, división y MMR de cada uno en 1v1, 2v2 y 3v3. Si el Campeón de la partida va contigo o contra ti, lo ves sin salir del juego.",
  },
  session: {
    h: "Cuánto MMR llevas esta noche.",
    p: "Cada partida queda apuntada con lo que ganaste o perdiste. También los goles, las rachas, los MVP y las victorias porque el rival se fue.",
  },
  demo: {
    h: "Juega con ella aquí.",
    p: "Es la app de verdad con una partida inventada. Marca goles, cambia entre 1v1, 2v2 y 3v3, o termina la partida y espera unos segundos a que cambie el MMR.",
    controls: "Controles de la partida inventada",
    blue: "Gol azul", orange: "Gol naranja", save: "Parada épica", end: "Terminar partida", again: "Partida nueva",
    frame: "RL Match Pulse con una partida inventada",
    loading: "Cargando la app…",
    said: { blue: "Gol del equipo azul.", orange: "Gol del equipo naranja.", save: "Parada épica.", end: "Partida terminada.", again: "Partida nueva." },
  },
  perf: {
    h: "El juego va primero.",
    p: "Esta barra es un núcleo entero de tu procesador. Lo pintado es lo que gasta la app.",
    open: "Con la ventana a la vista", tray: "Junto al reloj, grabando la partida",
    openV: "4,8 %", trayV: "0,1 %",
    more: "Cerrada junto al reloj ocupa 4 MB de memoria y sigue apuntando tus partidas. No usa memoria de la gráfica. Y no es Electron: aprovecha lo que Windows ya trae instalado.",
    how: "Medido con la versión 0.3 y una partida simulada de 60 mensajes por segundo.",
  },
  setup: {
    h: "Ponla en marcha",
    s1: "Instálala", s1p: "Abre el instalador que has descargado. No necesitas cuenta ni nada más.",
    s2: "Activa los datos del juego", s2p: "Con Rocket League cerrado, abre este archivo de la carpeta donde lo tienes instalado:",
    s2q: "Y deja así estas dos líneas:",
    s3: "Entra en una partida", s3p: "Abre el juego y la app. Se conecta sola en cuanto empieza la partida.",
    copied: "Copiado", copyLines: "Copiar las dos líneas", failed: "No se ha podido copiar",
  },
  warn: {
    h: "Si Windows te avisa",
    p: "La app no está firmada, así que verás «Windows protegió su PC». Pulsa Más información y luego Ejecutar de todas formas. El código es público y puedes mirarlo antes.",
  },
  faq: {
    h: "Preguntas",
    items: [
      ["¿Me pueden banear?", "La app lee la Stats API, los datos que el propio juego ofrece en tu PC. No modifica el juego, no pulsa botones por ti y no toca la partida. Nadie más que Epic puede garantizarte nada sobre sus normas."],
      ["¿De dónde salen los rangos?", "De Prime, un servicio de datos de Rocket League. La app los pide sola al empezar la partida y te enseña el tier, la división y el MMR de cada jugador."],
      ["¿Qué sale de mi PC?", "Los identificadores de los jugadores de la partida, para consultar su rango. Tu historial se guarda solo en tu PC."],
      ["¿Funciona en Steam y en Epic?", "Sí, en PC con las dos. En consola no."],
      ["¿Veo el turbo del rival?", "No. El juego solo envía el de tu equipo mientras juegas."],
      ["¿Cómo la cierro del todo?", "Al pulsar la X se queda junto al reloj. Haz clic derecho en su icono y elige Salir."],
    ],
  },
  end: { h: "Que empiece la partida.", p: "Un instalador de unos 4 MB, sin cuenta y sin anuncios." },
  legal: "App no oficial, hecha por un aficionado. Epic Games no la ha creado ni la avala.",
  by: "Hecha por Roy Para",
  versions: "Todas las versiones",
  notFound: "Esta página no existe.", back: "Volver a RL Match Pulse",
};

const en: typeof es = {
  title: "RL Match Pulse: live ranks and MMR for Rocket League",
  description: "Score, the rank of all six players and your session MMR, live on your other screen. Free app for Windows.",
  skip: "Skip to content",
  code: "GitHub",
  other: "Español",
  board: { blue: "BLUE", orange: "ORANGE" },
  h1: "Your Rocket League match, on the other screen.",
  lead: "You play on your main monitor. On the other one, RL Match Pulse shows the score, the rank of all six players and your MMR, live.",
  download: "Download for Windows",
  phone: { send: "Send to my PC", note: "It’s a Windows app. Send yourself the link and open it on your computer.", copied: "Link copied" },
  free: "Free",
  systems: "Windows 10 and 11",
  size: "4 MB installer",
  unsigned: "Windows will say it doesn’t know the app.",
  unsignedLink: "What to do",
  ranks: {
    h: "Six players, six ranks.",
    p: "Tier, division and MMR for each of them in 1v1, 2v2 and 3v3. Whether the lobby’s Champion is with you or against you, you’ll see it without leaving the game.",
  },
  session: {
    h: "How much MMR you’re up tonight.",
    p: "Every match is logged with what you won or lost. So are goals, streaks, MVPs and the wins you get because the other team left.",
  },
  demo: {
    h: "Play with it here.",
    p: "This is the real app running a made-up match. Score goals, switch between 1v1, 2v2 and 3v3, or end the match and give the MMR a few seconds to change.",
    controls: "Controls for the made-up match",
    blue: "Blue goal", orange: "Orange goal", save: "Epic save", end: "End match", again: "New match",
    frame: "RL Match Pulse running a made-up match",
    loading: "Loading the app…",
    said: { blue: "Blue team scored.", orange: "Orange team scored.", save: "Epic save.", end: "Match ended.", again: "New match." },
  },
  perf: {
    h: "The game comes first.",
    p: "This bar is one whole core of your processor. The painted part is what the app uses.",
    open: "With the window open", tray: "In the tray, recording the match",
    openV: "4.8%", trayV: "0.1%",
    more: "Closed to the tray it takes 4 MB of memory and keeps logging your matches. It uses no graphics memory. And it isn’t Electron: it runs on what Windows already ships with.",
    how: "Measured on version 0.3 with a simulated match sending 60 messages per second.",
  },
  setup: {
    h: "Get it running",
    s1: "Install it", s1p: "Open the installer you downloaded. No account, nothing else to set up.",
    s2: "Turn on the game’s data", s2p: "With Rocket League closed, open this file in the folder where the game is installed:",
    s2q: "And set these two lines:",
    s3: "Join a match", s3p: "Open the game and the app. It connects by itself as soon as the match starts.",
    copied: "Copied", copyLines: "Copy both lines", failed: "Couldn’t copy",
  },
  warn: {
    h: "If Windows warns you",
    p: "The app isn’t signed, so you’ll see “Windows protected your PC”. Press More info, then Run anyway. The code is public and you can read it first.",
  },
  faq: {
    h: "Questions",
    items: [
      ["Can I get banned?", "The app reads the Stats API, the data the game itself offers on your PC. It doesn’t modify the game, press buttons for you or touch the match. Only Epic can promise you anything about its rules."],
      ["Where do the ranks come from?", "From Prime, a Rocket League data service. The app asks for them by itself when the match starts and shows you each player’s tier, division and MMR."],
      ["What leaves my PC?", "The IDs of the players in the match, to look up their rank. Your history is stored only on your PC."],
      ["Does it work on Steam and Epic?", "Yes, on PC with either one. Not on consoles."],
      ["Can I see the other team’s boost?", "No. The game only sends your own team’s while you play."],
      ["How do I close it completely?", "The X sends it to the tray, next to the clock. Right-click its icon and choose Quit."],
    ],
  },
  end: { h: "Start the match.", p: "An installer of about 4 MB. No account, no ads." },
  legal: "Unofficial, fan-made app. Epic Games didn’t create it and doesn’t endorse it.",
  by: "Made by Roy Para",
  versions: "All versions",
  notFound: "This page doesn’t exist.", back: "Back to RL Match Pulse",
};

export const text = { es, en };
