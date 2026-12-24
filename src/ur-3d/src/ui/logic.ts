/** The screen's arithmetic and wording: pure, no DOM, tested in tests/ui.test.ts. */
import type { Lead, CrimeEvent, CrimeKind, Marker, Vec2 } from '../core/api';

const TAU = Math.PI * 2;

// ───────────── bearings ─────────────

/** Wrap to (-pi, pi]. */
export function wrapPi(a: number): number {
  a = ((a % TAU) + TAU) % TAU;
  return a > Math.PI ? a - TAU : a;
}
/** Compass heading (clockwise from north, [0, 2pi)) of a yaw (counter-clockwise from north). */
export function headingOf(yaw: number): number { return ((-yaw % TAU) + TAU) % TAU; }
/** Compass bearing from one point to another. North is -Z, east is +X. */
export function bearingTo(from: Vec2, to: Vec2): number {
  return (Math.atan2(to.x - from.x, -(to.z - from.z)) + TAU) % TAU;
}
/** Where a point lies relative to the view: 0 ahead, positive to the right. */
export function relBearing(yaw: number, from: Vec2, to: Vec2): number {
  return wrapPi(bearingTo(from, to) - headingOf(yaw));
}

// ───────────── markers in the world ─────────────

export interface Placed { x: number; y: number; off: boolean; /** Arrow direction in screen radians (0 right, clockwise). */ angle: number }

/** Put a clip-space point on the screen, or on the margin with a direction if out of view. */
export function placeMarker(cx: number, cy: number, cw: number, w: number, h: number, margin: number, out: Placed = { x: 0, y: 0, off: false, angle: 0 }): Placed {
  const hw = w / 2, hh = h / 2;
  const k = 1 / Math.max(Math.abs(cw), 1e-6);
  // Offsets from the centre in pixels, y down. Behind the eye the sign of x and y still points the right way.
  let dx = cx * k * hw, dy = -cy * k * hh;
  const mx = hw - margin, my = hh - margin;
  out.off = cw <= 0 || Math.abs(dx) > mx || Math.abs(dy) > my;
  if (out.off) {
    if (Math.abs(dx) < 1e-6 && Math.abs(dy) < 1e-6) dy = 1;
    const s = Math.min(mx / Math.max(Math.abs(dx), 1e-9), my / Math.max(Math.abs(dy), 1e-9));
    dx *= s; dy *= s;
  }
  out.x = hw + dx; out.y = hh + dy; out.angle = Math.atan2(dy, dx);
  return out;
}

/** How far each kind of marker is worth showing over the world (the compass shows the rest). */
const RANGE: Record<Marker['kind'], number> = {
  objective: Infinity, job: Infinity, danger: 160, giver: 90, buyer: 80, donkey: 140, home: 140, place: 90,
  waypoint: Infinity, happening: 120, tavern: 40, game: 25, race: 60, view: 60,
};
/** Kinds that hold to the edge of the screen when out of view. */
export const CLAMPED: ReadonlySet<Marker['kind']> = new Set(['objective', 'job', 'danger']);

export function markerAlpha(kind: Marker['kind'], dist: number): number {
  const near = Math.min(1, Math.max(0, (dist - 1.8) / 1.6)); // gone when he stands at it
  const range = RANGE[kind];
  if (range === Infinity) return near * (dist < 60 ? 1 : Math.max(0.72, 1 - (dist - 60) / 1200));
  return near * Math.min(1, Math.max(0, (range - dist) / (range * 0.35)));
}

// ───────────── things to do ─────────────

export const leadAt = (l: Lead) => (typeof l.at === 'function' ? l.at() : l.at ?? null);
const FIRST: Record<Lead['kind'], number> = { happening: 0, giver: 1, today: 2, race: 3, game: 3, tavern: 3, view: 4, count: 5 };
/** Only the nearest of these is worth a line. */
const ONE = new Set<Lead['kind']>(['race', 'game', 'tavern', 'view']);
/** The list as he would tell it: what is going on, who has work, what day it is, then the places. */
export function orderLeads(all: readonly Lead[], me: { x: number; z: number }, going?: string): { lead: Lead; dist: number | null }[] {
  const had = new Set<string>(); let jobs = 0;
  return all.flatMap((lead) => { const p = leadAt(lead); return lead.at && !p ? [] : [{ lead, dist: p ? Math.hypot(p.x - me.x, p.z - me.z) : null }]; })
    .sort((a, b) => FIRST[a.lead.kind] - FIRST[b.lead.kind] || (a.dist ?? 0) - (b.dist ?? 0))
    .filter(({ lead: l }) => !ONE.has(l.kind) || (!had.has(l.kind) && !!had.add(l.kind)))
    .filter(({ lead: l }) => l.kind !== 'giver' || ++jobs <= 5 || l.id === going);
}

// ───────────── talk of the street ─────────────

/** Beyond this nobody's words can be read over his head. */
export const SPOKEN_RANGE = 14;
/** Of those speaking, the two nearest the player can see, with how clearly their words stand. */
export function pickSpoken<T extends { dist: number; onScreen: boolean; hidden: boolean }>(all: readonly T[], most = 2): (T & { alpha: number })[] {
  return all.filter((q) => q.onScreen && !q.hidden && q.dist < SPOKEN_RANGE).sort((a, b) => a.dist - b.dist).slice(0, most)
    .map((q) => ({ ...q, alpha: Math.min(1, (SPOKEN_RANGE - q.dist) / (SPOKEN_RANGE - 6)) }));
}

// ───────────── subtitles ─────────────

export interface SubLine { key: number; speaker: string; text: string; until: number }

export function readingSeconds(text: string): number { return Math.min(9, Math.max(1.8, 1.2 + text.length * 0.058)); }

export class SubtitleQueue {
  private lines: SubLine[] = [];
  private next = 1;
  constructor(readonly max = 3) {}
  push(speaker: string, text: string, seconds: number, now: number) {
    const same = this.lines.find((l) => l.speaker === speaker && l.text === text);
    if (same) { same.until = Math.max(same.until, now + seconds); return; }
    this.lines = [...this.lines, { key: this.next++, speaker, text, until: now + seconds }].slice(-this.max);
  }
  /** The lines to show now, oldest first. Returns the same array until something changes. */
  at(now: number): readonly SubLine[] {
    if (this.lines.some((l) => l.until <= now)) this.lines = this.lines.filter((l) => l.until > now);
    return this.lines;
  }
  clear() { this.lines = []; }
}

// ───────────── fog of war ─────────────

/** Which parts of the world the player has been near: one bit per square cell. */
export class FogGrid {
  static readonly CELL = 12.5;
  readonly n: number;
  readonly bits: Uint8Array;
  /** Grows whenever something new is seen, so the map knows to redraw. */
  version = 0;
  constructor(readonly extent: number) {
    this.n = Math.ceil((extent * 2) / FogGrid.CELL);
    this.bits = new Uint8Array(Math.ceil((this.n * this.n) / 8));
  }
  private cell(v: number) { return Math.floor((v + this.extent) / FogGrid.CELL); }
  get(ix: number, iz: number): boolean {
    if (ix < 0 || iz < 0 || ix >= this.n || iz >= this.n) return false;
    const i = iz * this.n + ix;
    return (this.bits[i >> 3]! & (1 << (i & 7))) !== 0;
  }
  seen(x: number, z: number) { return this.get(this.cell(x), this.cell(z)); }
  /** True if anything new came to light. */
  reveal(x: number, z: number, r: number): boolean {
    let fresh = false;
    const c = FogGrid.CELL, n = this.n;
    const x0 = Math.max(0, this.cell(x - r)), x1 = Math.min(n - 1, this.cell(x + r));
    const z0 = Math.max(0, this.cell(z - r)), z1 = Math.min(n - 1, this.cell(z + r));
    for (let iz = z0; iz <= z1; iz++) for (let ix = x0; ix <= x1; ix++) {
      const dx = (ix + 0.5) * c - this.extent - x, dz = (iz + 0.5) * c - this.extent - z;
      if (dx * dx + dz * dz > r * r) continue;
      const i = iz * n + ix, b = 1 << (i & 7);
      if (!(this.bits[i >> 3]! & b)) { this.bits[i >> 3]! |= b; fresh = true; }
    }
    if (fresh) this.version++;
    return fresh;
  }
  save(): { n: number; b: string } {
    let s = '';
    for (const b of this.bits) s += String.fromCharCode(b);
    return { n: this.n, b: btoa(s) };
  }
  load(d: { n: number; b: string } | null | undefined): boolean {
    if (!d || d.n !== this.n || typeof d.b !== 'string') return false;
    const s = atob(d.b);
    if (s.length !== this.bits.length) return false;
    for (let i = 0; i < s.length; i++) this.bits[i] = s.charCodeAt(i);
    this.version++;
    return true;
  }
}

/** Regions whose name he can write on the map: he has been there, or has seen the middle of it from a high place. */
export function knownRegions(at: ReadonlyMap<string, Vec2>, fog: FogGrid, been: ReadonlySet<string>): Set<string> {
  return new Set([...at].filter(([id, p]) => been.has(id) || fog.seen(p.x, p.z)).map(([id]) => id));
}

// ───────────── map lettering ─────────────

function inside(o: readonly Vec2[], x: number, z: number): boolean {
  let r = false;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
    const a = o[i]!, b = o[j]!;
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) r = !r;
  }
  return r;
}
/** For each region the point deepest inside ground that is its own (the smallest outline wins where they nest). */
export function labelPoints(regions: readonly { id: string; outline: readonly Vec2[] }[], extent: number, step = 30): Map<string, Vec2> {
  const area = (o: readonly Vec2[]) => Math.abs(o.reduce((s, a, i) => { const b = o[(i + 1) % o.length]!; return s + a.x * b.z - b.x * a.z; }, 0));
  const order = regions.filter((r) => r.outline.length > 2).sort((a, b) => area(a.outline) - area(b.outline));
  const n = Math.ceil((extent * 2) / step), own = new Int16Array(n * n).fill(-1), at = (i: number) => (i + 0.5) * step - extent;
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) own[z * n + x] = order.findIndex((r) => inside(r.outline, at(x), at(z)));
  const out = new Map<string, Vec2>(), best = new Map<string, number>();
  const same = (x: number, z: number, k: number) => x >= 0 && z >= 0 && x < n && z < n && own[z * n + x] === k;
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const k = own[z * n + x]!;
    if (k < 0) continue;
    let r = 0;
    grow: while (r < 12) { r++; for (let i = -r; i <= r; i++) if (!same(x + i, z - r, k) || !same(x + i, z + r, k) || !same(x - r, z + i, k) || !same(x + r, z + i, k)) break grow; }
    const id = order[k]!.id, score = r - Math.hypot(at(x), at(z)) / 1e5; // ties go to the one nearer the city's heart
    if (score > (best.get(id) ?? -1)) { best.set(id, score); out.set(id, { x: at(x), z: at(z) }); }
  }
  return out;
}

// ───────────── time ─────────────

/** Later Babylonian month names, from the notes of version 1's months.json (I..XII). */
export const MONTHS = ['Nisannu', 'Ayyaru', 'Simānu', 'Duʾūzu', 'Abu', 'Ulūlu', 'Tašrītu', 'Araḫsamnu', 'Kislīmu', 'Ṭebētu', 'Šabāṭu', 'Addaru'] as const;

export function ordinal(n: number): string {
  const t = n % 100;
  if (t >= 11 && t <= 13) return n + 'th';
  return n + (['th', 'st', 'nd', 'rd'][n % 10] ?? 'th');
}
export function dateLine(month: number, day: number): string { return `${ordinal(day)} of ${MONTHS[(month - 1 + 12) % 12]}`; }

export type DayPhase = 'dawn' | 'noon' | 'dusk' | 'night';
/** The part of the day worth a word, or null in the hours between. */
export function phaseOf(hour: number): DayPhase | null {
  if (hour < 5.5 || hour >= 19.5) return 'night';
  if (hour < 7) return 'dawn';
  if (hour >= 12 && hour < 14) return 'noon';
  if (hour >= 18) return 'dusk';
  return null;
}
export function moonName(age: number): string {
  if (age < 1 || age >= 28) return 'dark of the moon';
  if (age < 3) return 'new crescent';
  if (age < 13.3) return 'waxing moon';
  if (age < 16.3) return 'full moon';
  return 'waning moon';
}

// ───────────── money and law ─────────────

export function silverToast(delta: number, why: string, format: (g: number) => string): string {
  return `${delta < 0 ? '−' : '+'} ${format(Math.abs(delta))}${why ? ` · ${why}` : ''}`;
}

const CRIME: Record<CrimeKind, string> = {
  theft: 'Theft', damage: 'Breaking goods', shove: 'Shoving a man down', assault: 'Striking a man', trespass: 'Trespass',
  sacrilege: 'Sacrilege', animal_theft: 'Taking an animal', boat_theft: 'Taking a boat', evading: 'Running from the watch', smuggling: 'Smuggling',
};
export interface CrimeLine { text: string; count: number; value: number }
export function groupCrimes(crimes: readonly CrimeEvent[]): CrimeLine[] {
  const out = new Map<string, CrimeLine>();
  for (const c of crimes) {
    const text = CRIME[c.kind] + (c.what ? `: ${c.what}` : '');
    const l = out.get(text);
    if (l) { l.count++; l.value += c.value ?? 0; } else out.set(text, { text, count: 1, value: c.value ?? 0 });
  }
  return [...out.values()];
}

/** "good.sesame_oil" → "Sesame oil", for ids the content does not know. */
export function prettyId(id: string): string {
  const s = id.slice(id.lastIndexOf('.') + 1).replace(/_/g, ' ');
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/** An amount of a good in its own unit: "2 minas", "60 sila", plain "3" for things that are counted. */
export function quantity(n: number, unit?: string): string {
  const q = Number.isInteger(n) ? String(n) : n.toFixed(1);
  if (!unit || unit === 'count') return q;
  return `${q} ${unit}${n !== 1 && (unit === 'mina' || unit === 'shekel') ? 's' : ''}`;
}
export function metres(d: number): string { return d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`; }

/** Something that may be told only so often. */
export class Spaced {
  private last = -Infinity;
  constructor(private gap: number) {}
  /** True, and the wait begins again, if the last was long enough ago (or the clock was set back). */
  due(now: number): boolean {
    if (now >= this.last && now - this.last < this.gap) return false;
    this.last = now; return true;
  }
}
