import { hash32, rng, type Rng } from '../../core/rng';
import type { Boat, Game, Npc, Vec2, Vec3 } from '../../core/api';
import { hold, Puppet, type Cast } from '../cast';
import type { Ropes, Thing, Things } from '../things';
import { Trail, type Along } from '../trail';
import { bankAt, flat, ground, inView, standAt, yawTo } from '../util';
import type { WaterWays } from '../water';
import { about } from './schedule';

/**
 * Boats under way (bible §5 "Boats"; codex transport_costs): coracles and reed boats poled along
 * the canal, cargo towed upstream by a gang on the bank and floated down under a steering oar, a
 * ferry at the kārum, fishers at first light. Every hull always moves on its line; the people in it
 * are there only while the player is near enough to see them.
 */
const NEAR = 125, FAR = 155;
const LENGTH = { coracle: 1.9, reed_boat: 5.4, cargo_boat: 10.5 } as const, BEAM = { coracle: 1.9, reed_boat: 1.3, cargo_boat: 3 } as const;

export interface Lane { id: string; trail: Trail; /** True if going up the line is going against the stream. */ up: boolean; /** Metres to the right of the middle a boat keeps. */ keep: number; /** Where the haulers walk, by the metre of the lane; null = no path on the bank there. */ bank: (Vec3 | null)[] }
type Trade = 'pole' | 'cargo' | 'ferry' | 'fish';
interface Crewed {
  n: number; trade: Trade; kind: Boat['kind']; lane: Lane; boat: Boat; s: number; dir: 1 | -1; wait: number; v: number; side: number;
  held: number; crew: { p: Puppet; at: 'pole' | 'stern' | 'bow' | 'side' }[]; gang: Puppet[]; lead: { x: number; z: number } | null; r: Rng; spoke: number; lost: number; net: Thing | null; cast: number; swim: Npc | null; porters: { n: Npc; to: boolean; t: number }[]; seen: boolean;
}

/** Lines through the water between the places boats go, worked out from the plan. */
export function lanesOf(g: Pick<Game, 'city'>, w: WaterWays): Lane[] {
  const c = g.city, out: Lane[] = [], plan = c.plan;
  const middle = (id: string) => { const b = plan.water.find((q) => q.id === id); if (!b) return null; const o = b.outline; return { x: o.reduce((a, q) => a + q.x, 0) / o.length, z: o.reduce((a, q) => a + q.z, 0) / o.length }; };
  const quay = c.quays?.find((q) => q.id === 'karum')?.line, km = quay ? { x: (quay[0]!.x + quay[quay.length - 1]!.x) / 2 - 8, z: (quay[0]!.z + quay[quay.length - 1]!.z) / 2 } : null;
  const gate = (re: RegExp) => plan.wall.gates.find((q) => re.test(q.id)) ?? null;
  const lane = (id: string, a: Vec2 | null, b: Vec2 | null, room: number, keep: number, up = false) => {
    if (!a || !b) return;
    const A = w.near(a.x, a.z, room, 90), B = w.near(b.x, b.z, room, 90, A ? w.partAt(A.x, A.z) : 0), r = A && B ? w.route(A, B) : null;
    if (!r || r.length < 4) return;
    const lvl = c.waterAt(r[0]!.x, r[0]!.z)?.level ?? -0.8, trail = new Trail(r.map((p) => ({ x: p.x, y: lvl, z: p.z })));
    out.push({ id, trail, up, keep, bank: up || id === 'canal' ? bankOf(g, trail) : [] });
  };
  const nh = middle('north_harbour'), wh = middle('west_harbour'), mouth = gate(/canal/), south = gate(/south/);
  lane('canal', nh, mouth ? { x: mouth.x - 60, z: mouth.z + 70 } : middle('canal_mouth'), 1, 0.7);
  // Up the moat from the quay to the harbour is up the stream, and from the river to the quay likewise.
  lane('moat_north', km, nh, 3, 3, true);
  lane('moat_south', south ? { x: south.x + 90, z: south.z + 60 } : null, km, 3, 3, true);
  lane('west', wh, mouth ? { x: mouth.x - 230, z: mouth.z + 90 } : null, 2, 2);
  if (quay && km) { // the ferry: from the quay straight over to the wall side
    const q = { x: km.x, z: km.z - 45 }, a = w.near(q.x + 4, q.z, 1, 14);
    let b: Vec2 | null = null;
    if (a) for (let d = 4; d < 34; d += 1) if (w.wet(a.x - d, a.z)) b = { x: a.x - d, z: a.z }; else break;
    if (a && b && flat(a, b) > 8) { const y = c.waterAt(a.x, a.z)?.level ?? -0.8; out.push({ id: 'ferry', trail: new Trail([{ ...a, y }, { ...b, y }]), up: false, keep: 0, bank: [] }); }
  }
  for (const [id, m] of [['fish_north', nh], ['fish_west', wh]] as const) { // round and round the harbour
    if (!m) continue;
    const mid = w.near(m.x, m.z, 8, 70) ?? w.near(m.x, m.z, 5, 70);
    if (!mid) continue;
    const R = Math.max(5, Math.min(22, w.clear(mid.x, mid.z) - 4)), ring: Vec3[] = [];
    for (let k = 0; k <= 16; k++) { const a = (k / 16) * Math.PI * 2; ring.push({ x: mid.x + Math.cos(a) * R, y: -0.8, z: mid.z + Math.sin(a) * R }); }
    if (ring.every((p, i) => !i || dry(w, ring[i - 1]!, p))) out.push({ id, trail: new Trail(ring), up: false, keep: 0, bank: [] });
  }
  return out;
}
const dry = (w: WaterWays, a: Vec2, b: Vec2) => { const n = Math.ceil(flat(a, b)); for (let i = 0; i <= n; i++) if (!w.wet(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false; return true; };

/** Where a gang can walk beside this water: the first firm ground beyond the bank, on whichever side has more of it. */
function bankOf(g: Pick<Game, 'city'>, t: Trail): (Vec3 | null)[] {
  const c = g.city, n = Math.floor(t.length / 4), sides: (Vec3 | null)[][] = [[], []], p: Along = { x: 0, y: 0, z: 0, yaw: 0 };
  for (let i = 0; i <= n; i++) {
    t.at(i * 4, p);
    const rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw), y = p.y;
    for (const k of [0, 1]) {
      let hit: Vec3 | null = null;
      for (let d = 2; d < 27 && !hit; d += 1) {
        const s = k ? -1 : 1, x = p.x + rx * d * s, z = p.z + rz * d * s;
        if (!c.waterAt(x, z) && c.walkable(x, z) && c.walkable(x + rx * 1.2 * s, z + rz * 1.2 * s) && c.heightAt(x, z) < y + 6) hit = ground(c, x + rx * 0.6 * s, z + rz * 0.6 * s);
        else if (c.buildingAt(x, z) >= 0) break;
      }
      sides[k]!.push(hit);
    }
  }
  const good = (l: (Vec3 | null)[]) => l.filter(Boolean).length;
  return good(sides[0]!) >= good(sides[1]!) ? sides[0]! : sides[1]!;
}

const LINES = {
  taken: ['My boat! Šarrāqum! Thief!', 'Thief! He threw me in the water! Šarrāqum!'],
  ram: ['Are you blind? This is a boat!', 'Mind my side! That is fresh bitumen!', 'Pole on the right, you ox!'],
  hail: ['Lū šalmāta! Good water today.', 'Keep to the right, friend.', 'Slow water. Slow barley.'],
  gang: ['Pull, brothers! Pull!', 'And pull! And breathe! And pull!', 'Lean on it!'],
  land: ['Mind the plank! That is barley, not mud!', 'Sixty sacks, and the toll-man counts sixty-one.'],
  fish: ['Hush. You frighten them.', 'Nūnū! There, there, under the reeds!'],
};

export class BoatTraffic {
  readonly boats: Crewed[] = [];
  private t = 0;
  private a: Along = { x: 0, y: 0, z: 0, yaw: 0 }; private v: Vec3 = { x: 0, y: 0, z: 0 };
  constructor(private g: Game, private cast: Cast, private things: Things, readonly lanes: Lane[], seed: number) {
    const lane = (id: string) => lanes.find((l) => l.id === id);
    const plan: [string, Trade, Boat['kind'], number][] = [
      ['canal', 'pole', 'coracle', 0.1], ['canal', 'pole', 'reed_boat', 0.35], ['canal', 'pole', 'coracle', 0.62], ['canal', 'pole', 'reed_boat', 0.85],
      ['moat_north', 'cargo', 'cargo_boat', 0.25], ['moat_south', 'cargo', 'cargo_boat', 0.8], ['moat_north', 'pole', 'reed_boat', 0.05], ['moat_south', 'pole', 'coracle', 0.9],
      ['west', 'pole', 'reed_boat', 0.2], ['ferry', 'ferry', 'reed_boat', 0], ['fish_north', 'fish', 'coracle', 0], ['fish_north', 'fish', 'coracle', 0.5], ['fish_west', 'fish', 'coracle', 0.3],
    ];
    plan.forEach(([id, trade, kind, at], n) => {
      const l = lane(id);
      if (!l || !g.boats.pilot) return;
      const r = rng(hash32(seed, 'boat-traffic', n)), s = l.trail.length * at;
      l.trail.at(s, this.a);
      const boat = g.boats.spawn(kind, { x: this.a.x, y: this.a.y, z: this.a.z }, this.a.yaw, { owner: null, moored: false });
      const b: Crewed = { n, trade, kind, lane: l, boat, s, dir: trade === 'cargo' || r.chance(0.5) ? 1 : -1, wait: 0, v: 0, side: 0, held: 0, crew: [], gang: [], lead: null, r, spoke: 0, lost: 0, net: null, cast: 4 + r() * 6, swim: null, porters: [], seen: false };
      b.side = l.keep;
      this.boats.push(b);
      this.aim(b, 0);
    });
  }

  /** Going up the stream with a gang on the rope? */
  towed(b: Crewed) { return b.trade === 'cargo' && b.lane.up && b.dir === 1 && b.wait <= 0; }
  private pace(b: Crewed) { return b.trade === 'cargo' ? (this.towed(b) ? 0.85 : 1.15) : b.trade === 'fish' ? 0.35 : b.trade === 'ferry' ? 1.1 : (b.kind === 'coracle' ? 1.15 : 1.6) * (b.lane.up && b.dir === 1 ? 0.8 : 1); }

  fixedUpdate(dt: number, hour: number) {
    this.t += dt;
    const me = this.g.player.position, tick = this.g.tick;
    for (const b of this.boats) {
      if (b.lost > 0) { this.robbed(b, dt, me); continue; }
      const on = about(b.trade === 'fish' ? 'fishers' : b.trade === 'cargo' ? 'tow' : 'boats', b.trade === 'fish' ? b.n % 3 : b.trade === 'cargo' ? b.n % 2 : b.n % 9, b.trade === 'fish' ? 3 : b.trade === 'cargo' ? 2 : 9, hour);
      const d = flat(b.boat.position, me);
      if (tick % 30 === b.n % 30) this.tier(b, d, on, me);
      // Those who are not out at this hour lie where they are; nobody is aboard.
      if (!on && !b.crew.length) { if (!b.boat.moored) this.g.boats.castOff?.(b.boat.id, false); continue; }
      if (b.wait > 0) { b.wait -= dt; b.v = 0; if (b.wait <= 0) this.turnRound(b); }
      else {
        const want = on && !this.obstructed(b, d, dt) && this.crewAble(b) ? this.pace(b) : 0;
        b.v += (want - b.v) * Math.min(1, dt * 0.7);
        b.s += b.v * b.dir * dt;
        const ring = b.trade === 'fish', L = b.lane.trail.length;
        if (ring) b.s = (b.s + L) % L;
        else if (b.s <= 1 || b.s >= L - 1) { b.s = Math.max(1, Math.min(L - 1, b.s)); b.wait = b.trade === 'cargo' ? 75 : b.trade === 'ferry' ? 14 : 12 + b.r() * 20; }
      }
      if (!this.aim(b, dt)) { this.taken(b); continue; }
      if (d < FAR + 10) this.people(b, dt, d, me);
    }
  }

  private turnRound(b: Crewed) { b.dir = b.dir === 1 ? -1 : 1; if (b.trade === 'cargo') this.dismissGang(b); }
  private aim(b: Crewed, dt: number): boolean {
    // Facing down the line or up it, each keeps to his own right.
    const side = b.lane.keep * (b.dir === 1 ? 1 : -1);
    b.side += (side - b.side) * Math.min(1, dt * 0.5);
    b.lane.trail.at(b.s, this.a, b.side);
    const half = LENGTH[b.kind] * 0.6, yaw = b.lane.trail.yaw(b.s, half) + (b.dir === 1 ? 0 : Math.PI);
    return this.g.boats.pilot!(b.boat.id, { x: this.a.x, z: this.a.z, yaw, speed: b.v });
  }

  /** Another hull in the way: he waits, or after a while edges by. */
  private obstructed(b: Crewed, d: number, dt: number): boolean {
    if (d > 90) return false;
    const p = b.boat.position, yaw = b.boat.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw), mine = this.g.player.boat;
    let stop = false;
    for (const o of this.g.boats.near(p, 16)) {
      if (o.id === b.boat.id || o.moored) continue;
      const dx = o.position.x - p.x, dz = o.position.z - p.z, ahead = dx * fx + dz * fz, across = Math.abs(-dx * fz + dz * fx);
      if (ahead > 0.3 && ahead < (LENGTH[b.kind] + LENGTH[o.kind]) / 2 + 2.6 && across < (BEAM[b.kind] + BEAM[o.kind]) / 2 + 0.35) {
        const other = this.boats.find((q) => q.boat === o);
        // Two bows on: the one with the higher number holds back; anybody holds back for the player.
        if (o.id === mine || !other || Math.cos(o.yaw - yaw) > 0 || other.n < b.n) stop = true;
      }
    }
    b.held = stop ? b.held + dt : Math.max(0, b.held - dt * 2);
    return stop && b.held < 7;
  }
  private crewAble(b: Crewed) { return !b.crew.length || b.crew[0]!.p.able; }

  // ── the people ──

  private tier(b: Crewed, d: number, on: boolean, me: Vec3) {
    const p = b.boat.position;
    if (!b.crew.length && d < NEAR && on && (d > 30 || !inView(this.g, p)) && this.cast.room(b.trade === 'cargo' ? 2 : 1)) {
      const man = (at: 'pole' | 'stern' | 'bow' | 'side', role: 'boatman' | 'fisher' | 'townsperson') => {
        const k = b.crew.length, w = this.cast.spawn({ role, name: role === 'townsperson' ? 'a passenger' : `${role} ${b.n}.${k}`, position: { ...p }, looks: { sex: 'm', age: k ? 'young' : 'adult', dress: role === 'townsperson' ? 'wrap' : 'loincloth', carries: 'none' } });
        if (w) b.crew.push({ p: new Puppet(this.g, w.id), at });
        return w;
      };
      const first = man(b.trade === 'cargo' ? 'stern' : 'pole', b.trade === 'fish' ? 'fisher' : 'boatman');
      if (first) b.boat.owner = first.id;
      if (b.trade === 'cargo' || (b.trade === 'ferry' && b.r.chance(0.7))) man('bow', b.trade === 'ferry' ? 'townsperson' : 'boatman');
      if (b.trade === 'fish') b.net ??= this.things.add('net');
      b.net?.show(false);
    } else if (b.crew.length && (d > FAR || (!on && d > 45 && !inView(this.g, p)))) this.unman(b);
    if (this.towed(b) && b.crew.length && !b.gang.length && d < NEAR - 15 && this.cast.room(4)) this.hire(b);
    if (b.gang.length && (d > FAR - 10 || !this.towed(b))) this.dismissGang(b);
    if (b.trade === 'cargo' && b.wait > 20 && d < 70 && !b.porters.length && this.cast.room(3)) this.unload(b);
    if (b.porters.length && (b.wait <= 0 || d > 100)) { for (const q of b.porters) this.cast.dismiss(q.n.id); b.porters = []; }
    void me;
  }
  private unman(b: Crewed) { for (const c of b.crew) this.cast.drop(c.p.id); b.crew = []; b.boat.owner = null; b.net?.remove(); b.net = null; this.dismissGang(b, true); for (const q of b.porters) this.cast.drop(q.n.id); b.porters = []; }
  private dismissGang(b: Crewed, now = false) { for (const p of b.gang) if (now) this.cast.drop(p.id); else this.cast.dismiss(p.id); b.gang = []; b.lead = null; }

  private people(b: Crewed, dt: number, d: number, me: Vec3) {
    b.spoke -= dt;
    const fish = b.trade === 'fish';
    for (const c of b.crew) {
      const v = this.g.boats.crewSpot!(b.boat.id, c.at, this.v), seat = b.kind === 'coracle' ? 0 : 0.02;
      const casting = fish && b.cast < 1.6;
      const anim = !c.p.able ? 'cower' : c.at === 'pole' ? (casting ? 'wave' : b.v > 0.15 || b.kind === 'coracle' ? 'pole' : 'idle') : c.at === 'stern' ? 'pole' : 'idle';
      // The poler leans to the side his pole is on; the man in the bow looks ahead.
      c.p.put(v.x, v.y + seat, v.z, b.boat.yaw + (c.at === 'bow' ? 0.15 : 0), anim, true);
    }
    if (fish && b.crew.length) {
      b.cast -= dt;
      const yaw = b.boat.yaw + 0.5, r = 2.6, x = b.boat.position.x - Math.sin(yaw) * r, z = b.boat.position.z - Math.cos(yaw) * r, y = b.boat.position.y;
      if (b.cast < 0.9 && b.cast > 0) { const k = 1 - b.cast / 0.9; b.net?.show(true); b.net?.set(b.boat.position.x - Math.sin(yaw) * r * k, y + 1.4 * (1 - k * k) + 0.4 * Math.sin(k * 3), b.boat.position.z - Math.cos(yaw) * r * k, yaw + k * 2); }
      if (b.cast <= 0) { b.cast = 9 + b.r() * 9; b.net?.show(false); this.g.look.burst('splash', { x, y, z }, { count: 14, spread: 1 }); this.g.audio.play('splash', { at: { x, y, z } }); }
      if (d < 11 && b.spoke <= 0) this.speak(b, LINES.fish, 50);
      return;
    }
    if (b.gang.length) this.haul(b, d);
    if (b.porters.length) this.carry(b, dt);
    if (d < 9 && b.spoke <= 0 && b.crew.length && b.v > 0.1) this.speak(b, LINES.hail, 90);
    // Rammed by the player's own boat.
    if (b.held > 0 && this.g.player.boat !== null && flat(me, b.boat.position) < LENGTH[b.kind] / 2 + 2.2 && b.spoke < 60 && b.crew.length) this.speak(b, LINES.ram, 75);
  }
  private speak(b: Crewed, l: readonly string[], rest: number, who = b.crew[0]?.p.id) { b.spoke = rest; if (who !== undefined) this.g.npcs.say(who, b.r.pick(l), { shout: true, ambient: true }); }

  // ── the rope ──

  private hire(b: Crewed) {
    if (!this.pathAt(b, b.s + 16)) return;
    const n = 3 + (b.n % 2);
    for (let i = 0; i < n; i++) {
      const p = this.pathAt(b, b.s + 14 + i * 1.5) ?? this.pathAt(b, b.s + 16)!;
      const w = this.cast.spawn({ role: 'porter', name: `hauler ${b.n}.${i}`, position: { ...p }, looks: { sex: 'm', age: i % 3 === 2 ? 'young' : 'adult', dress: 'loincloth', build: 'heavy', carries: 'none', headgear: i % 2 ? 'headband' : 'none' } });
      if (w) b.gang.push(new Puppet(this.g, w.id));
    }
  }
  /** The towpath beside metre `s` of the lane, smoothed between its marks. */
  private pathAt(b: Crewed, s: number): Vec3 | null {
    const k = s / 4, i = Math.floor(k), p = b.lane.bank[i], q = b.lane.bank[i + 1] ?? p;
    if (!p || !q || flat(p, q) > 9) return p ?? null;
    const t = k - i, x = p.x + (q.x - p.x) * t, z = p.z + (q.z - p.z) * t;
    return { x, y: this.g.city.heightAt(x, z), z };
  }
  private haul(b: Crewed, d: number) {
    let first: Vec3 | null = null;
    for (let i = 0; i < b.gang.length; i++) {
      const p = this.pathAt(b, b.s + 14 + i * 1.5), q = this.pathAt(b, b.s + 16 + i * 1.5);
      if (!p || !q) continue;
      const moving = b.v > 0.1;
      b.gang[i]!.put(p.x, p.y, p.z, moving && flat(p, q) > 0.2 ? yawTo(p, q) : b.gang[i]!.npc?.yaw ?? 0, moving ? 'walk' : 'idle');
      first ??= p;
    }
    if (b.spoke <= 0 && b.v > 0.2 && d < 60) { this.speak(b, LINES.gang, 22 + b.r() * 14, b.gang[b.gang.length - 1]!.id); this.g.audio.play('tow_chant', { at: b.gang[0]!.npc?.position }); }
  }
  /** Called once a frame. */
  draw(ropes: Ropes) {
    for (const b of this.boats) {
      if (!b.gang.length) continue;
      const men = b.gang.map((p) => p.npc?.position).filter((p): p is Vec3 => !!p);
      if (!men.length) continue;
      const y = b.boat.position, L = LENGTH[b.kind] * 0.36, from = { x: y.x - Math.sin(b.boat.yaw) * L, y: y.y + 1.5, z: y.z - Math.cos(b.boat.yaw) * L };
      let a = from;
      men.forEach((p, i) => { const h = { x: p.x, y: p.y + 1.25, z: p.z }; ropes.put(a, h, i ? 0.05 : Math.max(0.12, 0.5 - b.v * 0.4)); a = h; });
    }
  }

  // ── at the quay ──

  private unload(b: Crewed) {
    const c = this.g.city, side = standAt(c, b.boat.position, 0, 16);
    if (flat(side, b.boat.position) > 14) return;
    for (let i = 0; i < 3; i++) {
      const w = this.cast.spawn({ role: 'porter', name: `quay porter ${i}`, position: standAt(c, { x: side.x + i, z: side.z + 3 }), looks: { sex: 'm', age: 'adult', dress: 'kilt', carries: 'none' } });
      if (w) b.porters.push({ n: w, to: false, t: i * 2.5 });
    }
    if (b.spoke < 40) this.speak(b, LINES.land, 45);
  }
  /** From the boat's side up to a heap inland and back, with a sack on the shoulder one way. */
  private carry(b: Crewed, dt: number) {
    const c = this.g.city, P = b.boat.position;
    b.porters.forEach((q, i) => {
      q.t -= dt;
      if (q.t > 0 || q.n.state === 'down' || q.n.state === 'stunned') return;
      const o = this.g.npcs.orderOf?.(q.n.id);
      if (o && o.kind === 'goto') return;
      const side = standAt(c, { x: P.x, z: P.z + (i - 1) * 1.6 }, 0, 16), n = c.nearestNode(side.x + (side.x - P.x) * 5, side.z + (side.z - P.z) * 5), heap = standAt(c, { x: n.x + i, z: n.z });
      if (q.to) { hold(q.n, i === 1 ? 'jar' : 'sack'); this.g.npcs.order(q.n.id, { kind: 'goto', to: heap }); } else { hold(q.n, 'none'); this.g.npcs.order(q.n.id, { kind: 'goto', to: side }); }
      q.to = !q.to; q.t = 2.5;
    });
  }

  // ── the player takes one ──

  private taken(b: Crewed) {
    b.lost = 1; b.porters.forEach((q) => this.cast.dismiss(q.n.id)); b.porters = [];
    this.dismissGang(b); b.net?.remove(); b.net = null;
    const g = this.g, p = b.boat.position;
    b.crew.forEach((c, i) => {
      const n = c.p.npc;
      if (!n) return;
      const k = i ? -1 : 1, x = p.x + Math.cos(b.boat.yaw) * k * (BEAM[b.kind] / 2 + 1), z = p.z - Math.sin(b.boat.yaw) * k * (BEAM[b.kind] / 2 + 1);
      g.look.burst('splash', { x, y: p.y, z }, { count: 26 }); g.audio.play('splash_big', { at: p });
      n.position.x = x; n.position.z = z;
      if (!i) g.npcs.say(n.id, b.r.pick(LINES.taken), { shout: true });
    });
  }
  /** Overboard: they swim for the bank, stand there dripping, and shake their fists. */
  private robbed(b: Crewed, dt: number, me: Vec3) {
    b.lost += dt;
    const c = this.g.city;
    for (const m of b.crew) {
      const n = m.p.npc;
      if (!n) continue;
      const w = c.waterAt(n.position.x, n.position.z), bank = w && c.heightAt(n.position.x, n.position.z) < w.level - 0.05 ? bankAt(c, n.position) : null;
      if (!w || !bank) { if (m.at !== 'side') { m.at = 'side'; this.g.npcs.order(n.id, { kind: 'stay', anim: 'shout', face: yawTo(n.position, me) }); } continue; }
      const to = bank, d = flat(n.position, to) || 1, v = 1.1 * dt;
      m.p.put(n.position.x + ((to.x - n.position.x) / d) * v, w.level - 0.25, n.position.z + ((to.z - n.position.z) / d) * v, yawTo(n.position, to), 'swim', true);
    }
    if (b.lost > 25) { for (const m of b.crew) this.cast.dismiss(m.p.id); b.crew = []; }
    // The hull is the player's trouble now. Another takes its trade when he is well away.
    if (b.lost > 60 && this.g.player.boat !== b.boat.id && flat(b.lane.trail.at(b.s, this.a), me) > 200) {
      this.g.boats.castOff?.(b.boat.id, false);
      b.boat = this.g.boats.spawn(b.kind, { x: this.a.x, y: this.a.y, z: this.a.z }, this.a.yaw, { owner: null, moored: false });
      b.lost = 0; b.v = 0; this.aim(b, 0);
    }
  }
}
