import type { Piece, ProseKind } from './types';
import { ASIDES, OVERHEARD } from './data/overheard';
import { CHAPTERS } from './data/chapters';
import { PLACES } from './data/places';
import { READINGS } from './data/readings';
import { THOUGHTS } from './data/thoughts';

/** What the collection keeps and counts; street talk goes by and is not kept. */
export const KEPT: Record<'reading' | 'place' | 'thought' | 'chapter', readonly Piece[]> = { reading: READINGS, place: PLACES, thought: THOUGHTS, chapter: CHAPTERS };
export const ALL: readonly Piece[] = [...THOUGHTS, ...PLACES, ...READINGS, ...OVERHEARD, ...ASIDES, ...CHAPTERS];

/** What has been said and found, and which line comes next. */
export class Book {
  /** Everything he has read or thought, in order. */
  found = new Set<string>();
  /** Spent for now: a pool that may come round again is refilled when it is empty. */
  used = new Set<string>();
  /** Things done for the first time, days and feasts already written up. */
  deeds = new Set<string>();
  private pools = new Map<string, Piece[]>();

  constructor(private rand: () => number, private done: (job: string) => boolean) {
    for (const p of ALL) { const k = `${p.kind}|${p.trigger}`, l = this.pools.get(k); if (l) l.push(p); else this.pools.set(k, [p]); }
  }
  has(kind: ProseKind, trigger: string) { return this.pools.has(`${kind}|${trigger}`); }
  fits(p: Piece) { return !(p.after && !this.done(p.after)) && !(p.before && this.done(p.before)); }
  /** An unspent piece of this kind for this trigger. `again`: when all are spent the pool begins anew. */
  pick(kind: ProseKind, trigger: string, again = false): Piece | null {
    const all = (this.pools.get(`${kind}|${trigger}`) ?? []).filter((p) => this.fits(p));
    let left = all.filter((p) => !this.used.has(p.id));
    if (!left.length && again) { for (const p of all) this.used.delete(p.id); left = all; }
    return left.length ? left[Math.floor(this.rand() * left.length)]! : null;
  }
  spend(p: Piece) { this.used.add(p.id); if (p.kind in KEPT) this.found.add(p.id); }
  /** True the first time only. */
  first(deed: string) { if (this.deeds.has(deed)) return false; this.deeds.add(deed); return true; }
  count(kind: keyof typeof KEPT) { return KEPT[kind].reduce((n, p) => n + (this.found.has(p.id) ? 1 : 0), 0); }
  save() { return { found: [...this.found], used: [...this.used], deeds: [...this.deeds] }; }
  load(d: { found?: string[]; used?: string[]; deeds?: string[] } | null) {
    const known = new Set(ALL.map((p) => p.id));
    this.found = new Set((d?.found ?? []).filter((x) => known.has(x)));
    this.used = new Set((d?.used ?? []).filter((x) => known.has(x)));
    this.deeds = new Set(d?.deeds ?? []);
  }
}
