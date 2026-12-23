import type { Anchor, Building, BuildingKind, MaterialName, Surface } from '../core/api';
import { hash32, rng, type Rng } from '../core/rng';
import { overlap, type Block, type Flat, type Side, type Void } from './carve';
import { Frame, type Rgb } from './mesh';

/**
 * What stands on one plot (docs/v2/city.md §6, bible §3.5): rooms, doors, court, stair,
 * ladders, parapets, fixed furniture. Pure and decided by the building's seed; the mesh and
 * the colliders are both drawn from it. All lengths in the building's own frame, y above the floor.
 */

const KINDS = new Set<BuildingKind>(['house', 'big_house', 'shop', 'tavern', 'chapel', 'school', 'bakery', 'workshop', 'ruin', 'hut', 'reed_hut', 'barracks', 'storehouse']);
/** The buildings this module builds; the precinct's are the monuments module's. */
export const mine = (b: Building) => b.district !== 'precinct' && KINDS.has(b.kind);
/** Has rooms to walk in, not only a court. An open street door must lead somewhere. */
export const walkIn = (b: Building) => !!b.enterable || !!b.place || !!b.ruined || b.doors.some((d) => d.open);

export type RoomKind = 'court' | 'lobby' | 'reception' | 'kitchen' | 'store' | 'chapel' | 'shop' | 'room' | 'pass' | 'door' | 'niche';
export interface Room extends Void { kind: RoomKind }
/** A stretch of one side: against a neighbour, or open. */
export interface Seg { a: number; b: number; nb: Building | null; /** Neighbour's roof above this floor. */ top: number }
export interface Parapet { side: Side; a: number; b: number; y0: number; y1: number; thick: number }
export interface Fix { mat: MaterialName; x0: number; x1: number; y0: number; y1: number; z0: number; z1: number; solid?: boolean; tone?: Rgb; part?: string; surface?: Surface; skip?: string }
export interface Turned { mat: MaterialName; x: number; z: number; rings: [number, number][]; seg: number; tone?: Rgb; /** Radius and height of its collider. */ solid?: [number, number] }
/** A flight or ramp from its foot to its head, `w` wide. */
export interface Ramp { x0: number; z0: number; y0: number; x1: number; z1: number; y1: number; w: number; steps: number }
/** A ladder standing against a face that looks along `side`; `at` is the face, `mid` the place along it. */
export interface Ladder { side: Side; at: number; mid: number; y0: number; y1: number; kind: 'ladder' | 'trunk' }
export interface StreetDoor { side: Side; mid: number; w: number; sill: number; hi: number; open: boolean; depth: number }
export interface Loft { block: Block; voids: Room[]; door: { side: Side; mid: number } }
export interface House {
  b: Building; f: Frame; seed: number; H: number; walk: boolean;
  segs: [Seg[], Seg[], Seg[], Seg[]];
  block: Block; rooms: Room[]; court: Flat | null;
  doors: StreetDoor[]; hatch: { side: Side; a: number; b: number; y0: number; y1: number } | null;
  parapets: Parapet[]; /** Breaks in the parapet where a way up arrives. */ gaps: { side: Side; a: number; b: number }[]; ladders: Ladder[]; ramps: Ramp[]; fixes: Fix[]; turned: Turned[]; loft: Loft | null;
  lamps: [number, number, number][]; smokes: [number, number, number][];
  spots: { kind: Anchor['kind']; what: string; x: number; z: number; rot: number }[];
  /** Share of sightline: metres between the street door's middle and the lobby's inner door. */
  offset: number | null;
  brick: number; white: boolean; tone: Rgb;
}

export interface Ctx {
  ground(x: number, z: number): number;
  neighbours(id: number): Building[];
  ladders(id: number): readonly Anchor[];
  /** No building stands at the point. */
  open(x: number, z: number): boolean;
  /** A point on a roof that must stay whole: where the game starts. */
  keep?: { building: number; x: number; z: number };
}

const WHITE: Rgb = [1, 1, 1], WOOD: Rgb = [0.85, 0.8, 0.74], POT: Rgb = [0.9, 0.86, 0.8];
export const SLAB = 0.3;
const TREAD = 0.27, STEP = 0.2, DOOR = 2.02, FLIGHT = 0.95;

/** Where the building touches its neighbours, side by side. */
export function sidesOf(b: Building, nbs: readonly Building[]): House['segs'] {
  const f = Frame.of(b), out: House['segs'] = [[], [], [], []];
  for (const n of nbs) {
    const turn = Math.abs(Math.sin(2 * (n.rot - b.rot)));
    if (turn > 0.004 || n.kind === 'reed_hut' || n.kind === 'wall_segment') continue;
    const swap = Math.abs(Math.sin(n.rot - b.rot)) > 0.7, hx = swap ? n.hz : n.hx, hz = swap ? n.hx : n.hz, cx = f.lx(n.x, n.z), cz = f.lz(n.x, n.z);
    const top = n.baseY + n.height - b.baseY, add = (s: Side, gap: number, a: number, e: number, h: number) => {
      a = Math.max(-h, a); e = Math.min(h, e);
      if (Math.abs(gap) < 0.06 && e - a > 0.05) out[s].push({ a, b: e, nb: n, top });
    };
    add(0, cz + hz + b.hz, cx - hx, cx + hx, b.hx); add(2, cz - hz - b.hz, cx - hx, cx + hx, b.hx);
    add(1, cx - hx - b.hx, cz - hz, cz + hz, b.hz); add(3, cx + hx + b.hx, cz - hz, cz + hz, b.hz);
  }
  out.forEach((l, s) => {
    const h = s % 2 ? b.hz : b.hx, free: Seg[] = [];
    l.sort((p, q) => p.a - q.a);
    let at = -h;
    for (const g of l) { if (g.a - at > 0.02) free.push({ a: at, b: g.a, nb: null, top: -Infinity }); else g.a = Math.max(-h, Math.min(g.a, at)); at = Math.max(at, g.b); }
    if (h - at > 0.02) free.push({ a: at, b: h, nb: null, top: -Infinity });
    l.push(...free); l.sort((p, q) => p.a - q.a);
  });
  return out;
}

/** Small open light wells for the plots the plan left without a court. The plan is told, so that its answers stay true. */
export function lightWell(b: Building, keep?: Ctx['keep']): Building['court'] | null {
  if (b.court || b.kind === 'hut' || b.kind === 'reed_hut' || b.kind === 'ruin' || b.kind === 'shop' || Math.min(b.hx, b.hz) < 3.35 || b.seed % 10 > 6) return null;
  const c = { ox: 0, oz: 0, hx: Math.min(1.1, b.hx - 2.4), hz: Math.min(1.1, b.hz - 2.4) }, r = rng(b.seed ^ 0x11e7);
  c.oz = Math.round(r.range(-1, 1) * Math.max(0, b.hz - 2.4 - c.hz) * 60) / 100; c.ox = Math.round(r.range(-1, 1) * Math.max(0, b.hx - 2.4 - c.hx) * 60) / 100;
  const box = (q: { ox: number; oz: number; hx: number; hz: number }): Flat => ({ x0: q.ox - q.hx, x1: q.ox + q.hx, z0: q.oz - q.hz, z1: q.oz + q.hz });
  if (b.loft && overlap(box(b.loft), box(c), 0.5)) return null;
  if (keep?.building === b.id) return null;
  return c;
}

// ── the plan seen from the street door ──

/** u runs along the door's wall, v inward from it. */
class Turn {
  readonly U: number; readonly V: number; readonly even: boolean;
  constructor(readonly b: Building, readonly side: Side) { this.even = side % 2 === 0; this.U = this.even ? b.hx : b.hz; this.V = 2 * (this.even ? b.hz : b.hx); }
  private across(v: number) { const h = this.V / 2; return this.side === 0 || this.side === 3 ? v - h : h - v; }
  pt(u: number, v: number): [number, number] { const w = this.across(v); return this.even ? [u, w] : [w, u]; }
  rect(u0: number, u1: number, v0: number, v1: number): Flat {
    const [ax, az] = this.pt(u0, v0), [bx, bz] = this.pt(u1, v1);
    return { x0: Math.min(ax, bx), x1: Math.max(ax, bx), z0: Math.min(az, bz), z1: Math.max(az, bz) };
  }
  uv(x: number, z: number): [number, number] { const h = this.V / 2, w = this.even ? z : x; return [this.even ? x : z, this.side === 0 || this.side === 3 ? w + h : h - w]; }
  get back() { return ((this.side + 2) % 4) as Side; }
  get left() { return (this.even ? 3 : 0) as Side; }
  get right() { return (this.even ? 1 : 2) as Side; }
}

interface Cell { u0: number; u1: number; v0: number; v1: number; kind: RoomKind; done?: boolean }

const TONES: Rgb[] = [[0.97, 0.95, 0.92], [0.9, 0.87, 0.83], [0.98, 0.93, 0.85], [0.86, 0.84, 0.82], [0.95, 0.88, 0.8], [0.99, 0.98, 0.95], [0.84, 0.79, 0.73]];

export function design(b: Building, ctx: Ctx): House {
  const f = Frame.of(b), r = rng(hash32(b.seed, 'design')), H = b.height, segs = sidesOf(b, ctx.neighbours(b.id)), walk = walkIn(b);
  const d0 = b.doors[0], K = r.pick(TONES), k = r.range(0.9, 1.0);
  const fine = b.size === 'large' || b.size === 'commercial' || b.kind === 'chapel' || !!b.place;
  const h: House = {
    b, f, seed: b.seed, H, walk, segs, block: { x0: -b.hx, x1: b.hx, z0: -b.hz, z1: b.hz, bottom: -1.6, top: H, slab: SLAB }, rooms: [], court: null, doors: [], hatch: null,
    parapets: [], gaps: [], ladders: [], ramps: [], fixes: [], turned: [], loft: null, lamps: [], smokes: [], spots: [], offset: null,
    brick: r.chance(fine ? 0.8 : b.size === 'court' ? 0.42 : 0.15) ? r.range(0.35, fine ? 1.5 : 0.9) : 0, white: r.chance(0.7), tone: [K[0] * k, K[1] * k, K[2] * k],
  };
  // The hole for the ground: where the land falls away the walls go deeper.
  let low = 0;
  for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [1, 0], [0, 1], [-1, 0]] as const) low = Math.min(low, ctx.ground(f.wx(x * b.hx, z * b.hz), f.wz(x * b.hx, z * b.hz)) - b.baseY);
  h.block.bottom = Math.min(-1.6, low - 0.6);

  for (const d of b.doors) {
    const x = f.lx(d.x, d.z), z = f.lz(d.x, d.z), gap = [Math.abs(z + b.hz), Math.abs(x - b.hx), Math.abs(z - b.hz), Math.abs(x + b.hx)], side = gap.indexOf(Math.min(...gap)) as Side;
    const ox = Math.cos(d.facing), oz = -Math.sin(d.facing), half = side % 2 ? b.hz : b.hx;
    const g = Math.max(ctx.ground(d.x + ox * 0.15, d.z + oz * 0.15), ctx.ground(d.x + ox * 0.5, d.z + oz * 0.5)) - b.baseY;
    const sill = Math.max(0.1, Math.min(g + 0.07, H - SLAB - 1.95)), w = Math.max(0.95, d.width), mid = Math.max(w / 2 - half + 0.3, Math.min(half - w / 2 - 0.3, side % 2 ? z : x));
    h.doors.push({ side, mid, w, sill, hi: Math.min(sill + DOOR, H - SLAB), open: d.open || walk, depth: 0.32 });
    // Where the lane lies lower than the floor, a doorstep.
    if (g < -0.32) { const q = band(b, side, mid - w / 2 - 0.15, mid + w / 2 + 0.15, 0.36); h.fixes.push({ mat: 'bakedbrick', ...q, y0: g - 0.5, y1: (g + sill) / 2, solid: true, part: 'stair', surface: 'bakedbrick', tone: [0.9, 0.85, 0.8] }); }
  }
  if (b.court) { const c = b.court; h.court = { x0: c.ox - c.hx, x1: c.ox + c.hx, z0: c.oz - c.hz, z1: c.oz + c.hz }; }

  const door = h.doors[0];
  if (b.kind !== 'reed_hut' && door && d0) {
    const t = new Turn(b, door.side);
    if (!walk) closed(h, t, r);
    else if (h.court) roundCourt(h, t, r, ctx);
    else inFile(h, t, r);
  }
  if (b.kind === 'chapel' && door) facade(h, door);
  if (!walk && b.stair) stairHead(h);
  loft(h, ctx);
  climbs(h, r, ctx);
  if (b.kind !== 'ruin' && b.kind !== 'reed_hut') parapets(h, r);
  return h;
}

/** Stepped reveals about a chapel's door and its two red guardians (bible §3.6). */
function facade(h: House, d: StreetDoor) {
  const half = d.side % 2 ? h.b.hz : h.b.hx, top = Math.min(d.hi + 0.5, h.H - 0.1), foot = h.block.bottom;
  const W: Rgb = [0.92, 0.84, 0.72], y0 = foot;
  // Two nested frames, each standing further out than the one within.
  for (const [i, out] of [[0, 0.1], [1, 0.2]] as const) {
    const near = d.w / 2 + 0.05 + i * 0.22, far = near + 0.22, over = top - 0.2 + i * 0.2;
    if (d.mid - far < -half || d.mid + far > half) continue;
    for (const s of [-1, 1]) h.fixes.push({ mat: 'plaster_white', ...band(h.b, d.side, d.mid + Math.min(s * near, s * far), d.mid + Math.max(s * near, s * far), out), y0, y1: over, solid: true, tone: W });
    h.fixes.push({ mat: 'plaster_white', ...band(h.b, d.side, d.mid - far, d.mid + far, out), y0: over, y1: over + 0.2, solid: true, tone: W, skip: '' });
  }
  for (const s of [-1, 1]) {
    const u = d.mid + s * (d.w / 2 + 0.76);
    if (Math.abs(u) > half - 0.2) continue;
    const q = band(h.b, d.side, u - 0.18, u + 0.18, 0.36, 0), y = d.sill - 0.07, red: Rgb = [1, 0.27, 0.2], P = (du: number, o: number): [number, number] => { const v = band(h.b, d.side, u + du, u + du, 0, o); return [v.x0, v.z0]; };
    h.fixes.push({ mat: 'bakedbrick', ...q, y0: foot, y1: y + 0.3, solid: true });
    // A bull-man: hoofed legs apart, a broad chest with folded arms, round head and black beard, two horns.
    const turn = (du: number, o: number, rings: [number, number][], mat: 'pottery' | 'bitumen' = 'pottery', seg = 8) => { const [x, z] = P(du, o); h.turned.push({ mat, x, z, seg, ...(mat === 'pottery' ? { tone: red } : {}), rings: rings.map(([a, b]) => [a, y + 0.3 + b]) }); };
    for (const e of [-0.055, 0.055]) turn(e, 0.17, [[0.055, 0], [0.038, 0.09], [0.055, 0.24]], 'pottery', 6);
    turn(0, 0.17, [[0.09, 0.2], [0.1, 0.27], [0.125, 0.42], [0.11, 0.49], [0.04, 0.52], [0.045, 0.54], [0.075, 0.59], [0.078, 0.64], [0.05, 0.7], [0.01, 0.72]], 'pottery', 9);
    turn(0, 0.235, [[0.012, 0.42], [0.045, 0.49], [0.058, 0.57], [0.02, 0.6]], 'bitumen', 6);
    for (const e of [-0.075, 0.075]) turn(e, 0.17, [[0.024, 0.65], [0.02, 0.69], [0.005, 0.73]], 'pottery', 5);
    h.fixes.push({ mat: 'pottery', ...band(h.b, d.side, u - 0.14, u + 0.14, 0.06, 0.24), y0: y + 0.62, y1: y + 0.68, tone: red, skip: '' });
  }
}

/** The covered head of the stair on a shut house's roof. */
function stairHead(h: House) {
  const s = h.b.stair!, c = h.court, l = h.b.loft, e = 0.45, q = { x0: s.ox - e, x1: s.ox + e, z0: s.oz - e, z1: s.oz + e }, T: Rgb = [0.9, 0.87, 0.83];
  if ((c && overlap(q, c, 0.15)) || (l && overlap(q, { x0: l.ox - l.hx, x1: l.ox + l.hx, z0: l.oz - l.hz, z1: l.oz + l.hz }, 0.1))) return;
  h.fixes.push({ mat: 'plaster', ...q, y0: h.H, y1: h.H + 0.26, solid: true, tone: T }, { mat: 'shadow_door', x0: q.x0 + 0.12, x1: q.x1 - 0.12, z0: q.z0 + 0.12, z1: q.z1 - 0.12, y0: h.H + 0.26, y1: h.H + 0.267, skip: 'bxXzZ' });
  for (const o of [-0.16, 0.16]) h.fixes.push({ mat: 'wood', x0: s.ox + o - 0.025, x1: s.ox + o + 0.025, z0: s.oz + 0.2, z1: s.oz + 0.25, y0: h.H + 0.2, y1: h.H + 0.85, tone: WOOD });
}

/** A strip `deep` metres out from a side. */
export function band(b: Building, side: Side, a: number, e: number, deep: number, from = 0): Flat {
  if (side === 0) return { x0: a, x1: e, z0: -b.hz - from - deep, z1: -b.hz - from };
  if (side === 2) return { x0: a, x1: e, z0: b.hz + from, z1: b.hz + from + deep };
  if (side === 1) return { x0: b.hx + from, x1: b.hx + from + deep, z0: a, z1: e };
  return { x0: -b.hx - from - deep, x1: -b.hx - from, z0: a, z1: e };
}
const exposed = (l: readonly Seg[]) => l.some((s) => !s.nb);

/** An ordinary house, shut: its court is real, its rooms are dark doorways. */
function closed(h: House, t: Turn, r: Rng) {
  for (const d of h.doors) { const q = new Turn(h.b, d.side); h.rooms.push({ ...q.rect(d.mid - d.w / 2, d.mid + d.w / 2, 0, d.depth), lo: d.sill, hi: d.hi, kind: 'niche', niche: true }); }
  const c = h.court;
  if (!c) return;
  h.rooms.push({ ...c, lo: 0, hi: Infinity, kind: 'court' });
  const hi = Math.min(1.95, h.H - SLAB);
  for (let s = 0 as Side; s < 4; s++) {
    const [a, e] = s % 2 ? [c.z0, c.z1] : [c.x0, c.x1], L = e - a;
    if (L < 1.5) continue;
    const n = L > 4.6 ? 2 : 1;
    for (let i = 0; i < n; i++) {
      if (n === 1 && r.chance(0.12)) continue;
      const w = r.range(0.8, 0.95), mid = a + (L * (i + 0.5)) / n + r.range(-0.5, 0.5) * Math.max(0, L / n - w - 0.7), D = 0.4;
      const q = s === 0 ? { x0: mid - w / 2, x1: mid + w / 2, z0: c.z0 - D, z1: c.z0 } : s === 2 ? { x0: mid - w / 2, x1: mid + w / 2, z0: c.z1, z1: c.z1 + D } : s === 1 ? { x0: c.x1, x1: c.x1 + D, z0: mid - w / 2, z1: mid + w / 2 } : { x0: c.x0 - D, x1: c.x0, z0: mid - w / 2, z1: mid + w / 2 };
      h.rooms.push({ ...q, lo: 0, hi, kind: 'niche', niche: true });
    }
  }
  void t;
}

/** Street door → steps down → lobby; returns how far the lobby reaches in at least. */
function entry(h: House, t: Turn, tF: number) {
  const d = h.doors[0]!, hi = Math.min(d.hi, h.H - SLAB), head = Math.min(0.3, tF * 0.6);
  h.rooms.push({ ...t.rect(d.mid - d.w / 2, d.mid + d.w / 2, 0, head), lo: d.sill, hi, kind: 'door' });
  h.rooms.push({ ...t.rect(d.mid - d.w / 2, d.mid + d.w / 2, head, tF), lo: 0, hi, kind: 'door' });
  const n = Math.max(1, Math.ceil(d.sill / STEP));
  if (d.sill > 0.05) {
    const [x0, z0] = t.pt(d.mid, head), [x1, z1] = t.pt(d.mid, head + n * TREAD);
    h.ramps.push({ x0, z0, y0: d.sill, x1, z1, y1: 0, w: d.w - 0.02, steps: n });
  }
}

const ceilingOf = (h: House) => Math.min(h.H - SLAB, 3.1);

/** Doors into a row of rooms from the court, else from the room beside. Rooms out of reach stay solid. */
function connect(h: House, t: Turn, cells: Cell[], along: 'u' | 'v', court: [number, number], wall: [number, number], shut: [number, number][], r: Rng): Map<Cell, number> {
  const hi = Math.min(1.98, ceilingOf(h)), at = new Map<Cell, number>(), w = 0.92;
  const rng2 = (c: Cell): [number, number] => (along === 'u' ? [c.u0, c.u1] : [c.v0, c.v1]);
  const pass = (a: number, e: number, p: number, q: number) => h.rooms.push({ ...(along === 'u' ? t.rect(a, e, p, q) : t.rect(p, q, a, e)), lo: 0, hi, kind: 'pass' });
  for (const c of cells) {
    if (c.done) continue;
    const [a, e] = rng2(c), lo = Math.max(a, court[0]) + w / 2 + 0.08, up = Math.min(e, court[1]) - w / 2 - 0.08;
    if (up < lo) continue;
    const mid = (lo + up) / 2 + r.range(-0.35, 0.35) * (up - lo);
    for (const p of [mid, (lo + up) / 2, lo, up]) if (!shut.some(([s, z]) => p + w / 2 > s && p - w / 2 < z)) { pass(p - w / 2, p + w / 2, wall[0], wall[1]); at.set(c, p); c.done = true; break; }
  }
  for (let go = true; go;) {
    go = false;
    for (let i = 0; i + 1 < cells.length; i++) {
      const c = cells[i]!, n = cells[i + 1]!;
      if (!!c.done === !!n.done) continue;
      const [, e] = rng2(c), [a] = rng2(n), lo = Math.max(along === 'u' ? c.v0 : c.u0, along === 'u' ? n.v0 : n.u0) + 0.1, up = Math.min(along === 'u' ? c.v1 : c.u1, along === 'u' ? n.v1 : n.u1) - 0.1;
      if (up - lo < 0.75) continue;
      const ww = Math.min(w, up - lo), p = r.chance(0.5) ? lo + ww / 2 : up - ww / 2;
      h.rooms.push({ ...(along === 'u' ? t.rect(e, a, p - ww / 2, p + ww / 2) : t.rect(p - ww / 2, p + ww / 2, e, a)), lo: 0, hi, kind: 'pass' });
      c.done = n.done = true; go = true;
    }
  }
  return at;
}

/** Lobby, court and the rooms about it. */
function roundCourt(h: House, t: Turn, r: Rng, ctx: Ctx) {
  const { b } = h, d = h.doors[0]!, c = h.court!, hi = ceilingOf(h), U = t.U, V = t.V;
  const [ua, va] = t.uv(c.x0, c.z0), [ub, vb] = t.uv(c.x1, c.z1), cu0 = Math.min(ua, ub), cu1 = Math.max(ua, ub), cv0 = Math.min(va, vb), cv1 = Math.max(va, vb);
  const outer = (side: Side, deep: number) => Math.max(0.3, Math.min(exposed(h.segs[side]) ? 0.72 : 0.36, deep - 0.4 - 1.35));
  const tF = Math.max(0.4, outer(t.side, cv0)), tB = outer(t.back, V - cv1), tL = outer(t.left, cu0 + U), tR = outer(t.right, U - cu1), tc = 0.4, ti = 0.34;
  h.rooms.push({ ...c, lo: 0, hi: Infinity, kind: 'court' });
  entry(h, t, tF);
  const u0 = -U + tL, u1 = U - tR, cells: Cell[] = [];

  // The lobby: its inner door out of line with the street door.
  const C0 = cu0 + 0.55, C1 = cu1 - 0.55, tries = [d.mid + 1.05, d.mid - 1.05, C0, C1].map((q) => Math.max(C0, Math.min(C1, q)));
  let iu = tries[0]!, best = -Infinity;
  for (const q of tries) { const o = Math.abs(q - d.mid), s = o >= 0.98 ? 10 - o : o; if (s > best) { best = s; iu = q; } }
  h.offset = Math.abs(iu - d.mid);
  let l0 = Math.max(u0, Math.min(d.mid - d.w / 2 - 0.2, iu - 0.6)), l1 = Math.min(u1, Math.max(d.mid + d.w / 2 + 0.2, iu + 0.6));
  l0 = Math.min(l0, d.mid - d.w / 2); l1 = Math.max(l1, d.mid + d.w / 2);
  const shop = b.kind === 'shop' && b.size === 'commercial';
  if (l0 - u0 < 1.5 + ti) l0 = u0; if (u1 - l1 < 1.5 + ti) l1 = u1;
  if (shop) { if (l0 - u0 > u1 - l1) l0 = u0; else l1 = u1; }
  const vF0 = tF, vF1 = cv0 - tc;
  const lobby: Cell = { u0: l0, u1: l1, v0: vF0, v1: vF1, kind: shop ? 'shop' : 'lobby', done: true };
  h.rooms.push({ ...t.rect(iu - 0.46, iu + 0.46, vF1, cv0), lo: 0, hi: Math.min(1.98, hi), kind: 'pass' });
  const split = (a: number, e: number, want: number): [number, number][] => { const n = Math.max(1, Math.round((e - a + ti) / (want + ti))), w = (e - a - ti * (n - 1)) / n; return Array.from({ length: n }, (_, i) => [a + i * (w + ti), a + i * (w + ti) + w]); };
  const want = b.kind === 'barracks' || b.kind === 'storehouse' ? 4.4 : 3.8;
  const front: Cell[] = [];
  if (l0 > u0) for (const [a, e] of split(u0, l0 - ti, want)) front.push({ u0: a, u1: e, v0: vF0, v1: vF1, kind: 'store' });
  front.push(lobby);
  if (l1 < u1) for (const [a, e] of split(l1 + ti, u1, want)) front.push({ u0: a, u1: e, v0: vF0, v1: vF1, kind: 'store' });
  connect(h, t, front, 'u', [cu0, cu1], [vF1, cv0], [[iu - 0.8, iu + 0.8]], r);
  cells.push(...front);

  // A stair in a big court, up one wing's wall; else along the back wall under the open sky.
  const rise = h.H, back0 = cv1 + tc, back1 = V - tB, deep = back1 - back0;
  const shutL: [number, number][] = [], shutR: [number, number][] = [], shutB: [number, number][] = [];
  const pref = b.stair ? (t.uv(b.stair.ox, b.stair.oz)[0] >= 0 ? 1 : -1) : 1, run = Math.max(3.3, rise * 0.95);
  const free = (q: Flat, pad: number) => {
    const l = b.loft; if (l && overlap(q, { x0: l.ox - l.hx, x1: l.ox + l.hx, z0: l.oz - l.hz, z1: l.oz + l.hz }, pad)) return false;
    const s = ctx.keep; if (s?.building === b.id) { const x = h.f.lx(s.x, s.z), z = h.f.lz(s.x, s.z); if (overlap(q, { x0: x - 0.7, x1: x + 0.7, z0: z - 0.7, z1: z + 0.7 })) return false; }
    return true;
  };
  let flight = false, hole: Flat | null = null, holeU: [number, number] = [0, 0], foot: [number, number] | null = null;
  if (b.stair && b.storeys === 1) {
    if (cv1 - cv0 > run + 1.3 && cu1 - cu0 > 3.6) {
      for (const s of [pref, -pref]) {
        const wall = s > 0 ? cu1 : cu0, mid = wall - s * (FLIGHT / 2);
        if (!free(t.rect(Math.min(wall, wall + s), Math.max(wall, wall + s), cv1 - run, cv1 + 1), 0)) continue;
        const [x0, z0] = t.pt(mid, cv1 - run), [x1, z1] = t.pt(mid, cv1);
        h.ramps.push({ x0, z0, y0: 0, x1, z1, y1: rise, w: FLIGHT, steps: Math.round(rise / 0.25) });
        (s > 0 ? shutR : shutL).push([cv1 - run - 0.1, cv1]); shutB.push(s > 0 ? [cu1 - FLIGHT, cu1] : [cu0, cu0 + FLIGHT]);
        flight = true; b.stair = { ox: x1, oz: z1 };
        break;
      }
    } else if (deep >= 1.02 && deep < 6 && u1 - u0 > run + 1.05) {
      for (const s of [pref, -pref]) {
        const end = s > 0 ? u1 : u0, start = end - s * run, open = end - s * run * 0.88;
        const q = t.rect(Math.min(open, end), Math.max(open, end), back1 - FLIGHT, back1);
        if (!free(q, 0.35)) continue;
        // One must be able to get to its foot.
        const z0 = Math.min(start, start - s * 0.95), z1 = Math.max(start, start - s * 0.95);
        const meets = (p: number, z: number) => Math.min(z, cu1) - Math.max(p, cu0) >= 1.12, restU: [number, number] = s > 0 ? [u0, z0 - 0.05 - ti] : [z1 + 0.05 + ti, u1];
        const reach = meets(z0, z1), wide = deep >= FLIGHT + 0.8 && meets(Math.min(end, z0, z1), Math.max(end, z0, z1)), rest = restU[1] - restU[0] > 1.3 && meets(restU[0], restU[1]);
        if (!reach && !wide && !rest) continue;
        foot = [z0, z1]; hole = q; holeU = [Math.min(start, end), Math.max(start, end)];
        const [x0, zz0] = t.pt(start, back1 - FLIGHT / 2), [x1, zz1] = t.pt(end, back1 - FLIGHT / 2);
        h.ramps.push({ x0, z0: zz0, y0: 0, x1, z1: zz1, y1: rise, w: FLIGHT, steps: Math.round(rise / 0.25) });
        if (deep < FLIGHT + 0.8) shutB.push([holeU[0], holeU[1]]);
        flight = true; b.stair = { ox: x1, oz: zz1 };
        break;
      }
    }
  }
  if (!flight) delete b.stair;

  // The back: reception room and the household's chapel, or a row of rooms.
  const back: Cell[] = [], W = u1 - u0;
  if (deep >= 0.9) {
    const two = deep > 6.4 && !hole, v1 = two ? back0 + (deep - ti) / 2 : back1;
    if (hole && foot) {
      const s = holeU[1] >= u1 - 0.01 ? 1 : -1, cut = s > 0 ? foot[0] - 0.05 : foot[1] + 0.05, rest = s > 0 ? cut - ti - u0 : u1 - cut - ti;
      const stair: Cell = s > 0 ? { u0: rest > 1.3 ? cut : u0, u1, v0: back0, v1, kind: 'reception' } : { u0, u1: rest > 1.3 ? cut : u1, v0: back0, v1, kind: 'reception' };
      if (rest > 1.3) { const o: Cell = s > 0 ? { u0, u1: cut - ti, v0: back0, v1, kind: 'chapel' } : { u0: cut + ti, u1, v0: back0, v1, kind: 'chapel' }; back.push(...(s > 0 ? [o, stair] : [stair, o])); } else back.push(stair);
    } else if (W < 6.4 || b.kind === 'chapel') back.push({ u0, u1, v0: back0, v1, kind: b.kind === 'chapel' ? 'chapel' : 'reception' });
    else if (W < 12) { const w = Math.max(2.1, Math.min(3.1, W * 0.3)); if (r.chance(0.5)) back.push({ u0, u1: u0 + w, v0: back0, v1, kind: 'chapel' }, { u0: u0 + w + ti, u1, v0: back0, v1, kind: 'reception' }); else back.push({ u0, u1: u1 - w - ti, v0: back0, v1, kind: 'reception' }, { u0: u1 - w, u1, v0: back0, v1, kind: 'chapel' }); }
    else split(u0, u1, want).forEach(([a, e], i, l) => back.push({ u0: a, u1: e, v0: back0, v1, kind: i === l.length >> 1 ? 'reception' : i === 0 ? 'chapel' : 'store' }));
    const doors = connect(h, t, back, 'u', [cu0, cu1], [cv1, back0], shutB, r);
    if (two) for (const q of [...back]) {
      const p = Math.max(q.u0 + 0.6, Math.min(q.u1 - 0.6, (doors.get(q) ?? (q.u0 + q.u1) / 2) + (r.chance(0.5) ? 0.9 : -0.9)));
      cells.push({ u0: q.u0, u1: q.u1, v0: v1 + ti, v1: back1, kind: 'store', done: true });
      h.rooms.push({ ...t.rect(p - 0.46, p + 0.46, v1, v1 + ti), lo: 0, hi: Math.min(1.98, hi), kind: 'pass' });
    }
  }
  cells.push(...back);

  // The wings.
  let kitchen = false;
  for (const s of [-1, 1]) {
    const w0 = s < 0 ? u0 : cu1 + tc, w1 = s < 0 ? cu0 - tc : u1;
    if (w1 - w0 < 0.9) continue;
    const L = cv1 - cv0, n = Math.max(1, Math.round(L / 4)), w = (L - ti * (n - 1)) / n, wing: Cell[] = [], two = w1 - w0 > 6.4, mid = (w0 + w1) / 2;
    for (let i = 0; i < n; i++) { wing.push({ u0: two && s < 0 ? mid + ti / 2 : w0, u1: two && s > 0 ? mid - ti / 2 : w1, v0: cv0 + i * (w + ti), v1: cv0 + i * (w + ti) + w, kind: kitchen ? 'room' : 'kitchen' }); kitchen = true; }
    connect(h, t, wing, 'v', [cv0, cv1], s < 0 ? [cu0 - tc, cu0] : [cu1, cu1 + tc], s < 0 ? shutL : shutR, r);
    if (two) for (const q of [...wing]) {
      const p = Math.max(q.v0 + 0.55, Math.min(q.v1 - 0.55, q.v0 + 0.6));
      cells.push({ ...q, u0: s < 0 ? w0 : mid + ti / 2, u1: s < 0 ? mid - ti / 2 : w1, kind: 'store' });
      h.rooms.push({ ...t.rect(mid - ti / 2, mid + ti / 2, p - 0.46, p + 0.46), lo: 0, hi: Math.min(1.98, hi), kind: 'pass' });
    }
    cells.push(...wing);
  }

  for (const q of cells) if (q.done) {
    if (hole && q.kind !== 'chapel' && overlap(t.rect(q.u0, q.u1, q.v0, q.v1), hole, -0.05)) {
      // The roof is open over the upper part of the flight: cut the room round it.
      const o0 = Math.min(...[t.uv(hole.x0, hole.z0)[0], t.uv(hole.x1, hole.z1)[0]]), o1 = Math.max(...[t.uv(hole.x0, hole.z0)[0], t.uv(hole.x1, hole.z1)[0]]), v = back1 - FLIGHT;
      const put = (a: number, e: number, p: number, z: number, top: number) => { if (e - a > 0.02 && z - p > 0.02) h.rooms.push({ ...t.rect(a, e, p, z), lo: 0, hi: top, kind: q.kind }); };
      put(q.u0, q.u1, q.v0, v, hi); put(q.u0, o0, v, back1, hi); put(o1, q.u1, v, back1, hi); put(Math.max(q.u0, o0), Math.min(q.u1, o1), v, back1, Infinity);
    } else h.rooms.push({ ...t.rect(q.u0, q.u1, q.v0, q.v1), lo: 0, hi, kind: q.kind });
  }
  if (shop) hatch(h, t, lobby, r);
  furnish(h, t, cells.filter((q) => q.done), r, hole);
  court(h, r);
}

/** A house with no court: rooms one behind another. */
function inFile(h: House, t: Turn, r: Rng) {
  const { b } = h, d = h.doors[0]!, hi = ceilingOf(h), U = t.U, V = t.V;
  const outer = (side: Side) => (b.kind === 'hut' ? 0.42 : exposed(h.segs[side]) ? 0.62 : 0.34);
  const tF = outer(t.side), u0 = -U + outer(t.left), u1 = U - outer(t.right), v0 = tF, v1 = V - outer(t.back), ti = 0.34;
  entry(h, t, tF);
  const shop = b.kind === 'shop', cells: Cell[] = [], names: RoomKind[] = shop ? ['shop', 'store', 'kitchen', 'store'] : b.kind === 'chapel' ? ['lobby', 'chapel'] : ['lobby', 'kitchen', 'reception', 'chapel', 'store'];
  const deepWise = v1 - v0 >= (u1 - u0) * 0.9, L = deepWise ? v1 - v0 : u1 - u0, n = b.kind === 'hut' ? 1 : b.kind === 'chapel' ? 2 : Math.max(1, Math.min(5, Math.round(L / 3.4)));
  // The first room behind a deep step-down needs room for the steps.
  const w = (L - ti * (n - 1)) / n;
  for (let i = 0; i < n; i++) { const a = (deepWise ? v0 : u0) + i * (w + ti); cells.push(deepWise ? { u0, u1, v0: a, v1: a + w, kind: 'room' } : { u0: a, u1: a + w, v0, v1, kind: 'room' }); }
  let first = 0;
  if (!deepWise) {
    cells.forEach((c, i) => { if (d.mid > c.u0 - ti / 2 && d.mid < c.u1 + ti / 2) first = i; });
    // No partition may stand in the doorway.
    const c = cells[first]!;
    if (d.mid - d.w / 2 < c.u0 + 0.05) { if (first > 0) { const s = d.mid - d.w / 2 - 0.1 - c.u0; c.u0 += s; cells[first - 1]!.u1 += s; } else c.u0 = u0; }
    if (d.mid + d.w / 2 > c.u1 - 0.05 && first < n - 1) { const s = d.mid + d.w / 2 + 0.1 - c.u1; c.u1 += s; cells[first + 1]!.u0 += s; }
  }
  const order = [...cells.keys()].sort((p, q) => Math.abs(p - first) - Math.abs(q - first));
  order.forEach((i, j) => { cells[i]!.kind = b.kind === 'hut' ? 'reception' : names[Math.min(j, names.length - 1)]!; });
  let at = d.mid;
  for (let i = 0; i + 1 < n; i++) {
    const a = cells[i]!, c = cells[i + 1]!, lo = (deepWise ? u0 : v0) + 0.55, up = (deepWise ? u1 : v1) - 0.55;
    const p = deepWise ? (Math.abs(lo - at) > Math.abs(up - at) ? lo : up) : (i % 2 ? lo + (v1 - v0) * 0.25 : up);
    at = p;
    if (i === 0 && deepWise) h.offset = Math.abs(p - d.mid);
    h.rooms.push({ ...(deepWise ? t.rect(p - 0.46, p + 0.46, a.v1, c.v0) : t.rect(a.u1, c.u0, p - 0.46, p + 0.46)), lo: 0, hi: Math.min(1.98, hi), kind: 'pass' });
  }
  for (const q of cells) h.rooms.push({ ...t.rect(q.u0, q.u1, q.v0, q.v1), lo: 0, hi, kind: q.kind });
  if (shop) hatch(h, t, cells[first]!, r);
  furnish(h, t, cells, r, null);
  delete b.stair;
}

/** The shop's window on the street: a counter a metre up, with a shutter propped over it. */
function hatch(h: House, t: Turn, room: Cell, r: Rng) {
  const d = h.doors[0]!, a0 = room.u0 + 0.15, a1 = room.u1 - 0.15, sides: [number, number][] = [[a0, d.mid - d.w / 2 - 0.4], [d.mid + d.w / 2 + 0.4, a1]];
  const [a, e] = sides.sort((p, q) => q[1] - q[0] - (p[1] - p[0]))[0]!;
  if (e - a < 0.9) return;
  const w = Math.min(e - a, 2.2), m = (a + e) / 2, y0 = Math.max(0.9, d.sill + 0.95), y1 = Math.min(y0 + 1.25, h.H - SLAB - 0.05), out = h.segs[t.side].find((s) => !s.nb && s.a <= m - w / 2 && s.b >= m + w / 2);
  if (!out || y1 - y0 < 0.6) return;
  const q = t.rect(m - w / 2, m + w / 2, 0, room.v0);
  h.rooms.push({ ...q, lo: y0, hi: y1, kind: 'door' });
  h.hatch = { side: t.side, a: m - w / 2, b: m + w / 2, y0, y1 };
  const c = t.rect(m - w / 2 - 0.08, m + w / 2 + 0.08, -0.32, 0.12);
  h.fixes.push({ mat: 'wood', ...c, y0: y0 - 0.02, y1: y0 + 0.05, tone: WOOD, skip: '' });
  void r;
}

const at = (t: Turn, u0: number, u1: number, v0: number, v1: number) => t.rect(u0, u1, v0, v1);

/** What is built in: ranges, ovens, altars, benches, vats. */
function furnish(h: House, t: Turn, cells: Cell[], r: Rng, hole: Flat | null) {
  const { b } = h, passes = h.rooms.filter((q) => q.kind === 'pass' || q.kind === 'door');
  const brick: Rgb = [0.82, 0.78, 0.74], mud: Rgb = [0.66, 0.62, 0.58];
  const clear = (q: Flat, pad = 0.68) => !passes.some((p) => overlap(q, p, pad)) && !(hole && overlap(q, hole, 0.2)) && !h.ramps.some((p) => overlap(q, { x0: Math.min(p.x0, p.x1) - p.w / 2, x1: Math.max(p.x0, p.x1) + p.w / 2, z0: Math.min(p.z0, p.z1) - p.w / 2, z1: Math.max(p.z0, p.z1) + p.w / 2 }, 0.1));
  const spot = (kind: Anchor['kind'], what: string, u: number, v: number) => { const [x, z] = t.pt(u, v); h.spots.push({ kind, what, x, z, rot: 0 }); };
  /** Against one of the room's walls, wherever there is a clear stretch of it. */
  const against = (c: Cell, len: number, deep: number, order: readonly number[]): { q: Flat; u: number; v: number; wall: number } | null => {
    for (const w of order) {
      const alongU = w < 2, a = alongU ? c.u0 : c.v0, e = alongU ? c.u1 : c.v1, L = Math.min(len, e - a);
      if ((alongU ? c.v1 - c.v0 : c.u1 - c.u0) < deep + 0.75 || L < len * 0.6) continue;
      for (const p of [(a + e) / 2, a + L / 2, e - L / 2]) {
        const q = w === 0 ? at(t, p - L / 2, p + L / 2, c.v1 - deep, c.v1) : w === 1 ? at(t, p - L / 2, p + L / 2, c.v0, c.v0 + deep) : w === 2 ? at(t, c.u0, c.u0 + deep, p - L / 2, p + L / 2) : at(t, c.u1 - deep, c.u1, p - L / 2, p + L / 2);
        if (clear(q)) return { q, u: w === 2 ? c.u0 + deep / 2 : w === 3 ? c.u1 - deep / 2 : p, v: w === 0 ? c.v1 - deep / 2 : w === 1 ? c.v0 + deep / 2 : p, wall: w };
      }
    }
    return null;
  };
  const dome = (u: number, v: number, R: number, hh: number) => {
    const [x, z] = t.pt(u, v);
    h.turned.push({ mat: 'plaster', x, z, seg: 12, tone: [0.7, 0.56, 0.46], solid: [R * 0.85, hh], rings: [[R, 0], [R * 0.98, hh * 0.3], [R * 0.82, hh * 0.62], [R * 0.5, hh * 0.9], [R * 0.26, hh], [R * 0.2, hh * 0.93], [0.01, hh * 0.6]] });
  };
  let bed = 0;
  for (const c of cells) {
    const wu = c.u1 - c.u0, wv = c.v1 - c.v0;
    if (c.kind === 'kitchen' || (b.kind === 'bakery' && c.kind !== 'lobby')) {
      if (b.kind === 'bakery' && Math.min(wu, wv) > 1.9) { const o = against(c, 1.7, 1.7, [0, 2, 3, 1]); if (o) { dome(o.u, o.v, 0.85, 1.35); const [x, z] = t.pt(o.u, o.v); h.lamps.push([x, 1.0, z]); h.smokes.push([x, h.H + 0.2, z]); spot('work', 'bake', (c.u0 + c.u1) / 2, (c.v0 + c.v1) / 2); continue; } }
      const o = against(c, 1.5, 0.5, [0, 2, 3, 1]);
      if (o) {
        h.fixes.push({ mat: 'bakedbrick', ...o.q, y0: 0, y1: 0.5, solid: true, tone: brick });
        const s = 0.09, q = o.q; h.fixes.push({ mat: 'shadow_door', x0: q.x0 + s, x1: q.x1 - s, z0: q.z0 + s, z1: q.z1 - s, y0: 0.5, y1: 0.506, skip: 'bxXzZ' });
        spot('work', 'cook', (c.u0 + c.u1) / 2, (c.v0 + c.v1) / 2);
      }
      const e = against(c, 0.7, 0.66, [3, 2, 1, 0]);
      if (e && !(o && overlap(e.q, o.q, 0.1))) dome(e.u, e.v, 0.31, 0.62);
    } else if (c.kind === 'chapel') {
      const o = against(c, b.kind === 'chapel' ? 1.5 : 1, b.kind === 'chapel' ? 0.75 : 0.6, [0, 2, 3]);
      if (o) {
        h.fixes.push({ mat: 'bakedbrick', ...o.q, y0: 0, y1: b.kind === 'chapel' ? 0.6 : 0.35, solid: true, tone: [0.95, 0.9, 0.86] });
        const inward = o.wall === 0 ? [0, -0.45] : o.wall === 2 ? [0.45, 0] : [-0.45, 0];
        // The niche for incense, or for the god, in the wall over the altar.
        const nu = o.wall === 0 ? [o.u - 0.22, o.u + 0.22, c.v1 - 0.012, c.v1] : o.wall === 2 ? [c.u0, c.u0 + 0.012, o.v - 0.22, o.v + 0.22] : [c.u1 - 0.012, c.u1, o.v - 0.22, o.v + 0.22];
        h.fixes.push({ mat: 'shadow_door', ...at(t, nu[0]!, nu[1]!, nu[2]!, nu[3]!), y0: 0.95, y1: b.kind === 'chapel' ? 2.1 : 1.6 });
        if (b.kind === 'chapel') {
          const [sx, sz] = t.pt(o.u, o.v);
          h.turned.push({ mat: 'pottery', x: sx, z: sz, seg: 10, tone: [0.86, 0.8, 0.72], rings: [[0.17, 0.6], [0.16, 0.85], [0.12, 1.05], [0.17, 1.22], [0.07, 1.36], [0.1, 1.46], [0.085, 1.58], [0.12, 1.62], [0.01, 1.72]] });
        }
        const [lx, lz] = t.pt(o.u + inward[0]! * 1.1, o.v + inward[1]! * 1.1);
        if (b.kind === 'chapel' || b.place || r.chance(0.25)) h.lamps.push([lx, 1.1, lz]);
        spot('shrine', 'altar', o.u + inward[0]! * 2, o.v + inward[1]! * 2);
        const p = against(c, 0.6, 0.6, [2, 3, 1]);
        if (p && !overlap(p.q, o.q, 0.3)) h.fixes.push({ mat: 'bakedbrick', ...p.q, y0: 0, y1: 1, solid: true, tone: brick });
      }
    } else if (c.kind === 'reception' || c.kind === 'shop' || (c.kind === 'room' && b.kind === 'tavern')) {
      if (c.kind === 'shop' || b.kind === 'tavern') {
        const o = against(c, 2.2, 0.55, [2, 3, 0]);
        if (o) { h.fixes.push({ mat: 'plaster', ...o.q, y0: 0, y1: 0.95, solid: true, tone: [0.8, 0.77, 0.72] }); spot('work', 'counter', (c.u0 + c.u1) / 2, (c.v0 + c.v1) / 2); }
        if (b.kind === 'tavern') for (let i = 0; i < 4; i++) vat(h, t, c, r, clear);
      } else {
        const o = against(c, Math.min(4, Math.max(wu, wv) - 0.4), 0.5, wu > wv ? [0, 2, 3] : [2, 3, 0]);
        if (o) h.fixes.push({ mat: 'plaster', ...o.q, y0: 0, y1: 0.34, solid: true, tone: [0.75, 0.7, 0.64] });
        if (bed++ < 3) spot('bed', 'mat', (c.u0 + c.u1) / 2, (c.v0 + c.v1) / 2);
      }
      if (b.place || b.kind === 'tavern' || b.kind === 'shop') { const [x, z] = t.pt((c.u0 + c.u1) / 2, (c.v0 + c.v1) / 2); h.lamps.push([x, 1.7, z]); }
    } else if (c.kind === 'store' || c.kind === 'room') {
      if (b.kind === 'barracks') { const o = against(c, 3, 0.6, [0, 1, 2, 3]); if (o) h.fixes.push({ mat: 'plaster', ...o.q, y0: 0, y1: 0.42, solid: true, tone: mud }); spot('bed', 'mat', (c.u0 + c.u1) / 2, (c.v0 + c.v1) / 2); }
      else if (r.chance(b.kind === 'storehouse' ? 0.9 : 0.55)) { const o = against(c, b.kind === 'storehouse' ? 2.6 : 1.3, 0.8, [2, 3, 0, 1]); if (o) { h.fixes.push({ mat: 'plaster', ...o.q, y0: 0, y1: 0.75, solid: true, tone: mud }); const q = o.q; h.fixes.push({ mat: 'shadow_door', x0: q.x0 + 0.1, x1: q.x1 - 0.1, z0: q.z0 + 0.1, z1: q.z1 - 0.1, y0: 0.75, y1: 0.757, skip: 'bxXzZ' }); } spot('work', 'store', (c.u0 + c.u1) / 2, (c.v0 + c.v1) / 2); }
    } else if (c.kind === 'lobby' && !h.ramps.length) {
      const [x, z] = t.pt(c.u0 + 0.4, c.v1 - 0.35);
      h.fixes.push({ mat: 'shadow_door', x0: x - 0.16, x1: x + 0.16, z0: z - 0.16, z1: z + 0.16, y0: 0, y1: 0.035, skip: 'bxXzZ' });
    }
  }
}

function vat(h: House, t: Turn, c: Cell, r: Rng, clear: (q: Flat, pad?: number) => boolean) {
  for (let i = 0; i < 10; i++) {
    const u = r.chance(0.5) ? c.u0 + 0.45 : c.u1 - 0.45, v = r.range(c.v0 + 0.45, c.v1 - 0.45), [x, z] = t.pt(u, v), q = { x0: x - 0.42, x1: x + 0.42, z0: z - 0.42, z1: z + 0.42 };
    if (!clear(q, 0.6) || h.fixes.some((k) => k.solid && overlap(k, q)) || h.turned.some((k) => Math.hypot(k.x - x, k.z - z) < 0.9)) continue;
    h.turned.push(bigJar(x, z)); return;
  }
}
/** A beer vat, chest high, sunk a little in the floor. */
const bigJar = (x: number, z: number): Turned => ({ mat: 'pottery', x, z, seg: 14, tone: POT, solid: [0.38, 1.12], rings: [[0.26, 0], [0.38, 0.3], [0.42, 0.62], [0.36, 0.92], [0.24, 1.05], [0.29, 1.12], [0.22, 1.1], [0.2, 0.9], [0.01, 0.86]] });

/** What the court of a public place holds. The corners belong to the plan's own anchors (oven, loom, jars). */
function court(h: House, r: Rng) {
  const c = h.court!, { b } = h, X = c.x1 - c.x0, Z = c.z1 - c.z0;
  const passes = h.rooms.filter((q) => q.kind === 'pass'), ramp = h.ramps.map((p) => ({ x0: Math.min(p.x0, p.x1) - p.w / 2, x1: Math.max(p.x0, p.x1) + p.w / 2, z0: Math.min(p.z0, p.z1) - p.w / 2, z1: Math.max(p.z0, p.z1) + p.w / 2 }));
  const clear = (q: Flat, pad = 0.3) => !passes.some((p) => overlap(q, p, pad)) && !ramp.some((p) => overlap(q, p, 0.7));
  const bench = (hh: number) => {
    for (const [q, along] of [[{ x0: c.x0, x1: c.x0 + 0.42, z0: c.z0 + 1.1, z1: c.z1 - 1.1 }, 'z'], [{ x0: c.x1 - 0.42, x1: c.x1, z0: c.z0 + 1.1, z1: c.z1 - 1.1 }, 'z'], [{ x0: c.x0 + 1.1, x1: c.x1 - 1.1, z0: c.z1 - 0.42, z1: c.z1 }, 'x'], [{ x0: c.x0 + 1.1, x1: c.x1 - 1.1, z0: c.z0, z1: c.z0 + 0.42 }, 'x']] as const) {
      // Break the bench where a door opens behind it.
      let a = along === 'x' ? q.x0 : q.z0; const e = along === 'x' ? q.x1 : q.z1;
      for (let p = a + 0.3; p <= e + 1e-6; p += 0.3) {
        const cell = along === 'x' ? { ...q, x0: p - 0.3, x1: p } : { ...q, z0: p - 0.3, z1: p }, ok = clear(cell, 0.15);
        if (ok && p + 0.3 <= e + 1e-6) continue;
        const end = ok ? p : p - 0.3;
        if (end - a > 0.75) { h.fixes.push({ mat: 'bakedbrick', ...(along === 'x' ? { ...q, x0: a, x1: end } : { ...q, z0: a, z1: end }), y0: 0, y1: hh, solid: true, tone: [0.88, 0.84, 0.8] }); h.spots.push({ kind: 'seat', what: 'bench', x: along === 'x' ? (a + end) / 2 : (q.x0 + q.x1) / 2, z: along === 'x' ? (q.z0 + q.z1) / 2 : (a + end) / 2, rot: 0 }); }
        a = p;
      }
    }
  };
  if (b.kind === 'tavern' || b.kind === 'school' || (b.kind === 'barracks')) bench(0.42);
  const mx = (c.x0 + c.x1) / 2, mz = (c.z0 + c.z1) / 2;
  if (b.kind === 'school' && Math.min(X, Z) > 3) for (const o of [-0.55, 0.55]) h.fixes.push({ mat: 'bakedbrick', x0: mx - 0.9, x1: mx + 0.9, z0: mz + o - 0.16, z1: mz + o + 0.16, y0: 0, y1: 0.36, solid: true, tone: [0.88, 0.84, 0.8] });
  if (b.kind === 'chapel' && Math.min(X, Z) > 2.4) { h.fixes.push({ mat: 'bakedbrick', x0: mx - 0.45, x1: mx + 0.45, z0: mz - 0.3, z1: mz + 0.3, y0: 0, y1: 0.75, solid: true, tone: [0.95, 0.9, 0.86] }); h.lamps.push([mx, 1.0, mz]); }
  if (b.kind === 'tavern' && Math.min(X, Z) > 3.4) for (const o of [-0.5, 0.5]) h.turned.push(bigJar(mx + o, mz));
  if (b.kind === 'workshop' || b.kind === 'bakery') {
    const q = [[c.x0 + 0.8, mz], [c.x1 - 0.8, mz], [mx, c.z0 + 0.8], [mx, c.z1 - 0.8]] as const;
    let n = b.place === 'place.coppersmith' ? 2 : 1;
    for (const [x, z] of q) if (n > 0 && Math.min(X, Z) > 2.8 && clear({ x0: x - 0.6, x1: x + 0.6, z0: z - 0.6, z1: z + 0.6 }, 0.35)) {
      n--;
      h.turned.push({ mat: 'plaster', x, z, seg: 11, tone: [0.62, 0.42, 0.32], solid: [0.5, 1.15], rings: [[0.6, 0], [0.55, 0.5], [0.42, 0.95], [0.32, 1.2], [0.24, 1.2], [0.2, 0.9], [0.01, 0.7]] });
      h.lamps.push([x, 1.35, z]); h.smokes.push([x, 1.3, z]);
    }
  }
  void r;
}

/** The room on the roof (rugbum): walls, a doorway, its own flat roof. */
function loft(h: House, ctx: Ctx) {
  const l = h.b.loft; void ctx;
  if (!l || h.b.kind === 'ruin' || h.b.kind === 'reed_hut') return;
  const q = { x0: l.ox - l.hx, x1: l.ox + l.hx, z0: l.oz - l.hz, z1: l.oz + l.hz }, w = 0.26, c = h.court ?? { x0: 0, x1: 0, z0: 0, z1: 0 };
  // The door looks to the wider part of the roof, never over the court's edge.
  const room = ([[-1, 0, 3], [1, 0, 1], [0, -1, 0], [0, 1, 2]] as const).map(([dx, dz, side]) => {
    let d = 0; for (; d < 5; d += 0.25) { const x = l.ox + dx * (l.hx + 0.3 + d), z = l.oz + dz * (l.hz + 0.3 + d); if (Math.abs(x) > h.b.hx - 0.3 || Math.abs(z) > h.b.hz - 0.3 || (x > c.x0 && x < c.x1 && z > c.z0 && z < c.z1)) break; }
    return { side: side as Side, d };
  }).sort((p, s) => s.d - p.d)[0]!;
  const side = room.side, mid = side % 2 ? l.oz : l.ox, D = 0.92, top = h.H + l.height, hi = h.H + 1.86;
  const pass = side === 0 ? { x0: mid - D / 2, x1: mid + D / 2, z0: q.z0, z1: q.z0 + w } : side === 2 ? { x0: mid - D / 2, x1: mid + D / 2, z0: q.z1 - w, z1: q.z1 } : side === 1 ? { x0: q.x1 - w, x1: q.x1, z0: mid - D / 2, z1: mid + D / 2 } : { x0: q.x0, x1: q.x0 + w, z0: mid - D / 2, z1: mid + D / 2 };
  h.loft = { block: { ...q, bottom: h.H, top, slab: 0.2 }, door: { side, mid }, voids: [{ x0: q.x0 + w, x1: q.x1 - w, z0: q.z0 + w, z1: q.z1 - w, lo: h.H, hi: top - 0.2, kind: 'room' }, { ...pass, lo: h.H, hi, kind: 'pass' }] };
}

/** Ways up: the street's ladders and stairs, and the court's own. */
function climbs(h: House, r: Rng, ctx: Ctx) {
  const { b, f } = h;
  if (b.kind === 'reed_hut') return;
  for (const a of ctx.ladders(b.id)) {
    const x = f.lx(a.x, a.z), z = f.lz(a.x, a.z), out = [-z - b.hz, x - b.hx, z - b.hz, -x - b.hx], side = out.indexOf(Math.max(...out)) as Side, half = side % 2 ? b.hz : b.hx;
    let mid = Math.max(-half + 0.45, Math.min(half - 0.45, side % 2 ? z : x));
    const nx = [0, 1, 0, -1][side]!, nz = [-1, 0, 1, 0][side]!, P = (u: number, o: number): [number, number] => (side % 2 ? [nx * (b.hx + o), u] : [u, nz * (b.hz + o)]);
    const G = (u: number, o: number) => { const [px, pz] = P(u, o); return ctx.ground(f.wx(px, pz), f.wz(px, pz)) - b.baseY; };
    const wide = (u: number, o: number) => { const [px, pz] = P(u, o); return ctx.open(f.wx(px, pz), f.wz(px, pz)); };
    const isOpen = (u0: number, u1: number) => h.segs[side].some((s) => !s.nb && s.a <= u0 && s.b >= u1) && !h.doors.some((d) => d.side === side && u0 < d.mid + d.w / 2 + 0.25 && u1 > d.mid - d.w / 2 - 0.25) && !(h.hatch && h.hatch.side === side && u0 < h.hatch.b + 0.3 && u1 > h.hatch.a - 0.3);
    let what = a.what ?? 'ladder';
    if (b.kind === 'ruin') continue;
    if (what === 'stair') {
      const rise = h.H - G(mid, 0.4), run = Math.max(3.2, rise * 0.95), D = 0.8;
      const s = [1, -1].find((q) => isOpen(Math.min(mid, mid + q * (run + 0.1)), Math.max(mid, mid + q * (run + 0.1))) && [0, 0.5, 1].every((k) => wide(mid + q * run * k, D + 1.5)));
      if (s && rise < 4.6) {
        const g = G(mid, 0.4), [x0, z0] = P(mid, D / 2), [x1, z1] = P(mid + s * run, D / 2);
        h.ramps.push({ x0, z0, y0: g, x1, z1, y1: h.H, w: D, steps: Math.round((h.H - g) / 0.24) });
        h.gaps.push({ side, a: mid + s * run - (s > 0 ? 1.3 : 0), b: mid + s * run + (s > 0 ? 0 : 1.3) });
        continue;
      }
      what = 'ladder';
    }
    if (what === 'stack' || what === 'annex') {
      const two = what === 'stack', D = two ? 0.72 : 0.95, L = two ? 2.1 : 2.2, s = [1, -1].find((q) => isOpen(Math.min(mid - q * 0.4, mid + q * L), Math.max(mid - q * 0.4, mid + q * L)) && [0, 1].every((k) => wide(mid + q * L * k, D + 1.55)));
      if (s) {
        const box = (u0: number, u1: number, top: number, mat: MaterialName, tone: Rgb) => { const g = Math.min(G(u0, 0.4), G(u1, 0.4)), top0 = Math.max(G(u0, 0.4), G(u1, 0.4)); h.fixes.push({ mat, ...band(b, side, Math.min(u0, u1), Math.max(u0, u1), D), y0: g - 0.4, y1: Math.min(top0 + top, h.H - 0.9), solid: true, tone, part: 'stack' }); };
        if (two) { box(mid - s * 0.4, mid + s * 0.75, 0.98, 'mudbrick', [0.95, 0.9, 0.84]); box(mid + s * 0.75, mid + s * L, 1.95, 'mudbrick', [0.9, 0.86, 0.8]); } else box(mid - s * 0.4, mid + s * L, 1.75, 'plaster', h.tone);
        continue;
      }
      what = 'ladder';
    }
    if (!isOpen(mid - 0.35, mid + 0.35)) {
      const q = [0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3, -3].map((o) => mid + o).find((u) => isOpen(u - 0.35, u + 0.35));
      if (q === undefined) continue;
      mid = q;
    }
    h.ladders.push({ side, at: (side === 0 || side === 3 ? -1 : 1) * (side % 2 ? b.hx : b.hz), mid, y0: G(mid, 0.2) - 0.1, y1: h.H + 0.95, kind: what === 'palm' ? 'trunk' : 'ladder' });
    h.gaps.push({ side, a: mid - 0.6, b: mid + 0.6 });
  }
  // Out of the court again. Two storeys cannot be climbed by hand.
  const c = h.court;
  if (c && b.kind !== 'ruin' && (b.storeys === 2 || (r.chance(0.72) && !h.ramps.some((p) => p.y1 > 2 || p.y0 > 2)))) {
    let best: Ladder | null = null, bs = -Infinity;
    const cut = h.rooms.filter((q) => q.kind === 'pass' || q.kind === 'niche');
    for (let s = 0 as Side; s < 4; s++) {
      const [a, e] = s % 2 ? [c.z0, c.z1] : [c.x0, c.x1], at = s === 0 ? c.z0 : s === 2 ? c.z1 : s === 1 ? c.x1 : c.x0;
      for (let u = a + 0.36; u <= e - 0.36 + 1e-6; u += 0.12) {
        const near = (d: number): Flat => (s === 0 ? { x0: u - 0.33, x1: u + 0.33, z0: c.z0 - d, z1: c.z0 } : s === 2 ? { x0: u - 0.33, x1: u + 0.33, z0: c.z1, z1: c.z1 + d } : s === 1 ? { x0: c.x1, x1: c.x1 + d, z0: u - 0.33, z1: u + 0.33 } : { x0: c.x0 - d, x1: c.x0, z0: u - 0.33, z1: u + 0.33 });
        if (cut.some((q) => overlap(near(0.3), q))) continue;
        if (h.loft && overlap(near(1.5), h.loft.block)) continue;
        if (h.fixes.some((q) => q.solid && overlap({ x0: near(0.1).x0 - 0.4, x1: near(0.1).x1 + 0.4, z0: near(0.1).z0 - 0.4, z1: near(0.1).z1 + 0.4 }, q))) continue;
        const corner = Math.min(u - a, e - u), v = Math.min(corner, 1.3) + r() * 0.2;
        if (v > bs) { bs = v; best = { side: ((s + 2) % 4) as Side, at, mid: u, y0: 0, y1: h.H + 0.95, kind: 'ladder' }; }
      }
    }
    if (best) h.ladders.push(best);
  }
}
function parapets(h: House, r: Rng) {
  const { b } = h, thick = 0.27;
  const L = h.loft?.block;
  for (let s = 0 as Side; s < 4; s++) {
    const up = r.range(0.42, 0.78), none = r.chance(b.kind === 'hut' ? 0.7 : 0.13), edge = s === 0 ? -b.hz : s === 2 ? b.hz : s === 1 ? b.hx : -b.hx;
    for (const g of h.segs[s]) {
      let y0 = h.H, y1 = h.H + up;
      if (g.nb && !g.nb.ruined && g.nb.kind !== 'ruin') {
        // One wall between two roofs, built by one of them, or none.
        if (g.nb.id < b.id || hash32(b.id, g.nb.id) % 100 > 42 || g.top > h.H + 0.25) continue;
        y1 = Math.max(h.H, g.top) + r.range(0.4, 0.6);
      } else if (none) continue;
      let cuts: [number, number][] = [[g.a, g.b]];
      const take = (a: number, e: number) => { cuts = cuts.flatMap(([p, q]): [number, number][] => (e <= p || a >= q ? [[p, q]] : [[p, Math.max(p, a)], [Math.min(q, e), q]])); };
      for (const q of h.gaps) if (q.side === s) take(q.a, q.b);
      if (L && Math.abs((s === 0 ? L.z0 : s === 2 ? L.z1 : s === 1 ? L.x1 : L.x0) - edge) < 0.4) take(s % 2 ? L.z0 : L.x0, s % 2 ? L.z1 : L.x1);
      for (const [a, e] of cuts) if (e - a > 0.3) h.parapets.push({ side: s, a, b: e, y0, y1, thick });
    }
  }
}
