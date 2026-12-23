import * as THREE from 'three';
import type { CityPlan, Game } from '../core/api';
import { hash32, rng } from '../core/rng';
import { Pen, tone } from './geom';
import { palmSpeck } from './flora';

/**
 * Beyond the ±1500 m of the world: an apron of plain, broken lines of palms, low village mounds,
 * the craft suburb to the north-east and, in the south-west haze, what is left of Eridu's
 * ziggurat (bible §1.6). Shapes only, never reached. The mounds are drawn nearer and smaller
 * than they are, at the angle they would fill (Eridu a little more, or it could not be seen).
 */
export function buildHorizon(game: Game, plan: CityPlan): THREE.Group {
  const group = new THREE.Group(); group.name = 'scenery:horizon'; const r = rng(hash32(plan.seed, 'horizon')), E = 1534;
  const plain = new Pen(), n = 40, c0 = tone('field', '#9c8659'), c1 = tone('field', '#7f7a49');
  // Rings outward, square at first so as to meet the world's edge.
  const ring = (k: number, i: number): [number, number, number] => { const a = (i / n) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), sq = 1 / Math.max(Math.abs(c), Math.abs(s)), R = k === 0 ? (E - 6) * sq : k === 1 ? 2100 * (1 + (sq - 1) * 0.5) : 3900; return [c * R, k === 0 ? -0.35 : -2 - k * 2, s * R]; };
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const v = [ring(k, i), ring(k, i + 1), ring(k + 1, i + 1), ring(k + 1, i)].map((p) => plain.vert(p[0], p[1], p[2], 0, 1, 0, 0, r.chance(0.5) ? c0 : c1)); plain.tri(v[0]!, v[1]!, v[2]!).tri(v[0]!, v[2]!, v[3]!); }
  const add = (g: THREE.BufferGeometry, mat: 'field' | 'mudbrick') => { const m = new THREE.Mesh(g, game.look.material(mat)); m.matrixAutoUpdate = false; m.userData.noShadow = true; game.look.shadows(m, false, false); group.add(m); return m; };
  add(plain.build(), 'field');

  const built = new Pen(), mud = tone('mudbrick', '#a58a63'), dark = tone('mudbrick', '#8a7352');
  const mound = (x: number, z: number, rx: number, h: number, houses: number) => {
    built.at(x, -4, z).paint(dark).mound(rx, h + 4, rx * 0.7, 14, 4, 0.12, x); built.at();
    for (let i = 0; i < houses; i++) { const a = r() * 6.28, d = Math.sqrt(r()) * 0.75, X = x + Math.cos(a) * d * rx, Z = z + Math.sin(a) * d * rx * 0.7, y = h * Math.sqrt(1 - d * d) - 1; built.at(X, y, Z, 0, r() * 3, 0).paint([mud[0] * r.range(0.85, 1.1), mud[1] * r.range(0.87, 1.05), mud[2]]).box(r.range(3, 7), r.range(2.2, 3.6), r.range(3, 6), 0, 1, 0); } built.at();
  };
  mound(1290, -1720, 190, 6, 70); mound(1660, -1290, 130, 5, 34);           // the craft suburb, Diqdiqqah
  mound(-900, -2100, 120, 6, 16); mound(2300, 500, 140, 6, 18); mound(500, 2050, 110, 5, 12);
  // Eridu: a worn stump of stages on its mound, south-south-west.
  { const x = -1850, z = 2500; built.at(x, -6, z).paint(dark).mound(230, 20, 170, 16, 4, 0.1, 3); built.at(x, 8, z, 0, 0.7, 0).paint(mud); built.lathe([[62, 0], [54, 18], [46, 21], [34, 23], [27, 38], [16, 42], [5, 47], [0, 47]], 4); built.at(x + 40, 9, z - 22, 0, 0.4, 0).mound(40, 16, 30, 9, 3, 0.2, 8); built.at(); }
  add(built.build(), 'mudbrick');

  const N = 620, palms = new THREE.InstancedMesh(palmSpeck(), game.look.material('palm_leaf'), N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), t = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  for (let i = 0; i < N; i++) { // in lines and clumps, as along canals
    const clump = Math.floor(i / 14), k = rng(clump * 77 + 5), a = k() * 6.283, R = 1620 + 620 * k(), dir = a + 1.57 + k.range(-0.5, 0.5), o = ((i % 14) - 7) * (9 + 9 * k()), x = Math.cos(a) * R + Math.cos(dir) * o + r.range(-7, 7), z = Math.sin(a) * R + Math.sin(dir) * o + r.range(-7, 7);
    if (Math.max(Math.abs(x), Math.abs(z)) < 1545 || (Math.abs(x + 1850) < 260 && z > 1500)) { m.makeScale(0, 0, 0); palms.setMatrixAt(i, m); palms.setColorAt(i, col.setRGB(1, 1, 1)); continue; }
    const h = r.range(8, 14), w = r.range(1.1, 1.5); m.compose(t.set(x, -1.6, z), q.setFromAxisAngle(up, r() * 6), s.set(w, h, w)); palms.setMatrixAt(i, m); const v = r.range(0.75, 1); palms.setColorAt(i, col.setRGB(v, v, v));
  }
  palms.frustumCulled = false; palms.name = 'far palms'; game.look.shadows(palms, false, false); group.add(palms);
  return group;
}
