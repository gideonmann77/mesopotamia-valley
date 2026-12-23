import * as THREE from 'three';
import { rng } from '../core/rng';
import { AWNING, type FixtureName } from './dress';
import { ball, box, cyl, merge, paint, pillow, place, strut, wobble, type Geo } from './geom';
import { fishGeo, reedBundleGeo, type Part } from './models';

/** The fixed parts of stalls and yards: awnings, mats, brick stacks, reed shocks, racks. Origin at the ground. */

const { w, d, front, back } = AWNING;

/** The mat roof: a sagging sheet with a frayed, drooping front edge, seen from both sides. */
function awningMat(nx: number, nz: number): Geo {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], R = rng(12);
  const jag = Array.from({ length: nx + 1 }, () => R.range(-0.03, 0.03));
  for (let side = 0; side < 2; side++) for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / nz, hang = v > 0.9 ? 0.14 + jag[i]! : 0;
    const sag = 0.1 * Math.sin(u * Math.PI) * Math.sin(Math.min(1, v * 1.1) * Math.PI) + 0.035 * Math.sin(u * Math.PI * 3) ** 2 * v;
    pos.push((u - 0.5) * w, back + (front - back) * v - sag - hang - side * 0.012, (Math.min(v, 0.95) - 0.5) * d + (v > 0.9 ? 0.02 : 0));
    uv.push(u * w, v * d);
  }
  const n = (nx + 1) * (nz + 1);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, e = c + 1;
    idx.push(a, c, b, b, c, e, n + a, n + b, n + c, n + b, n + e, n + c);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals();
  return paint(g, (x, _y, z) => (Math.abs(z) > d * 0.44 ? 0xe0cfa8 : Math.sin(x * 9) > 0.93 ? 0xd8c69c : 0xffffff));
}

const CORNERS: [number, number, number][] = [[-1, -1, back], [1, -1, back], [-1, 1, front], [1, 1, front]];
/** Pole feet in the stall's frame (relative to the awning's middle). */
export const POLES = CORNERS.map(([x, z]) => ({ x: x * (w / 2 - 0.1), z: z * (d / 2 - 0.1) }));

function poles(lo: boolean): Geo {
  const g: Geo[] = [], s = lo ? 4 : 6;
  for (const [x, z, h] of CORNERS) g.push(strut([x * (w / 2 - 0.08), -0.1, z * (d / 2 - 0.08)], [x * (w / 2 - 0.12), h + 0.07, z * (d / 2 - 0.12)], 0.033, s, 0xe0ccb0, 0.024));
  if (!lo) for (const x of [-1, 0, 1]) g.push(strut([x * (w / 2 - 0.15), back - 0.03, -d / 2 + 0.05], [x * (w / 2 - 0.15), front - 0.04, d / 2 - 0.05], 0.014, 5, 0xc8b090));
  return merge(g);
}

function beams(lo: boolean): Geo {
  const g: Geo[] = [], s = lo ? 4 : 6;
  for (const [z, h] of [[-1, back], [1, front]]) g.push(strut([-w / 2 - 0.05, h! - 0.035, z! * (d / 2 - 0.11)], [w / 2 + 0.05, h! - 0.04, z! * (d / 2 - 0.11)], 0.022, s, 0xd0b898));
  return merge(g);
}

/** Knocked down: two poles gone on one side, so the mat slopes from the pole that stands to the ground, over the goods. */
function awningDown(lo: boolean): Part[] {
  const g = new THREE.PlaneGeometry(w * 0.98, d * 0.95, lo ? 6 : 18, lo ? 4 : 12).rotateX(-Math.PI / 2);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), u = x / w + 0.5, v = z / d + 0.5; // u 0 = on the ground, 1 = on the pole
    const y = 0.04 + 1.62 * Math.pow(u, 1.25) - 0.75 * u * v * v + 0.09 * Math.sin(x * 6 + z * 3) * (1 - u) + 0.05 * Math.sin(z * 8 + x * 2) * u;
    p.setXYZ(i, x * 0.86 + 0.12, Math.max(0.03, y), z * (0.94 + 0.1 * u) + 0.1 * Math.sin(u * 5));
  }
  g.computeVertexNormals();
  const under = g.clone(); { const i = under.index!; for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); } under.computeVertexNormals(); under.translate(0, -0.012, 0); }
  const mat = merge([paint(g, 0xe8d8b4), paint(under, 0xb8a888)]), n = lo ? 4 : 6;
  const wood = merge([strut([1.22, -0.1, -0.85], [1.34, back - 0.3, -0.78], 0.033, n, 0xe0ccb0, 0.024), strut([1.5, 0.03, 1.2], [1.2, 1.02, 0.72], 0.031, n, 0xe0ccb0, 0.024)]);
  const down = merge([strut([-1.75, 0.03, -0.5], [0.1, 0.05, -1.05], 0.028, n, 0xd8c4a8), strut([-1.5, 0.03, 1.25], [0.35, 0.04, 0.95], 0.028, n, 0xe0ccb0)]);
  return [{ mat: 'reed_mat', hi: mat, lo: mat }, { mat: 'wood', hi: wood, lo: wood }, { mat: 'wood', hi: down, lo: down, lying: true }];
}

function brickStack(): Part {
  const R = rng(17), g: Geo[] = [], L = 0.26, H = 0.09, W = 0.17;
  for (let c = 0; c < 5; c++) {
    const along = c % 2 === 0, bl = along ? L : W, bw = along ? W : L, nx = Math.round(1.04 / bl), nz = Math.round(0.84 / bw);
    for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
      if (c < 4 && i > 0 && i < nx - 1 && k > 0 && k < nz - 1) continue;
      const t = R.pick([0xffffff, 0xf0e4d2, 0xe6d6c0, 0xfaf0e0]);
      g.push(place(box((bl - 0.008), H - 0.004, bw - 0.008, t), ((i + 0.5) / nx - 0.5) * 1.04 + R.range(-0.008, 0.008), (c + 0.5) * H, ((k + 0.5) / nz - 0.5) * 0.84 + R.range(-0.008, 0.008), 0, R.range(-0.03, 0.03), 0));
    }
  }
  return { mat: 'mudbrick', hi: merge(g), lo: box(1.03, 0.45, 0.83, 0xf4e8d8).translate(0, 0.225, 0) };
}

function shock(lo: boolean): Geo {
  const g: Geo[] = [];
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * 6.283, b = merge(reedBundleGeo(1.95, 0.11, lo || i % 2 === 1, 40 + i).slice(0, lo ? 4 : 99));
    g.push(place(b, Math.cos(a) * 0.27, 0.96, Math.sin(a) * 0.27, Math.sin(a) * -0.2, 0, Math.cos(a) * 0.2));
  }
  g.push(paint(new THREE.TorusGeometry(0.25, 0.022, 4, 14).rotateX(Math.PI / 2).translate(0, 1.35, 0), 0x9a7c48));
  return merge(g);
}

function rubbish(lo: boolean): Geo {
  const g = new THREE.SphereGeometry(1, lo ? 10 : 22, lo ? 5 : 10, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(0.95, 0.34, 0.95);
  const heap = paint(wobble(g, 0.07, 5.5, 3), (x, y, z) => { const k = Math.sin(x * 23) * Math.sin(z * 19 + y * 30); return k > 0.4 ? 0x5c5040 : k < -0.5 ? 0xa08e70 : 0x7a6a50; });
  if (lo) return heap;
  const R = rng(5), out = [heap];
  for (let i = 0; i < 54; i++) {
    const a = R() * 6.28, q = Math.sqrt(R()) * 0.98, y = 0.33 * Math.sqrt(Math.max(0, 1 - q * q)) + 0.012, k = i % 5;
    out.push(k < 2 ? place(pillow(R.range(0.06, 0.14), 0.014, R.range(0.05, 0.1), 2, 3, R.pick([0xb97a4e, 0xc89468, 0x9c5f3c])), Math.cos(a) * q, y, Math.sin(a) * q, R.range(-0.7, 0.7), R() * 6, R.range(-0.7, 0.7))
      : k === 2 ? place(strut([-0.06, 0, 0], [0.06, 0, 0], 0.008, 4, 0xe4dac4, 0.012), Math.cos(a) * q, y + 0.01, Math.sin(a) * q, 0, R() * 6, R.range(-0.5, 0.5))
        : k === 3 ? place(strut([-0.16, 0, 0], [0.16, 0.02, 0], 0.005, 4, 0xc8b273), Math.cos(a) * q, y + 0.02, Math.sin(a) * q, 0, R() * 6, R.range(-0.4, 0.4))
          : place(ball(0.035, 5, 0x5a5046, 0.6), Math.cos(a) * q, y, Math.sin(a) * q));
  }
  return merge(out);
}

function netRack(lo: boolean): Part[] {
  const W = 2.8, H = 1.75, s = lo ? 4 : 6, wood: Geo[] = [strut([-W / 2, H, 0], [W / 2, H + 0.03, 0], 0.03, s, 0xd8c4a8)];
  for (const x of [-1, 1]) wood.push(strut([x * (W / 2 - 0.1), -0.1, -0.32], [x * (W / 2 - 0.16), H + 0.16, 0.04], 0.03, s, 0xe0ccb0), strut([x * (W / 2 - 0.1), -0.1, 0.32], [x * (W / 2 - 0.16), H + 0.16, -0.04], 0.03, s, 0xe0ccb0));
  const net: Geo[] = [], nx = lo ? 6 : 16, ny = lo ? 4 : 9, z = (u: number, v: number) => 0.05 + 0.13 * Math.sin(u * 9) * v + 0.05 * v;
  const at = (i: number, j: number) => { const u = i / nx, v = j / ny; return [(u - 0.5) * (W - 0.5), H - v * (1.15 + 0.16 * Math.sin(u * 7)), z(u, v)]; };
  for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) { if (i < nx) net.push(strut(at(i, j), at(i + 1, j + 1), lo ? 0.007 : 0.004, 3, 0xd8c69a)); if (i > 0) net.push(strut(at(i, j), at(i - 1, j + 1), lo ? 0.007 : 0.004, 3, 0xc8b68a)); }
  if (!lo) for (let i = 0; i <= nx; i += 2) { const p = at(i, ny); net.push(ball(0.026, 6, 0xb97a4e, 0.8).translate(p[0]!, p[1]!, p[2]!)); }
  return [{ mat: 'wood', hi: merge(wood), lo: merge(wood) }, { mat: 'reed', hi: merge(net), lo: merge(net) }];
}

export function fixtureParts(): Record<Exclude<FixtureName, `kind:${string}`>, Part[]> {
  const line = (n: number, y: number) => Array.from({ length: n }, (_, i) => ({ x: ((i + 0.5) / n - 0.5) * (w - 0.7), y }));
  const hung = (lo: boolean) => merge(line(5, front - 0.09).filter((_, i) => i !== 2).flatMap((p, i) => [
    place(fishGeo(0.3, lo, i), p.x, p.y - 0.2, 0, Math.PI / 2, 0, Math.PI / 2), strut([p.x, p.y - 0.06, 0], [p.x, p.y + 0.05, 0], 0.004, 3, 0xb89a5c),
  ]));
  const drape = (lo: boolean) => merge([[-0.85, 0xf0e4c8], [-0.28, 0x9e3b2e], [0.3, 0xc08a3e], [0.86, 0x9c8466]].map(([x, c], k) => {
    const g = new THREE.BoxGeometry(0.5, 1.15 + (k % 2) * 0.2, 0.02, lo ? 3 : 10, lo ? 1 : 5, 1), p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) { const f = 0.5 - p.getY(i) / 1.2; p.setZ(i, p.getZ(i) + 0.035 * Math.sin(p.getX(i) * 26 + k) * f); }
    g.computeVertexNormals();
    return paint(g, (_x, y) => (y < -0.5 ? 0xe8dcc0 : c!)).translate(x!, back - 0.62 - (k % 2) * 0.1, 0);
  }));
  const scales = merge([strut([0, front - 0.06, 0], [0, front - 0.3, 0], 0.004, 4, 0x6a5030), strut([-0.2, front - 0.3, 0], [0.2, front - 0.29, 0], 0.008, 5, 0x8a6440),
    ...[-0.19, 0.19].flatMap((x) => [...[0, 2.1, 4.2].map((a) => strut([x, front - 0.3, 0], [x + Math.cos(a) * 0.065, front - 0.58, Math.sin(a) * 0.065], 0.002, 3, 0x6a5030)), cyl(0.075, 0.05, 0.016, 12, 0xb87333).translate(x, front - 0.585, 0)]),
    place(ball(0.018, 7, 0x3a3436, 0.8, 1.5), 0.19, front - 0.566, 0)]);
  const wheelClay = (n: number) => merge([cyl(0.24, 0.24, 0.05, n * 2, 0x86705a).translate(0, 0.33, 0), cyl(0.075, 0.13, 0.33, n, 0x9a8468).translate(0, 0.15, 0), wobble(cyl(0.085, 0.1, 0.15, n * 2, 0x9c7a5a), 0.004, 20, 1).translate(0, 0.43, 0), cyl(0.07, 0.07, 0.004, n * 2, 0x4a382a).translate(0, 0.506, 0)]);
  const clay = (n: number) => { const g = new THREE.SphereGeometry(0.42, n * 2, n, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.75, 0.85); return paint(wobble(g, 0.03, 9, 4), (_x, y) => (y > 0.16 ? 0x8a6c50 : 0x9c8062)); };
  const hay = (n: number) => { const g = new THREE.SphereGeometry(0.98, n * 2, n, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 1.3, 1); return paint(wobble(wobble(g, 0.07, 5, 2), 0.028, 21, 9), (x, y, z) => { const k = Math.sin(Math.atan2(z, x) * 31 + y * 17) * Math.sin(y * 37 + x * 9); return k > 0.3 ? 0xb89a58 : k < -0.3 ? 0x6e582c : 0x947840; }); };
  const wisps = () => { const R = rng(21); return Array.from({ length: 150 }, () => { const a = R() * 6.28, t = R() * 1.3, r = Math.cos(t), y = Math.sin(t) * 1.27; return strut([Math.cos(a) * r * 0.95, y, Math.sin(a) * r * 0.95], [Math.cos(a + 0.2) * (r + 0.12), y - 0.14 + R() * 0.12, Math.sin(a + 0.2) * (r + 0.12)], 0.006, 3, R.pick([0xc4aa68, 0x9c8048, 0x7c6434])); }); };
  const pile = (n: number, seg: number) => { const R = rng(33), g: Geo[] = []; for (let l = 0; l < n; l++) for (let i = 0; i < 6 - (l % 2); i++) g.push(strut([-0.72 + R.range(-0.06, 0.06), 0.045 + l * 0.088, (i - 2.5 + (l % 2) * 0.5) * 0.09], [0.72 + R.range(-0.06, 0.06), 0.045 + l * 0.088 + R.range(-0.01, 0.01), (i - 2.5 + (l % 2) * 0.5) * 0.09 + R.range(-0.02, 0.02)], 0.042, seg, R.pick([0xffffff, 0xd8c8b4, 0xb8a48c]), 0.034)); return merge(g); };
  const logs = (seg: number) => merge([[-0.2, 0.1], [0, 0.1], [0.2, 0.1], [-0.1, 0.27], [0.1, 0.27], [-0.2, 0.44], [0, 0.44]].map(([z, y], i) => strut([-1.6 + (i % 3) * 0.08, y!, z!], [1.6 - (i % 2) * 0.12, y!, z! + 0.01], 0.098, seg, i % 2 ? 0xe8d8c4 : 0xffffff, 0.085)));
  const pitch = (n: number) => wobble(pillow(0.5, 0.28, 0.4, n, 1.5, (_x, y) => (y > 0.05 ? 0x3a3330 : 0x1f1b19)), 0.02, 11, 6).translate(0, 0.14, 0);
  const mat = place(box(2.3, 0.012, 1.15, (x, y, z) => (y > 0 && (Math.abs(z) > 0.5 || Math.abs(x) > 1.1) ? 0xb89a68 : 0xffffff)), 0, 0, 0);
  return {
    awning: [{ mat: 'reed_mat', hi: awningMat(12, 7), lo: awningMat(4, 3) }, { mat: 'wood', hi: poles(false), lo: poles(true) }, { mat: 'wood', hi: beams(false), lo: beams(true), lying: true }],
    awning_down: awningDown(false).map((p, i) => ({ ...p, lo: awningDown(true)[i]!.lo })),
    floor_mat: [{ mat: 'reed_mat', hi: mat, lo: mat }],
    brick_stack: [brickStack()],
    reed_shock: [{ mat: 'reed', hi: shock(false), lo: shock(true) }],
    rubbish: [{ mat: 'goods', hi: rubbish(false), lo: rubbish(true) }],
    net_rack: netRack(false).map((p, i) => ({ mat: p.mat, hi: p.hi, lo: netRack(true)[i]!.lo })),
    clay_heap: [{ mat: 'goods', hi: clay(8), lo: clay(4) }],
    wheel: [{ mat: 'goods', hi: wheelClay(8), lo: wheelClay(4) }],
    fish_line: [{ mat: 'goods', hi: hung(false), lo: hung(true) }],
    cloth_line: [{ mat: 'cloth', hi: drape(false), lo: drape(true) }],
    hay_stack: [{ mat: 'goods', hi: merge([hay(15), ...wisps()]), lo: hay(5) }],
    wood_pile: [{ mat: 'wood', hi: pile(5, 6), lo: pile(5, 3), lying: true }],
    timber: [{ mat: 'wood', hi: logs(9), lo: logs(5), lying: true }],
    pitch: [{ mat: 'goods', hi: pitch(5), lo: pitch(2) }],
    scales: [{ mat: 'goods', hi: scales, lo: scales }],
  };
}
