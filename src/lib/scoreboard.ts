// El videomarcador: un cubo LED que baja del techo, con un balón debajo. Cada sección con
// [data-face] le pide una cara y al hacer scroll gira hasta ella. Sin efectos a pantalla completa,
// y solo dibuja cuando algo se mueve.
import {
  AdditiveBlending, BoxGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight, Group, Mesh, MeshBasicMaterial,
  MeshStandardMaterial, NearestFilter, PerspectiveCamera, PlaneGeometry, PointLight, Scene, ShaderMaterial, Sprite, SpriteMaterial,
  SRGBColorSpace, TorusGeometry, Vector2, Vector3, WebGLRenderer, type Texture,
} from "three";
import { RADIUS, ballMesh, floorMesh } from "./ball";

type Words = { blue: string; orange: string };
type Draw = (x: CanvasRenderingContext2D) => void;

const W = 208, H = 117; // puntos LED de cada cara
const FLOOR = -10.4;
const BLUE = "#3f8cff", ORANGE = "#ff9d14", GREEN = "#3ff0a0", DIM = "#9fb0cc";
const PLAYERS: [string, number, number, string][] = [
  ["RocketFan", 12, 880, BLUE], ["Nova", 7, 612, BLUE], ["Mako", 14, 1013, BLUE],
  ["Pixel", 16, 1223, ORANGE], ["Axiom", 11, 845, ORANGE], ["Kairo", 9, 663, ORANGE],
];
const MMR = [880, 889, 881, 892, 901, 893, 904, 915, 907, 919, 931];

// Dónde queda el cubo en cada cara: desplazamiento en pantalla y cámara (escritorio | móvil | móvil tumbado).
type Pose = { x: number; y: number; cy: number; z: number };
const WIDE: Pose[] = [
  { x: 0, y: -0.05, cy: -5, z: 40 }, { x: 0.21, y: 0, cy: -3.5, z: 35 },
  { x: -0.21, y: 0, cy: -3.5, z: 35 }, { x: 0.2, y: -0.02, cy: -5, z: 40 },
];
const TALL: Pose[] = [-6, -4, -4, -6].map((cy, i) => ({ x: 0, y: i ? -0.19 : -0.235, cy, z: i ? 74 : 80 }));
const LOW: Pose[] = [-6, -4, -4, -6].map((cy) => ({ x: 0.24, y: 0, cy, z: 44 }));

// Altura de un balón que cae desde arriba: una caída y dos botes cada vez más bajos.
function bounce(t: number) {
  if (t < 0) return 22;
  for (const [time, height] of [[0.6, 0], [0.75, 3], [0.45, 0.9]]) {
    if (t < time) return height ? 4 * height * (t / time) * (1 - t / time) : 22 * (1 - (t / time) ** 2);
    t -= time;
  }
  return 0;
}

export async function mountScoreboard(canvas: HTMLCanvasElement, words: Words, base: string) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: "low-power" });
  const scene = new Scene();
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

  function face(draw: Draw) {
    const c = document.createElement("canvas");
    c.width = W; c.height = H;
    const x = c.getContext("2d")!;
    x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
    draw(x);
    const t = new CanvasTexture(c);
    t.colorSpace = SRGBColorSpace;
    t.minFilter = t.magFilter = NearestFilter;
    t.generateMipmaps = false;
    return t;
  }

  const faces = [
    face((x) => {
      x.fillStyle = "#0b2a63"; x.fillRect(0, 0, 78, H);
      x.fillStyle = "#5e3604"; x.fillRect(130, 0, 78, H);
      x.textAlign = "center"; x.fillStyle = "#fff";
      font(x, 108); x.fillText("2", 39, 84); x.fillText("1", 169, 84);
      font(x, 36); x.fillText("4:29", 104, 56);
      font(x, 20); x.fillStyle = DIM; x.fillText("3v3", 104, 80);
      x.fillStyle = BLUE; x.fillText(words.blue, 39, 107);
      x.fillStyle = ORANGE; x.fillText(words.orange, 169, 107);
    }),
    face((x) => PLAYERS.forEach(([name, , mmr, color], i) => {
      const y = i * 19.5;
      x.fillStyle = color; x.fillRect(0, y + 1, 5, 17);
      if (icons[i].naturalWidth) x.drawImage(icons[i], 10, y, 19, 19);
      font(x, 21); x.fillStyle = "#fff"; x.textAlign = "left"; x.fillText(name, 36, y + 17);
      x.fillStyle = color; x.textAlign = "right"; x.fillText(String(mmr), 202, y + 17);
    })),
    face((x) => {
      x.textAlign = "left"; x.fillStyle = "#fff"; font(x, 58); x.fillText("931", 7, 46);
      x.fillStyle = GREEN; font(x, 34); x.fillText("+51", 82, 45);
      x.textAlign = "right"; x.fillStyle = DIM; font(x, 20); x.fillText("7–3", 202, 20);
      x.strokeStyle = GREEN; x.lineWidth = 3; x.beginPath();
      MMR.forEach((v, i) => x.lineTo(8 + i * 19, 110 - (v - 880) * 0.98));
      x.stroke();
    }),
    face((x) => {
      x.translate(63, 10); x.scale(0.38, 0.38);
      x.fillStyle = BLUE; x.fill(new Path2D("M50 20L97 20L97 52.02L141.14 98L97 143.98L97 236L50 236Z"));
      x.fillStyle = ORANGE; x.fill(new Path2D("M117 20H130A78 78 0 0 1 130 176H117L117 152.02L168.86 98L117 43.98Z"));
    }),
  ];

  // Cada texel es un punto de luz. De lejos los puntos se funden para que no haga aguas.
  const led = (map: Texture) => new ShaderMaterial({
    uniforms: { map: { value: map }, grid: { value: new Vector2(W, H) } },
    vertexShader: `varying vec2 vUv; varying vec3 vN, vV;
      void main() { vUv = uv; vec4 p = modelViewMatrix * vec4(position, 1.); vN = normalMatrix * normal; vV = -p.xyz; gl_Position = projectionMatrix * p; }`,
    fragmentShader: `uniform sampler2D map; uniform vec2 grid; varying vec2 vUv; varying vec3 vN, vV;
      void main() {
        vec2 q = vUv * grid; vec2 fw = fwidth(q); float w = max(fw.x, fw.y);
        vec3 k = texture2D(map, (floor(q) + .5) / grid).rgb;
        float dotLight = 1. - smoothstep(.38 - w * .6, .38 + w * .6, length(fract(q) - .5));
        dotLight = mix(dotLight, .5, smoothstep(.24, .42, w));
        float facing = pow(max(dot(normalize(vN), normalize(vV)), 0.), .35);
        gl_FragColor = vec4(vec3(.003, .004, .009) + k * dotLight * 1.7 * facing, 1.);
        #include <colorspace_fragment>
      }`,
  });

  const metal = new MeshStandardMaterial({ color: "#2a3242", metalness: 0.55, roughness: 0.5 });
  const cube = new Group();
  scene.add(cube);
  const S = 12, T = (S * H) / W;
  const box = (w: number, h: number, d: number, m = metal) => new Mesh(new BoxGeometry(w, h, d), m);
  faces.forEach((map, i) => {
    const side = new Group();
    side.rotation.y = (i * Math.PI) / 2;
    const panel = new Mesh(new PlaneGeometry(S, T), led(map));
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
  glow.position.z = -9;
  cube.add(glow);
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

  const { floor, uniforms } = floorMesh(night);
  floor.position.y = FLOOR;
  const ball = ballMesh();
  scene.add(floor, ball);

  const key = new DirectionalLight("#cfe0ff", 1.6);
  key.position.set(4, 14, 12);
  const lamp = new PointLight("#e6eeff", 90, 30);
  lamp.position.set(0, -4, 3);
  scene.add(key, lamp);

  await renderer.compileAsync(scene, camera); // sin tirón al aparecer

  const sections = [...document.querySelectorAll<HTMLElement>("[data-face]")];
  let centers: number[] = [], poses = WIDE, view = [1, 1];
  // Qué cara toca según el scroll (0 a 3, con decimales entre dos secciones).
  function wanted() {
    const y = scrollY + innerHeight / 2;
    let i = 0;
    while (i < centers.length - 1 && y > centers[i + 1]) i++;
    if (i === centers.length - 1) return i;
    const p = Math.min(Math.max((y - centers[i]) / (centers[i + 1] - centers[i]), 0), 1);
    const e = Math.min(Math.max((p - 0.15) / 0.7, 0), 1); // se detiene un momento en cada cara
    return i + e * e * (3 - 2 * e);
  }

  let turn = 0, grab: number | null = null, spin = 0, push = 0, start = 0, last = 0, raf = 0, visible = true;
  function pose() {
    const i = Math.min(Math.floor(turn), poses.length - 2), f = turn - i, a = poses[i], b = poses[i + 1];
    const mix = (k: keyof Pose) => a[k] + (b[k] - a[k]) * f;
    camera.position.set(0, mix("cy"), mix("z"));
    camera.lookAt(0, -2.4, 0);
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
    turn = still ? goal : turn + (goal - turn) * (1 - Math.exp(-dt * 9));
    if (grab === null) { push += spin; spin *= 0.92; push *= Math.exp(-dt * 1.6); } // al soltarlo vuelve a su cara
    const drop = still ? 0 : Math.pow(1 - Math.min(t / 2.4, 1), 4);
    const sway = still ? 0 : Math.sin(t * 1.1) * 0.05 * Math.max(0, 1 - t / 5);
    const tilt = [-0.42, -0.14, 0.14, -0.3]; // de frente se lee; un poco girado se ve que es un cubo
    const i = Math.min(Math.floor(turn), 2), base = tilt[i] + (tilt[i + 1] - tilt[i]) * (turn - i);
    cube.rotation.y = base - (turn * Math.PI) / 2 + push + sway + drop * 2.2;
    cube.position.y = 1.6 + drop * 24;
    pose();
    // El balón cae, bota dos veces y se queda; con el scroll rueda un poco hacia el lado de la cara.
    const h = still ? 0 : bounce(t - 0.7), side = [0, 3, -3, 0], x = side[i] + (side[i + 1] - side[i]) * (turn - i);
    ball.position.set(x, FLOOR + RADIUS + h, 0);
    ball.rotation.set(0.35, 0.3, -x / RADIUS - h * 0.12);
    uniforms.ball.value = x;
    uniforms.height.value = h;
    renderer.render(scene, camera);
    if (grab !== null || (!still && t < 5) || Math.abs(goal - turn) > 0.0005 || Math.abs(push) > 0.0005 || Math.abs(spin) > 0.0005) wake();
    else last = 0;
  }
  function wake() { if (!raf && visible) raf = requestAnimationFrame(frame); }

  function resize() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    view = [w, h];
    poses = w / h < 1 ? TALL : h < 544 ? LOW : WIDE;
    const ratio = Math.min(devicePixelRatio, 1.75);
    renderer.setPixelRatio(ratio);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    centers = sections.map((s) => { const r = s.getBoundingClientRect(); return r.top + scrollY + r.height / 2; });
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
