import type { Anchor, Building, CityApi, Door, Vec3 } from '../../core/api';
import { hash32 } from '../../core/rng';
import type { AnimName } from '../body/api';
import type { Agent, Post, Stop } from './agent';
import * as L from './lines';
import { comeDown, followRoute, stand, steer, tryMove, yawTo } from './move';
import { SETS_OUT, whereabouts, type Sched, type Where } from './schedule';
import type { NpcSystem } from './system';

/** The daily round: where each person lives and works, and what he does when he gets there. */

/** People nobody is watching cover ground faster, so that a day of 30 minutes has room for its walks. */
export const FAR_PACE = 3.5;
/** Anchors worth a visit when out and about, and what is done there. */
const VISIT: Partial<Record<Anchor['kind'], { pose: AnimName; secs: [number, number]; weight: number }>> = {
  well: { pose: 'work', secs: [8, 16], weight: 3 }, stall: { pose: 'talk', secs: [8, 22], weight: 4 },
  shrine: { pose: 'pray', secs: [8, 18], weight: 1.5 }, seat: { pose: 'sit', secs: [25, 70], weight: 2 },
  oven: { pose: 'work', secs: [10, 25], weight: 1 }, tree: { pose: 'idle', secs: [10, 30], weight: 0.15 },
  fire: { pose: 'idle', secs: [10, 25], weight: 1 }, game_board: { pose: 'sit', secs: [30, 80], weight: 3 },
  stand: { pose: 'idle', secs: [10, 30], weight: 1 },
};

/** What the city offers, sorted once. */
export class Places {
  readonly visits: Anchor[] = [];
  readonly stalls: Anchor[];
  readonly houses = new Map<string, Building[]>();
  readonly taverns: Building[] = [];
  readonly playgrounds = new Map<string, Vec3[]>();
  /** How many are at each visited place, or on their way. */
  readonly guests = new Map<string, number>();
  private takenStalls = new Set<string>();
  private perPlace = new Map<string, number>();

  constructor(readonly city: CityApi) {
    const plan = city.plan;
    for (const a of plan.anchors) if (VISIT[a.kind] && city.buildingAt(a.x, a.z) < 0 && this.nearWalk(a.x, a.z)) this.visits.push(a);
    this.stalls = plan.anchors.filter((a) => a.kind === 'stall');
    for (const b of plan.buildings) {
      if (b.kind === 'tavern') this.taverns.push(b);
      if (b.ruined || !b.doors.length) continue;
      if (b.kind === 'house' || b.kind === 'big_house' || b.kind === 'hut' || b.kind === 'reed_hut') {
        const l = this.houses.get(b.district);
        if (l) l.push(b); else this.houses.set(b.district, [b]);
      }
    }
  }

  private nearWalk(x: number, z: number) {
    const c = this.city;
    for (const [dx, dz] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (c.walkable(x + dx * 1.1, z + dz * 1.1)) return true;
    return false;
  }

  /** The nearest spot to stand by a point, ringed out from it; `k` spreads several people round it. */
  spot(x: number, z: number, k = 0): Vec3 {
    const c = this.city;
    for (let ring = 0; ring < 9; ring++) {
      const r = k === 0 ? ring * 0.6 : 0.9 + ring * 0.6, n = ring === 0 && k === 0 ? 1 : 10;
      for (let i = 0; i < n; i++) {
        const w = ((i * 3 + k * 7) % 10) * 0.628;
        const px = x + Math.cos(w) * r, pz = z + Math.sin(w) * r;
        if (c.walkable(px, pz) && !this.goods(px, pz)) return { x: px, y: c.heightAt(px, pz), z: pz };
      }
    }
    const n = c.nearestNode(x, z);
    return { x: n.x, y: n.y, z: n.z };
  }

  /** Do a stall's goods lie here? Nobody is sent to stand among them. */
  goods: (x: number, z: number) => boolean = () => false;

  /** Before the goods of a stall, side by side. */
  customer(q: Anchor, k: number): Vec3 | null {
    const nx = Math.cos(q.rot), nz = -Math.sin(q.rot), w = [0, 0.8, -0.8][k % 3]!, x = q.x + nx * 1.75 - nz * w, z = q.z + nz * 1.75 + nx * w;
    return this.city.walkable(x, z) ? { x, y: this.city.heightAt(x, z), z } : null;
  }

  /** In front of a door, on the street side. */
  door(b: Building, d: Door | null | undefined, k = 0): { at: Vec3; out: number } {
    if (!d) return { at: this.spot(b.x, b.z + b.hz + 1, k), out: 0 };
    const nx = Math.cos(d.facing), nz = -Math.sin(d.facing);
    const along = k === 0 ? 0 : (k % 2 ? 1 : -1) * (0.9 + 0.8 * Math.floor((k - 1) / 2));
    for (const o of [0.8, 1.2, 0.5, 1.8]) {
      const x = d.x + nx * o - nz * along, z = d.z + nz * o + nx * along;
      if (this.city.walkable(x, z)) return { at: { x, y: this.city.heightAt(x, z), z }, out: yawTo(nx, nz) };
    }
    return { at: this.spot(d.x + nx, d.z + nz, k), out: yawTo(nx, nz) };
  }

  /** The nearest house door that is some way off. */
  lodging(p: Vec3): Vec3 | null {
    let best: Building | null = null, bd = 60;
    for (const l of this.houses.values()) for (const b of l) {
      const d = Math.hypot(b.doors[0]!.x - p.x, b.doors[0]!.z - p.z);
      if (d > 12 && d < bd) { bd = d; best = b; }
    }
    return best && this.door(best, best.doors[0]).at;
  }

  settle(a: Agent) {
    const p = a.data, c = this.city, d = p?.district ?? 'old_quarter';
    const at = p?.home ? this.find(p.home) : null;
    let house: Building | null = at?.building ?? null, door = at?.door ?? null;
    if (at && !house) { a.home = this.spot(at.anchor.x, at.anchor.z, 1 + (a.seed % 6)); a.homeKnown = true; }
    else if (!house) {
      const l = this.houses.get(d) ?? [...this.houses.values()][0];
      if (l?.length) { house = l[hash32(a.seed, 'home') % l.length]!; door = house.doors[0] ?? null; }
    }
    a.homeId = house?.id ?? -1;
    if (house) { a.home = this.door(house, door).at; a.homeKnown = true; }
    else if (!at) { const q = c.randomStreetPoint(a.rand, d); a.home = this.spot(q.x, q.z); }
    a.district = d;
    if (a.post) a.posts.set('', a.post);
  }

  private found = new Map<string, { building: Building | null; door: Door | null; anchor: Vec3 } | null>();
  /**
   * A version 1 place or spot in this city. Spots the plan does not have get a house (if named
   * for one) or a street corner of their district, always the same: whoever shares it meets there.
   */
  find(id: string): { building: Building | null; door: Door | null; anchor: Vec3 } | null {
    let f = this.found.get(id);
    if (f !== undefined) return f;
    f = this.city.place(id);
    // A square, a landing, a field: the city names the nearest building, but it is not that.
    if (f && !f.door && this.city.buildingAt(f.anchor.x, f.anchor.z) < 0) f = { ...f, building: null };
    const m = /^spot\.([a-z_]+)\.([a-z_0-9]+)$/.exec(id);
    if (!f && m) {
      // "house_of_ahum_b" is a second place at the house of Ahum.
      const slug = m[2]!.replace(/_[a-h]$/, ''), h = hash32(m[1]!, slug);
      if (/^(house_of|door|.*_house$)/.test(slug)) {
        const l = this.houses.get(m[1]!);
        if (l?.length) { const b = l[h % l.length]!; f = { building: b, door: b.doors[0] ?? null, anchor: { x: b.x, y: b.baseY, z: b.z } }; }
      }
      if (!f) {
        let k = 0;
        const has = this.city.plan.nodes.some((n) => n.district === m[1]);
        if (has) f = { building: null, door: null, anchor: this.city.randomStreetPoint(() => hash32(h, k++) / 4294967296, m[1]) };
      }
    }
    this.found.set(id, f);
    return f;
  }

  /** The post he has at a place ('' = wherever his trade finds one), worked out once. */
  postFor(a: Agent, id: string): Post | null {
    let q = a.posts.get(id);
    if (q === undefined) { q = this.post(a, id || a.data?.work, a.district ?? 'old_quarter', !id || id === a.data?.work); a.posts.set(id, q); }
    return q;
  }

  private anchorNear(kind: Anchor['kind'], x: number, z: number, d?: string): Anchor | null {
    let best: Anchor | null = null, bd = Infinity;
    for (const q of this.city.plan.anchors) {
      if (q.kind !== kind || (d && q.district !== d)) continue;
      const e = Math.hypot(q.x - x, q.z - z);
      if (e < bd) { bd = e; best = q; }
    }
    return best;
  }

  /** Who keeps each stall by day, by the stall's id. */
  readonly keepers = new Map<string, Agent>();
  unkept(): Anchor[] { return this.stalls.filter((q) => !this.keepers.has(q.id)); }
  /** Give him this very stall. */
  keep(a: Agent, q: Anchor) { a.post = this.behind(a, q); a.posts.set('', a.post); this.keepers.set(q.id, a); }

  private stall(a: Agent, x: number, z: number, place: string | undefined, d: string): Post | null {
    let best: Anchor | null = null, bs = Infinity;
    for (const q of this.stalls) {
      if (this.takenStalls.has(q.id)) continue;
      const e = Math.hypot(q.x - x, q.z - z) - (place && q.place === place ? 1e5 : 0) + (q.district === d ? 0 : 150);
      if (e < bs) { bs = e; best = q; }
    }
    if (!best || bs > 500) return null;
    this.takenStalls.add(best.id);
    // One whose own day takes him elsewhere for part of it leaves it to another: somebody else keeps it too.
    const l = a.data?.schedule;
    const allDay = !l?.length || ['morning', 'midday', 'afternoon'].every((w) => { const at = l.find((q) => q.watch === w)?.at; return at !== undefined && at !== 'home' && at !== a.data!.home && at === (a.data!.work ?? at); });
    if (allDay) this.keepers.set(best.id, a);
    return this.behind(a, best, !allDay);
  }

  private behind(a: Agent, best: Anchor, second = false): Post {
    // Behind the stall if there is room, else beside it; either way he faces the street.
    const c = this.city, nx = Math.cos(best.rot), nz = -Math.sin(best.rot), side = a.seed & 1 ? 1 : -1;
    const face = yawTo(nx, nz);
    let at: Vec3 | null = null;
    // Table and goods take up the front (stalls.ts); where a wall is close he squeezes in behind them.
    for (const [o, w] of [...(second ? [[0, 1.75 * side], [0, -1.75 * side]] as const : []), [-1.15, 0], [-0.85, 0], [-0.7, 0], [-0.7, 0.8 * side], [-0.7, -0.8 * side], [0, 1.75 * side], [0, -1.75 * side], [1.7, 0]] as const) {
      const px = best.x + nx * o - nz * w, pz = best.z + nz * o + nx * w;
      if (c.walkable(px, pz)) { at = { x: px, y: c.heightAt(px, pz), z: pz }; break; }
    }
    at ??= this.spot(best.x, best.z, 1);
    a.callAt = 0;
    return { kind: 'stall', pts: [at], face, what: best.what };
  }

  private post(a: Agent, place: string | undefined, d: string, trade: boolean): Post | null {
    const c = this.city, r = a.rand;
    const w = place ? this.find(place) : null;
    const ref = w?.anchor ?? a.home;
    const roam = (dist: string, n: number): Vec3[] => Array.from({ length: n }, () => { const q = c.randomStreetPoint(r, dist); return this.spot(q.x, q.z); });
    const doorOf = (k: number) => (w!.building ? this.door(w!.building, w!.door, k) : { at: this.spot(w!.anchor.x, w!.anchor.z, k + 1), out: a.rand() * 6.28 });
    if (trade) switch (a.role) {
      case 'vendor': { const t = this.stall(a, ref.x, ref.z, place, d); if (t) return t; break; }
      case 'porter': case 'boatman': {
        const m = this.anchorNear('mooring', ref.x, ref.z) ?? this.anchorNear('hitch', ref.x, ref.z);
        const from = m ? this.spot(m.x, m.z, 1 + Math.floor(r() * 5)) : roam(d, 1)[0]!;
        const to = w ? doorOf(Math.floor(r() * 4)).at : roam(d, 1)[0]!;
        return { kind: 'haul', pts: [from, to] };
      }
      case 'slave': if (!w) { const q = this.anchorNear('well', a.home.x, a.home.z); return { kind: 'haul', pts: [q ? this.spot(q.x, q.z, 1) : roam(d, 1)[0]!, a.home] }; } break;
      case 'farmer': case 'herder': case 'fisher': {
        if (!w) {
          const dist = a.role === 'fisher' ? ['marsh', 'karum', 'river'] : ['fields'];
          const has = dist.find((q) => c.plan.nodes.some((n) => n.district === q)) ?? d;
          const l = c.plan.anchors.filter((q) => q.kind === (a.role === 'fisher' ? 'mooring' : 'work') && q.district === has && c.buildingAt(q.x, q.z) < 0);
          if (l.length) { const q = l[a.seed % l.length]!; return { kind: 'field', pts: [this.spot(q.x, q.z, 1)] }; }
          return { kind: 'field', pts: roam(has, 1) };
        }
        return { kind: 'field', pts: [this.spot(w.anchor.x, w.anchor.z, 1 + Math.floor(r() * 6))] };
      }
      case 'beggar': {
        const q = this.anchorNear('shrine', a.home.x, a.home.z) ?? this.anchorNear('seat', a.home.x, a.home.z);
        return { kind: 'stand', pts: [q ? this.spot(q.x, q.z, 2) : roam(d, 1)[0]!] };
      }
      case 'scribe': case 'merchant': if (!w) return { kind: 'haul', pts: roam(d, 3) }; break;
      case 'priest': if (!w) return { kind: 'beat', pts: roam(c.plan.nodes.some((n) => n.district === 'precinct') ? 'precinct' : d, 4) }; break;
      case 'watch': case 'soldier': return { kind: 'beat', pts: roam(d, 5) };
    }
    if (!w) return null;
    const k = this.perPlace.get(place!) ?? 0;
    this.perPlace.set(place!, k + 1);
    // A door has room for a few; the rest of the household works inside.
    if (k >= 4 && w.building) return { kind: 'inside', pts: [doorOf(0).at] };
    const q = doorOf(k + 1), tavern = w.building?.kind === 'tavern' && a.role !== 'alewife';
    return { kind: 'stand', pts: [q.at], idle: !trade || tavern, what: tavern ? 'tavern' : undefined, face: q.out + (k % 2 ? 0.5 : -0.5) };
  }

  /** Three small places in each district where the children of the lanes meet. */
  playground(a: Agent): Vec3 {
    const d = a.district ?? '';
    let l = this.playgrounds.get(d);
    if (!l) {
      l = [0, 1, 2].map((i) => {
        const h = hash32(d, 'play', i);
        let k = 0;
        const q = this.city.randomStreetPoint(() => hash32(h, k++) / 4294967296, a.district ?? undefined);
        return this.spot(q.x, q.z);
      });
      this.playgrounds.set(d, l);
    }
    return l[a.seed % 3]!;
  }
}

/** Not come to the city yet: nobody meets him. */
export function absent(s: NpcSystem, a: Agent): boolean { return !a.scripted && (a.data?.awayUntil ?? 0) > s.game.clock.day; }

/** Where his own schedule has him; he starts for the next place a little early or late. */
function placeNow(s: NpcSystem, a: Agent, h: number): string | undefined {
  const l = a.data?.schedule;
  if (!l?.length) return undefined;
  const t = (h + ((a.seed % 100) / 100 - 0.5) * 0.5 + 24) % 24;
  const w = t < 5 || t >= 21 ? 'night' : t < 8 ? 'dawn' : t < 11 ? 'morning' : t < 14 ? 'midday' : t < 17 ? 'afternoon' : 'evening';
  const at = l.find((q) => q.watch === w)?.at ?? 'home';
  return at === a.data!.home ? 'home' : at;
}

function sched(a: Agent, at: string | undefined): Sched {
  return { at, bystander: a.role === 'priest' && a.file < 0, role: a.role, sex: a.looks.sex, age: a.looks.age, hours: a.data?.hours, seed: a.seed };
}

export function whereNow(s: NpcSystem, a: Agent): Where {
  const h = s.game.clock.hour, day = s.game.clock.day;
  if (a.hurtDay >= 0) { if (day > a.hurtDay && h > 6) a.hurtDay = -1; else return 'home'; }
  if (absent(s, a)) return 'home';
  const at = placeNow(s, a, h), w = whereabouts(sched(a, at), h, day);
  if (w === 'work') { a.postAt = at ?? ''; a.post = s.places.postFor(a, a.postAt); }
  return w;
}

const dark = (s: NpcSystem) => { const h = s.game.clock.hour; return h >= 18.6 || h < 5; };
const stop = (p: Vec3, pose: AnimName, state: Stop['state'], secs: number, more?: Partial<Stop>): Stop => ({ x: p.x, y: p.y, z: p.z, pose, state, secs, ...more });

function chooseStop(s: NpcSystem, a: Agent): Stop {
  if (a.claim) { s.places.guests.set(a.claim, (s.places.guests.get(a.claim) ?? 1) - 1); a.claim = null; }
  const r = a.rand, leg = a.leg++;
  switch (a.where) {
    case 'work': {
      const w = a.post;
      if (!w) return visit(s, a);
      switch (w.kind) {
        case 'inside': return stop(w.pts[0]!, 'idle', 'working', 1e9, { indoors: true });
        case 'stall': return stop(w.pts[0]!, r() < 0.6 ? 'idle' : 'work', 'working', 6 + r() * 10, { face: w.face });
        case 'stand': return a.role === 'beggar' ? stop(w.pts[0]!, 'sit', 'idle', 60) : stop(w.pts[0]!, w.idle ? (w.what === 'tavern' ? (r() < 0.6 ? 'drink' : 'talk') : r() < 0.6 ? 'idle' : 'talk') : r() < 0.75 ? 'work' : 'idle', w.idle ? 'idle' : 'working', 15 + r() * 25, { face: w.face });
        case 'haul': {
          const load = a.role === 'slave' ? 'jar' : a.role === 'scribe' || a.role === 'merchant' ? 'tablet' : (['sack', 'basket', 'jar'] as const)[a.seed % 3]!;
          const out = leg % 2 === 1;
          return stop(w.pts[leg % w.pts.length]!, out || a.role === 'slave' ? 'work' : 'idle', 'working', 4 + r() * 7, { carry: out || load === 'tablet' ? load : 'none' });
        }
        case 'field': {
          const c = w.pts[0]!, p = s.places.spot(c.x + (r() - 0.5) * 16, c.z + (r() - 0.5) * 16);
          return stop(p, 'work', 'working', 18 + r() * 25);
        }
        case 'beat': return stop(w.pts[leg % w.pts.length]!, a.role === 'priest' ? 'pray' : 'search', 'idle', a.role === 'priest' ? 12 + r() * 20 : 4 + r() * 8, { face: w.pts.length === 1 ? w.face : undefined, speed: a.guard ? 1.25 : undefined });
      }
    }
    // eslint-disable-next-line no-fallthrough
    case 'tavern': {
      const t = tavernFor(s, a);
      if (t) return stop(s.places.door(t, t.doors[0], 1 + (hash32(a.seed, s.game.clock.day) % 9)).at, r() < 0.55 ? 'drink' : 'talk', 'talking', 14 + r() * 30);
      return visit(s, a);
    }
    case 'procession': {
      const l = s.processionWay();
      if (l.length < 2) return visit(s, a);
      // Muster at the head of the way, then walk it in file: each starts a little after the one before.
      if (leg === 0) return stop(s.places.spot(l[0]!.x, l[0]!.z, a.file % 10), 'pray', 'idle', 0);
      return stop(l[leg % l.length]!, 'pray', 'idle', 8, { speed: 0.95 });
    }
    case 'home': {
      // After dark nobody dawdles; and one with half the city still to cross asks a neighbour for a corner.
      const late = dark(s), far = late && a.active && Math.hypot(a.home.x - a.position.x, a.home.z - a.position.z) > 60;
      return stop((far && s.places.lodging(a.position)) || a.home, 'idle', 'sleeping', 1e9, { indoors: true, speed: late ? a.walk * 1.35 : undefined });
    }
    default: return visit(s, a);
  }
}

function tavernFor(s: NpcSystem, a: Agent): Building | null {
  let best: Building | null = null, bd = 260;
  for (const t of s.places.taverns) {
    const d = Math.hypot(t.x - a.home.x, t.z - a.home.z);
    if (d < bd) { bd = d; best = t; }
  }
  return best;
}

/** Out and about: the well, a stall, a shrine, a seat in the shade, a street. */
function visit(s: NpcSystem, a: Agent): Stop {
  const r = a.rand;
  if (a.looks.age === 'child') {
    const g = s.places.playground(a), w = r() * 6.28, d = 2 + r() * 9;
    const x = g.x + Math.cos(w) * d, z = g.z + Math.sin(w) * d;
    const near = Math.hypot(a.position.x - g.x, a.position.z - g.z) < 20;
    const p = s.game.city.walkable(x, z) ? { x, y: g.y, z } : { ...g };
    return stop(p, r() < 0.3 ? 'wave' : 'idle', 'idle', r() < 0.2 ? 3 : 0.4, { speed: near ? 4.2 * a.fit : 2.6 });
  }
  // People drift to where there are people; and so there are people where the player is.
  const pl = s.pl, close = !pl.away && Math.hypot(pl.x - a.home.x, pl.z - a.home.z) < 420 && r() < 0.75;
  const cx = close ? pl.x : a.home.x, cz = close ? pl.z : a.home.z, reach = close ? 70 : 130;
  let total = 0, got: Anchor | null = null;
  if (r() < 0.75) for (const q of s.places.visits) {
    const d = Math.abs(q.x - cx) + Math.abs(q.z - cz);
    if (d > reach || d < 4 || (s.places.guests.get(q.id) ?? 0) >= (q.kind === 'stall' ? 3 : 4)) continue;
    let w = VISIT[q.kind]!.weight;
    if (q.kind === 'well' && a.looks.sex === 'f') w *= 3;
    total += w;
    if (r() * total < w) got = q;
  }
  if (got) {
    const guests = s.places.guests.get(got.id) ?? 0;
    s.places.guests.set(got.id, guests + 1); a.claim = got.id;
    const v = VISIT[got.kind]!, p = (got.kind === 'stall' ? s.places.customer(got, guests) : null) ?? s.places.spot(got.x, got.z, 1 + ((hash32(got.id) + guests) % 10));
    const face = yawTo(got.x - p.x, got.z - p.z);
    const fetch = got.kind === 'well' && (a.looks.sex === 'f' || a.role === 'slave');
    if (fetch) a.leg = -1; // the next stop is home, with the water
    return stop(p, v.pose, v.pose === 'talk' ? 'talking' : 'idle', v.secs[0] + r() * (v.secs[1] - v.secs[0]), { face, carry: fetch ? 'jar' : undefined });
  }
  for (let i = 0; i < 6; i++) {
    const n = s.game.city.nearestNode(cx + (r() - 0.5) * reach * 1.8, cz + (r() - 0.5) * reach * 1.8);
    if (Math.hypot(n.x - a.position.x, n.z - a.position.z) < 12) continue;
    return stop(s.places.spot(n.x, n.z, a.seed % 5), 'idle', 'idle', 3 + r() * 10);
  }
  const q = s.game.city.randomStreetPoint(r, a.district ?? undefined);
  return stop(s.places.spot(q.x, q.z), 'idle', 'idle', 4 + r() * 8);
}

function setStop(a: Agent, st: Stop) {
  a.stop = st; a.phase = 'go'; a.route = null; a.routeAt = -1e9; a.stuckN = 0;
  a.carry = st.carry ?? a.looks.carries ?? 'none';
}

function nextStop(s: NpcSystem, a: Agent) {
  if (a.where === 'about' && a.leg === -1) { a.leg = 0; setStop(a, stop(a.home, 'idle', 'idle', 3, { carry: 'jar' })); return; }
  setStop(a, chooseStop(s, a));
}

/** Common to both tiers: has the hour moved him on, is he done here? */
function plan(s: NpcSystem, a: Agent) {
  if (s.now >= a.thinkAt) {
    a.thinkAt = s.now + 1.5 + (a.id % 7) * 0.1;
    const was = a.postAt, w = whereNow(s, a);
    if (w !== a.where || (w === 'work' && was !== a.postAt)) { a.where = w; a.leg = 0; if (a.indoors && w !== 'home') s.comeOut(a); setStop(a, chooseStop(s, a)); }
  }
  if (!a.stop) setStop(a, chooseStop(s, a));
  if (a.phase === 'do' && s.now >= a.until) {
    if (a.where === 'procession' && a.leg === 1 && s.game.clock.hour < SETS_OUT + a.file * 0.02) { a.until = s.now + 1; return; }
    nextStop(s, a);
  }
}

function arrive(s: NpcSystem, a: Agent) {
  const st = a.stop!;
  a.phase = 'do'; a.route = null;
  a.until = s.now + st.secs;
  if (st.indoors) s.goIn(a);
}

/** Near the player: walks every step of it. */
export function tickDay(s: NpcSystem, a: Agent, dt: number) {
  if (a.yard) return s.house.live(a, dt);
  if (a.onRoof) return comeDown(s, a, dt);
  plan(s, a);
  if (a.where === 'procession' && a.d2 < 400) s.bark(a, L.HYMN, 0, true, 40);
  const st = a.stop!, p = a.position;
  const dx = st.x - p.x, dz = st.z - p.z, d = Math.hypot(dx, dz);
  if (a.phase === 'do') {
    if (d > 1.3) { a.phase = 'go'; return; }
    a.state = st.state; a.pose = st.pose;
    // Jostled off his mark: a man at his post goes back to it, anyone else is as well where he is.
    if (d > 0.45 && a.where === 'about') { st.x = p.x; st.z = p.z; }
    if (d > 0.45 && a.where !== 'about') steer(s, a, st.x, st.z, 0.7, dt); else stand(s, a, dt, st.face);
    if (a.post?.kind === 'stall' && a.where === 'work') callWares(s, a);
    else if (a.role === 'beggar' && a.d2 < 36) s.bark(a, L.BEG, 0, false, 25);
    return;
  }
  a.state = 'walking'; a.pose = 'idle';
  const speed = st.speed ?? a.walk;
  if (d < 0.5) return arrive(s, a);
  if (d < 9 && !a.route && s.straight(a, st)) {
    steer(s, a, st.x, st.z, speed, dt);
    unstick(s, a, dt);
    return;
  }
  if (!a.route) {
    if (s.now - a.routeAt < 0.5) return stand(s, a, dt);
    const r = s.path(p, st, false);
    if (r) { a.route = r; a.routeAt = s.now; }
    else if (r === null) { a.routeAt = s.now; if (++a.stuckN > 3) nextStop(s, a); }
    if (!a.route) return stand(s, a, dt);
  }
  if (followRoute(s, a, speed, dt)) { a.route = null; if (d < 2.5) arrive(s, a); }
  else if (!a.route) unstick(s, a, 2); // followRoute gave the way up
}

function unstick(s: NpcSystem, a: Agent, dt: number) {
  a.stuckT += dt;
  if (a.stuckT < 1.5) return;
  const p = a.position, made = Math.hypot(p.x - a.mx, p.z - a.mz);
  a.stuckT = 0; a.mx = p.x; a.mz = p.z;
  if (made > 0.35) { a.stuckN = 0; return; }
  if (++a.stuckN < 2) { a.slide = -a.slide; tryMove(s, a, Math.cos(a.id) * 0.1, Math.sin(a.id) * 0.1); return; }
  a.stuckN = 0;
  // Close enough will do; otherwise somewhere else, unless it is home or work he must reach.
  const st = a.stop!;
  if (Math.hypot(st.x - p.x, st.z - p.z) < 1.6) { st.x = p.x; st.z = p.z; arrive(s, a); }
  else if (a.where === 'about') nextStop(s, a);
  else { a.route = null; a.routeAt = -1e9; }
}

/** Far away: once a second, along the same streets, with no body. */
export function tickDayFar(s: NpcSystem, a: Agent, dt: number) {
  plan(s, a);
  const st = a.stop!;
  if (a.phase === 'do') { a.state = st.state; return; }
  a.state = 'walking';
  // Nobody sees them on their way home in the dark, so they are there.
  if (a.where === 'home' && dark(s)) { a.position.x = st.x; a.position.y = st.y; a.position.z = st.z; return arrive(s, a); }
  if (!a.route) {
    const r = s.path(a.position, st, false);
    if (r === undefined) return;
    if (r === null) { a.position.x = st.x; a.position.y = st.y; a.position.z = st.z; return arrive(s, a); }
    a.route = r; a.routeAt = s.now;
  }
  const x = a.position.x, z = a.position.z;
  if (a.route.advance((st.speed ?? a.walk) * FAR_PACE * dt, a.position)) { a.position.x = st.x; a.position.y = st.y; a.position.z = st.z; arrive(s, a); }
  else if (a.position.x !== x || a.position.z !== z) a.yaw = yawTo(a.position.x - x, a.position.z - z);
}

/** Put him where the hour wants him, at once (the start, a night slept through). */
export function placeByHour(s: NpcSystem, a: Agent) {
  a.where = whereNow(s, a);
  a.leg = Math.floor(a.rand() * 4); a.route = null; a.react = null; a.partner = null; a.chatAt = s.now + a.rand() * 30;
  if (a.where === 'procession') a.leg = 0;
  if (a.looks.age === 'child' && a.where === 'about') { const g = s.places.playground(a); a.position.x = g.x; a.position.z = g.z; }
  const st = chooseStop(s, a);
  setStop(a, st);
  a.position.x = st.x; a.position.y = st.y; a.position.z = st.z;
  a.yard = null; a.onRoof = false; a.hop = null; a.fall = 0; a.vx = a.vz = a.kx = a.kz = 0;
  a.yaw = st.face ?? a.rand() * 6.28;
  a.indoors = false; a.state = st.state;
  a.thinkAt = s.now + a.rand() * 1.5;
  arrive(s, a);
  if (!st.indoors) a.until = s.now + a.rand() * Math.min(st.secs, 40);
}

function callWares(s: NpcSystem, a: Agent) {
  if (a.d2 > 900 || s.now < a.callAt) return;
  a.callAt = s.now + 14 + a.rand() * 22;
  s.bark(a, L.wareLines(a.post?.what), 0, true);
}
