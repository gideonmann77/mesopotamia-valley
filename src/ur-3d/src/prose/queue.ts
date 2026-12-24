import type { Piece, ProseKind } from './types';

export type Level = 'off' | 'light' | 'full';
/** What the moment allows: worked out by system.ts four times a second. */
export interface Moment {
  /** Never now: chased, seized, in a panel, asleep, or the watch is after him. */
  blocked: boolean;
  /** Someone is speaking to him, or a banner is up, or a step of his job has just begun. */
  hushed: boolean;
  /** A job is running: only what he chose to read, and the city's own names and his thoughts in its pauses. */
  job: boolean;
  running: boolean;
  x: number; z: number;
}
export interface Offer { piece: Piece; seconds: number; /** Given up if it has not been shown by then (seconds from now). */ patience: number; onShow?: () => void }
export interface Showing { piece: Piece; since: number; until: number; x: number; z: number }

const RANK: Record<ProseKind, number> = { reading: 6, chapter: 5, place: 4, thought: 3, aside: 2, overheard: 1 };
/** Seconds between two of a kind, by how much writing he wants. */
export const GAP: Record<Exclude<Level, 'off'>, Record<ProseKind, number>> = {
  full: { reading: 0, chapter: 60, place: 12, thought: 45, aside: 75, overheard: 50 },
  light: { reading: 0, chapter: 60, place: 25, thought: 120, aside: Infinity, overheard: Infinity },
};
/** Metres he may walk on before a thing is put away, once he has had a glance at it. */
const LEASH: Partial<Record<ProseKind, [metres: number, after: number]>> = { reading: [5, 1], place: [26, 4], chapter: [30, 6] };
const BREATH = 1.5;

/** How long a man needs for it, walking. */
export const readingTime = (text: string) => Math.max(4.5, Math.min(26, 1.8 + text.split(/\s+/).length * 0.34));

/** One thing at a time, the weightier first, with quiet between. Pure: time is whatever the caller says. */
export class Stage {
  level: Level = 'full';
  current: Showing | null = null;
  private queue: (Offer & { by: number })[] = [];
  private last = new Map<ProseKind, number>();
  private quietUntil = 0;

  offer(o: Offer, now: number): void {
    if (this.level === 'off' || this.queue.some((q) => q.piece.id === o.piece.id) || this.current?.piece.id === o.piece.id) return;
    // A newer thought or card of the same kind takes the place of one that never got its turn.
    if (o.piece.kind !== 'chapter') this.queue = this.queue.filter((q) => q.piece.kind !== o.piece.kind);
    this.queue.push({ ...o, by: now + o.patience });
  }
  waiting(kind: ProseKind): boolean { return this.queue.some((q) => q.piece.kind === kind); }
  /** Whether one of this kind could be shown now, so that nothing is chosen in vain. */
  ready(kind: ProseKind, now: number): boolean {
    return this.level !== 'off' && !this.current && now >= this.quietUntil && now - (this.last.get(kind) ?? -1e6) >= GAP[this.level][kind];
  }

  private allows(kind: ProseKind, m: Moment): boolean {
    if (m.blocked) return false;
    if (kind === 'reading') return true;
    if (m.hushed) return false;
    if (m.job && (kind === 'overheard' || kind === 'aside' || kind === 'chapter')) return false;
    return !(m.running && (kind === 'chapter' || (m.job && kind !== 'place')));
  }
  clear(now: number) { if (this.current) { this.last.set(this.current.piece.kind, now); this.current = null; this.quietUntil = now + BREATH; } }
  reset() { this.current = null; this.queue = []; this.last.clear(); this.quietUntil = 0; }

  /** Returns what is showing after this moment. */
  tick(now: number, m: Moment): Showing | null {
    const c = this.current;
    if (c) {
      const leash = LEASH[c.piece.kind], gone = leash && now - c.since > leash[1] && Math.hypot(m.x - c.x, m.z - c.z) > leash[0];
      const chosen = this.queue.some((q) => q.piece.kind === 'reading');
      if (now >= c.until || gone || !this.allows(c.piece.kind, m) || chosen) { this.clear(now); if (chosen) this.quietUntil = now; }
    }
    this.queue = this.queue.filter((q) => now <= q.by);
    if (this.current || this.level === 'off') return this.current;
    const next = this.queue.filter((q) => this.allows(q.piece.kind, m) && (q.piece.kind === 'reading' || this.ready(q.piece.kind, now)))
      .sort((a, b) => RANK[b.piece.kind] - RANK[a.piece.kind])[0];
    if (!next) return null;
    this.queue.splice(this.queue.indexOf(next), 1);
    this.current = { piece: next.piece, since: now, until: now + next.seconds, x: m.x, z: m.z };
    next.onShow?.();
    return this.current;
  }
}
