import type { Action, CityApi, Npc, PersonData, Vec3 } from '../src/core/api';
import { mulberry32 } from '../src/core/rng';
import { NpcSystem } from '../src/npc/mind/system';
import * as rules from '../src/play/heat-systems';
import { visibilityOf } from '../src/player/motion';
import { T } from '../src/player/tuning';
import { fakeGame, nullBodies } from './npc-fakes';

/**
 * A chase in the real city with nobody at the keys: the real people, heat, dispatch, grapple and
 * judges, and in the player's place a man who runs as the player can (docs/v2/play.md §2, §5) and
 * knows what a competent player knows. Walls block sight; nothing is drawn.
 */
const DT = 1 / 60;
const flat = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.hypot(a.x - b.x, a.z - b.z);

export type Policy = 'flee' | 'stand';
export interface Outcome { seed: number; result: 'escaped' | 'caught' | 'neither'; seconds: number; unseenAt: number; grabs: number; climbed: boolean; seen: boolean; how: string; top: number }

export async function chase(city: CityApi, people: PersonData[], o: { seed: number; level: number; policy?: Policy; limit?: number }): Promise<Outcome> {
  const g: any = fakeGame({ people, hour: 10, day: 2, crowd: 45 });
  const rand = mulberry32(o.seed * 7919 + 17), me = g.me, noop = () => undefined;
  const down = new Set<Action>(), hit = new Set<Action>();
  g.city = city; g.rand = mulberry32(o.seed + 5);
  // Houses stop the eye; the ground is where the city says it is.
  g.physics.raycast = (p: Vec3, d: Vec3, dist: number) => {
    const l = Math.hypot(d.x, d.y, d.z) || 1;
    if (Math.abs(d.y / l) > 0.95) return null;
    for (let t = 0.4; t < dist; t += 0.4) {
      const x = p.x + (d.x / l) * t, y = p.y + (d.y / l) * t, z = p.z + (d.z / l) * t;
      if (city.buildingAt(x, z) >= 0 && y < city.topAt(x, z)) return { distance: t, point: { x, y, z }, normal: { x: 0, y: 0, z: 1 }, tag: { layer: 1 }, handle: 0 };
    }
    return null;
  };
  g.input = { down: (a: Action) => down.has(a), pressed: (a: Action) => hit.has(a), move: { x: 0, y: 1 } };
  Object.assign(g.ui, { toast: noop, banner: noop, addMarker: noop, removeMarker: noop, fade: async () => undefined });
  Object.assign(g.audio, { setTension: noop });
  g.look = { burst: noop, addLamp: () => ({ remove: noop, setPosition: noop }), material: noop };
  g.codex = { entry: () => null, discover: noop, has: () => false, found: [] };
  g.props = { held: null, near: () => [], get: () => null, remove: noop };
  g.wallet = { grains: 0, items: new Map(), has: () => false };
  g.jobs = { active: null, all: [] }; g.save.saveNow = noop; g.scene = { add: noop };
  me.setMode = (m: string) => { me.mode = m; };
  me.damage = (n: number) => { me.health -= n; if (me.health <= 0) me.mode = 'down'; };
  me.hindered = 1;
  let reel = 0;
  me.impulse = () => { reel = 0.3; }; // a blow breaks his stride

  const npcs = new NpcSystem({ bodies: nullBodies, fill: 120 });
  await npcs.init(g);
  const sys = rules.createRuleSystems().filter((s) => ['heat', 'grapple', 'judgment'].includes(s.name));
  for (const s of sys) await s.init?.(g);

  const near = city.plan.nodes.filter((n) => ['old_quarter', 'east_quarter'].includes(n.district ?? '') && city.walkable(n.x, n.z));
  const start = near[Math.floor(rand() * near.length)]!;
  Object.assign(me.position, { x: start.x, y: city.heightAt(start.x, start.z), z: start.z });
  let grabs = 0;
  g.events.on('player-grabbed', () => { grabs++; });

  let breath = 1, spent = false, rest = 0, path: Vec3[] = [], planned = -9, unseen = 0, unseenAt = -1, hiding = false, climbed = false, roof = false, sighted = false, climbing = 0, t = 0, top = 0;
  const men = () => npcs.pursuers() as Npc[];
  const plan = () => {
    planned = t; path = [];
    const all = men(), p = me.position; let best = -Infinity;
    const cand = city.plan.nodes.filter((n) => { const d = flat(n, p); return d > 45 && d < 120; });
    for (let i = 0; i < 26 && cand.length; i++) {
      const n = cand[Math.floor(rand() * cand.length)]!, w = city.findPath(p, n);
      if (!w || w.length > 200) continue;
      let close = 40;
      let run = 0, last = p as { x: number; z: number };
      for (const q of w.points.slice(1, 10)) { run += flat(last, q); last = q; for (const m of all) close = Math.min(close, flat(q, m.position) - run * 0.15); }
      const score = Math.min(close, 25) * 1.5 + Math.min(12, w.points.length) * 1.2 + (all.length ? Math.min(40, ...all.map((m) => flat(m.position, n))) / 4 : 0);
      if (score > best) { best = score; path = w.points.slice(1); }
    }
  };
  const step = () => {
    t += DT; hit.clear(); (g.clock as any).advance(DT); g.tick++;
    const p = me.position, all = men(), close = Math.min(99, ...all.filter((m) => Math.abs(m.position.y - p.y) < 2).map((m) => flat(m.position, p)));
    let v = 0, dx = 0, dz = 0;
    down.clear();
    const held = me.hindered < 1;
    if (o.policy !== 'stand' && me.mode === 'foot') {
      if (g.heat.seen) { unseen = 0; sighted = true; } else unseen += DT;
      if (sighted && unseen > 4 && unseenAt < 0) unseenAt = t;
      hiding = hiding ? !(g.heat.seen && close < 30) : unseen > 5 && close > 22;
      if (climbing > 0) { climbing -= DT; if (climbing <= 0) { roof = true; p.y = city.topAt(p.x, p.z); } }
      else if (held && Math.floor(t * 5) !== Math.floor((t - DT) * 5)) hit.add('sprint'); // hammers at the key five times a second
      if (!hiding && climbing <= 0) {
        down.add('sprint');
        if (roof) { // away from the nearest over the roofs, leaping the lanes
          let bs = -Infinity;
          for (let k = 0; k < 16; k++) {
            const a = (k * Math.PI) / 8, ux = Math.cos(a), uz = Math.sin(a);
            const gap = [1, 2, 3, 4].find((r) => city.buildingAt(p.x + ux * r, p.z + uz * r) >= 0 && Math.abs(city.topAt(p.x + ux * r, p.z + uz * r) - p.y) < 1.4);
            if (gap === undefined) continue;
            const q = { x: p.x + ux * 6, z: p.z + uz * 6 }, s = Math.min(60, ...all.map((m) => flat(m.position, q))) - gap + (dx * ux + dz * uz);
            if (s > bs) { bs = s; dx = ux; dz = uz; }
          }
          // Nowhere left to run up here, or a man on the same roof at his elbow: down into the lane.
          if (bs === -Infinity || (close < 3 && !held)) { roof = false; const n = city.nearestNode(p.x, p.z); p.x = n.x; p.z = n.z; }
        } else {
          const ahead = path[0] && all.some((m) => { const d = flat(m.position, p); return d < 14 && ((m.position.x - p.x) * (path[0]!.x - p.x) + (m.position.z - p.z) * (path[0]!.z - p.z)) / (d * (flat(path[0]!, p) || 1)) > 0.5; });
          if (!path.length || (ahead && t - planned > 1)) plan();
          while (path[0] && flat(path[0], p) < 1.2) path.shift();
          if (path[0]) { const d = flat(path[0], p); dx = (path[0].x - p.x) / d; dz = (path[0].z - p.z) / d; }
          // Cornered: up the wall, if it is one a man can climb.
          if (ahead && close < 7 && !held) for (let k = 0; k < 12; k++) {
            const x = p.x + Math.cos(k / 2) * 1.6, z = p.z + Math.sin(k / 2) * 1.6, rise = city.topAt(x, z) - p.y;
            if (city.buildingAt(x, z) >= 0 && rise > 0.9 && rise < 3.6) { p.x = x; p.z = z; climbing = 1.1; climbed = true; break; }
          }
        }
        // Breath: he runs when they are near and walks when they are not.
        const sprint = close < 30 || g.heat.seen;
        v = (sprint ? (spent ? T.jog : T.sprint) : T.walk) * me.hindered * (reel > 0 ? 0.35 : 1); reel -= DT;
        if (sprint && !spent) { breath -= DT / T.sprintStamina; rest = 0; } else { rest += DT; if (rest > 0.35) breath += (DT / T.refill) * 0.6 * (spent && sprint ? 0.4 : 1); }
        if (climbing > 0) v = 0;
      } else { down.add('crouch'); breath += DT / T.refill; }
      breath = Math.max(0, Math.min(1, breath));
      if (breath <= 0) spent = true; else if (breath > T.exhaustedUntil) spent = false;
      if (hiding) path = [];
    }
    me.velocity.x = dx * v; me.velocity.z = dz * v;
    p.x += dx * v * DT; p.z += dz * v * DT;
    if (roof) { if (city.buildingAt(p.x, p.z) >= 0) p.y = city.topAt(p.x, p.z); } else if (climbing <= 0) p.y = city.heightAt(p.x, p.z);
    if (v) me.yaw = Math.atan2(-dx, -dz);
    Object.assign(me.eye, { x: p.x, y: p.y + 1.62, z: p.z });
    me.crouching = hiding; me.sprinting = v > 5;
    if (g.tick % 10 === 0) me.visibility = visibilityOf({ daylight: 1, moonAge: 0, crouching: hiding, reeds: false, crowd: npcs.near(p, 4).length });
    npcs.fixedUpdate(DT);
    for (const s of sys) s.fixedUpdate?.(DT);
    top = Math.max(top, g.heat.level);
  };

  for (let i = 0; i < 60; i++) step();
  t = 0;
  // Four shekels' worth before a neighbour's eyes; for the garrison, a good deal more.
  if (o.level === 2) g.events.emit('crime-witnessed', { kind: 'theft', value: 720, what: 'a mina of tin', at: { ...me.position }, witness: npcs.list[0]!.id });
  else g.heat.add([0, 12, 30, 55, 95, 145][o.level]!, 'test');
  const limit = o.limit ?? 600;
  let result: Outcome['result'] = 'neither';
  while (t < limit) {
    step();
    if (me.mode !== 'foot') { result = 'caught'; break; }
    if (o.policy !== 'stand' && g.heat.level === 0) { result = 'escaped'; break; }
  }
  if (!Number.isFinite(me.position.x)) throw new Error('the runner left the world');
  return { seed: o.seed, result, seen: sighted, seconds: Math.round(t), unseenAt: Math.round(unseenAt), grabs, climbed, how: me.mode, top };
}
