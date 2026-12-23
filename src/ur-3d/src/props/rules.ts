import type { NpcId, Vec3 } from '../core/api';

/** The rules of taking and breaking (docs/v2/play.md §3, §5), as plain logic. */

export const GRACE_SECONDS = 6;
export const GRACE_LEAVE = 8;     // metres from where it stood
export const GRACE_RETURN = 2;

export interface Unpaid {
  propId: number;
  owner: NpcId | null;
  value: number;
  what: string;
  /** Where it stood. */
  home: Vec3;
  forSale: boolean;
}

const dist = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

/**
 * Things in the player's hands or bag that are not his yet. For six seconds, while he
 * stays by the stall, he may still pay or put them back; after that each is one theft.
 */
export class TheftLedger {
  private list = new Map<number, Unpaid & { left: number }>();

  take(e: Unpaid) { if (!this.list.has(e.propId)) this.list.set(e.propId, { ...e, home: { ...e.home }, left: GRACE_SECONDS }); }
  get(propId: number): Unpaid | null { return this.list.get(propId) ?? null; }
  has(propId: number) { return this.list.has(propId); }
  forget(propId: number) { this.list.delete(propId); }
  get size() { return this.list.size; }
  all(): IterableIterator<Unpaid> { return this.list.values(); }

  /** Put down at `at`: true if that counts as putting it back. */
  putBack(propId: number, at: Vec3): boolean {
    const e = this.list.get(propId);
    if (!e || dist(e.home, at) > GRACE_RETURN) return false;
    this.list.delete(propId);
    return true;
  }

  /** What is owed to this seller for goods in hand (null = an unattended stall). */
  due(owner: NpcId | null): { total: number; ids: number[] } {
    let total = 0; const ids: number[] = [];
    for (const e of this.list.values()) if (e.forSale && e.owner === owner) { total += e.value; ids.push(e.propId); }
    return { total, ids };
  }
  owners(): (NpcId | null)[] {
    return [...new Set([...this.list.values()].filter((e) => e.forSale).map((e) => e.owner))];
  }
  settle(owner: NpcId | null): number[] {
    const { ids } = this.due(owner);
    for (const id of ids) this.list.delete(id);
    return ids;
  }

  /** Advance; returns what has just become theft, each entry once. */
  step(dt: number, player: Vec3): Unpaid[] {
    if (!this.list.size) return [];
    const out: Unpaid[] = [];
    for (const [id, e] of this.list) {
      e.left -= dt;
      if (e.left <= 0 || dist(e.home, player) > GRACE_LEAVE) { out.push(e); this.list.delete(id); }
    }
    return out;
  }
}

/**
 * Whose fault is it? The player's push starts a disturbance; whatever breaks close by in
 * the next few seconds is his doing, and passes the blame on (a toppling row of jars).
 */
export class Blame {
  private log: { x: number; z: number; t: number }[] = [];
  private now = 0;
  constructor(readonly reach = 2.6, readonly seconds = 4) {}
  step(dt: number) {
    this.now += dt;
    while (this.log.length && this.now - this.log[0]!.t > this.seconds) this.log.shift();
  }
  mark(p: Vec3) {
    const l = this.log[this.log.length - 1];
    if (l && Math.hypot(l.x - p.x, l.z - p.z) < 0.3) { l.t = this.now; return; }
    this.log.push({ x: p.x, z: p.z, t: this.now });
    if (this.log.length > 64) this.log.shift();
  }
  guilty(p: Vec3): boolean { return this.log.some((e) => Math.hypot(e.x - p.x, e.z - p.z) <= this.reach); }
}

export interface DamageTally { owner: NpcId | null; value: number; count: number; at: Vec3; what: string }

/**
 * Breakage is reported at once; what the same owner loses in the next few seconds is
 * gathered into one further report, so a toppled stall is two complaints and not thirty.
 */
export class DamageReports {
  private open = new Map<string, DamageTally & { left: number }>();
  constructor(readonly window = 2.5) {}
  private key(o: NpcId | null) { return String(o); }
  /** Returns the report to make now, or null when it was added to an open one. */
  add(d: { owner: NpcId | null; value: number; at: Vec3; what: string }): DamageTally | null {
    const o = this.open.get(this.key(d.owner));
    if (o) { o.value += d.value; o.count++; o.at = { ...d.at }; o.what = d.what; return null; }
    this.open.set(this.key(d.owner), { owner: d.owner, value: 0, count: 0, at: { ...d.at }, what: d.what, left: this.window });
    return { owner: d.owner, value: d.value, count: 1, at: { ...d.at }, what: d.what };
  }
  /** The owner has been paid: nothing more to report. */
  forget(o: NpcId | null) { this.open.delete(this.key(o)); }
  step(dt: number): DamageTally[] {
    if (!this.open.size) return [];
    const out: DamageTally[] = [];
    for (const [k, o] of this.open) { o.left -= dt; if (o.left <= 0) { this.open.delete(k); if (o.count) out.push(o); } }
    return out;
  }
}

/** "a jar", "an onion", "bread" */
export function withArticle(noun: string): string {
  if (/^(bread|dates|onions|cloth|some |a |an |the )/.test(noun)) return noun;
  return (/^[aeiou]/i.test(noun) ? 'an ' : 'a ') + noun;
}

/** "Take jar (Ilī-iddinam's) — 12 grains" (docs/v2/play.md §10) */
export function takePrompt(noun: string, owner: string | null, price: string | null): string {
  // A name goes in brackets; a description ("A stallholder", "the potter who limps") reads as a sentence.
  const plain = owner?.replace(/^(A|An|The) /, (a) => a.toLowerCase()), long = !!plain && (/^(a|an|the) /.test(plain) || plain.length > 24);
  return `Take ${noun}${plain ? (long ? ` belonging to ${plain}` : ` (${plain}'s)`) : ''}${price ? ` — ${price}` : ''}`;
}
