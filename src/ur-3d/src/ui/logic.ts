/** The screen's arithmetic and wording: pure, no DOM, tested in tests/ui.test.ts. */
import type { CrimeEvent, CrimeKind, Marker, Vec2 } from '../core/api';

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
};
/** Kinds that hold to the edge of the screen when out of view. */
export const CLAMPED: ReadonlySet<Marker['kind']> = new Set(['objective', 'job', 'danger']);

export function markerAlpha(kind: Marker['kind'], dist: number): number {
  const near = Math.min(1, Math.max(0, (dist - 1.8) / 1.6)); // gone when he stands at it
  const range = RANGE[kind];
  if (range === Infinity) return near * (dist < 60 ? 1 : Math.max(0.72, 1 - (dist - 60) / 1200));
  return near * Math.min(1, Math.max(0, (range - dist) / (range * 0.35)));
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
    this.lines.push({ key: this.next++, speaker, text, until: now + seconds });
    while (this.lines.length > this.max) this.lines.shift();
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
export function metres(d: number): string { return d >= 1000 ? `${(d / 1000).toFixed(1)} km` : `${Math.round(d)} m`; }
