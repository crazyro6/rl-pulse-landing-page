// El videomarcador: un cubo LED que empieza apagado. Cada sección con [data-face] le pide una cara;
// al llegar a ella se enciende y escribe sus datos, como la app durante una partida. Sin efectos a
// pantalla completa, y solo dibuja cuando algo se mueve.
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NearestFilter, PerspectiveCamera, PlaneGeometry, Scene, ShaderMaterial, Sprite, SpriteMaterial,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer, type Texture,
} from "three";

type Words = { blue: string; orange: string };
type Draw = (x: CanvasRenderingContext2D, k: number) => void; // k: de 0 (vacía) a 1 (completa)

const W = 208, H = 117; // puntos LED de cada cara
const BLUE = "#3f8cff", ORANGE = "#ff9d14", GREEN = "#3ff0a0", DIM = "#9fb0cc";
const PLAYERS: [string, number, number, string][] = [
  ["RocketFan", 12, 880, BLUE], ["Nova", 7, 612, BLUE], ["Mako", 14, 1013, BLUE],
  ["Pixel", 16, 1223, ORANGE], ["Axiom", 11, 845, ORANGE], ["Kairo", 9, 663, ORANGE],
];
const MMR = [880, 889, 881, 892, 901, 893, 904, 915, 907, 919, 931];

// Dónde queda el cubo en cada cara: desplazamiento en pantalla y cámara (escritorio | móvil tumbado).
type Pose = { x: number; y: number; cy: number; z: number };
const WIDE: Pose[] = [
  { x: 0, y: -0.07, cy: -5, z: 34 }, { x: 0.21, y: 0, cy: -2.5, z: 31 },
  { x: -0.21, y: 0, cy: -2.5, z: 31 }, { x: 0.2, y: 0, cy: -5, z: 34 },
];
// En móvil el marcador tiene su propia franja arriba, así que va centrado y se aleja lo justo para caber.
const stacked = (aspect: number): Pose[] => [-5, -3, -3, -5].map((cy, i) => ({ x: 0, y: i % 3 ? 0.03 : 0.11, cy, z: 6 + Math.max(15, 17 / aspect) / 0.611 }));
const LOW: Pose[] = [-5, -3, -3, -5].map((cy) => ({ x: 0.24, y: 0, cy, z: 38 }));
const WRITE = 1.7; // segundos que tarda una cara en encenderse y escribirse

export async function mountScoreboard(canvas: HTMLCanvasElement, words: Words, base: string) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  // Se monta a trozos: de un tirón bloquearía un móvil un buen rato.
  const breathe = () => new Promise((r) => setTimeout(r));
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  const scene = new Scene();
  await breathe();
  const night = new Color("#070b1d");
  scene.background = night;
  const camera = new PerspectiveCamera(34, 1, 0.1, 200);

  const FONT = "Sofia Sans Extra Condensed Variable";
  await document.fonts.load(`800 40px "${FONT}"`);
  const icons = await Promise.all(PLAYERS.map(async ([, tier]) => {
    const img = new Image();
    img.src = `${base}/demo/ranks/${tier}.png`;
    await img.decode().catch(() => {});
    return img;
  }));
  const font = (x: CanvasRenderingContext2D, size: number) => { x.font = `800 ${size}px "${FONT}"`; };

  // Cada texel es un punto de luz. De lejos los puntos se funden para que no haga aguas.
  // `on` los va encendiendo de izquierda a derecha, cada uno un poco a destiempo.
  const led = (map: Texture) => new ShaderMaterial({
    uniforms: { map: { value: map }, grid: { value: new Vector2(W, H) }, on: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN, vV;
      void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform sampler2D map; uniform vec2 grid; uniform float on; varying vec2 vUv; varying vec3 vN, vV;
      float chance(vec2 c) { return fract(sin(dot(c, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec2 q = vUv * grid, cell = floor(q); vec2 fw = fwidth(q); float w = max(fw.x, fw.y);
        float lit = step(cell.x / grid.x * .6 + chance(cell) * .4, on * 1.01 - .005);
        vec3 k = texture2D(map, (cell + .5) / grid).rgb * lit;
        float dotLight = 1. - smoothstep(.38 - w * .6, .38 + w * .6, length(fract(q) - .5));
        dotLight = mix(dotLight, .5, smoothstep(.24, .42, w));
        float facing = pow(max(dot(normalize(vN), normalize(vV)), 0.), .35);
        gl_FragColor = vec4(vec3(.003, .004, .009) + (k * 1.7 + vec3(.004, .006, .012)) * dotLight * facing, 1.);
        #include <colorspace_fragment>
      }`,
  });

  function face(draw: Draw) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d")!, map = new CanvasTexture(c);
    map.colorSpace = SRGBColorSpace;
    map.minFilter = map.magFilter = NearestFilter;
    map.generateMipmaps = false;
    const material = led(map);
    const write = (k: number) => {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
      draw(x, k);
      map.needsUpdate = true;
      material.uniforms.on.value = Math.min(k / 0.45, 1);
    };
    return { material, write, since: null as number | null, done: false };
  }
  // Tramo de la escritura: 0 antes de `from`, 1 después de `to`.
  const part = (k: number, from: number, to: number) => { const u = Math.min(Math.max((k - from) / (to - from), 0), 1); return u * (2 - u); };

  const faces = [
    face((x, k) => {
      x.fillStyle = "#0b2a63"; x.fillRect(0, 0, 78, H);
      x.fillStyle = "#5e3604"; x.fillRect(130, 0, 78, H);
      x.textAlign = "center"; x.fillStyle = "#fff";
      const clock = Math.round(300 - 31 * part(k, 0.25, 1));
      font(x, 108); x.fillText(k < 0.5 ? "0" : k < 0.9 ? "1" : "2", 39, 84); x.fillText(k < 0.7 ? "0" : "1", 169, 84);
      font(x, 36); x.fillText(`${Math.floor(clock / 60)}:${String(clock % 60).padStart(2, "0")}`, 104, 56);
      font(x, 20); x.fillStyle = DIM; x.fillText("3v3", 104, 80);
      x.fillStyle = BLUE; x.fillText(words.blue, 39, 107);
      x.fillStyle = ORANGE; x.fillText(words.orange, 169, 107);
    }),
    face((x, k) => PLAYERS.forEach(([name, , mmr, color], i) => {
      const u = part(k, 0.12 + i * 0.1, 0.42 + i * 0.1), y = i * 19.5;
      x.fillStyle = color; x.fillRect(0, y + 1, 5, 17);
      if (!u) return;
      if (icons[i].naturalWidth) x.drawImage(icons[i], 10, y, 19, 19);
      font(x, 21); x.fillStyle = "#fff"; x.textAlign = "left"; x.fillText(name.slice(0, Math.ceil(name.length * u)), 36, y + 17);
      x.fillStyle = color; x.textAlign = "right"; x.fillText(String(Math.round(mmr * u)), 202, y + 17);
    })),
    face((x, k) => {
      const at = part(k, 0.2, 1) * (MMR.length - 1), i = Math.min(Math.floor(at), MMR.length - 2);
      const now = MMR[i] + (MMR[i + 1] - MMR[i]) * (at - i), y = (v: number) => 110 - (v - 880) * 0.98;
      x.textAlign = "left"; x.fillStyle = "#fff"; font(x, 58); x.fillText(String(Math.round(now)), 7, 46);
      x.fillStyle = GREEN; font(x, 34); x.fillText(`+${Math.round(now) - 880}`, 82, 45);
      const won = MMR.slice(1, Math.round(at) + 1).filter((v, n) => v > MMR[n]).length;
      x.textAlign = "right"; x.fillStyle = DIM; font(x, 20); x.fillText(`${won}–${Math.round(at) - won}`, 202, 20);
      x.strokeStyle = GREEN; x.lineWidth = 3; x.beginPath();
      MMR.slice(0, i + 1).forEach((v, n) => x.lineTo(8 + n * 19, y(v)));
      x.lineTo(8 + at * 19, y(now));
      x.stroke();
    }),
    face((x, k) => { // las dos piezas del logo encajan
      const gap = (1 - part(k, 0.15, 0.85)) * 150;
      x.translate(63, 10); x.scale(0.38, 0.38);
      x.translate(-gap, 0);
      x.fillStyle = BLUE; x.fill(new Path2D("M50 20L97 20L97 52.02L141.14 98L97 143.98L97 236L50 236Z"));
      x.translate(gap * 2, 0);
      x.fillStyle = ORANGE; x.fill(new Path2D("M117 20H130A78 78 0 0 1 130 176H117L117 152.02L168.86 98L117 43.98Z"));
    }),
  ];

  await breathe();
  const metal = new MeshStandardMaterial({ color: "#2a3242", metalness: 0.55, roughness: 0.5 });
  const cube = new Group();
  scene.add(cube);
  const S = 12, T = (S * H) / W;
  const box = (w: number, h: number, d: number, m = metal) => new Mesh(new BoxGeometry(w, h, d), m);
  faces.forEach(({ material }, i) => {
    const side = new Group();
    side.rotation.y = (i * Math.PI) / 2;
    const panel = new Mesh(new PlaneGeometry(S, T), material);
    panel.position.z = S / 2 + 0.32;
    side.add(panel);
    for (const [w, h, x, y] of [[S + 0.7, 0.3, 0, T / 2 + 0.15], [S + 0.7, 0.3, 0, -T / 2 - 0.15], [0.3, T, -S / 2 - 0.15, 0], [0.3, T, S / 2 + 0.15, 0]]) {
      const bar = box(w, h, 0.55);
      bar.position.set(x, y, S / 2 + 0.2);
      side.add(bar);
    }
    cube.add(side);
  });
  cube.add(box(S, T, S, new MeshStandardMaterial({ color: "#0a0d13" })));

  const halo = (w: number, h: number, color: string, opacity: number) => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const x = c.getContext("2d")!, g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, "#fff"); g.addColorStop(0.4, "#ffffff55"); g.addColorStop(1, "#fff0");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const s = new Sprite(new SpriteMaterial({ map: new CanvasTexture(c), color, opacity, blending: AdditiveBlending, depthWrite: false }));
    s.scale.set(w, h, 1);
    return s;
  };
  const glow = halo(34, 24, "#3f6fd0", 0.2); // el resplandor, sin filtro de brillo
  glow.position.set(0, 0.6, -9);
  scene.add(glow);
  const ringY = -T / 2 - 1.1;
  for (const [r, opacity] of [[0.05, 1], [0.16, 0.22], [0.34, 0.08]]) {
    const ring = new Mesh(new TorusGeometry(6.2, r, 8, 120), new MeshBasicMaterial({ color: "#dfe9ff", opacity, transparent: opacity < 1, blending: AdditiveBlending, depthWrite: opacity === 1 }));
    ring.rotation.x = Math.PI / 2;
    ring.position.y = ringY;
    cube.add(ring);
  }
  const up = new Vector3(0, 1, 0);
  const cable = (a: Vector3, b: Vector3) => {
    const d = b.clone().sub(a), m = new Mesh(new CylinderGeometry(0.035, 0.035, d.length(), 5), metal);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(up, d.normalize());
    cube.add(m);
  };
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    cable(new Vector3(x * 5, T / 2, z * 5), new Vector3(x * 4, T / 2 + 34, z * 4));
    cable(new Vector3(x * 4.38, ringY, z * 4.38), new Vector3(x * 4.38, -T / 2, z * 4.38));
  }

  const key = new DirectionalLight("#cfe0ff", 1.6);
  key.position.set(4, 14, 12);
  scene.add(key);

  for (const f of faces) { await breathe(); f.write(0); renderer.initTexture(f.material.uniforms.map.value); }
  await breathe();
  await renderer.compileAsync(scene, camera); // sin tirón al aparecer
  await breathe();

  const strip = matchMedia("(max-width: 47.99rem), (max-aspect-ratio: 1)"); // la misma que en global.css
  const sections = [...document.querySelectorAll<HTMLElement>("[data-face]")];
  let centers: number[] = [], poses = WIDE, view = [1, 1], end = 0;
  // Qué cara toca según el scroll (0 a 3, con decimales entre dos secciones).
  function wanted() {
    const y = scrollY + innerHeight * (strip.matches ? 0.58 : 0.5); // el centro de donde se lee
    let i = 0;
    while (i < centers.length - 1 && y > centers[i + 1]) i++;
    if (i >= centers.length - 1) return i; // también antes de la primera medida, con centers vacío
    const p = Math.min(Math.max((y - centers[i]) / (centers[i + 1] - centers[i]), 0), 1);
    const e = Math.min(Math.max((p - 0.15) / 0.7, 0), 1); // se detiene un momento en cada cara
    return i + e * e * (3 - 2 * e);
  }

  let turn = 0, grab: number | null = null, spin = 0, push = 0, start = 0, last = 0, raf = 0, visible = true;
  function pose() {
    const i = Math.min(Math.floor(turn), poses.length - 2), f = turn - i, a = poses[i], b = poses[i + 1];
    const mix = (k: keyof Pose) => a[k] + (b[k] - a[k]) * f;
    camera.position.set(0, mix("cy"), mix("z"));
    camera.lookAt(0, 0.2, 0);
    const [w, h] = view;
    camera.setViewOffset(w, h, -mix("x") * w, -mix("y") * h, w, h);
  }
  function frame(now: number) {
    raf = 0;
    if (!visible) return;
    start ||= now;
    const dt = Math.min((now - (last || now)) / 1000, 0.05), t = (now - start) / 1000;
    last = now;
    const goal = wanted();
    // En móvil la franja es fija, pero en la última sección va pegada a ella: entra y sale con su texto.
    const docked = strip.matches && end - scrollY < innerHeight;
    canvas.style.position = docked ? "absolute" : "";
    canvas.style.top = docked ? `${end}px` : "";
    turn = still ? goal : turn + (goal - turn) * (1 - Math.exp(-dt * 9));
    if (grab === null) { push += spin; spin *= 0.92; push *= Math.exp(-dt * 1.6); } // al soltarlo vuelve a su cara
    const drop = still ? 0 : Math.pow(1 - Math.min(t / 1.6, 1), 4);
    const tilt = [-0.42, -0.14, 0.14, -0.3]; // de frente se lee; un poco girado se ve que es un cubo
    const i = Math.min(Math.floor(turn), 2), base = tilt[i] + (tilt[i + 1] - tilt[i]) * (turn - i);
    cube.rotation.y = base - (turn * Math.PI) / 2 + push + drop * 0.35;
    cube.position.y = 1.6 + drop * 1.6;
    pose();
    // La cara que llega al frente se enciende y se escribe, una sola vez.
    const front = Math.round(turn), current = faces[front];
    if (!current.done) {
      if (Math.abs(turn - front) < 0.4 && t > 0.35) current.since ??= t;
      const k = still ? 1 : current.since === null ? 0 : Math.min((t - current.since) / WRITE, 1);
      if (k) current.write(k);
      current.done = k === 1;
    }
    renderer.render(scene, camera);
    if (grab !== null || (!still && t < 1.7) || !faces[Math.round(turn)].done || Math.abs(goal - turn) > 0.0005 || Math.abs(push) > 0.0005 || Math.abs(spin) > 0.0005) wake();
    else last = 0;
  }
  function wake() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    view = [w, h];
    poses = strip.matches ? stacked(w / h) : h < 544 ? LOW : WIDE;
    const ratio = Math.min(devicePixelRatio, 1.75);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    centers = sections.map((s, i) => {
      const r = s.getBoundingClientRect(), top = r.top + scrollY;
      if (i === 3) end = top;
      if (!strip.matches) return top + r.height / 2;
      // En móvil cada cara está de frente cuando su texto queda en el centro de donde se lee.
      return i === 0 ? innerHeight * 0.58 : i === 3 ? top + innerHeight * 0.5 : top + r.height / 2;
    });
    wake();
  }
  new ResizeObserver(resize).observe(canvas);
  new ResizeObserver(resize).observe(document.body); // las preguntas al abrirse mueven las secciones
  addEventListener("scroll", wake, { passive: true });

  // Fuera de las secciones que lo enseñan no se dibuja nada.
  const seen = new Set<Element>();
  const io = new IntersectionObserver((list) => {
    for (const e of list) e.isIntersecting ? seen.add(e.target) : seen.delete(e.target);
    visible = seen.size > 0;
    last = 0;
    wake();
  });
  sections.forEach((s) => io.observe(s));

  canvas.addEventListener("pointerdown", (e) => { grab = e.clientX; spin = 0; canvas.setPointerCapture(e.pointerId); wake(); });
  canvas.addEventListener("pointermove", (e) => { if (grab === null) return; spin = (e.clientX - grab) * 0.006; push += spin; grab = e.clientX; });
  const release = () => { grab = null; };
  canvas.addEventListener("pointerup", release);
  canvas.addEventListener("pointercancel", release);
  canvas.classList.add("on");
}
