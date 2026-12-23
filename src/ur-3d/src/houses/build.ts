import { Layer, type ColliderTag, type MaterialName, type PhysicsApi, type Surface } from '../core/api';
import { rng } from '../core/rng';
import { carve, type Carved, type Flat, type Run, type Side } from './carve';
import { band, type Ctx, type House, type Ladder, type Ramp, type Room } from './design';
import { Frame, wobble, type Out, type Rgb, type V3 } from './mesh';
import { ruinMesh, ruinSolids } from './ruin';
import { reedMesh, reedSolids } from './reed';

/** Draws and makes solid what design.ts decided. */

const NX = [0, 1, 0, -1] as const, NZ = [-1, 0, 1, 0] as const;
const normal = (s: Side): V3 => [NX[s], 0, NZ[s]];
const carved = new WeakMap<House, Carved<Room>>();
const cut = (h: House) => { let c = carved.get(h); if (!c) carved.set(h, (c = carve(h.block, h.rooms))); return c; };
const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
const mul = (t: Rgb, k: Rgb): Rgb => [t[0] * k[0], t[1] * k[1], t[2] * k[2]];
const solidBeside = (h: House, side: Side, m: number) => { const s = h.segs[side].find((q) => q.a <= m && q.b >= m); return s?.nb && !s.nb.ruined && s.nb.kind !== 'ruin' ? s : null; };
const edgeOf = (h: House, s: Side) => (s === 0 ? -h.b.hz : s === 2 ? h.b.hz : s === 1 ? h.b.hx : -h.b.hx);
/** How far the head of a wall leans in: only where the whole side stands free. */
const lean = (h: House): [number, number, number, number] => h.segs.map((l, s) => (l.every((q) => !q.nb) ? 0.03 + ((h.seed >>> (s * 3)) & 7) * 0.007 : 0)) as [number, number, number, number];

const WOOD: Rgb = [0.92, 0.88, 0.82], ROOF_TONE: Rgb = [0.93, 0.92, 0.9], DARK: Rgb = [0.2, 0.17, 0.15];

// ───────────────────────── near ─────────────────────────

export function nearMesh(h: House, out: Out, ctx: Ctx) {
  if (h.b.kind === 'reed_hut') return reedMesh(h, out, ctx, true);
  if (h.b.kind === 'ruin') { ruinMesh(h, out, ctx, true); fixtures(h, out); return; }
  const c = cut(h), tilt = lean(h), r = rng(h.seed ^ 0x5bd1);
  const spouts: { side: Side; at: number }[] = [];
  for (let s = 0 as Side; s < 4; s++) for (const g of h.segs[s]) if (!g.nb && g.b - g.a > 2.2) for (let u = g.a + r.range(0.9, 2.2); u < g.b - 0.7; u += r.range(3.4, 6)) if (!h.ladders.some((l) => l.side === s && Math.abs(l.mid - u) < 0.7 && l.y0 < 3 && Math.abs(l.at) === Math.abs(edgeOf(h, s)))) spouts.push({ side: s, at: u });
  for (const run of c.outer) front(h, out, ctx, run, tilt, spouts);
  for (const s of spouts) {
    const q = band(h.b, s.side, s.at - 0.07, s.at + 0.07, 0.5, -0.12);
    h.f.box(out.get(h.f.lying(s.side % 2 === 1)), q.x0, q.x1, h.H - 0.16, h.H - 0.05, q.z0, q.z1, WOOD, 0.8, '');
  }
  for (const g of c.inner) innerWall(h, out, g.side, g.at, g.a, g.b, g.y0, g.y1, g.of);
  floors(h, out, h.rooms);
  roofTop(h, out, c.roof, h.H, tilt, h.block, 3);
  if (h.court) lip(h, out);
  // And the roofs run on a hand's breadth under one another.
  for (let s = 0 as Side; s < 4; s++) for (const g of h.segs[s]) if (g.nb && Math.abs(g.top - h.H) < 0.12) { const q = band(h.b, s, g.a, g.b, 0.16, 0); h.f.face(out.get('roof'), flat(q, h.H - 0.02), UP, ROOF_TONE); }
  for (const p of h.parapets) parapet(h, out, p, tilt);
  doorsAndLeaves(h, out, r);
  slits(h, out, r);
  if (h.loft) loftMesh(h, out);
  gallery(h, (x0, x1, y0, y1, z0, z1, mat) => h.f.box(out.get(y1 - y0 > 1 ? mat : h.f.lying(x1 - x0 > z1 - z0)), x0, x1, y0, y1, z0, z1, WOOD, 0.85, ''));
  fixtures(h, out);
}

/** A stretch of outside wall: battered, uneven, dark at the foot, rounded at the street corners, streaked under the spouts. */
function front(h: House, out: Out, ctx: Ctx, run: Run, tilt: readonly number[], spouts: { side: Side; at: number }[]) {
  const { f, b, H } = h, s = run.side, half = s % 2 ? b.hz : b.hx, edge = edgeOf(h, s), nx = NX[s], nz = NZ[s], ground = run.y0 <= h.block.bottom + 1e-6, topRun = run.y1 >= H - 1e-6;
  const sideLow: Side = s % 2 ? 0 : 3, sideHigh: Side = s % 2 ? 2 : 1;
  const freeEnd = (q: Side, u: number) => { const l = h.segs[q]; const g = u < 0 ? l[0] : l[l.length - 1]; return !!g && !g.nb; };
  for (const g of h.segs[s]) {
    const a = Math.max(run.a, g.a), e = Math.min(run.b, g.b);
    if (e - a < 0.01) continue;
    const nb = g.nb && !g.nb.ruined && g.nb.kind !== 'ruin' ? g : null, y0 = nb ? Math.max(run.y0, g.top - 0.08) : run.y0;
    if (run.y1 - y0 < 0.02) continue;
    const roundLow = !g.nb && a <= -half + 1e-3 && freeEnd(sideLow, edge), roundHigh = !g.nb && e >= half - 1e-3 && freeEnd(sideHigh, edge), R = 0.38;
    // Columns.
    const cols = [a, e], n = Math.max(1, Math.round((e - a) / 2.1));
    for (let i = 1; i < n; i++) cols.push(a + ((e - a) * i) / n);
    if (roundLow) cols.push(a + R, a + R * 0.45); if (roundHigh) cols.push(e - R, e - R * 0.45);
    const drips = spouts.filter((q) => q.side === s && q.at > a + 0.25 && q.at < e - 0.25);
    if (topRun) for (const q of drips) cols.push(q.at - 0.24, q.at, q.at + 0.24);
    cols.sort((p, q) => p - q);
    const us = cols.filter((u, i) => !i || u - cols[i - 1]! > 0.02);
    // Where the neighbour's front carries straight on, a flap runs in behind it and closes the joint.
    if (!nb) for (const [end, u, q] of [[a <= -half + 1e-3, -half, sideLow], [e >= half - 1e-3, half, sideHigh]] as const) if (end && !freeEnd(q, edge)) {
      const d = u < 0 ? -0.35 : 0.35, w = (v: number, o: number, y: number): V3 => (s % 2 ? [edge - nx * o, y, v] : [v, y, edge - nz * o]);
      f.face(out.get('plaster'), [w(u - d * 0.1, 0.03, run.y0), w(u + d, 0.14, run.y0), w(u + d, 0.14, run.y1), w(u - d * 0.1, 0.03, run.y1)], normal(s), h.tone, 0.7, 0.7, 0.8, 0.8);
    }
    const wall = !nb && ground, P = out.get('plaster'), K = h.brick > 0 && wall ? out.get('bakedbrick') : null;
    let prev: number[] = [], prevK: number[] = [];
    us.forEach((u) => {
      const x = s % 2 ? edge : u, z = s % 2 ? u : edge, wx = f.wx(x, z), wz = f.wz(x, z);
      const g0 = wall ? ctx.ground(f.wx(x + nx * 0.1, z + nz * 0.1), f.wz(x + nx * 0.1, z + nz * 0.1)) - b.baseY : y0;
      const brick = K ? g0 + h.brick * (1 + 0.35 * wobble(wx * 1.1 + 7, wz * 1.1)) : 0;
      const ys = wall ? [Math.max(h.block.bottom, g0 - 0.6), g0 + 0.42, g0 + 1.9, g0 + 2.5, run.y1] : [y0, (y0 + run.y1) / 2, run.y1];
      for (let i = 1; i < ys.length; i++) ys[i] = clamp(ys[i]!, ys[i - 1]!, run.y1);
      const nearLow = roundLow ? u - a : 9, nearHigh = roundHigh ? e - u : 9, near = Math.min(nearLow, nearHigh), sg = nearLow < nearHigh ? -1 : 1;
      const drip = topRun ? drips.find((q) => Math.abs(q.at - u) < 0.02) : undefined;
      const place = (y: number, i: number, buf: ReturnType<Out['get']>, t: Rgb, k: number) => {
        const up = clamp(y / H, 0, 1), over = y - g0, prof = near < R + 0.01 ? clamp((2.5 - over) / 0.6, 0, 1) : 0;
        // The corner drawn in to an arc, by its distance from the edge.
        const q = near / R, pull = prof * R * (near < 0.01 ? 0.29 : near < R * 0.9 ? 0.29 * (1 - q) * (1 - q) * 0.9 : 0), slide = near < 0.01 ? prof * R * 0.29 : 0;
        const inside = i > 0 && i < ys.length - 1 && u > a + 0.01 && u < e - 0.01 ? 1 : 0, bulge = inside * 0.035 * wobble(wx * 0.7 + y * 1.3, wz * 0.7 - y);
        const back = tilt[s]! * up + pull - bulge, along = near < 0.01 ? -sg * (slide + tilt[sg < 0 ? sideLow : sideHigh]! * up) : 0;
        const px = x - nx * back + (s % 2 ? 0 : along), pz = z - nz * back + (s % 2 ? along : 0);
        const turn = prof * (near < 0.01 ? 1 : near < R * 0.9 ? 0.5 : 0) * sg, sway = inside * 0.1 * wobble(wx * 1.3 - y, wz * 1.3 + y);
        return f.vert(buf, px, y, pz, nx + (s % 2 ? 0 : turn + sway), 0.02, nz + (s % 2 ? turn + sway : 0), t, k);
      };
      const speck = 1 + 0.055 * wobble(wx * 0.45, wz * 0.45);
      const shade = (i: number) => (wall ? [0.6, 0.82, 1, 1, 0.97][i]! : [0.92, 1, 0.97][i]!) * speck * (drip ? [0.86, 0.84, 0.76, 0.72, 0.6][wall ? i : i + 2]! : 1);
      if (K) {
        const yb = clamp(brick, ys[0]! + 0.02, run.y1 - 0.1), rows = [ys[0]!, yb, Math.max(yb, ys[2]!), Math.max(yb, ys[3]!), ys[4]!];
        const cur = rows.slice(1).map((y, i) => place(y, i + 1, P, h.tone, i ? shade(i + 1) : 0.86 * speck)), curK = [place(rows[0]!, 0, K, [0.9, 0.88, 0.86], 0.62), place(yb, 1, K, [0.95, 0.92, 0.9], 0.95 * speck)];
        if (prev.length) { for (let i = 0; i + 1 < cur.length; i++) P.quad(prev[i]!, cur[i]!, cur[i + 1]!, prev[i + 1]!); K.quad(prevK[0]!, curK[0]!, curK[1]!, prevK[1]!); }
        prev = cur; prevK = curK;
      } else {
        const cur = ys.map((y, i) => place(y, i, P, h.tone, shade(i)));
        if (prev.length) for (let i = 0; i + 1 < cur.length; i++) P.quad(prev[i]!, cur[i]!, cur[i + 1]!, prev[i + 1]!);
        prev = cur;
      }
    });
  }
}

const LIVED = new Set(['lobby', 'reception', 'chapel']);
/** How much of the day gets in, by how far the open court or the street door is. */
function dim(h: House, x: number, z: number): number {
  let d = 9;
  if (h.court) { const c = h.court; d = Math.hypot(Math.max(c.x0 - x, 0, x - c.x1), Math.max(c.z0 - z, 0, z - c.z1)); }
  for (const q of h.doors) if (h.walk) { const e = edgeOf(h, q.side), dx = q.side % 2 ? x - e : x - q.mid, dz = q.side % 2 ? z - q.mid : z - e; d = Math.min(d, Math.hypot(dx, dz) * 0.8); }
  return 0.34 + 0.5 * Math.exp(-d / 1.7);
}

function innerWall(h: House, out: Out, side: Side, at: number, a: number, b: number, y0: number, y1: number, of: Room) {
  const { f } = h, n = normal(side), pt = (u: number, y: number): V3 => (side % 2 ? [at, y, u] : [u, y, at]);
  if (y1 > h.H) y1 = h.H;
  if (of.kind === 'niche') {
    const c = h.court, s = c && of.lo === 0 ? (of.x0 >= c.x1 - 1e-3 ? 1 : of.x1 <= c.x0 + 1e-3 ? 3 : of.z0 >= c.z1 - 1e-3 ? 2 : 0) : -1;
    if (s >= 0 && side === (s + 2) % 4) return f.face(out.get('shadow_door'), [pt(a, y0), pt(b, y0), pt(b, y1), pt(a, y1)], n, [1, 1, 1]);
    return f.face(out.get('plaster'), [pt(a, y0), pt(b, y0), pt(b, y1), pt(a, y1)], n, h.tone, 0.5, 0.5, 0.6, 0.6);
  }
  const court = of.kind === 'court', open = of.hi === Infinity;
  // At an inside corner the plaster runs on into the wall it meets, so that no light comes through the join.
  const shut = (u: number) => { const [x, , z] = pt(u, 0), X = x + n[0] * 0.03, Z = z + n[2] * 0.03; return X > h.block.x0 && X < h.block.x1 && Z > h.block.z0 && Z < h.block.z1 && !h.rooms.some((q) => X > q.x0 && X < q.x1 && Z > q.z0 && Z < q.z1 && q.hi > y0 + 0.05 && q.lo < y1 - 0.05); };
  if (shut(a - 0.03)) a -= 0.07; if (shut(b + 0.03)) b += 0.07;
  if (!open) y1 += 0.05;
  const rows: [number, number, MaterialName, number, number][] = [];
  if (court) {
    const w = y0 + 1.55;
    if (h.white && y1 > w + 0.3 && y0 < 0.5) rows.push([y0, y0 + 0.35, 'plaster_white', 0.68, 0.88], [y0 + 0.35, w, 'plaster_white', 0.88, 0.97], [w, y1, 'plaster', 0.9, 1]);
    else rows.push([y0, Math.min(y1, y0 + 0.5), 'plaster', 0.7, 0.9]), y1 > y0 + 0.5 && rows.push([y0 + 0.5, y1, 'plaster', 0.9, 1]);
  } else rows.push([y0, y1, LIVED.has(of.kind) && h.white ? 'plaster_white' : 'plaster', 0.85, 1]);
  const m = court ? Math.max(1, Math.round((b - a) / 1.4)) : Math.max(1, Math.round((b - a) / 1.5));
  for (let i = 0; i < m; i++) {
    const u0 = a + ((b - a) * i) / m, u1 = a + ((b - a) * (i + 1)) / m, p0 = pt(u0, 0), p1 = pt(u1, 0);
    const k0 = court ? 1 : dim(h, p0[0], p0[2]) * (open ? 1.35 : 1), k1 = court ? 1 : dim(h, p1[0], p1[2]) * (open ? 1.35 : 1);
    // The whitewash ends at an uneven hand's reach.
    const wash = rows.length === 3 ? rows[2]![0] : -9, W = (y: number, q: V3) => (y === wash ? y + 0.13 * wobble(f.wx(q[0], q[2]) * 1.3, f.wz(q[0], q[2]) * 1.3) : y);
    for (const [p, q, mat, lo, hi] of rows) f.face(out.get(mat), [pt(u0, W(p, p0)), pt(u1, W(p, p1)), pt(u1, W(q, p1)), pt(u0, W(q, p0))], n, mat === 'plaster_white' ? [0.9, 0.84, 0.75] : h.tone, lo * k0, lo * k1, hi * k1, hi * k0);
  }
}

const UP: V3 = [0, 1, 0], DOWN: V3 = [0, -1, 0];
const flat = (q: Flat, y: number): [V3, V3, V3, V3] => [[q.x0, y, q.z0], [q.x1, y, q.z0], [q.x1, y, q.z1], [q.x0, y, q.z1]];
const PAVED = new Set(['court', 'lobby', 'door', 'chapel', 'pass']);
export const FLOOR = 0.022;

function floors(h: House, out: Out, rooms: readonly Room[]) {
  const { f } = h;
  for (const q of rooms) {
    const court = q.kind === 'court', shut = q.kind === 'niche', cs: [number, number][] = [[q.x0, q.z0], [q.x1, q.z0], [q.x1, q.z1], [q.x0, q.z1]];
    const k = cs.map(([x, z]) => (court ? 0.82 : shut ? 0.45 : dim(h, x, z))) as [number, number, number, number], y = q.lo + (q.lo > 0 ? 0 : FLOOR);
    if (court) {
      // Dished to the drain in the middle: darker there.
      const mx = (q.x0 + q.x1) / 2, mz = (q.z0 + q.z1) / 2, B = out.get('bakedbrick'), T: Rgb = [0.96, 0.92, 0.88], m = f.vert(B, mx, y, mz, 0, 1, 0, T, 0.6), v = cs.map(([x, z]) => f.vert(B, x, y, z, 0, 1, 0, T, 0.92));
      for (let i = 0; i < 4; i++) B.tri(m, v[i]!, v[(i + 1) % 4]!);
      f.face(out.get('shadow_door'), flat({ x0: mx - 0.17, x1: mx + 0.17, z0: mz - 0.17, z1: mz + 0.17 }, y + 0.006), UP, [1, 1, 1]);
      continue;
    }
    f.face(out.get(PAVED.has(q.kind) || shut ? 'bakedbrick' : 'roof'), flat(q, y), UP, PAVED.has(q.kind) || shut ? [0.95, 0.92, 0.88] : [1, 0.9, 0.76], ...k);
    if (q.hi < Infinity) {
      const beamed = q.kind !== 'pass' && q.kind !== 'door' && !shut;
      f.face(out.get(beamed ? 'reed_mat' : 'wood'), flat(shut ? q : { x0: q.x0 - 0.06, x1: q.x1 + 0.06, z0: q.z0 - 0.06, z1: q.z1 + 0.06 }, q.hi), DOWN, [0.72, 0.66, 0.6], ...(k.map((v) => v * 0.75) as [number, number, number, number]));
      if (beamed) {
        const X = q.x1 - q.x0, Z = q.z1 - q.z0, long = X > Z, n = Math.floor((long ? X : Z) / 0.75), W = out.fine.get(f.lying(!long));
        for (let i = 0; i < n; i++) {
          const o = (long ? q.x0 : q.z0) + ((i + 0.5) * (long ? X : Z)) / n;
          if (long) f.box(W, o - 0.06, o + 0.06, q.hi - 0.12, q.hi, q.z0, q.z1, WOOD, dim(h, o, (q.z0 + q.z1) / 2), 'tzZ'); else f.box(W, q.x0, q.x1, q.hi - 0.12, q.hi, o - 0.06, o + 0.06, WOOD, dim(h, (q.x0 + q.x1) / 2, o), 'txX');
        }
      }
    }
  }
}

function roofTop(h: House, out: Out, rects: readonly Flat[], y: number, tilt: readonly number[], k: Flat, patch: number) {
  const { f } = h, B = out.get('roof');
  // The edge follows the lean of the wall below it.
  const X = (x: number) => (x <= k.x0 + 1e-4 ? x + tilt[3]! : x >= k.x1 - 1e-4 ? x - tilt[1]! : x), Z = (z: number) => (z <= k.z0 + 1e-4 ? z + tilt[0]! : z >= k.z1 - 1e-4 ? z - tilt[2]! : z);
  for (const q of rects) {
    const nx = Math.max(1, Math.round((q.x1 - q.x0) / patch)), nz = Math.max(1, Math.round((q.z1 - q.z0) / patch)), v: number[] = [];
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = q.x0 + ((q.x1 - q.x0) * i) / nx, z = q.z0 + ((q.z1 - q.z0) * j) / nz, w = wobble(f.wx(x, z) * 0.35 + 50, f.wz(x, z) * 0.35);
      v.push(f.vert(B, X(x), y, Z(z), 0, 1, 0, ROOF_TONE, (0.95 + 0.07 * w) * (0.95 + 0.05 * h.tone[1])));
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const o = j * (nx + 1) + i; B.quad(v[o]!, v[o + 1]!, v[o + nx + 2]!, v[o + nx + 1]!); }
  }
}

/** The rolled mud edge of the roof round the open court, to keep the rain off its walls. */
function lip(h: House, out: Out) {
  const { f } = h, c = h.court!, B = out.get('plaster'), W = 0.24, Y = 0.1;
  const at: [number, number, number, number][] = [[c.x0, c.z0, -1, -1], [c.x1, c.z0, 1, -1], [c.x1, c.z1, 1, 1], [c.x0, c.z1, -1, 1]];
  const ring = (k: number) => {
    const [x, z, sx, sz] = at[k]!, n: V3 = [sx * 0.7, 0, sz * 0.7];
    return ([[0, 0, -1], [0.03, Y * 0.75, -0.6], [0.12, Y, 0], [W, 0.004, 0.7]] as const).map(([d, y, o]) => f.vert(B, x + sx * d, h.H + y, z + sz * d, n[0] * o, 1 - Math.abs(o) * 0.7, n[2] * o, h.tone, 0.93 + y * 0.6));
  };
  for (let i = 0; i < 4; i++) { const a = ring(i), b = ring((i + 1) % 4); for (let j = 0; j < 3; j++) B.quad(a[j]!, b[j]!, b[j + 1]!, a[j + 1]!); }
}

/** A mud parapet: hand-smoothed, its top never level. */
function parapet(h: House, out: Out, p: House['parapets'][number], tilt: readonly number[]) {
  const { f, b } = h, s = p.side, B = out.get('plaster'), nx = NX[s], nz = NZ[s], half = s % 2 ? b.hz : b.hx, e = Math.abs(edgeOf(h, s)) - tilt[s]!, n = Math.max(1, Math.round((p.b - p.a) / 1.5));
  const lowT = tilt[s % 2 ? 0 : 3]!, highT = tilt[s % 2 ? 2 : 1]!;
  let prev: number[] = [];
  for (let i = 0; i <= n; i++) {
    let u = p.a + ((p.b - p.a) * i) / n;
    if (u <= -half + 1e-3) u += lowT; if (u >= half - 1e-3) u -= highT;
    const P = (o: number): [number, number] => (s % 2 ? [nx * (e - o), u] : [u, nz * (e - o)]), [x, z] = P(0), w = wobble(f.wx(x, z) * 0.9, f.wz(x, z) * 0.9), y1 = p.y1 + 0.07 * w, t = p.thick * (1 + 0.12 * w);
    const [ix, iz] = P(t), [mx, mz] = P(t / 2), k = 1 + 0.05 * w;
    const ring = [
      f.vert(B, x, h.H, z, nx, 0, nz, h.tone, 0.97 * k), f.vert(B, x, y1 - 0.07, z, nx, 0.25, nz, h.tone, k), f.vert(B, mx, y1, mz, 0, 1, 0, h.tone, 1.03 * k),
      f.vert(B, ix, y1 - 0.07, iz, -nx, 0.25, -nz, h.tone, k), f.vert(B, ix, h.H, iz, -nx, 0, -nz, h.tone, 0.74 * k)];
    if (i) for (let j = 0; j < 4; j++) B.quad(prev[j]!, ring[j]!, ring[j + 1]!, prev[j + 1]!);
    // The ends.
    if (i === 0 || i === n) { const d = i ? 1 : -1, N: V3 = s % 2 ? [0, 0, d] : [d, 0, 0]; f.face(B, [[x, h.H, z], [ix, h.H, iz], [ix, y1 - 0.07, iz], [x, y1 - 0.07, z]], N, h.tone, 0.8, 0.8, 1, 1); f.face(B, [[x, y1 - 0.07, z], [ix, y1 - 0.07, iz], [mx, y1, mz], [mx, y1, mz]], N, h.tone); }
    prev = ring;
  }
}

function doorsAndLeaves(h: House, out: Out, r: ReturnType<typeof rng>) {
  const W = out.get('wood'), { f, b } = h, red = r.chance(0.06);
  const tone: Rgb = red ? [1, 0.42, 0.32] : mul([0.95, 0.9, 0.84], [r.range(0.7, 1), r.range(0.7, 1), r.range(0.7, 1)].map((v, _, a) => (v + a[0]!) / 2) as unknown as Rgb);
  for (const d of h.doors) {
    const l = band(b, d.side, d.mid - d.w / 2 - 0.2, d.mid + d.w / 2 + 0.2, 0.1, -0.06);
    f.box(out.get(f.lying(d.side % 2 === 0)), l.x0, l.x1, d.hi - 0.02, d.hi + 0.17, l.z0, l.z1, WOOD, 0.8, '');
    if (!h.walk) {
      // Shut: planks and two battens at the back of the recess.
      const q = band(b, d.side, d.mid - d.w / 2, d.mid + d.w / 2, 0.05, -d.depth);
      f.box(W, q.x0, q.x1, d.sill, d.hi, q.z0, q.z1, tone, 0.85, 'bt');
      for (const y of [d.sill + 0.35, d.hi - 0.45]) { const t = band(b, d.side, d.mid - d.w / 2 + 0.04, d.mid + d.w / 2 - 0.04, 0.035, -d.depth + 0.05); f.box(out.get(f.lying(d.side % 2 === 0)), t.x0, t.x1, y, y + 0.11, t.z0, t.z1, tone, 0.7, ''); }
    } else {
      // Swung in against the side of the lobby.
      const deep = Math.min(d.w * 0.92, 1.2), hinge = r.chance(0.5) ? -1 : 1, u = d.mid + hinge * (d.w / 2 - 0.045), q = band(b, d.side, u - 0.025, u + 0.025, deep, -0.34 - deep);
      f.box(W, q.x0, q.x1, d.sill + 0.03, d.hi - 0.03, q.z0, q.z1, tone, 0.6, '');
    }
  }
  if (h.hatch) {
    const k = h.hatch, l = band(b, k.side, k.a - 0.15, k.b + 0.15, 0.1, -0.06);
    f.box(out.get(f.lying(k.side % 2 === 0)), l.x0, l.x1, k.y1 - 0.02, k.y1 + 0.12, l.z0, l.z1, WOOD, 0.8, '');
    // The shutter, propped open on two sticks.
    const M = out.get('reed_mat'), P = (u: number, y: number, o: number): V3 => { const q = band(b, k.side, u, u, 0, o); return [q.x0, y, q.z0]; };
    const n = normal(k.side);
    f.face(M, [P(k.a, k.y1 + 0.05, 0.04), P(k.b, k.y1 + 0.05, 0.04), P(k.b, k.y1 - 0.12, 0.85), P(k.a, k.y1 - 0.12, 0.85)], [n[0] * 0.2, 1, n[2] * 0.2], [0.95, 0.9, 0.82]);
    for (const u of [k.a + 0.04, k.b - 0.04]) f.face(W, [P(u - 0.02, k.y0, 0.05), P(u + 0.02, k.y0, 0.05), P(u + 0.02, k.y1 - 0.12, 0.8), P(u - 0.02, k.y1 - 0.12, 0.8)], n, WOOD);
  }
}

/** Narrow vents high in the street walls of some rooms. */
function slits(h: House, out: Out, r: ReturnType<typeof rng>) {
  if (h.b.kind === 'hut' || r.chance(0.45)) return;
  const B = out.get('shadow_door'), { f, b } = h;
  for (let s = 0 as Side; s < 4; s++) for (const g of h.segs[s]) {
    if (g.nb || g.b - g.a < 3 || r.chance(0.5)) continue;
    const u = r.range(g.a + 0.7, g.b - 0.7), y = r.range(2.3, 2.6), n = normal(s), w = 0.045, o = 0.004;
    if (h.doors.some((d) => d.side === s && Math.abs(d.mid - u) < 0.9) || (h.hatch && h.hatch.side === s)) continue;
    const P = (v: number, yy: number): V3 => { const q = band(b, s, v, v, 0, o); return [q.x0, yy, q.z0]; };
    for (const k of [-0.14, 0, 0.14]) f.face(B, [P(u + k - w, y), P(u + k + w, y), P(u + k + w, y + 0.3), P(u + k - w, y + 0.3)], n, [1, 1, 1]);
  }
}

function loftMesh(h: House, out: Out) {
  const l = h.loft!, c = carve(l.block, l.voids), { f } = h, P = out.get('plaster'), top = l.block.top;
  for (const o of c.outer) {
    const at = o.side === 0 ? l.block.z0 : o.side === 2 ? l.block.z1 : o.side === 1 ? l.block.x1 : l.block.x0, p = (u: number, y: number): V3 => (o.side % 2 ? [at, y, u] : [u, y, at]);
    f.face(P, [p(o.a, o.y0), p(o.b, o.y0), p(o.b, o.y1), p(o.a, o.y1)], normal(o.side), h.tone, o.y0 > h.H ? 1 : 0.8, o.y0 > h.H ? 1 : 0.8);
  }
  for (const g of c.inner) { const p = (u: number, y: number): V3 => (g.side % 2 ? [g.at, y, u] : [u, y, g.at]); f.face(P, [p(g.a, g.y0), p(g.b, g.y0), p(g.b, g.y1), p(g.a, g.y1)], normal(g.side), h.tone, 0.45, 0.45, 0.5, 0.5); }
  for (const v of l.voids) f.face(out.get(v.kind === 'pass' ? 'wood' : 'reed_mat'), flat(v, v.hi), DOWN, [0.6, 0.55, 0.5], 0.6);
  for (const v of l.voids) f.face(out.get('roof'), flat(v, h.H + 0.008), UP, ROOF_TONE, 0.5);
  roofTop(h, out, c.roof, top, [0, 0, 0, 0], l.block, 9);
  // A lip round its roof and the lintel over its door.
  const k = l.block, L = 0.12;
  for (const q of [{ x0: k.x0, x1: k.x1, z0: k.z0, z1: k.z0 + L }, { x0: k.x0, x1: k.x1, z0: k.z1 - L, z1: k.z1 }, { x0: k.x0, x1: k.x0 + L, z0: k.z0 + L, z1: k.z1 - L }, { x0: k.x1 - L, x1: k.x1, z0: k.z0 + L, z1: k.z1 - L }]) f.box(P, q.x0, q.x1, top, top + 0.1, q.z0, q.z1, h.tone, 1.02);
  const v = l.voids[1]!, w = l.door.side % 2 ? { x0: v.x0 - 0.03, x1: v.x1 + 0.03, z0: v.z0 - 0.15, z1: v.z1 + 0.15 } : { x0: v.x0 - 0.15, x1: v.x1 + 0.15, z0: v.z0 - 0.03, z1: v.z1 + 0.03 };
  f.box(out.get(f.lying(l.door.side % 2 === 0)), w.x0, w.x1, v.hi - 0.01, v.hi + 0.12, w.z0, w.z1, WOOD, 0.8, '');
}

/** The wooden gallery of a house of two storeys: boards on posts along one or two sides of the court. */
function gallery(h: House, put: (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, mat: MaterialName, deck?: boolean) => void) {
  const c = h.court;
  if (!c || h.b.storeys !== 2 || h.b.kind === 'ruin' || Math.min(c.x1 - c.x0, c.z1 - c.z0) < 3.2) return;
  const lad = h.ladders.find((l) => l.at !== edgeOf(h, l.side)), used = lad ? ((lad.side + 2) % 4) as Side : 0, first = ((used + 2) % 4) as Side, D = 0.95, y = 3.25;
  const strip = (s: Side): Flat => (s === 0 ? { ...c, z1: c.z0 + D } : s === 2 ? { ...c, z0: c.z1 - D } : s === 1 ? { ...c, x0: c.x1 - D } : { ...c, x1: c.x0 + D });
  const q = strip(first);
  put(q.x0, q.x1, y - 0.1, y, q.z0, q.z1, 'wood', true);
  const along = first % 2 === 0, a = along ? q.x0 : q.z0, e = along ? q.x1 : q.z1, inner = first === 0 ? q.z1 : first === 2 ? q.z0 : first === 1 ? q.x0 : q.x1, o = first === 0 || first === 3 ? -0.12 : 0;
  for (const u of [a + 0.15, (a + e) / 2, e - 0.27]) if (along) put(u, u + 0.12, 0, y + 0.85, inner + o, inner + o + 0.12, 'wood'); else put(inner + o, inner + o + 0.12, 0, y + 0.85, u, u + 0.12, 'wood');
  if (along) put(a, e, y + 0.78, y + 0.85, inner + o + 0.02, inner + o + 0.09, 'wood'); else put(inner + o + 0.02, inner + o + 0.09, y + 0.78, y + 0.85, a, e, 'wood');
}

function fixtures(h: House, out: Out) {
  const { f } = h, inside = (x: number, z: number, y: number) => y < h.H - 0.5 && Math.abs(x) < h.b.hx && Math.abs(z) < h.b.hz && h.b.kind !== 'ruin' && !(h.court && x > h.court.x0 && x < h.court.x1 && z > h.court.z0 && z < h.court.z1);
  for (const q of h.fixes) { if (q.mat === 'shadow_door' && h.b.kind === 'ruin') continue; const x = (q.x0 + q.x1) / 2, z = (q.z0 + q.z1) / 2, within = inside(x, z, q.y0); f.box((within && q.mat !== 'shadow_door' ? out.fine : out).get(q.mat === 'wood' && q.y1 - q.y0 < 0.3 ? f.lying(q.x1 - q.x0 > q.z1 - q.z0) : q.mat), q.x0, q.x1, q.y0, q.y1, q.z0, q.z1, q.tone ?? [1, 1, 1], within ? dim(h, x, z) : 1, q.skip ?? 'b'); }
  for (const t of h.turned) f.lathe((inside(t.x, t.z, 0) ? out.fine : out).get(t.mat), t.x, t.z, t.rings, t.seg, t.tone ?? [1, 1, 1], (i) => (inside(t.x, t.z, 0) ? dim(h, t.x, t.z) + 0.1 : 1) * (i === 0 ? 0.75 : i >= t.rings.length - 2 && t.mat !== 'pottery' ? 0.2 : 1));
  for (const r of h.ramps) steps(f, out, r);
  for (const l of h.ladders) ladder(h, out, l);
}

function steps(f: Frame, out: Out, r: Ramp) {
  const B = out.get('bakedbrick'), dx = r.x1 - r.x0, dz = r.z1 - r.z0, alongX = Math.abs(dx) > Math.abs(dz), n = r.steps, up = r.y1 > r.y0, base = Math.min(r.y0, r.y1), T: Rgb = [0.92, 0.88, 0.84], big = r.w === 0.8 || Math.abs(r.y1 - r.y0) > 2;
  for (let i = 0; i < n; i++) {
    const a = i / n, e = (i + 1) / n, y = up ? r.y0 + ((r.y1 - r.y0) * (i + 1)) / n : r.y0 + ((r.y1 - r.y0) * i) / n - 0.004, w = r.w / 2, lo = big ? base - (base < 0 || !up ? 0.6 : 0) : base;
    if (y - base < 0.02) continue;
    const x0 = r.x0 + dx * a, x1 = r.x0 + dx * e, z0 = r.z0 + dz * a, z1 = r.z0 + dz * e;
    if (alongX) f.box(B, Math.min(x0, x1), Math.max(x0, x1), lo, y, r.z0 - w, r.z0 + w, T, 0.95); else f.box(B, r.x0 - w, r.x0 + w, lo, y, Math.min(z0, z1), Math.max(z0, z1), T, 0.95);
  }
}

/** Offset from the wall of a ladder's near and far face. */
const RUNG = [0.03, 0.11] as const;
function ladder(h: House, out: Out, l: Ladder) {
  const { f } = h, s = l.side, nx = NX[s], nz = NZ[s];
  if (l.kind === 'trunk') {
    const o = 0.2, x = s % 2 ? l.at + nx * o : l.mid, z = s % 2 ? l.mid : l.at + nz * o, rings: [number, number][] = [];
    for (let y = l.y0, i = 0; y < l.y1; y += 0.32, i++) rings.push([0.15 - 0.02 * ((y - l.y0) / (l.y1 - l.y0)) + (i % 2 ? 0.015 : -0.025), y]);
    rings.push([0.12, l.y1], [0.01, l.y1 + 0.02]);
    return f.lathe(out.get('palm_trunk'), x, z, rings, 8, [0.95, 0.92, 0.88]);
  }
  const to = (W: ReturnType<Out['get']>) => (u0: number, u1: number, o0: number, o1: number, y0: number, y1: number, k: number, skip: string) => {
    const a = l.at + (s % 2 ? nx : nz) * o0, b = l.at + (s % 2 ? nx : nz) * o1, p = Math.min(a, b), q = Math.max(a, b);
    if (s % 2) f.box(W, p, q, y0, y1, u0, u1, WOOD, k, skip); else f.box(W, u0, u1, y0, y1, p, q, WOOD, k, skip);
  };
  const put = to(out.get('wood')), rung = to(out.get(f.lying(s % 2 === 0)));
  for (const e of [-0.27, 0.27]) put(l.mid + e - 0.03, l.mid + e + 0.03, RUNG[0], RUNG[1], l.y0, l.y1, 0.95, '');
  for (let y = l.y0 + 0.3, i = 0; y < l.y1 - 0.08; y += 0.31, i++) rung(l.mid - 0.3, l.mid + 0.3, 0.05, 0.095, y, y + 0.045, 0.85 + (i % 3) * 0.07, s % 2 ? 'zZ' : 'xX');
}

// ───────────────────────── far ─────────────────────────

/** The same house from a distance: walls, roof, open court, parapets, dark doors, in two materials. */
export function farMesh(h: House, out: Out, ctx: Ctx) {
  if (h.b.kind === 'reed_hut') return reedMesh(h, out, ctx, false);
  if (h.b.kind === 'ruin') return ruinMesh(h, out, ctx, false);
  const { f, b, H } = h, P = out.get('plaster'), c = h.court;
  for (let s = 0 as Side; s < 4; s++) {
    const e = edgeOf(h, s), n = normal(s), p = (u: number, y: number): V3 => (s % 2 ? [e, y, u] : [u, y, e]);
    for (const g of h.segs[s]) {
      const nb = solidBeside(h, s, (g.a + g.b) / 2);
      if (nb && nb.top > H - 0.02) continue;
      const G = (u: number) => { const q = p(u, 0); return ctx.ground(f.wx(q[0] + n[0] * 0.1, q[2] + n[2] * 0.1), f.wz(q[0] + n[0] * 0.1, q[2] + n[2] * 0.1)) - b.baseY; };
      if (nb) { f.face(P, [p(g.a, nb.top - 0.1), p(g.b, nb.top - 0.1), p(g.b, H), p(g.a, H)], n, h.tone, 0.95, 0.95, 1, 1); continue; }
      const g0 = Math.max(h.block.bottom + 0.6, G(g.a)), g1 = Math.max(h.block.bottom + 0.6, G(g.b)), m = Math.min(H - 0.5, 0.7);
      const tone: Rgb = h.brick > 0 ? [h.tone[0] * 0.95, h.tone[1] * 0.86, h.tone[2] * 0.78] : h.tone;
      f.face(P, [p(g.a, g0 - 1), p(g.b, g1 - 1), p(g.b, g1 + m), p(g.a, g0 + m)], n, tone, 0.6, 0.6, 0.93, 0.93);
      f.face(P, [p(g.a, g0 + m), p(g.b, g1 + m), p(g.b, H), p(g.a, H)], n, h.tone, 0.95, 0.95, 0.99, 0.99);
    }
  }
  for (const d of h.doors) { const q = band(b, d.side, d.mid - d.w / 2, d.mid + d.w / 2, 0, 0.03), n = normal(d.side); f.face(P, [[q.x0, d.sill, q.z0], [q.x1, d.sill, q.z1], [q.x1, d.hi, q.z1], [q.x0, d.hi, q.z0]], n, DARK); }
  const k = h.block;
  if (c) {
    for (const [s, a, u0, u1] of [[2, c.z0, c.x0, c.x1], [0, c.z1, c.x0, c.x1], [3, c.x1, c.z0, c.z1], [1, c.x0, c.z0, c.z1]] as const) { const p = (u: number, y: number): V3 => (s % 2 ? [a, y, u] : [u, y, a]); f.face(P, [p(u0, 0), p(u1, 0), p(u1, H), p(u0, H)], normal(s), h.tone, 0.6, 0.6, 1, 1); }
    f.face(P, flat(c, 0.05), UP, [0.75, 0.62, 0.52]);
    roofTop(h, out, [{ x0: k.x0, x1: k.x1, z0: k.z0, z1: c.z0 }, { x0: k.x0, x1: k.x1, z0: c.z1, z1: k.z1 }, { x0: k.x0, x1: c.x0, z0: c.z0, z1: c.z1 }, { x0: c.x1, x1: k.x1, z0: c.z0, z1: c.z1 }], H, [0, 0, 0, 0], k, 99);
  } else roofTop(h, out, [k], H, [0, 0, 0, 0], k, 99);
  for (const p of h.parapets) {
    const q = band(b, p.side, p.a, p.b, p.thick, -p.thick);
    f.box(P, q.x0, q.x1, H, p.y1, q.z0, q.z1, h.tone, 1, 'b' + (p.side % 2 ? 'zZ' : 'xX'));
  }
  if (h.loft) {
    const l = h.loft.block; f.box(P, l.x0, l.x1, H, l.top, l.z0, l.z1, h.tone, 1, 'bt'); roofTop(h, out, [l], l.top, [0, 0, 0, 0], l, 99);
    const v = h.loft.voids[1]!, s = h.loft.door.side, e = s === 0 ? v.z0 - 0.03 : s === 2 ? v.z1 + 0.03 : s === 1 ? v.x1 + 0.03 : v.x0 - 0.03, p = (u: number, y: number): V3 => (s % 2 ? [e, y, u] : [u, y, e]), [a, w] = s % 2 ? [v.z0, v.z1] : [v.x0, v.x1];
    f.face(P, [p(a, H), p(w, H), p(w, v.hi), p(a, v.hi)], normal(s), DARK);
  }
  for (const r of h.ramps) if (Math.abs(r.y1 - r.y0) > 2 && Math.abs(r.x0) + Math.abs(r.z0) > 0) {
    const x = Math.abs(r.x1 - r.x0) > Math.abs(r.z1 - r.z0), w = r.w / 2, N: V3 = x ? [-Math.sign(r.x1 - r.x0), 1, 0] : [0, 1, -Math.sign(r.z1 - r.z0)];
    f.face(P, x ? [[r.x0, r.y0, r.z0 - w], [r.x1, r.y1, r.z0 - w], [r.x1, r.y1, r.z0 + w], [r.x0, r.y0, r.z0 + w]] : [[r.x0 - w, r.y0, r.z0], [r.x0 - w, r.y1, r.z1], [r.x0 + w, r.y1, r.z1], [r.x0 + w, r.y0, r.z0]], N, h.tone, 0.85);
  }
}

// ───────────────────────── solid ─────────────────────────

/** The part of the physics that houses need. */
export type Solid = Pick<PhysicsApi, 'addStaticBox' | 'addStaticBoxQ' | 'addStaticCylinder' | 'addStaticTrimesh'>;
export type AddBox = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, tag: ColliderTag) => void;

/** Every collider of a house. */
export function solids(h: House, ph: Solid) {
  const { f, b } = h, id = b.id;
  const put: AddBox = (x0, x1, y0, y1, z0, z1, tag) => {
    if (x1 - x0 < 0.004 || y1 - y0 < 0.004 || z1 - z0 < 0.004) return;
    const x = (x0 + x1) / 2, z = (z0 + z1) / 2;
    ph.addStaticBox({ x: f.wx(x, z), y: f.y + (y0 + y1) / 2, z: f.wz(x, z) }, { x: (x1 - x0) / 2, y: (y1 - y0) / 2, z: (z1 - z0) / 2 }, f.rot, tag);
  };
  const T = (part: string, surface: Surface, layer = Layer.World as number): ColliderTag => ({ layer, part, surface, building: id });
  if (b.kind === 'reed_hut') { reedSolids(h, put, T, ph); return; }
  if (b.kind === 'ruin') ruinSolids(h, put, T, ph);
  else {
    for (const s of cut(h).solids) put(s.x0, s.x1, s.y0, s.y1, s.z0, s.z1, T(s.part, 'mudbrick'));
    if (h.loft) for (const s of carve(h.loft.block, h.loft.voids).solids) put(s.x0, s.x1, s.y0, s.y1, s.z0, s.z1, T(s.part, 'mudbrick'));
  }
  // The floor: under everything when one can walk in, else the court's.
  const c = h.court;
  if (h.walk) put(h.block.x0, h.block.x1, -0.5, FLOOR, h.block.z0, h.block.z1, T('floor', 'bakedbrick')); else if (c) put(c.x0 - 0.05, c.x1 + 0.05, -0.5, FLOOR, c.z0 - 0.05, c.z1 + 0.05, T('floor', 'bakedbrick'));
  for (const p of h.parapets) { const q = band(b, p.side, p.a, p.b, p.thick, -p.thick); put(q.x0, q.x1, h.H - 0.05, p.y1 - 0.02, q.z0, q.z1, T('parapet', 'mudbrick')); }
  for (const q of h.fixes) if (q.solid) put(q.x0, q.x1, q.y0, q.y1, q.z0, q.z1, T(q.part ?? 'fixture', q.surface ?? (q.mat === 'wood' ? 'wood' : q.mat === 'bakedbrick' ? 'bakedbrick' : 'mudbrick')));
  for (const t of h.turned) if (t.solid) ph.addStaticCylinder({ x: f.wx(t.x, t.z), y: f.y + t.solid[1] / 2, z: f.wz(t.x, t.z) }, t.solid[1] / 2, t.solid[0], T('fixture', 'mudbrick'));
  gallery(h, (x0, x1, y0, y1, z0, z1, _m, deck) => put(x0, x1, y0, y1, z0, z1, T(deck ? 'gallery' : 'post', 'wood')));
  for (const l of h.ladders) {
    const s = l.side, d = s % 2 ? NX[s] : NZ[s], tag = T('ladder', 'wood', Layer.World | Layer.Climbable);
    if (l.kind === 'trunk') { const x = s % 2 ? l.at + d * 0.2 : l.mid, z = s % 2 ? l.mid : l.at + d * 0.2; put(x - 0.15, x + 0.15, l.y0, l.y1, z - 0.15, z + 0.15, tag); continue; } // Square: on a thin round one the climber's aim swings off the trunk.
    const a = l.at + d * RUNG[0], e = l.at + d * RUNG[1], lo = Math.min(a, e), hi = Math.max(a, e);
    if (s % 2) put(lo, hi, l.y0, l.y1, l.mid - 0.3, l.mid + 0.3, tag); else put(l.mid - 0.3, l.mid + 0.3, l.y0, l.y1, lo, hi, tag);
  }
  for (const r of h.ramps) { rampSolid(f, r, ph, T('stair', 'bakedbrick')); if (Math.abs(r.y1 - r.y0) > 2) underFlight(r, put, T('stair', 'bakedbrick')); }
}

/** The slope through the noses of the steps, and the last tread. */
function rampSolid(f: Frame, r: Ramp, ph: Solid, tag: ColliderTag) {
  const up = r.y1 > r.y0, [ax, ay, az, bx, by, bz] = up ? [r.x0, r.y0, r.z0, r.x1, r.y1, r.z1] : [r.x1, r.y1, r.z1, r.x0, r.y0, r.z0], n = r.steps, rise = by - ay, k = (n - 1) / n;
  // From the nose of the first tread to that of the last.
  const y0 = ay + rise / n, x1 = ax + (bx - ax) * k, z1 = az + (bz - az) * k;
  const wx0 = f.wx(ax, az), wz0 = f.wz(ax, az), wx1 = f.wx(x1, z1), wz1 = f.wz(x1, z1), dx = wx1 - wx0, dy = by - y0, dz = wz1 - wz0, L = Math.hypot(dx, dy, dz), flatL = Math.hypot(dx, dz);
  if (n > 1 && flatL > 0.05) {
    const pitch = Math.atan2(dy, flatL), yaw = Math.atan2(-dz, dx), cy = Math.cos(yaw / 2), sy = Math.sin(yaw / 2), cp = Math.cos(pitch / 2), sp = Math.sin(pitch / 2), t = 0.12;
    // Turn about the upright, then pitch about the box's own z.
    const q = { x: sy * sp, y: sy * cp, z: cy * sp, w: cy * cp };
    const ux = (-dx / flatL) * Math.sin(pitch), uy = Math.cos(pitch), uz = (-dz / flatL) * Math.sin(pitch);
    ph.addStaticBoxQ({ x: (wx0 + wx1) / 2 - ux * t, y: f.y + (y0 + by) / 2 - uy * t, z: (wz0 + wz1) / 2 - uz * t }, { x: L / 2, y: t, z: r.w / 2 }, q, tag);
  }
  const alongX = Math.abs(bx - ax) > Math.abs(bz - az), hx = alongX ? Math.abs(bx - x1) / 2 : r.w / 2, hz = alongX ? r.w / 2 : Math.abs(bz - z1) / 2, mx = (x1 + bx) / 2, mz = (z1 + bz) / 2;
  ph.addStaticBox({ x: f.wx(mx, mz), y: f.y + (ay - 0.3 + by) / 2, z: f.wz(mx, mz) }, { x: hx, y: (by - ay + 0.3) / 2, z: hz }, f.rot, tag);
}
function underFlight(r: Ramp, put: AddBox, tag: ColliderTag) {
  const N = 6, w = r.w / 2, alongX = Math.abs(r.x1 - r.x0) > Math.abs(r.z1 - r.z0);
  for (let i = 1; i < N; i++) {
    const a = i / N, e = (i + 1) / N, y = r.y0 + (r.y1 - r.y0) * a, x0 = r.x0 + (r.x1 - r.x0) * a, x1 = r.x0 + (r.x1 - r.x0) * e, z0 = r.z0 + (r.z1 - r.z0) * a, z1 = r.z0 + (r.z1 - r.z0) * e;
    if (alongX) put(Math.min(x0, x1), Math.max(x0, x1), r.y0 - 0.3, y, r.z0 - w, r.z0 + w, tag); else put(r.x0 - w, r.x0 + w, r.y0 - 0.3, y, Math.min(z0, z1), Math.max(z0, z1), tag);
  }
}
