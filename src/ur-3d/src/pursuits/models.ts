import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Game, MaterialName } from '../core/api';
import type { Shape } from './finds-data';

/** Small things made in code: the sixty finds, the board and its men, the sling. Vertex colours over the shared materials. */
type G = THREE.BufferGeometry;
const C = new THREE.Color();
export function paint(g: G, hex: number, dark?: (x: number, y: number, z: number) => number): G {
  const n = g.index ? g.toNonIndexed() : g, p = n.getAttribute('position'), a = new Float32Array(p.count * 3);
  C.set(hex);
  for (let i = 0; i < p.count; i++) { const k = dark ? dark(p.getX(i), p.getY(i), p.getZ(i)) : 1; a[i * 3] = C.r * k; a[i * 3 + 1] = C.g * k; a[i * 3 + 2] = C.b * k; }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3)); n.deleteAttribute('uv');
  return n;
}
export const at = (g: G, x: number, y: number, z: number, rx = 0, ry = 0, rz = 0) => { g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z); return g; };
export const join = (...g: G[]): G => mergeGeometries(g)!;
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const ball = (r: number, sx = 1, sy = 1, sz = 1, n = 12) => new THREE.SphereGeometry(r, n, Math.ceil(n * 0.7)).scale(sx, sy, sz);
const rod = (r0: number, r1: number, h: number, n = 10) => new THREE.CylinderGeometry(r1, r0, h, n);
const lathe = (pts: [number, number][], n = 14) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);

const CLAY = 0xb98c5f, PALE = 0xcfae80, RED = 0xa8603c, DARK = 0x4a3524, STONE = 0x3c3a3a, COPPER = 0xb0683a, GOLD = 0xe0b04a;

/** A pillow of clay with rows of wedges pressed in. */
function tablet(w: number, h: number, hex: number, lines: number): G {
  const parts = [paint(new THREE.SphereGeometry(0.5, 16, 10).scale(w, 0.035, h).translate(0, 0.0175, 0), hex, (x, y, z) => 0.82 + 0.18 * Math.min(1, y / 0.03) * (1 - 0.3 * Math.hypot(x / w, z / h)))];
  // The rounded square of a real one: a box inside the pillow.
  parts.push(paint(box(w * 0.78, 0.034, h * 0.8).translate(0, 0.018, 0), hex));
  for (let i = 0; i < lines; i++) for (let k = 0; k < 7; k++) {
    if ((i * 7 + k * 3) % 5 === 0) continue;
    const x = (k - 3) * w * 0.1, z = (i - (lines - 1) / 2) * (h * 0.74 / lines);
    parts.push(paint(at(new THREE.ConeGeometry(0.0035, 0.013, 3), 0, 0, 0, k % 3 ? Math.PI / 2 : 0, 0, k % 3 ? 0 : Math.PI / 2).translate(x, 0.036, z), 0x5a3d25));
  }
  return join(...parts);
}
function plaque(kind: 'one' | 'two' | 'dog'): G {
  const p = [paint(box(0.085, 0.014, 0.12).translate(0, 0.007, 0), CLAY)];
  const man = (x: number, lean: number) => p.push(paint(ball(0.011, 1, 0.6, 1).translate(x + lean * 1.6, 0.017, -0.035), PALE), paint(at(rod(0.012, 0.015, 0.045), 0, 0, 0, Math.PI / 2, lean * 6).scale(1, 0.6, 1).translate(x + lean * 0.6, 0.016, -0.004), PALE), paint(at(rod(0.006, 0.008, 0.045), 0, 0, 0, Math.PI / 2).translate(x - 0.008, 0.016, 0.036), PALE), paint(at(rod(0.006, 0.008, 0.045), 0, 0, 0, Math.PI / 2).translate(x + 0.008, 0.016, 0.036), PALE));
  if (kind === 'two') { man(-0.02, 0.006); man(0.02, -0.006); } else if (kind === 'one') man(0, 0);
  else p.push(paint(ball(0.02, 1.6, 0.5, 0.9).translate(0, 0.015, 0), PALE), paint(ball(0.014, 1, 0.6, 1).translate(0.034, 0.017, -0.02), PALE), ...[-0.022, 0.02].map((x) => paint(box(0.008, 0.01, 0.035).translate(x, 0.015, 0.028), PALE)));
  return join(...p);
}
const cone = (hex: number) => join(paint(at(rod(0.002, 0.026, 0.14, 14), 0, 0, 0, 0, 0, Math.PI / 2).translate(0, 0.026, 0), hex), ...[0, 1, 2, 3].map((i) => paint(at(new THREE.TorusGeometry(0.021 - i * 0.003, 0.0016, 4, 14), 0, 0, 0, 0, Math.PI / 2).translate(-0.055 + i * 0.012, 0.026, 0), DARK)));

const MAKE: Record<Shape, () => [G, MaterialName]> = {
  tablet: () => [tablet(0.075, 0.1, PALE, 7), 'pottery'],
  lens: () => [join(paint(ball(0.05, 1, 0.34, 1, 18).translate(0, 0.017, 0), CLAY), ...[-0.014, 0, 0.016].flatMap((z) => [-0.02, -0.007, 0.006, 0.02].map((x) => paint(at(new THREE.ConeGeometry(0.003, 0.011, 3), 0, 0, 0, Math.PI / 2).translate(x, 0.034, z), 0x5a3d25)))), 'pottery'],
  envelope: () => [join(tablet(0.09, 0.115, CLAY, 4), paint(box(0.088, 0.0375, 0.016).translate(0, 0.019, 0.036), 0x8d6844)), 'pottery'],
  seal: () => [join(paint(rod(0.012, 0.012, 0.034, 16).translate(0, 0.017, 0), STONE), paint(rod(0.0135, 0.0135, 0.004, 16).translate(0, 0.002, 0), COPPER), paint(rod(0.0135, 0.0135, 0.004, 16).translate(0, 0.034, 0), COPPER), paint(new THREE.TorusGeometry(0.006, 0.0015, 6, 12).translate(0, 0.041, 0), COPPER)), 'stone'],
  cone: () => [cone(CLAY), 'pottery'],
  nail: () => [join(cone(PALE), paint(at(rod(0.042, 0.04, 0.012, 18), 0, 0, 0, 0, 0, Math.PI / 2).translate(-0.072, 0.04, 0), PALE)).translate(0, 0.004, 0), 'pottery'],
  plaque: () => [plaque('two'), 'pottery'],
  mask: () => { const p = [paint(ball(0.05, 1, 0.4, 1.1, 18).translate(0, 0.014, 0), RED)]; for (let i = 0; i < 5; i++) p.push(paint(at(new THREE.TorusGeometry(0.044 - i * 0.009, 0.0048, 6, 18), 0, 0, 0, Math.PI / 2).translate(0, 0.026 + i * 0.0025, 0), i % 2 ? CLAY : RED)); for (const x of [-0.018, 0.018]) p.push(paint(ball(0.008).translate(x, 0.04, -0.012), 0xe8dcc0), paint(ball(0.004).translate(x, 0.047, -0.012), DARK)); return [join(...p), 'pottery']; },
  duck: () => [join(paint(ball(0.036, 1.5, 0.85, 1, 16).translate(0, 0.03, 0), STONE), paint(ball(0.014, 1.3, 1, 1).translate(0.012, 0.062, 0), STONE), paint(at(rod(0.007, 0.012, 0.05), 0, 0, 0, 0, 0, 1.1).translate(0.034, 0.052, 0), STONE), paint(at(new THREE.ConeGeometry(0.007, 0.022, 6), 0, 0, 0, 0, 0, Math.PI / 2).translate(-0.012, 0.06, 0), 0x5a5552)), 'stone'],
  weight: () => [paint(ball(0.02, 2, 0.95, 1, 16).translate(0, 0.019, 0), STONE), 'stone'],
  boat: () => { const s = new THREE.Shape(); s.moveTo(-0.1, 0.06); s.quadraticCurveTo(-0.05, 0, 0, 0); s.quadraticCurveTo(0.05, 0, 0.1, 0.06); s.quadraticCurveTo(0.05, 0.028, 0, 0.026); s.quadraticCurveTo(-0.05, 0.028, -0.1, 0.06); const g = new THREE.ExtrudeGeometry(s, { depth: 0.034, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 10 }).translate(0, 0.004, -0.017); return [join(paint(g, 0x5a4a3a), paint(box(0.07, 0.003, 0.022).translate(0, 0.031, 0), PALE)), 'pottery']; },
  piece: () => [join(paint(rod(0.018, 0.017, 0.008, 18).translate(0, 0.004, 0), 0xe8dcc0), paint(rod(0.005, 0.005, 0.0015, 10).translate(0, 0.0085, 0), DARK)), 'stone'],
  dice: () => [join(...[[0, 0], [0.03, 0.012], [-0.024, 0.02], [0.01, -0.026], [-0.03, -0.012]].map(([x, z], i) => join(paint(ball(0.009, 1.4, 0.9, 0.8).translate(0, 0.008, 0), 0xe6d8b8), paint(ball(0.006).translate(0.009, 0.009, 0.003), 0xe6d8b8), paint(ball(0.006).translate(-0.009, 0.009, -0.003), 0xe6d8b8)).rotateY(i * 1.3).translate(x!, 0, z!))), 'stone'],
  brick: () => [join(paint(box(0.3, 0.08, 0.2).translate(0, 0.04, 0), 0xb36a42), paint(box(0.11, 0.003, 0.08).translate(-0.04, 0.081, 0), 0x8a4c2c), ...[[0.08, 0.02], [0.065, -0.01], [0.082, -0.022], [0.1, -0.01]].map(([x, z], i) => paint(rod(i ? 0.008 : 0.014, i ? 0.008 : 0.014, 0.002, 10).translate(x!, 0.081, z!), 0x7c4226))), 'pottery'],
  rattle: () => [join(paint(ball(0.036, 1.3, 1, 1).translate(0, 0.036, 0), CLAY), paint(new THREE.ConeGeometry(0.012, 0.03, 8).rotateZ(-Math.PI / 2).translate(0.056, 0.032, 0), CLAY), ...Array.from({ length: 14 }, (_, i) => paint(new THREE.ConeGeometry(0.004, 0.012, 4).translate(Math.cos(i * 2.4) * 0.03 - 0.004, 0.062 + 0.006 * Math.sin(i), Math.sin(i * 2.4) * 0.022), 0x8d6844))), 'pottery'],
  model_bed: () => [join(paint(box(0.07, 0.012, 0.12).translate(0, 0.03, 0), CLAY), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => paint(rod(0.006, 0.008, 0.026).translate(x * 0.028, 0.013, z * 0.052), CLAY))), ...[-3, -2, -1, 0, 1, 2, 3].map((i) => paint(box(0.058, 0.002, 0.003).translate(0, 0.037, i * 0.015), DARK))), 'pottery'],
  model_chair: () => [join(paint(box(0.06, 0.012, 0.055).translate(0, 0.036, 0), CLAY), paint(box(0.06, 0.06, 0.01).translate(0, 0.07, -0.024), CLAY), ...[-1, 1].flatMap((x) => [-1, 1].map((z) => paint(rod(0.006, 0.007, 0.034).translate(x * 0.024, 0.017, z * 0.021), CLAY))), ...[-1, 0, 1].map((i) => paint(box(0.046, 0.003, 0.002).translate(0, 0.07 + i * 0.015, -0.018), DARK))), 'pottery'],
  beads: () => [join(...Array.from({ length: 22 }, (_, i) => { const a = i / 22 * Math.PI * 2; return paint(ball(0.007, 1, 1, i % 4 ? 1 : 1.6, 8).rotateY(-a).translate(Math.cos(a) * 0.045, 0.007, Math.sin(a) * 0.036), i % 4 === 0 ? GOLD : i % 2 ? 0xc04a24 : 0x2a4a9a); })), 'stone'],
  figure: () => [join(paint(lathe([[0, 0], [0.026, 0], [0.022, 0.03], [0.014, 0.055], [0.022, 0.075], [0.01, 0.09], [0, 0.092]]), PALE), paint(ball(0.014).translate(0, 0.104, 0), PALE), paint(at(rod(0.006, 0.006, 0.05), 0, 0, 0, 0, 0, Math.PI / 2).translate(0, 0.062, 0.014), PALE), paint(ball(0.01).translate(0, 0.064, 0.024), RED)), 'pottery'],
  burner: () => [join(paint(box(0.09, 0.1, 0.09).translate(0, 0.05, 0), 0x6c5540), paint(box(0.104, 0.014, 0.104).translate(0, 0.104, 0), 0x6c5540), ...[-1, 1].flatMap((s) => [0, 1, 2, 3, 4].map((i) => paint(ball(0.008, 1, 1.4, 1, 8).translate(s * 0.047, 0.016 + i * 0.018, Math.sin(i * 1.7) * 0.02), 0xe8dcc0)))), 'pottery'],
  whorl: () => [paint(new THREE.TorusGeometry(0.016, 0.009, 8, 18).rotateX(Math.PI / 2).translate(0, 0.009, 0), 0x8f8a80), 'stone'],
  lamp: () => [join(paint(lathe([[0, 0], [0.03, 0], [0.05, 0.02], [0.048, 0.024], [0.03, 0.008], [0, 0.006]], 18), CLAY), paint(box(0.02, 0.008, 0.018).translate(0.05, 0.02, 0), DARK)), 'pottery'],
  cup: () => [paint(lathe([[0, 0], [0.022, 0], [0.028, 0.03], [0.044, 0.05], [0.04, 0.1], [0.037, 0.1], [0.04, 0.052], [0.024, 0.032], [0, 0.01]], 18), PALE), 'pottery'],
  hook: () => [join(paint(new THREE.TorusGeometry(0.02, 0.0028, 6, 14, Math.PI).rotateX(Math.PI / 2).translate(0, 0.004, 0), COPPER), paint(at(rod(0.0028, 0.0028, 0.05), 0, 0, 0, Math.PI / 2).translate(0.02, 0.004, -0.025), COPPER)), 'copper'],
  bullet: () => [paint(ball(0.016, 2, 1, 1, 12).translate(0, 0.016, 0), RED), 'pottery'],
  bulla: () => [join(paint(ball(0.03, 1.1, 0.7, 1).translate(0, 0.02, 0), PALE), paint(box(0.034, 0.004, 0.022).translate(0, 0.039, 0), 0x9c784e), paint(at(rod(0.0022, 0.0022, 0.09), 0, 0, 0, Math.PI / 2, 0.4).translate(0, 0.02, 0), DARK)), 'pottery'],
  shell: () => [join(paint(ball(0.036, 1, 0.5, 1.2, 14).translate(0, 0.012, 0), 0xe6d8c0, (x) => 0.8 + 0.2 * Math.sin(x * 500)), paint(ball(0.02, 1, 0.4, 1).translate(0, 0.024, 0), 0x3f7a4a)), 'stone'],
  cube: () => [paint(box(0.032, 0.032, 0.032).translate(0, 0.016, 0), 0xc9b090, (_x, y) => 0.6 + 0.4 * Math.sin(y * 420)), 'stone'],
  blade: () => [join(paint(at(new THREE.TorusGeometry(0.07, 0.011, 5, 16, Math.PI * 0.8), 0, 0, 0, Math.PI / 2).scale(1, 0.4, 1).translate(0, 0.006, 0), COPPER), paint(at(rod(0.01, 0.01, 0.06), 0, 0, 0, Math.PI / 2).translate(0.07, 0.009, -0.03), DARK)), 'copper'],
  straw: () => [join(paint(at(rod(0.004, 0.004, 0.34, 6), 0, 0, 0, 0, 0, Math.PI / 2).translate(0, 0.006, 0), 0xc8b070), paint(at(rod(0.007, 0.004, 0.05, 8), 0, 0, 0, 0, 0, Math.PI / 2).translate(0.18, 0.006, 0), COPPER)), 'pottery'],
};
const cache = new Map<string, THREE.BufferGeometry>();
/** A find's mesh, a little larger than life so that it can be seen on a roof. */
export function findMesh(g: Game, shape: Shape): THREE.Mesh {
  let geo = cache.get(shape); const [made, mat] = geo ? [geo, MAKE_MAT.get(shape)!] : MAKE[shape]();
  if (!geo) { made.computeVertexNormals(); cache.set(shape, (geo = made)); MAKE_MAT.set(shape, mat); }
  const m = new THREE.Mesh(geo, g.look.material(mat as MaterialName));
  m.scale.setScalar(shape === 'brick' ? 1.1 : 1.9); g.look.shadows(m, true, true);
  return m;
}
const MAKE_MAT = new Map<Shape, MaterialName>();

/** A four-pointed glint, additive, that no fog dulls. */
let glintMat: THREE.SpriteMaterial | null = null;
export function glint(): THREE.Sprite {
  if (!glintMat) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!;
    const r = x.createRadialGradient(32, 32, 0, 32, 32, 30); r.addColorStop(0, 'rgba(255,244,214,1)'); r.addColorStop(0.12, 'rgba(255,226,160,.75)'); r.addColorStop(0.4, 'rgba(255,200,110,.13)'); r.addColorStop(1, 'rgba(255,190,90,0)');
    x.fillStyle = r; x.fillRect(0, 0, 64, 64); x.globalCompositeOperation = 'lighter';
    for (const [w, h] of [[30, 1.6], [1.6, 30]] as const) { const q = x.createRadialGradient(32, 32, 0, 32, 32, 30); q.addColorStop(0, 'rgba(255,240,205,.95)'); q.addColorStop(1, 'rgba(255,220,150,0)'); x.fillStyle = q; x.beginPath(); x.ellipse(32, 32, w, h, 0, 0, 7); x.fill(); }
    glintMat = new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, fog: false, color: 0xffe9bd });
  }
  return new THREE.Sprite(glintMat);
}
