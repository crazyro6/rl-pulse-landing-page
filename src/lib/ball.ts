// El balón y los pocos hexágonos de suelo que ilumina. Geometría propia, nada sale del juego.
import {
  BoxGeometry, Color, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry,
  ShaderMaterial, SphereGeometry, Vector3,
} from "three";

export const RADIUS = 1.7;

export function ballMesh() {
  const ball = new Group();
  ball.add(new Mesh(new SphereGeometry(RADIUS, 40, 28), new MeshStandardMaterial({ color: "#3a4560", metalness: 0.3, roughness: 0.5 })));
  // Costuras: unen los centros de las caras vecinas de un icosaedro, y salen hexágonos y pentágonos.
  const at = new IcosahedronGeometry(1, 1).attributes.position, edges = new Map<string, Vector3[]>();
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
  const lines = new InstancedMesh(new BoxGeometry(0.07, 0.07, 1), new MeshBasicMaterial({ color: "#c4d6f5" }), seams.length), o = new Object3D();
  seams.forEach(([a, b], i) => {
    o.position.copy(a).add(b).normalize().multiplyScalar(RADIUS * 0.985);
    o.up.copy(o.position).normalize();
    o.lookAt(b.clone().multiplyScalar(RADIUS * 0.985));
    o.scale.z = a.distanceTo(b) * RADIUS * 1.03;
    o.updateMatrix();
    lines.setMatrixAt(i, o.matrix);
  });
  ball.add(lines);
  return ball;
}

// Suelo que se apaga enseguida: azul a un lado, naranja al otro. `ball` es la x del balón, para su sombra.
export function floorMesh(background: Color) {
  const uniforms = { back: { value: background }, ball: { value: 0 }, height: { value: 0 } };
  const floor = new Mesh(new PlaneGeometry(60, 44), new ShaderMaterial({
    uniforms,
    vertexShader: "varying vec2 p; void main() { p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
    fragmentShader: `uniform vec3 back; uniform float ball, height; varying vec2 p;
      float edge(vec2 q) { q = abs(q); return max(dot(q, vec2(.5, .8660254)), q.x); }
      void main() {
        vec2 r = vec2(1., 1.7320508), q = p / 2.6;
        vec2 a = mod(q, r) - r * .5, b = mod(q - r * .5, r) - r * .5;
        float e = .5 - edge(dot(a, a) < dot(b, b) ? a : b), f = fwidth(e);
        float line = (1. - smoothstep(.012, .012 + f * 1.5, e)) * min(1., .05 / f);
        float fade = 1. - smoothstep(1., 12.5, length(p * vec2(.85, 1.)));
        vec3 team = mix(vec3(.08, .28, 1.), vec3(1., .38, .03), smoothstep(-7., 7., p.x));
        float shade = 1. - .75 * exp(-dot(p - vec2(ball, 0.), p - vec2(ball, 0.)) / (1.6 + height * 2.)) / (1. + height * .4);
        gl_FragColor = vec4((back + team * (line * .5 + .035) * fade * fade) * shade, 1.);
        #include <colorspace_fragment>
      }`,
  }));
  floor.rotation.x = -Math.PI / 2;
  return { floor, uniforms };
}
