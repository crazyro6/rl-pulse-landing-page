// La arena bajo el marcador: suelo y paredes curvas de hexágonos, pastillas de turbo, la portería
// naranja, el balón y un coche. Todo es geometría propia: nada sale del juego.
import {
  AdditiveBlending, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CircleGeometry, Color, ConeGeometry, CylinderGeometry, DoubleSide,
  ExtrudeGeometry, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  PointLight, Points, PointsMaterial, RingGeometry, Shape, ShaderMaterial, SphereGeometry, Vector2, Vector3,
  type BufferGeometry as Geometry, type Material, type Scene,
} from "three";

const FLOOR = -12, HALF = 27, BACK = -36, FRONT = 84, CURVE = 7, TOP = 24;
const GOAL_W = 9, GOAL_H = 7.5, BALL = 2.3;
const BLUE = "#2f7bff", ORANGE = "#ff8a00", BOOST = "#ffb224";
const START = new Vector2(-2.4, 13.5); // posición de saque (x, z); el balón está en (0, 0)

type Events = { onGoal(): void; onKickoff(): void; onBoost(n: number): void };

const hexes = (kind: "floor" | "back" | "side") => new ShaderMaterial({
  side: DoubleSide,
  vertexShader: `attribute vec2 plan; varying vec2 p; varying vec3 w;
    void main() { p = plan; vec4 q = modelMatrix * vec4(position, 1.); w = q.xyz; gl_Position = projectionMatrix * viewMatrix * q; }`,
  fragmentShader: `varying vec2 p; varying vec3 w;
    float hexEdge(vec2 q) { q = abs(q); return max(dot(q, normalize(vec2(1., 1.7320508))), q.x); }
    float line(float d, float half_) { float f = fwidth(d); return (1. - smoothstep(half_, half_ + f, abs(d))) * min(1., half_ * 2.5 / f); }
    void main() {
      ${kind === "back" ? `if (abs(p.x) < ${GOAL_W.toFixed(1)} && w.y < ${(FLOOR + GOAL_H).toFixed(1)}) discard;` : ""}
      vec2 r = vec2(1., 1.7320508), q = p / 3.2;
      vec2 a = mod(q, r) - r * .5, b = mod(q - r * .5, r) - r * .5;
      float e = .5 - hexEdge(dot(a, a) < dot(b, b) ? a : b);
      float side = smoothstep(6., -26., w.z); // azul cerca, naranja al fondo
      vec3 team = mix(vec3(.05, .2, .95), vec3(1., .3, .01), side);
      vec3 c = mix(vec3(.008, .016, .06), vec3(.03, .012, .02), side);
      float f = fwidth(e);
      float glow = (1. - smoothstep(.015, .015 + f * 1.5, e)) * min(1., .06 / f);
      c += team * (glow * ${kind === "floor" ? ".34" : ".2"} + ${kind === "floor" ? ".045" : ".02"});
      ${kind === "floor" ? `
      float marks = line(w.z, .1) + line(length(w.xz) - 7., .1) + line(abs(w.x) - 19.5, .08);
      c += mix(vec3(.55, .75, 1.), team, .35) * marks * .75;` : `
      c *= 1. - smoothstep(3., 24., w.y + 12.) * .85;`}
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});

// Pared que nace del suelo con un cuarto de tubo, para poder subir con el coche.
function wall(length: number, kind: "back" | "side") {
  const g = new PlaneGeometry(length, 1, 1, 26), at = g.attributes.position, plan = new Float32Array(at.count * 2);
  const arc = (CURVE * Math.PI) / 2;
  for (let i = 0; i < at.count; i++) {
    const s = (at.getY(i) + 0.5) * (arc + TOP), a = Math.min(s / CURVE, Math.PI / 2);
    at.setY(i, CURVE * (1 - Math.cos(a)) + Math.max(0, s - arc));
    at.setZ(i, CURVE * (1 - Math.sin(a)));
    plan.set([at.getX(i), s], i * 2);
  }
  g.setAttribute("plan", new BufferAttribute(plan, 2));
  return new Mesh(g, hexes(kind));
}

const glow = (color: string, power = 1.6) => new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power) });
const beamLight = (color: string, opacity: number) =>
  new MeshBasicMaterial({ color, opacity, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide });

function ballMesh() {
  const ball = new Group();
  ball.add(new Mesh(new SphereGeometry(BALL, 48, 32), new MeshStandardMaterial({ color: "#8d97ab", metalness: 0.35, roughness: 0.42 })));
  // Costuras: unen los centros de las caras vecinas de un icosaedro, y salen hexágonos y pentágonos.
  const g = new IcosahedronGeometry(1, 1), at = g.attributes.position, edges = new Map<string, Vector3[]>();
  const key = (v: Vector3) => v.toArray().map((n) => Math.round(n * 1e3) + 0).join();
  for (let i = 0; i < at.count; i += 3) {
    const v = [0, 1, 2].map((k) => new Vector3().fromBufferAttribute(at, i + k));
    const mid = v[0].clone().add(v[1]).add(v[2]).normalize();
    v.forEach((p, k) => {
      const id = [key(p), key(v[(k + 1) % 3])].sort().join("|");
      edges.set(id, [...(edges.get(id) ?? []), mid]);
    });
  }
  const seams = [...edges.values()].filter((m) => m.length === 2);
  const lines = new InstancedMesh(new BoxGeometry(0.13, 0.1, 1), glow("#cfe6ff", 1.15), seams.length), o = new Object3D();
  seams.forEach(([a, b], i) => {
    o.position.copy(a).add(b).normalize().multiplyScalar(BALL * 0.985);
    o.up.copy(o.position).normalize();
    o.lookAt(b.clone().multiplyScalar(BALL * 0.985));
    o.scale.z = a.distanceTo(b) * BALL * 1.03;
    o.updateMatrix();
    lines.setMatrixAt(i, o.matrix);
  });
  ball.add(lines);
  return ball;
}

function carMesh(color: string) {
  const car = new Group(); // mira hacia +x
  const paint = new MeshStandardMaterial({ color, metalness: 0.25, roughness: 0.3, emissive: color, emissiveIntensity: 0.22 });
  const dark = new MeshStandardMaterial({ color: "#1a2030", metalness: 0.4, roughness: 0.6 });
  const glass = new MeshStandardMaterial({ color: "#0a1224", metalness: 0.7, roughness: 0.15 });
  const add = (g: Geometry, m: Material, x = 0, y = 0, z = 0) => { const o = new Mesh(g, m); o.position.set(x, y, z); car.add(o); return o; };
  const cut = (points: [number, number][], width: number, bevel = 0.06) => {
    const g = new ExtrudeGeometry(new Shape(points.map(([x, y]) => new Vector2(x, y))), { depth: width, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 3 });
    return g.translate(0, 0, -width / 2);
  };
  add(cut([[-1.35, 0.32], [1.45, 0.26], [1.55, 0.42], [1.05, 0.66], [0.4, 0.78], [-1.3, 0.92], [-1.45, 0.62]], 1.05), paint);
  add(cut([[0.62, 0.74], [0.12, 1.16], [-0.6, 1.22], [-1.12, 0.92]], 0.74), glass);
  add(cut([[0.08, 1.2], [-0.58, 1.26], [-0.62, 1.2], [0.08, 1.14]], 0.6, 0.03), paint);
  const arch: [number, number][] = [[-0.62, 0.42], [-0.42, 0.86], [0.38, 0.8], [0.62, 0.42], [0.42, 0.42], [0.26, 0.66], [-0.28, 0.68], [-0.44, 0.42]];
  for (const z of [-0.78, 0.78]) {
    for (const [x, r] of [[0.88, 0.38], [-0.88, 0.43]]) {
      add(cut(arch, 0.32, 0.04), paint, x, 0.04, z);
      add(new CylinderGeometry(r, r, 0.36, 24), dark, x, r, z).rotation.x = Math.PI / 2;
      add(new CylinderGeometry(r * 0.55, r * 0.55, 0.38, 6), glow("#bcd6ff", 0.8), x, r, z).rotation.x = Math.PI / 2;
    }
    add(new BoxGeometry(0.07, 0.36, 0.06), dark, -1.28, 1.08, z * 0.62);
    add(new BoxGeometry(0.06, 0.11, 0.34), glow("#ff2d3a", 1.5), -1.5, 0.76, z * 0.5);
  }
  add(new BoxGeometry(0.42, 0.07, 1.62), paint, -1.36, 1.28, 0).rotation.z = 0.12;
  add(new CylinderGeometry(0.24, 0.19, 0.36, 20), dark, -1.55, 0.52, 0).rotation.z = Math.PI / 2;
  add(new CylinderGeometry(0.17, 0.17, 0.38, 20), glow(BOOST, 1.4), -1.56, 0.52, 0).rotation.z = Math.PI / 2;

  const flame = new Group();
  flame.position.set(-1.7, 0.52, 0);
  for (const [r, l, c, o] of [[0.36, 2.6, "#ff6a00", 0.55], [0.2, 1.7, "#ffe2a0", 0.95]] as const) {
    const cone = new Mesh(new ConeGeometry(r, l, 16, 1, true), beamLight(c, o));
    cone.rotation.z = Math.PI / 2;
    cone.position.x = -l / 2;
    flame.add(cone);
  }
  car.add(flame);
  return { car, flame };
}

function sparks(n: number, size: number) {
  const dot = document.createElement("canvas");
  dot.width = dot.height = 32;
  const x = dot.getContext("2d")!, soft = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  soft.addColorStop(0, "#fff"); soft.addColorStop(0.35, "#ffffffb0"); soft.addColorStop(1, "#fff0");
  x.fillStyle = soft; x.fillRect(0, 0, 32, 32);
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(n * 3), 3));
  g.setAttribute("color", new BufferAttribute(new Float32Array(n * 3), 3));
  const p = new Points(g, new PointsMaterial({ size, map: new CanvasTexture(dot), vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false }));
  p.frustumCulled = false;
  p.visible = false;
  return p;
}

export function createArena(scene: Scene, on: Events) {
  const root = new Group();
  root.position.y = FLOOR;
  scene.add(root);

  const floor = new PlaneGeometry(HALF * 2, FRONT - BACK);
  const plan = new Float32Array(8);
  for (let i = 0; i < 4; i++) plan.set([floor.attributes.position.getX(i), floor.attributes.position.getY(i)], i * 2);
  floor.setAttribute("plan", new BufferAttribute(plan, 2));
  const ground = new Mesh(floor, hexes("floor"));
  ground.rotation.x = -Math.PI / 2;
  ground.position.z = (FRONT + BACK) / 2;
  root.add(ground);
  const back = wall(HALF * 2, "back");
  back.position.set(0, 0.02, BACK);
  root.add(back);
  for (const s of [-1, 1]) {
    const side = wall(FRONT - BACK, "side");
    side.position.set(s * HALF, 0.02, (FRONT + BACK) / 2);
    side.rotation.y = (-s * Math.PI) / 2;
    root.add(side);
  }

  // Portería naranja, con la red y el marco encendidos.
  const goal = new Group();
  goal.position.set(0, 0, BACK + CURVE * 0.35);
  const post = glow(ORANGE, 1.7);
  for (const [w, h, x, y] of [[0.4, GOAL_H, -GOAL_W, GOAL_H / 2], [0.4, GOAL_H, GOAL_W, GOAL_H / 2], [GOAL_W * 2 + 0.4, 0.4, 0, GOAL_H]]) {
    const bar = new Mesh(new BoxGeometry(w, h, 0.4), post);
    bar.position.set(x, y, 0);
    goal.add(bar);
  }
  const net = new Mesh(new PlaneGeometry(GOAL_W * 2, GOAL_H), new ShaderMaterial({
    vertexShader: "varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `varying vec2 p; void main() { vec2 g = abs(fract(p) - .5), f = fwidth(p); float l = max(smoothstep(.45 - f.x, .5, g.x), smoothstep(.45 - f.y, .5, g.y));
      gl_FragColor = vec4(vec3(1., .3, .02) * (.16 + l * .3), 1.); #include <colorspace_fragment>
      }`.replace("#include", "\n#include"),
  }));
  net.position.set(0, GOAL_H / 2, -6);
  goal.add(net);
  root.add(goal);

  // Pastillas de turbo, grandes y pequeñas. Faltan las que caerían detrás del texto.
  const pad = new RingGeometry(1.05, 1.45, 32), orb = new SphereGeometry(0.85, 24, 16), small = new CircleGeometry(0.55, 6);
  const amber = glow(BOOST, 1.5);
  const place = (g: Geometry, m: Material, x: number, y: number, z: number, flat = false) => {
    const o = new Mesh(g, m);
    o.position.set(x, y, z);
    if (flat) o.rotation.x = -Math.PI / 2;
    root.add(o);
  };
  for (const [x, z] of [[19.5, 0], [-17, -25], [17, -25]]) {
    place(pad, amber, x, 0.06, z, true);
    place(orb, amber, x, 1.7, z);
  }
  for (const [x, z] of [[8, 7], [13, 12], [0, -11], [9, -9], [-14, -14], [14, -14], [0, -24], [7, 18], [12, 0]]) place(small, amber, x, 0.06, z, true);

  const ball = ballMesh();
  root.add(ball);
  const { car, flame } = carMesh(BLUE);
  root.add(car);
  const shadow = new MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.55, depthWrite: false });
  const ballShadow = new Mesh(new CircleGeometry(BALL * 0.9, 32), shadow), carShadow = new Mesh(new PlaneGeometry(3.2, 2), shadow);
  for (const s of [ballShadow, carShadow]) { s.rotation.order = "YXZ"; s.rotation.x = -Math.PI / 2; s.position.y = 0.04; root.add(s); }

  const light = (color: string, power: number, x: number, y: number, z: number) => { const l = new PointLight(color, power, 60); l.position.set(x, y, z); root.add(l); return l; };
  light(BLUE, 500, -8, 7, 20);
  light(ORANGE, 900, 0, 6, BACK + 9);
  light("#dbe8ff", 170, 3, 8, 9);
  const blast = light("#ff9a3c", 0, 0, 5, BACK + 8);
  const fire = light(BOOST, 0, 0, 1.4, START.y + 2.5);

  const trail = sparks(130, 0.75), burst = sparks(420, 1.3);
  root.add(trail, burst);
  const dirs = Array.from({ length: 420 }, () => new Vector3().randomDirection().multiplyScalar(6 + Math.random() * 20));
  const jitter = Array.from({ length: 130 }, () => new Vector3().randomDirection().multiplyScalar(0.25));
  const wave = new Mesh(new RingGeometry(0.86, 1, 64), beamLight(ORANGE, 0));
  wave.position.set(0, 4, BACK + 6);
  root.add(wave);

  // Un gol, en segundos: acelera, salta y golpea (HIT), entra (IN) y vuelve a sacar (KICKOFF).
  const HIT = 0.95, IN = 1.75, KICKOFF = 3.1, END = 4.1;
  const dir = START.clone().negate().normalize(), heading = Math.atan2(-dir.y, dir.x), run = START.length() - BALL - 1.2;
  const out = (u: number) => 1 - (1 - u) ** 3;
  function carAt(s: number, to: Vector3) {
    const going = s < 0 || s >= KICKOFF ? 0 : s < HIT ? run * (s / HIT) ** 2 : run + 17 * out(Math.min((s - HIT) / 1.4, 1));
    const jump = Math.min(Math.max((s - 0.62) / 1.05, 0), 1), land = Math.min(Math.max((s - KICKOFF) / 0.35, 0), 1);
    const y = s >= KICKOFF ? 2.5 * (1 - land * land) : 4 * jump * (1 - jump) * 2.4;
    return to.set(START.x + dir.x * going, y, START.y + dir.y * going);
  }

  let scored = false, back_ = true, speed = 0;
  const v = new Vector3(), c = new Color();
  const paint = (p: Points, i: number, at: Vector3, power: number, color: string) => {
    p.geometry.attributes.position.setXYZ(i, at.x, at.y, at.z);
    c.set(color).multiplyScalar(Math.max(power, 0));
    p.geometry.attributes.color.setXYZ(i, c.r, c.g, c.b);
  };
  const done = (p: Points) => { p.geometry.attributes.position.needsUpdate = p.geometry.attributes.color.needsUpdate = true; };

  // s: segundos desde que empieza la jugada. Devuelve si queda algo por mover.
  function update(s: number) {
    const live = s >= 0 && s < END, boosting = live && s < 1.25;
    carAt(s, car.position);
    car.rotation.set(0, heading, 0);
    if (s > HIT - 0.12 && s < HIT + 0.45) car.rotateZ(-Math.PI * 2 * out((s - HIT + 0.12) / 0.57)); // voltereta hacia delante
    carShadow.position.set(car.position.x, 0.04, car.position.z);
    carShadow.rotation.y = heading;
    speed = boosting ? Math.min(s / 0.5, 1) * Math.min((1.25 - s) / 0.3, 1) : 0;
    flame.scale.set(0.12 + speed * (0.95 + Math.sin(s * 90) * 0.12), 0.45 + speed * 0.6, 0.45 + speed * 0.6);
    fire.intensity = 10 + speed * 130;
    fire.position.set(car.position.x - dir.x * 2.5, car.position.y + 1, car.position.z - dir.y * 2.5);
    on.onBoost(!live ? 33 : s < 1.25 ? Math.round(33 * (1 - Math.max(s, 0) / 1.25)) : s < KICKOFF ? 0 : 33);

    const u = Math.min(Math.max((s - HIT) / (IN - HIT), 0), 1), fall = (s - KICKOFF) / 0.45;
    ball.visible = ballShadow.visible = !(s >= IN && s < KICKOFF);
    ball.position.set(1.5 * u, BALL + 4 * u * (1 - u) * 5 + u * 1.2, (BACK + 3) * u);
    if (s >= KICKOFF) ball.position.set(0, BALL + (fall < 1 ? 7 * (1 - fall * fall) : 1.6 * Math.max(0, Math.sin((Math.min((s - KICKOFF - 0.45) / 0.55, 1)) * Math.PI))), 0);
    ball.rotation.set(0.35 - u * 9, 0.4, 0);
    ballShadow.position.set(ball.position.x, 0.04, ball.position.z);

    trail.visible = live && s < 2;
    if (trail.visible) {
      jitter.forEach((j, i) => {
        const age = (i / jitter.length) * 0.75, born = s - age;
        carAt(Math.max(born, 0), v).addScaledVector(j, 1 + age * 5);
        v.x -= dir.x * 1.9; v.z -= dir.y * 1.9; v.y += 0.5;
        paint(trail, i, v, born > 0 && born < 1.25 ? (1 - age / 0.75) * 0.9 : 0, i % 3 ? "#ff7a10" : "#ffd88a");
      });
      done(trail);
    }
    const e = s - IN;
    burst.visible = wave.visible = live && e >= 0 && e < 1.5;
    if (burst.visible) {
      const k = out(e / 1.5);
      dirs.forEach((d, i) => paint(burst, i, v.copy(d).multiplyScalar(k).add(wave.position).setY(Math.max(0.2, 4 + d.y * k - e * e * 3)), (1 - e / 1.5) * 1.5, i % 4 ? "#ff8a1f" : "#fff1cf"));
      done(burst);
      wave.scale.setScalar(1 + k * 24);
      (wave.material as MeshBasicMaterial).opacity = (1 - e / 1.5) * 0.7;
    }
    blast.intensity = burst.visible ? 5000 * (1 - e / 1.5) ** 2 : 0;

    if (live && s >= IN && !scored) { scored = true; back_ = false; on.onGoal(); }
    if (s >= KICKOFF && !back_) { back_ = true; on.onKickoff(); }
    if (s >= END) scored = false;
    return s < END;
  }
  update(-1);
  return { update, get speed() { return speed; } };
}
