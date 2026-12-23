import type { Interactable, Vec3 } from '../core/api';

/** He pushes on and gets nowhere: under 0.3 m in 2 s. Says so once, until he has got a metre away or let go. */
export class Stuck {
  private x = 0; private y = 0; private z = 0; private for = -1; private told = false;
  feed(dt: number, p: Vec3, pushing: boolean): boolean {
    if (!pushing) { this.for = -1; this.told = false; return false; }
    const d = this.for < 0 ? Infinity : Math.hypot(p.x - this.x, p.y - this.y, p.z - this.z);
    if (this.told) { if (d < 1) return false; this.told = false; }
    if (d >= 0.3) { this.x = p.x; this.y = p.y; this.z = p.z; this.for = 0; return false; }
    this.for += dt;
    if (this.for < 2) return false;
    this.told = true;
    return true;
  }
}

/** What the E key offered, for how long, and whether he took it. */
export class Prompts {
  /** text → [times shown, seconds, times used, holds begun but let go] since the last `take`. */
  private seen = new Map<string, [number, number, number, number]>();
  private id: string | null = null; private text = ''; private time = 0; private used = 0; private tries = 0;
  private hold = 0; private progress = 0; private age = 0;
  /** E pressed with nothing on offer. */
  misses = 0;

  constructor(private onUse: (text: string) => void) {}

  /** Once per fixed step, after the player's own. */
  step(cur: Interactable | null, progress: number, pressed: boolean, dt: number) {
    // A held key that ran to its end this step (the thing may be gone already).
    if (this.hold && this.progress > 0 && progress === 0 && this.progress + dt / this.hold >= 0.999) { this.use(); this.tries = Math.max(0, this.tries - 1); }
    const id = cur ? cur.id : null;
    // Taken with one press, and gone in the same step: the press was for what was there before.
    if (pressed && !cur && this.id !== null && !this.hold) { this.use(); pressed = false; }
    if (id !== this.id) { this.close(); if (cur) this.open(cur); }
    else if (cur && ++this.age % 30 === 0) { const t = cur.prompt(); if (t !== null && t !== this.text) { this.close(); this.open(cur, t); } }
    this.progress = progress;
    if (cur) this.time += dt;
    if (!pressed) return;
    if (!cur) this.misses++; else if (this.hold) this.tries++; else this.use();
  }
  private use() { this.used++; this.onUse(this.text); }
  private open(c: Interactable, text = c.prompt()) { this.id = c.id; this.text = (text ?? c.id).slice(0, 80); this.hold = c.hold ?? 0; this.time = this.used = this.tries = this.progress = 0; }
  private close() {
    if (this.id !== null && (this.time >= 0.4 || this.used || this.tries) && (this.seen.has(this.text) || this.seen.size < 40)) {
      const e = this.seen.get(this.text) ?? [0, 0, 0, 0];
      e[0]++; e[1] = Math.round((e[1] + this.time) * 10) / 10; e[2] += this.used; e[3] += this.tries;
      this.seen.set(this.text, e);
    }
    this.id = null; this.hold = 0;
  }
  /** What there is to tell, and start again. The one on offer now is told when it goes, unless `all`. */
  take(all = false): Record<string, [number, number, number, number]> | undefined {
    if (all) this.close();
    if (!this.seen.size) return undefined;
    const r = Object.fromEntries(this.seen); this.seen.clear(); return r;
  }
}

/** Frame times of the last second. Numbers only: fed every frame. */
export class Frames {
  n = 0; sum = 0; worst = 0; slow = 0;
  feed(ms: number) { this.n++; this.sum += ms; if (ms > this.worst) this.worst = ms; if (ms > 33.4) this.slow++; }
  get fps() { return this.sum > 0 ? (this.n * 1000) / this.sum : 0; }
  clear() { this.n = this.sum = this.worst = this.slow = 0; }
}

/** The same complaint is told at the 1st, 10th, 100th … time, and at most `cap` different ones. */
export class Errors {
  private seen = new Map<string, number>();
  constructor(private cap = 40) {}
  /** The count to report, or 0 to keep quiet. */
  count(message: string): number {
    const key = message.slice(0, 200), c = (this.seen.get(key) ?? 0) + 1;
    if (c === 1 && this.seen.size >= this.cap) return 0;
    this.seen.set(key, c);
    return Number.isInteger(Math.log10(c)) ? c : 0;
  }
}

/** At most `max` of each kind in `per` seconds, so that a riot does not fill the log. */
export class Rate {
  private at = 0; private n = new Map<string, number>();
  constructor(private max = 30, private per = 10) {}
  allow(kind: string, now: number): boolean {
    if (now - this.at >= this.per || now < this.at) { this.at = now; this.n.clear(); }
    const c = (this.n.get(kind) ?? 0) + 1; this.n.set(kind, c);
    return c <= this.max;
  }
}

const num = (v: number) => Math.round(v * 100) / 100;
export const xyz = (p: Vec3): [number, number, number] => [Math.round(p.x * 10) / 10, Math.round(p.y * 10) / 10, Math.round(p.z * 10) / 10];

/** An event's payload as small plain data: points as [x,y,z], short numbers and texts, few of a list, not deep. */
export function trim(v: unknown, depth = 0): unknown {
  if (typeof v === 'number') return Number.isFinite(v) ? num(v) : null;
  if (typeof v === 'string') return v.length > 120 ? v.slice(0, 119) + '…' : v;
  if (typeof v === 'boolean' || v === null) return v;
  if (typeof v !== 'object' || depth > 3) return undefined;
  if (Array.isArray(v)) return v.slice(0, 6).map((e) => trim(e, depth + 1) ?? null);
  const o = v as Record<string, unknown>;
  if (typeof o.x === 'number' && typeof o.y === 'number' && typeof o.z === 'number') return xyz(o as unknown as Vec3);
  const r: Record<string, unknown> = {};
  let n = 0;
  for (const k in o) { if (++n > 12) break; const t = trim(o[k], depth + 1); if (t !== undefined) r[k] = t; }
  return r;
}
