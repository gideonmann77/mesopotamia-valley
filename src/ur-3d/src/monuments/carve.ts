import type { MaterialName } from '../core/api';
import { Shape, surfaceOf, type Opt, type RGB } from './shape';

/**
 * A building as a solid block with rooms, courts and doorways cut out of it: how thick-walled
 * temples are planned. What is not cut stays a closed volume, so walls are as thick as the plan
 * leaves them, and solids and faces always agree.
 */
export interface Room {
  x0: number; x1: number; z0: number; z1: number;
  /** Open to the sky: a court. */
  sky?: boolean;
  /** Floor level (absolute); default the building's base. */
  floor?: number;
  /** Ceiling level (absolute); default 0.4 under the roof. */
  ceil?: number;
  wall?: MaterialName; ground?: MaterialName | null; groundTint?: number;
  /** Half-columns along its walls (courts). */
  columns?: { r: number; pitch: number; h: number; /** Doors in the wall that no column may stand before. */ clear?: { x: number; z: number }[] };
}
export interface Cut { x0: number; x1: number; z0: number; z1: number; top: number; floor?: number }
export interface Carve {
  x0: number; x1: number; z0: number; z1: number;
  /** Foot of the outer walls, ground floor and roof levels. */
  bottom: number; base: number; roof: number;
  rooms: Room[]; doors: Cut[];
  outer?: MaterialName; tint?: number | RGB;
  /** Courses of baked brick at the foot of the outer walls, metres. */
  footing?: number;
  parapet?: number; parapetThick?: number;
  /** Buttresses of the temple façade on the outer walls. */
  buttress?: { pitch: number; w: number; d: number } | null;
  /** Buttresses on the walls of courts. */
  courtButtress?: { pitch: number; w: number; d: number } | null;
  roofMaterial?: MaterialName;
  /** Where the parapet is left open: the heads of stairs. */
  gaps?: { x0: number; x1: number; z0: number; z1: number }[];
}
type Span = [number, number];
interface Cell { solid: Span[]; room?: Room; door?: Cut; out?: boolean }

const uniq = (v: number[]) => [...new Set(v.map((n) => Math.round(n * 1e4) / 1e4))].sort((a, b) => a - b);
const minus = (a: Span[], b: Span[]): Span[] => {
  let out = a.map((s) => [...s] as Span);
  for (const [lo, hi] of b) out = out.flatMap(([p, q]) => (hi <= p || lo >= q ? [[p, q] as Span] : [[p, Math.min(q, lo)] as Span, [Math.max(p, hi), q] as Span].filter(([u, v]) => v - u > 1e-3)));
  return out;
};

export function carve(s: Shape, c: Carve): void {
  const { bottom, base, roof } = c, outer = c.outer ?? 'plaster', tint: Opt = { tint: c.tint ?? 1, vary: 0 };
  const xs = uniq([c.x0, c.x1, ...c.rooms.flatMap((r) => [r.x0, r.x1]), ...c.doors.flatMap((d) => [d.x0, d.x1])].filter((v) => v >= c.x0 - 1e-6 && v <= c.x1 + 1e-6));
  const zs = uniq([c.z0, c.z1, ...c.rooms.flatMap((r) => [r.z0, r.z1]), ...c.doors.flatMap((d) => [d.z0, d.z1])].filter((v) => v >= c.z0 - 1e-6 && v <= c.z1 + 1e-6));
  const nx = xs.length - 1, nz = zs.length - 1, OUT: Cell = { solid: [], out: true };
  const cells: Cell[] = [];
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = (xs[i]! + xs[i + 1]!) / 2, z = (zs[j]! + zs[j + 1]!) / 2, has = (r: { x0: number; x1: number; z0: number; z1: number }) => x > r.x0 && x < r.x1 && z > r.z0 && z < r.z1;
    const room = c.rooms.find(has), door = room ? undefined : c.doors.find(has);
    if (room) cells.push({ room, solid: room.sky ? [[bottom, room.floor ?? base]] : [[bottom, room.floor ?? base], [room.ceil ?? roof - 0.4, roof]] });
    else if (door) cells.push({ door, solid: [[bottom, door.floor ?? base], ...(door.top < roof - 0.01 ? [[door.top, roof] as Span] : [])] });
    else cells.push({ solid: [[bottom, roof]] });
  }
  const cell = (i: number, j: number) => (i < 0 || j < 0 || i >= nx || j >= nz ? OUT : cells[j * nx + i]!);
  const whole = (q: Cell) => !q.room && !q.door && !q.out, roofed = (q: Cell) => !q.out && q.solid[q.solid.length - 1]![1] >= roof - 0.01;

  // ── faces, run by run along each grid line ──
  const T = s.tint(tint), white: RGB = [1, 1, 1];
  const emit = (a: Cell, b: Cell, axis: 'x' | 'z', at: number, u0: number, u1: number, dir: 1 | -1) => {
    // Wall face of `a` seen from `b`, on the line axis = at, from u0 to u1 on the other axis; dir is b's side.
    const spans = minus(a.solid, b.solid);
    const mat = b.out ? outer : b.room ? b.room.wall ?? (b.room.sky ? 'plaster' : 'plaster_white') : 'plaster';
    const [p, q] = axis === 'x' ? (dir > 0 ? [u1, u0] : [u0, u1]) : (dir > 0 ? [u0, u1] : [u1, u0]);
    for (const [lo, hi] of spans) {
      const f = (m: MaterialName, y0: number, y1: number, foot?: number, t = T) => (axis === 'x' ? s.face(m, at, p, at, q, y0, y1, t, foot) : s.face(m, p, at, q, at, y0, y1, t, foot));
      const foot = b.out ? base : b.room?.floor ?? b.door?.floor ?? base, near = lo <= foot + 0.6 ? foot : undefined;
      if (b.out && c.footing && lo < base + c.footing - 0.05) { f('bakedbrick', lo, Math.min(hi, base + c.footing), foot, white); if (hi > base + c.footing) f(mat, base + c.footing, hi); }
      else f(mat, lo, hi, near, mat === outer || mat === 'plaster' ? T : white);
    }
    if (!roofed(a) || roofed(b) || (b.room && !b.room.sky)) return;
    // Parapet along the edge of the roof.
    const h = c.parapet ?? 0.6, t = c.parapetThick ?? 0.4, open = whole(a);
    if (h > 0) {
      const o: Opt = { ...tint, solid: 'parapet' }, i0 = dir > 0 ? at - t : at, i1 = dir > 0 ? at : at + t;
      let spans: Span[] = [[u0, u1]];
      for (const g of c.gaps ?? []) { const [p0, p1, q0, q1] = axis === 'x' ? [g.x0, g.x1, g.z0, g.z1] : [g.z0, g.z1, g.x0, g.x1]; if (p1 > i0 && p0 < i1) spans = minus(spans, [[q0, q1]]); }
      for (const [v0, v1] of spans) if (axis === 'x') s.box(outer, i0, i1, roof, roof + h, v0, v1, o); else s.box(outer, v0, v1, roof, roof + h, i0, i1, o);
    }
    if (!open || s.lite) return;
    const bt = b.out ? c.buttress : c.courtButtress, L = u1 - u0;
    if (bt && L > bt.w * 1.2 && !b.room?.columns) {
      const n = Math.max(1, Math.round(L / bt.pitch));
      for (let k = 0; k < n; k++) {
        const m = u0 + ((k + 0.5) / n) * L, y1 = roof + h * 0.7;
        for (const [w, d, top] of [[bt.w / 2 + 0.3, bt.d / 2, y1 - 0.35], [bt.w / 2, bt.d, y1]] as const) {
          const v0 = Math.max(u0, m - w), v1 = Math.min(u1, m + w), o0 = dir > 0 ? at : at - d, o1 = dir > 0 ? at + d : at, y0 = b.out ? bottom : b.room?.floor ?? base, o: Opt = { ...tint, foot: b.out ? base : y0, skip: axis === 'x' ? (dir > 0 ? 'w' : 'e') : (dir > 0 ? 'n' : 's') };
          const put = (m: MaterialName, ya: number, yb: number, oo: Opt) => (axis === 'x' ? s.box(m, o0, o1, ya, yb, v0, v1, oo) : s.box(m, v0, v1, ya, yb, o0, o1, oo));
          if (b.out && c.footing) { put('bakedbrick', y0, base + c.footing, { ...o, tint: 1, solid: false }); put(outer, base + c.footing, top, { ...o, foot: undefined, solid: false }); }
          else { const w = b.room?.wall ?? outer; put(w, y0, top, { ...o, solid: false, ...(w === outer || w === 'plaster' ? {} : { tint: 1 }) }); }
          if (d === bt.d) { if (axis === 'x') s.block(o0, o1, y0, top, v0, v1, 'wall', surfaceOf(outer)); else s.block(v0, v1, y0, top, o0, o1, 'wall', surfaceOf(outer)); }
        }
      }
    }
    const col = b.room?.columns;
    if (col) {
      const n = Math.max(1, Math.floor((L - 0.3) / col.pitch)), y0 = b.room!.floor ?? base;
      for (let k = 0; k < n; k++) { const m = u0 + ((k + 0.5) / n) * L; if (col.clear?.some((q) => (axis === 'x' ? Math.hypot(q.x - at, q.z - m) : Math.hypot(q.z - at, q.x - m)) < 1.2)) continue; if (axis === 'x') s.halfColumn('bakedbrick', at, m, y0, y0 + col.h, col.r, dir > 0 ? 0 : Math.PI, { foot: y0 }); else s.halfColumn('bakedbrick', m, at, y0, y0 + col.h, col.r, dir > 0 ? Math.PI / 2 : -Math.PI / 2, { foot: y0 }); }
      const o0 = dir > 0 ? at : at - col.r * 0.8, o1 = dir > 0 ? at + col.r * 0.8 : at;
      if (axis === 'x') s.block(o0, o1, y0, y0 + col.h, u0, u1, 'wall', 'bakedbrick'); else s.block(u0, u1, y0, y0 + col.h, o0, o1, 'wall', 'bakedbrick');
    }
  };
  const same = (a: Cell, b: Cell) => a === b || (whole(a) && whole(b)) || (!!a.room && a.room === b.room) || (!!a.door && a.door === b.door);
  const line = (axis: 'x' | 'z') => {
    const [n, m, U, V] = axis === 'x' ? [nx, nz, xs, zs] : [nz, nx, zs, xs], get = (k: number, l: number) => (axis === 'x' ? cell(k, l) : cell(l, k));
    for (let k = 0; k <= n; k++) for (const dir of [1, -1] as const) {
      const A = (l: number) => get(dir > 0 ? k - 1 : k, l), B = (l: number) => get(dir > 0 ? k : k - 1, l);
      for (let l = 0; l < m;) {
        let e = l + 1; while (e < m && same(A(l), A(e)) && same(B(l), B(e))) e++;
        const a = A(l), b = B(l);
        if (!a.out && !same(a, b)) emit(a, b, axis, U[k]!, V[l]!, V[e]!, dir);
        l = e;
      }
    }
  };
  line('x'); line('z');

  // ── solids: the uncut block in as few boxes as may be, then roofs, lintels and floors ──
  const greedy = (ok: (q: Cell) => boolean, put: (x0: number, x1: number, z0: number, z1: number) => void) => {
    const done = new Uint8Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      if (done[j * nx + i] || !ok(cell(i, j))) continue;
      let e = i + 1; while (e < nx && !done[j * nx + e] && ok(cell(e, j))) e++;
      let f = j + 1; grow: while (f < nz) { for (let k = i; k < e; k++) if (done[f * nx + k] || !ok(cell(k, f))) break grow; f++; }
      for (let q = j; q < f; q++) for (let k = i; k < e; k++) done[q * nx + k] = 1;
      put(xs[i]!, xs[e]!, zs[j]!, zs[f]!);
    }
  };
  const top = c.roofMaterial ?? 'roof';
  greedy(roofed, (x0, x1, z0, z1) => { s.quad(top, [x0, roof, z1], [x1, roof, z1], [x1, roof, z0], [x0, roof, z0], T); s.block(x0, x1, roof - 0.3, roof, z0, z1, 'roof', 'mudbrick'); });
  if (s.lite) { for (const r of c.rooms) if (r.sky) floor(r, r.ground ?? 'bakedbrick', r.floor ?? base, r.groundTint); return; }
  greedy(whole, (x0, x1, z0, z1) => s.block(x0, x1, bottom, roof - 0.3, z0, z1, 'wall', surfaceOf(outer)));
  function floor(r: { x0: number; x1: number; z0: number; z1: number }, m: MaterialName, y: number, t = 0.95) {
    s.quad(m, [r.x0, y, r.z1], [r.x1, y, r.z1], [r.x1, y, r.z0], [r.x0, y, r.z0], [t, t, t]);
    s.block(r.x0, r.x1, y - 0.5, y, r.z0, r.z1, 'ground', surfaceOf(m));
  }
  for (const r of c.rooms) {
    const y = r.floor ?? base;
    if (r.ground !== null) floor(r, r.ground ?? (r.sky ? 'bakedbrick' : 'plaster'), y, r.groundTint);
    if (r.sky) continue;
    // Ceiling: poles across the short way under matting.
    const ce = r.ceil ?? roof - 0.4, k: RGB = [0.55, 0.52, 0.48];
    s.quad('reed', [r.x0, ce, r.z0], [r.x1, ce, r.z0], [r.x1, ce, r.z1], [r.x0, ce, r.z1], k);
    if (ce < roof - 0.31) s.block(r.x0, r.x1, ce, roof - 0.29, r.z0, r.z1, 'ceiling', 'mudbrick');
    const alongX = r.x1 - r.x0 > r.z1 - r.z0, L = alongX ? r.x1 - r.x0 : r.z1 - r.z0, n = Math.min(24, Math.floor(L / 0.9));
    for (let i = 0; i < n; i++) {
      const m = (alongX ? r.x0 : r.z0) + ((i + 0.5) / n) * L, o: Opt = { solid: false, tint: 0.6, skip: alongX ? 'nstB' : 'ewtB' };
      if (alongX) s.box('wood', m - 0.09, m + 0.09, ce - 0.18, ce, r.z0, r.z1, o); else s.box('wood', r.x0, r.x1, ce - 0.18, ce, m - 0.09, m + 0.09, o);
    }
  }
  for (const d of c.doors) {
    floor(d, 'bakedbrick', d.floor ?? base, 0.8);
    if (d.top >= roof - 0.01) continue;
    s.quad('wood', [d.x0, d.top, d.z0], [d.x1, d.top, d.z0], [d.x1, d.top, d.z1], [d.x0, d.top, d.z1], [0.5, 0.48, 0.45]);
    s.block(d.x0, d.x1, d.top, roof - 0.29, d.z0, d.z1, 'wall', surfaceOf(outer));
  }
}
