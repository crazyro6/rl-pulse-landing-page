// El videomarcador: un cubo LED colgado sobre la arena (arena.ts). Cada sección con [data-face]
// le pide una cara y al hacer scroll gira hasta ella. Solo dibuja cuando algo se mueve.
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, CylinderGeometry, DirectionalLight,
  Group, HalfFloatType, Mesh, MeshBasicMaterial, MeshStandardMaterial, NearestFilter, NeutralToneMapping,
  PerspectiveCamera, PlaneGeometry, Points, PointsMaterial, Scene, ShaderMaterial, SRGBColorSpace, TorusGeometry,
  Vector2, Vector3, WebGLRenderer, WebGLRenderTarget, type Texture,
} from "three";
import { createArena } from "./arena";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";

type Words = { blue: string; orange: string; goal: string };
type Draw = (x: CanvasRenderingContext2D) => void;

const W = 208, H = 117; // puntos LED de cada cara
const BLUE = "#3f8cff", ORANGE = "#ff9d14", GREEN = "#3ff0a0", DIM = "#9fb0cc";
const PLAYERS: [string, number, number, string][] = [
  ["RocketFan", 12, 880, BLUE], ["Nova", 7, 612, BLUE], ["Mako", 14, 1013, BLUE],
  ["Pixel", 16, 1223, ORANGE], ["Axiom", 11, 845, ORANGE], ["Kairo", 9, 663, ORANGE],
];
const MMR = [880, 889, 881, 892, 901, 893, 904, 915, 907, 919, 931];

// Dónde queda el cubo en cada cara: desplazamiento en pantalla y cámara (escritorio | móvil | móvil tumbado).
// La portada mira desde detrás del coche, como en el juego.
type Pose = { x: number; y: number; cx: number; cy: number; z: number; look: number; fov: number; far: number };
const board = (x: number, y: number, cy: number, z: number): Pose => ({ x, y, cx: 0, cy, z, look: 0.2, fov: 34, far: 0 });
const chase = (x: number, y: number, z: number, fov: number): Pose => ({ x, y, cx: -6, cy: -8.6, z, look: -5.6, fov, far: -13 });
const WIDE = [chase(0.17, 0, 28, 46), board(0.21, 0.02, -2.5, 31), board(-0.21, 0.02, -2.5, 31), board(0.2, -0.02, -6, 35)];
const TALL = [chase(0, -0.27, 30, 76), board(0, -0.2, -3, 68), board(0, -0.2, -3, 68), board(0, -0.22, -8, 78)];
const LOW = [chase(0.22, 0, 28, 50), board(0.24, 0, -2.5, 38), board(0.24, 0, -2.5, 38), board(0.24, 0, -6, 38)];

export async function mountScoreboard(canvas: HTMLCanvasElement, words: Words, base: string, onBoost: (n: number) => void) {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const renderer = new WebGLRenderer({ canvas, powerPreference: "low-power" });
  renderer.toneMapping = NeutralToneMapping;
  const scene = new Scene();
  scene.background = new Color("#070b1d");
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
    const t = new CanvasTexture(c);
    const paint = () => {
      x.setTransform(1, 0, 0, 1, 0, 0);
      x.fillStyle = "#000"; x.fillRect(0, 0, W, H);
      draw(x);
      t.needsUpdate = true;
    };
    paint();
    t.colorSpace = SRGBColorSpace;
    t.minFilter = t.magFilter = NearestFilter;
    t.generateMipmaps = false;
    return { t, paint };
  }

  let blueGoals = 2, celebrating = false;
  const faces = [
    face((x) => {
      x.fillStyle = "#0b2a63"; x.fillRect(0, 0, 78, H);
      x.fillStyle = "#5e3604"; x.fillRect(130, 0, 78, H);
      x.textAlign = "center"; x.fillStyle = "#fff";
      font(x, 108); x.fillText(String(blueGoals), 39, 84); x.fillText("1", 169, 84);
      font(x, celebrating ? 30 : 36); x.fillText(celebrating ? words.goal : "4:29", 104, 56);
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
        gl_FragColor = vec4(vec3(.012, .014, .02) + k * dotLight * 1.9 * facing, 1.);
      }`,
  });

  // Pausas entre bloques para no congelar la página mientras se monta.
  const breathe = () => new Promise((r) => setTimeout(r));
  await breathe();
  const metal = new MeshStandardMaterial({ color: "#2a3242", metalness: 0.55, roughness: 0.5 });
  const cube = new Group();
  scene.add(cube);
  const S = 12, T = (S * H) / W;
  const box = (w: number, h: number, d: number, m = metal) => new Mesh(new BoxGeometry(w, h, d), m);
  faces.forEach(({ t: map }, i) => {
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

  const ring = new Mesh(new TorusGeometry(6.2, 0.09, 8, 120), new MeshBasicMaterial({ color: new Color("#dfe9ff").multiplyScalar(1.5) }));
  ring.rotation.x = Math.PI / 2;
  ring.position.y = -T / 2 - 1.1;
  cube.add(ring);
  const up = new Vector3(0, 1, 0);
  const beam = (a: Vector3, b: Vector3, r = 0.07) => {
    const d = b.clone().sub(a);
    const m = new Mesh(new CylinderGeometry(r, r, d.length(), 6), metal);
    m.position.copy(a).addScaledVector(d, 0.5);
    m.quaternion.setFromUnitVectors(up, d.normalize());
    cube.add(m);
  };
  const v = (x: number, y: number, z: number) => new Vector3(x, y, z);
  const q = 4.5, y0 = T / 2 + 0.3, y1 = y0 + 1.6;
  for (let s = 0; s < 4; s++) {
    const at = (p: Vector3) => p.applyAxisAngle(up, (s * Math.PI) / 2);
    beam(at(v(-q, y1, q)), at(v(q, y1, q)), 0.1);
    beam(at(v(-q, y0, q)), at(v(-q, y1, q)), 0.1);
    for (let i = 0; i < 6; i++) beam(at(v(-q + i * 1.5, i % 2 ? y1 : y0, q)), at(v(-q + (i + 1) * 1.5, i % 2 ? y0 : y1, q)));
    beam(at(v(-q, y1, q)), at(v(-q * 0.7, y1 + 34, q * 0.7)), 0.05);
  }
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    beam(v(Math.cos(a) * 6.2, -T / 2 - 1.1, Math.sin(a) * 6.2), v(Math.cos(a) * 5.6, -T / 2 - 0.2, Math.sin(a) * 5.6), 0.04);
  }

  // La grada, por encima de las paredes: media azul y media naranja.
  const n = 3000, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), c = new Color();
  for (let i = 0; i < n; i++) {
    const row = Math.floor(Math.random() * 28), a = Math.PI * (0.95 + Math.random() * 1.1), // solo la grada del fondo
      r = 52 + row * 1.25;
    pos.set([Math.cos(a) * r * 1.25, 4 + row * 0.95 + (row > 12 ? 3 : 0), Math.sin(a) * r], i * 3);
    c.set(Math.random() < 0.1 ? "#ffffff" : Math.cos(a) < 0 ? "#4d7fd0" : "#c98a3c").multiplyScalar(0.12 + Math.random() ** 6 * 1.3);
    col.set([c.r, c.g, c.b], i * 3);
  }
  const crowd = new BufferGeometry();
  crowd.setAttribute("position", new BufferAttribute(pos, 3));
  crowd.setAttribute("color", new BufferAttribute(col, 3));
  scene.add(new Points(crowd, new PointsMaterial({ size: 0.34, vertexColors: true, blending: AdditiveBlending, depthWrite: false })));
  const key = new DirectionalLight("#cfe0ff", 2.2);
  key.position.set(4, 14, 12);
  scene.add(key);
  await breathe();
  const arena = createArena(scene, {
    onGoal() { blueGoals = (blueGoals % 9) + 1; celebrating = true; faces[0].paint(); },
    onKickoff() { celebrating = false; faces[0].paint(); },
    onBoost,
  });

  const composer = new EffectComposer(renderer, new WebGLRenderTarget(1, 1, { samples: 4, type: HalfFloatType }));
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new Vector2(1, 1), 0.2, 0.5, 0.8));
  composer.addPass(new OutputPass());

  // Compilar los sombreadores aparte evita un tirón al aparecer.
  await breathe();
  renderer.setRenderTarget(composer.readBuffer); // con otro destino serían otros sombreadores
  await renderer.compileAsync(scene, camera);
  renderer.setRenderTarget(null);
  for (const pass of composer.passes.slice(1)) { // el brillo y la salida, cada uno en su turno
    await breathe();
    pass.render(renderer, composer.writeBuffer, composer.readBuffer, 0, false);
  }
  await breathe();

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
    camera.position.set(mix("cx"), mix("cy"), mix("z"));
    camera.fov = mix("fov") + arena.speed * 5; // el juego también abre el plano al acelerar
    camera.lookAt(0, mix("look"), 0);
    const [w, h] = view;
    camera.setViewOffset(w, h, -mix("x") * w, -mix("y") * h, w, h);
  }
  let playAt: number | null = still ? null : 1.3; // el primer gol llega solo; los demás, con el botón
  function frame(now: number) {
    raf = 0;
    if (!visible) return;
    start ||= now;
    const dt = Math.min((now - (last || now)) / 1000, 0.05), t = (now - start) / 1000;
    last = now;
    const goal = wanted();
    turn = still ? goal : turn + (goal - turn) * (1 - Math.exp(-dt * 9));
    if (grab === null) { push += spin; spin *= 0.92; push *= Math.exp(-dt * 1.6); } // al soltarlo vuelve a su cara
    const drop = still ? 0 : Math.pow(1 - Math.min(t / 1.6, 1), 4);
    const sway = still ? 0 : Math.sin(t * 1.1) * 0.05 * Math.max(0, 1 - t / 5);
    const tilt = [-0.42, -0.14, 0.14, -0.3]; // de frente se lee; un poco girado se ve que es un cubo
    const i = Math.min(Math.floor(turn), 2), base = tilt[i] + (tilt[i + 1] - tilt[i]) * (turn - i);
    cube.rotation.y = base - (turn * Math.PI) / 2 + push + sway + drop * 2.2;
    cube.position.y = 1.6 + drop * 20;
    cube.position.z = poses[i].far + (poses[i + 1].far - poses[i].far) * (turn - i);
    const playing = playAt !== null && arena.update(t - playAt);
    if (playAt !== null && t > playAt && !playing) playAt = null;
    pose();
    composer.render();
    if (playAt !== null || grab !== null || (!still && t < 5) || Math.abs(goal - turn) > 0.0005 || Math.abs(push) > 0.0005 || Math.abs(spin) > 0.0005) wake();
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
    composer.setPixelRatio(ratio);
    composer.setSize(w, h);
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

  return {
    goal() {
      if (playAt !== null) return;
      if (still) { blueGoals = (blueGoals % 9) + 1; faces[0].paint(); }
      else playAt = start ? (performance.now() - start) / 1000 : 0;
      wake();
    },
  };
}
