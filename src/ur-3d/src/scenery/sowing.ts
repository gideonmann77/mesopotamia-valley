import type { MaterialName } from '../core/api';
import { barleyPatch, boughs, crown, furrows, gardenBed, gardenRows, grassPatch, lilies, palmCrown, palmFar, palmSpeck, palmTrunk, reedBed, reedSpeck, reedClump, reedStand, stook, stubblePatch, thornBush, type Species } from './flora';
import type { FlockDef, Level, Sow } from './flock';
import type { Arrangement, Tree } from './place';
import { Cells, clamp, dice, ease, fieldOf, isMeadow, type Site } from './site';

/** What grows where, as levels of detail for the flocks. Distances in metres at high quality. */
const LEAF: MaterialName = 'palm_leaf', BUSH: MaterialName = 'foliage';

/** Reeds stand 3–5 m high in the marsh, less on canal banks. */
export const reedHeight = (site: Site, x: number, z: number) => (site.inMarsh(x, z) ? 3.1 : 2.3) + 1.7 * site.noise(x / 31 + 60, z / 31 + 9);

export function flocks(a: Arrangement, ground: (x: number, z: number) => number): FlockDef[] {
  const { site, trees, beds } = a, defs: FlockDef[] = [];

  // ── trees ──
  const by = new Map<string, Cells>(); trees.forEach((t, i) => { let c = by.get(t.sp); if (!c) by.set(t.sp, (c = new Cells(24))); c.put(i, t.x, t.z); });
  const inCell = (sp: string, x0: number, z0: number, size: number, fn: (t: Tree) => void) => { const c = by.get(sp); if (c) for (let x = x0 + 12; x < x0 + size; x += 24) for (let z = z0 + 12; z < z0 + size; z += 24) for (const i of c.at(x, z)) fn(trees[i]!); };
  const trunk: Level['sow'] = (x, z, s, o) => inCell('palm', x, z, s, (t) => o.add(t.x, t.y, t.z, t.yaw, t.k, t.h, t.k, 0.86 + 0.3 * t.t, 0.86 + 0.27 * t.t, 0.88 + 0.2 * t.t, t.lx, t.lz));
  const heads: Level['sow'] = (x, z, s, o) => inCell('palm', x, z, s, (t) => { const k = t.k * (0.9 + 0.14 * t.t), d = 0.86 + 0.28 * ((t.t * 7) % 1); o.add(t.x + t.lx * t.h, t.y + t.h, t.z + t.lz * t.h, t.yaw * 2.3, k, k, k, d * (0.94 + 0.14 * t.t), d, d * 0.92, t.lx * 1.5, t.lz * 1.5); });
  const whole: Level['sow'] = (x, z, s, o) => inCell('palm', x, z, s, (t) => { const d = 0.86 + 0.28 * ((t.t * 7) % 1); o.add(t.x, t.y, t.z, t.yaw, t.k, t.h, t.k, d * (0.94 + 0.14 * t.t), d, d * 0.92, t.lx, t.lz); });
  const tk = palmTrunk(9, 9), tm = palmTrunk(5, 3);
  defs.push({ name: 'palm trunks', cell: 24, block: 4, tall: 16, whole: true, levels: [{ to: 35, parts: [{ geo: tk, mat: 'palm_trunk', cast: true }], sow: trunk }, { to: 125, parts: [{ geo: tm, mat: 'palm_trunk' }], sow: trunk }] });
  defs.push({ name: 'palms', cell: 24, block: 4, tall: 16, levels: [{ to: 35, parts: [{ geo: palmCrown(28, 21, true), mat: LEAF, cast: true }], sow: heads }, { to: 125, parts: [{ geo: palmCrown(20, 8, false), mat: LEAF }], sow: heads }], far: [{ to: 520, parts: [{ geo: palmFar(), mat: LEAF }], sow: whole }, { to: 2400, parts: [{ geo: palmSpeck(), mat: LEAF }], sow: whole }] });
  for (const [sp, n0, n1, n2] of [['fig', 1500, 170, 26], ['pomegranate', 1500, 150, 22], ['tamarisk', 1500, 160, 26], ['poplar', 1900, 210, 30]] as [Species, number, number, number][]) {
    const sow: Level['sow'] = (x, z, s, o) => inCell(sp, x, z, s, (t) => { const d = 0.84 + 0.32 * t.t; o.add(t.x, t.y, t.z, t.yaw, t.h, t.k, t.h, d * 1.02, d, d * 0.95); });
    defs.push({ name: sp, cell: 24, block: 4, tall: sp === 'poplar' ? 14 : 5, levels: [{ to: 30, parts: [{ geo: crown(sp, n0, 1, false), mat: BUSH, cast: true }, { geo: boughs(sp), mat: 'wood', cast: true }], sow }, { to: 130, parts: [{ geo: crown(sp, n1, 2.9, true), mat: BUSH }], sow }], far: [{ to: 420, parts: [{ geo: crown(sp, n2, 6.4, true), mat: BUSH }], sow }, { to: 1500, parts: [{ geo: crown(sp, 8, 11, true), mat: BUSH }], sow }] });
  }

  // ── reeds ──
  const reedAt = (x: number, z: number) => site.reeds(x, z), foot = (x: number, z: number) => Math.max(ground(x, z), -2) - 0.08;
  const scatter = (step: number, salt: number, spread: number, o: Sow, x0: number, z0: number, s: number, put: (x: number, z: number, h: number, v: number, r: number) => void) => {
    const n = Math.round(s / step), i0 = Math.round(x0 / step), j0 = Math.round(z0 / step), order: [number, number][] = []; void o;
    // Quick refusal: most ground bears none.
    let any = false; for (let i = 0; i <= 4 && !any; i++) for (let j = 0; j <= 4 && !any; j++) if (reedAt(x0 + (i / 4) * s, z0 + (j / 4) * s) > 0) any = true; if (!any) return;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) order.push([i0 + i, j0 + j]);
    for (const [i, j] of order) { const x = (i + 0.5 + (dice(i, j, salt) - 0.5) * spread) * step, z = (j + 0.5 + (dice(i, j, salt + 1) - 0.5) * spread) * step, v = reedAt(x, z); if (v > 0.08 + 0.75 * dice(i, j, salt + 2)) put(x, z, reedHeight(site, x, z) * (0.62 + 0.38 * ease(v * 1.4)), v, dice(i, j, salt + 3)); }
  };
  const hue = (r: number, v: number): [number, number, number] => { const g = 0.88 + 0.24 * r; return [g * (1.06 - 0.14 * v), g, g * 0.92]; };
  const clumps: Level['sow'] = (x, z, s, o) => scatter(1.34, 60, 0.95, o, x, z, s, (X, Z, h, v, r) => { const [a, b, c] = hue(r, v); o.add(X, foot(X, Z), Z, r * 40, 1.02, h, 1.02, a, b, c, (r - 0.5) * 0.12, 0.05); });
  const stands: Level['sow'] = (x, z, s, o) => scatter(4, 70, 0.6, o, x, z, s, (X, Z, h, v, r) => { const [a, b, c] = hue(r, v); o.add(X, foot(X, Z), Z, Math.floor(r * 4) * 1.5708 + 0.2 * r, 1, h, 1, a, b, c); });
  const slabs: Level['sow'] = (x0, z0, s, o) => { const n = Math.round(s / 12); for (let q = 0; q < n * n; q++) { const k = (q * 27 + 5) % (n * n), x = x0 + 6 + (k % n) * 12, z = z0 + 6 + Math.floor(k / n) * 12; if (z < 460 && site.shore(x, z) > 15) continue; let v = 0; for (const [dx, dz] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) v += reedAt(x + dx!, z + dz!) * 0.25; if (v < 0.42) continue; const r = dice(x, z, 80), [a, b, c] = hue(r, v); o.add(x, foot(x, z), z, Math.floor(r * 4) * 1.5708, clamp(0.6 + v * 0.5, 0.65, 1), reedHeight(site, x, z) * 0.95, clamp(0.6 + v * 0.5, 0.65, 1), a, b, c); } };
  defs.push({ name: 'reeds', cell: 16, block: 6, tall: 5, levels: [{ to: 23, parts: [{ geo: reedClump(7, 4), mat: LEAF }], sow: clumps }, { to: 135, parts: [{ geo: reedStand(8, 7), mat: LEAF }], sow: stands }], far: [{ to: 380, thin: 420, parts: [{ geo: reedBed(), mat: LEAF }], sow: slabs }, { to: 1900, thin: 420, parts: [{ geo: reedSpeck(), mat: LEAF }], sow: slabs }] });

  // ── the ground's own cover ──
  /** Grid points in a cell in a scrambled but fixed order (so that thinning thins evenly). */
  const each = (x0: number, z0: number, s: number, step: number, salt: number, fn: (x: number, z: number, r: number, i: number, j: number) => void) => {
    const n = Math.round(s / step), i0 = Math.round(x0 / step), j0 = Math.round(z0 / step), N = n * n; let k = 0;
    const hop = N % 7 ? 7 : 11; for (let q = 0; q < N; q++) { k = (k + hop) % N; const i = i0 + (k % n), j = j0 + Math.floor(k / n); fn((i + 0.5 + (dice(i, j, salt) - 0.5) * 0.7) * step, (j + 0.5 + (dice(i, j, salt + 1) - 0.5) * 0.7) * step, dice(i, j, salt + 2), i, j); }
  };
  const inCity = (x: number, z: number) => x > -245 && x < 600 && z > -460 && z < 780 && site.within(x, z);
  const clear = (x: number, z: number, d: number) => site.way(x, z) > d && site.house(x, z, 0.8) < 0;
  const quay = site.city.plan.districts.find((d) => d.kind === 'quay')?.outline ?? [], yard = (x: number, z: number) => x > 630 && x < 780 && z > 60 && z < 300 && quay.length > 0;
  const slope = (x: number, z: number): [number, number] => [(ground(x + 1, z) - ground(x - 1, z)) / 2, (ground(x, z + 1) - ground(x, z - 1)) / 2];
  const crop = (want: string, step: number, salt: number, thin: number, geoScale: number, put?: (o: Sow, x: number, z: number, r: number, rot: number) => void): Level['sow'] => (x0, z0, s, o) => {
    // Rows run along the strip: the grid is laid in the field's own frame.
    const m = fieldOf(x0 + s / 2, z0 + s / 2), c = Math.cos(m.rot), sn = Math.sin(m.rot), n = Math.ceil((s * 1.42) / step), ca = (x0 + s / 2) * c - (z0 + s / 2) * sn, cb = (x0 + s / 2) * sn + (z0 + s / 2) * c, i0 = Math.floor(ca / step) - Math.floor(n / 2), j0 = Math.floor(cb / step) - Math.floor(n / 2);
    const N = (n + 1) * (n + 1), hop = N % 7 ? 7 : 11; let k = 0;
    for (let q = 0; q < N; q++) { k = (k + hop) % N; const i = i0 + (k % (n + 1)), j = j0 + Math.floor(k / (n + 1)), A = (i + 0.5) * step, B = (j + 0.5) * step, x = A * c + B * sn, z = -A * sn + B * c; if (x < x0 || x >= x0 + s || z < z0 || z >= z0 + s) continue; const r = dice(i, j, salt); if (r < thin || isMeadow(x, z)) continue; const f = fieldOf(x, z); if (f.crop !== want || f.rot !== m.rot || f.ditch < 6.5 || f.bund < 4.5 || inCity(x, z) || yard(x, z) || !clear(x, z, 0.3) || site.shore(x, z) < 3 || site.inMarsh(x, z) || works(x, z)) continue; if (put) put(o, x, z, r, f.rot); else { const [gx, gz] = slope(x, z); o.add(x, ground(x, z), z, f.rot, geoScale, geoScale * (0.8 + 0.4 * r), geoScale, 0.88 + 0.24 * r, 0.9 + 0.2 * r, 0.9); tilt(o, gx, gz); } }
  };
  const tilt = (o: Sow, gx: number, gz: number) => { // lie along the ground
    const m = o.m, k = m.length - 16; m[k + 1] = gx * m[k]! + gz * m[k + 2]!; m[k + 9] = gx * m[k + 8]! + gz * m[k + 10]!;
  };
  const yards = a.puts.filter((p) => p.model === 'threshing' || p.model === 'brick_row' || p.model === 'clay_pit' || p.model === 'kiln' || p.model === 'boat_frame'), yc = new Cells(16); yards.forEach((p, i) => yc.put(i, p.x, p.z));
  const works = (x: number, z: number) => { let hit = false; yc.each(x, z, 10, (i) => { const p = yards[i]!, R = p.model === 'threshing' ? 10 : p.model === 'brick_row' ? 3.2 : 6; if (Math.hypot(p.x - x, p.z - z) < R) hit = true; }); return hit; };
  const cover = (name: string, geo: Level['parts'], to: number, sow: Level['sow'], tall = 0.5) => defs.push({ name, cell: 16, block: 2, tall, levels: [{ to, parts: geo, sow, fade: true }] });
  cover('stubble', [{ geo: stubblePatch(), mat: BUSH }], 46, crop('stubble', 1.62, 90, 0.06, 1));
  cover('barley', [{ geo: barleyPatch(), mat: BUSH }], 60, crop('green', 1.8, 94, 0.04, 1));
  cover('furrows', [{ geo: furrows(), mat: 'field' }], 62, crop('plough', 4, 98, 0, 1, (o, x, z, r, rot) => { const [gx, gz] = slope(x, z); o.add(x, ground(x, z), z, rot, 1.01, 0.85 + 0.3 * r, 1.01, 0.9 + 0.2 * r); tilt(o, gx, gz); }));
  cover('stooks', [{ geo: stook(), mat: BUSH }], 170, crop('sesame', 3.4, 102, 0.15, 1), 1.4);
  const grassy: Level['sow'] = (x0, z0, s, o) => each(x0, z0, s, 1.9, 110, (x, z, r) => {
    const d = site.shore(x, z); if (d < 0.4) return; const marsh = site.inMarsh(x, z), bank = d < 9, wall = site.rampart(x, z), town = inCity(x, z);
    let p: number; // how likely a tuft is here
    if (town) { const h = site.city.buildingAt(x, z); if (h >= 0) { if (!site.city.plan.buildings[h]!.ruined) return; p = 0.45; } else p = wall < 14 ? 0.2 : bank && d < 3.2 ? 0.5 : 0.012; }
    else if (wall < 15) p = 0.26; else if (marsh || isMeadow(x, z)) p = 0.4 + 0.6 * ease((site.noise(x / 19 + 2, z / 19 + 40) - 0.35) / 0.3); else if (yard(x, z)) p = 0.03;
    else { const f = fieldOf(x, z); p = bank ? 0.8 : f.ditch < 2 ? 0 : f.ditch < 8 ? 0.8 : f.bund < 5 ? 0.45 : f.crop === 'fallow' ? 0.22 : f.crop === 'salt' ? 0.02 : 0.015; }
    if (r > p || works(x, z) || site.way(x, z) < (town ? 0 : -0.6)) return; if (!town && site.house(x, z, 0.3) >= 0) return;
    const k = town ? 0.7 : 0.8 + 0.6 * dice(Math.round(x * 5), Math.round(z * 5), 3), dry = site.noise(x / 37 + 12, z / 37); const [gx, gz] = slope(x, z);
    o.add(x, town && site.city.buildingAt(x, z) >= 0 ? site.city.plan.buildings[site.city.buildingAt(x, z)]!.baseY : ground(x, z), z, r * 60, k, k * (bank ? 1.4 : 1), k, 0.85 + 0.35 * dry, 0.98, 0.9); tilt(o, gx, gz);
  });
  cover('grass', [{ geo: grassPatch(), mat: BUSH }], 58, grassy);
  const thorny: Level['sow'] = (x0, z0, s, o) => each(x0, z0, s, 4, 120, (x, z, r) => {
    if (inCity(x, z) ? site.rampart(x, z) > 14 : yard(x, z) || site.inMarsh(x, z)) return; const f = fieldOf(x, z), w = site.rampart(x, z), p = w < 14 ? 0.12 : isMeadow(x, z) ? 0.17 : f.crop === 'fallow' ? 0.33 : f.crop === 'salt' ? 0.12 : f.ditch < 7 && f.ditch > 2.4 ? 0.2 : 0;
    if (r > p || !clear(x, z, 0.5) || site.shore(x, z) < 2 || works(x, z)) return; const k = 1.1 + 1.5 * dice(Math.round(x * 3), Math.round(z * 3), 7); o.add(x, ground(x, z) - 0.03, z, r * 90, k, k * 0.85, k, 0.85 + 0.3 * r, 0.95, 0.9);
  });
  cover('camel-thorn', [{ geo: thornBush(190), mat: BUSH }], 105, thorny, 1.3);
  const bc = new Cells(16); beds.forEach((b, i) => bc.put(i, b.x, b.z));
  const bedSow: Level['sow'] = (x, z, _s, o) => { for (const i of bc.at(x + 8, z + 8)) { const b = beds[i]!; o.add(b.x, b.y, b.z, b.yaw, 1, 1, 1, 0.92 + 0.16 * dice(i, 1, 1), 1, 0.95); } };
  defs.push({ name: 'gardens', cell: 16, block: 2, tall: 0.6, levels: [{ to: 26, parts: [{ geo: gardenBed(), mat: 'field' }, { geo: gardenRows(), mat: BUSH }], sow: bedSow }, { to: 100, parts: [{ geo: gardenBed(), mat: 'field' }, { geo: gardenRows(true), mat: BUSH }], sow: bedSow, fade: true }] });
  cover('lilies', [{ geo: lilies(), mat: BUSH }], 70, (x0, z0, s, o) => each(x0, z0, s, 4, 130, (x, z, r) => {
    const w = site.city.waterAt(x, z); if (!w || !(w.kind === 'marsh' || w.kind === 'pool' || (w.kind === 'harbour' && r < 0.1)) || r > 0.42 || site.noise(x / 17 + 21, z / 17 + 3) < 0.45) return; const d = -site.shore(x, z), y = ground(x, z); if (y > w.level - 0.25 || (d > 16 && w.kind !== 'pool' && r > 0.12) || site.mooringNear(x, z, 5)) return;
    o.add(x, w.level + 0.01, z, r * 80, 0.8 + r, 1, 0.8 + r, 0.9 + 0.3 * r, 1, 0.9);
  }), 0.2);
  return defs;
}
