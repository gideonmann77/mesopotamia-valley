import type { NpcOrder, Vec3 } from '../../core/api';
import type { Agent } from './agent';
import * as L from './lines';
import { comeDown, lineClear, roofTravel, stand, startHop, steer, travel, tryClimb, tryMove, turn, yawTo } from './move';
import { Footing } from './footing';
import { Route } from './route';
import type { NpcSystem } from './system';

/** What people do when told: by the heat rules, by jobs, or by their own temper. */
const REACH = 1.2;
/** In reach this long, he has hold of him; and he calls on him to stand this long before he runs. */
const GRAB_TIME = 0.35, CALL_TIME = 1.3;
/** Seconds of chase after which a man of the ward is winded. */
const WIND = 40;
const SWING = 1.2;
const WINDUP = 0.4;
/** Chasers within this of one who sees the player know where he is: they shout. */
const SHOUT = 45;

export function beginOrder(s: NpcSystem, a: Agent, order: NpcOrder) {
  const was = a.chase;
  a.order = order;
  a.orderAt = s.now;
  a.route = null; a.routeAt = -1e9; a.stuckN = 0;
  a.chase = null;
  a.swinging = false; a.calmAt = s.now;
  a.leg = 0;
  if (a.react && a.react.kind !== 'down' && a.react.kind !== 'getup' && a.react.kind !== 'stumble' && a.react.kind !== 'hit') s.endReact(a);
  a.after = null;
  if (order.kind !== 'default' && a.indoors) s.comeOut(a);
  if (order.kind === 'chase') {
    const t = s.targetPos(order.target);
    a.chase = {
      phase: 'pursue', seenT: s.now, at: { x: (t ?? a.position).x, y: (t ?? a.position).y, z: (t ?? a.position).z }, since: s.now, searchEnd: 0, held: 0,
      ox: a.position.x, oz: a.position.z, nextAsk: 0, asked: false, start: s.now,
    };
    s.game.events.emit('chase-phase', { npc: a.id, phase: 'pursue' });
  } else if (was) s.game.events.emit('chase-phase', { npc: a.id, phase: 'ended' });
  if (order.kind === 'fight') a.swingAt = s.now + 0.5;
  if (order.kind === 'default') { a.where = null; a.stop = null; a.thinkAt = 0; }
}

function finish(s: NpcSystem, a: Agent, then: NpcOrder | undefined) {
  beginOrder(s, a, then ?? (a.scripted ? { kind: 'stay' } : { kind: 'default' }));
}

export function tickOrder(s: NpcSystem, a: Agent, dt: number) {
  const o = a.order;
  if (a.yard && o.kind !== 'default') s.house.leave(a, dt);
  switch (o.kind) {
    case 'default': return; // the day itself: daily.ts
    case 'goto':
      a.state = 'walking'; a.pose = 'idle';
      if (a.onRoof && !a.hop) return comeDown(s, a, dt);
      if (travel(s, a, o.to, o.run ? a.run : a.speed ?? a.walk, dt)) finish(s, a, o.then);
      return;
    case 'follow': return follow(s, a, o, dt);
    case 'stay': {
      a.state = o.anim === 'work' ? 'working' : 'idle';
      a.pose = (o.anim as Agent['pose'] | undefined) ?? 'idle';
      if (o.at && Math.hypot(o.at.x - a.position.x, o.at.z - a.position.z) > 0.6 && !a.onRoof) { a.state = 'walking'; travel(s, a, o.at, a.walk, dt); } else stand(s, a, dt, o.face);
      return;
    }
    case 'route': return route(s, a, o, dt);
    case 'flee': return flee(s, a, o.from === 'player' ? s.pl : o.from, o.to, o.run !== false, dt);
    case 'fight': return fight(s, a, o.target, dt);
    case 'chase': return chase(s, a, o, dt);
  }
}

function follow(s: NpcSystem, a: Agent, o: Extract<NpcOrder, { kind: 'follow' }>, dt: number) {
  const t = s.targetPos(o.target);
  a.state = 'following'; a.pose = 'idle';
  if (!t) return finish(s, a, undefined);
  if (a.onRoof) return comeDown(s, a, dt);
  const d = Math.hypot(t.x - a.position.x, t.z - a.position.z), keep = o.distance ?? 2.2;
  if (d < keep) return stand(s, a, dt, yawTo(t.x - a.position.x, t.z - a.position.z));
  // Hurries only as much as the gap asks.
  const speed = d > keep + 5 && o.run !== false ? a.run : Math.min(a.run, a.walk * 1.15 + Math.max(0, d - keep) * 1.7);
  travel(s, a, t, speed, dt, { replan: 0.5, reach: keep * 0.9 });
}

function route(s: NpcSystem, a: Agent, o: Extract<NpcOrder, { kind: 'route' }>, dt: number) {
  a.state = 'walking';
  const t = o.points[a.leg];
  if (!t) { if (o.loop && o.points.length > 1) { a.leg = 0; return; } return finish(s, a, undefined); }
  const p = a.position, dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z, flat = Math.hypot(dx, dz);
  const c = s.game.city;
  a.onRoof = Math.max(p.y, t.y) - c.heightAt(p.x, p.z) > 1 && !c.walkable(p.x, p.z);
  if (Math.abs(dy) > 0.8 && Math.abs(dy) > flat * 0.8) { // up or down: a ladder, a wall
    startHop(a, dy > 0 ? 'climb' : 'drop', { ...t }, Math.max(0.6, Math.abs(dy) / 2.2), t.y - c.heightAt(t.x, t.z) > 1);
    a.leg++;
    return;
  }
  const v = o.run ? a.run : a.speed ?? a.walk, step = v * dt;
  if (flat <= step + 0.02) { p.x = t.x; p.y = t.y; p.z = t.z; a.leg++; return; }
  const ux = dx / flat, uz = dz / flat;
  if (a.onRoof && flat > 1 && c.topAt(p.x + ux * 0.5, p.z + uz * 0.5) < p.y - 1.5) { // a gap: leap it
    for (let k = 1; k <= Math.min(flat, 6); k += 0.3) {
      const x = p.x + ux * k, z = p.z + uz * k, y = c.topAt(x, z);
      if (Math.abs(y - (p.y + (dy * k) / flat)) < 1.2) { startHop(a, 'jump', { x, y, z }, k / Math.max(v, 4.5), true); return; }
    }
  }
  a.vx = ux * v; a.vz = uz * v;
  p.x += ux * step; p.z += uz * step; p.y += (dy / flat) * step;
  if (!a.onRoof) p.y = Footing.ease(p.y, s.groundAt(a, p.x, p.z), dt);
  turn(a, yawTo(ux, uz), dt);
}

/** Run away: to a place, or by whatever streets lead farthest from the threat. */
export function flee(s: NpcSystem, a: Agent, from: Vec3, to: Vec3 | undefined, run: boolean, dt: number, done?: () => void) {
  a.state = 'fleeing'; a.pose = 'idle';
  if (a.yard && !a.yard.roof) return s.house.goIn(a); // shuts himself in a back room
  if (a.onRoof) return comeDown(s, a, dt);
  const v = run ? a.run : a.walk * 1.3, p = a.position;
  if (to) { if (travel(s, a, to, v, dt)) (done ?? (() => finish(s, a, undefined)))(); return; }
  const d = Math.hypot(p.x - from.x, p.z - from.z);
  if (d < 40) a.calmAt = s.now;
  if (s.now - a.calmAt > 3 || s.now - a.orderAt > 60) return (done ?? (() => finish(s, a, undefined)))();
  const r = a.route;
  // Cut off: the way ahead leads back past the threat.
  let bad = !r || r.done;
  if (r && !r.done && d < 12 && s.now - a.routeAt > 1.2) {
    const q = r.pts[r.i]!;
    bad = (q.x - p.x) * (from.x - p.x) + (q.z - p.z) * (from.z - p.z) > 0;
  }
  if (bad && s.now - a.routeAt > 0.4) {
    const pts = s.graph.fleePath(p, from);
    a.route = pts && pts.length > 1 ? new Route(pts) : null;
    a.routeAt = s.now;
  }
  if (a.route && !a.route.done) { travelRoute(s, a, v, dt); return; }
  steer(s, a, p.x + ((p.x - from.x) / (d || 1)) * 5, p.z + ((p.z - from.z) / (d || 1)) * 5, v, dt);
}

function travelRoute(s: NpcSystem, a: Agent, v: number, dt: number) {
  if (s.follow(a, v, dt)) a.route = null;
}

/** Swing when near; the blow lands 0.4 s after it is seen coming, if he is still in reach. */
function swing(s: NpcSystem, a: Agent, target: 'player' | number, d: number, min: number, max: number, cause: string) {
  if (!a.swinging && s.now >= a.swingAt && d < 1.45) {
    a.swinging = true; a.swingAt = s.now + WINDUP;
    s.playOnce(a, a.carry === 'stick' || a.carry === 'spear' ? 'strike' : 'punch', 0.8);
  } else if (a.swinging && s.now >= a.swingAt) {
    a.swinging = false; a.swingAt = s.now + SWING - WINDUP;
    if (d < 1.65) {
      const dmg = min + a.rand() * (max - min), t = s.targetPos(target)!;
      const dx = t.x - a.position.x, dz = t.z - a.position.z, l = Math.hypot(dx, dz) || 1;
      if (target === 'player') {
        s.game.player.damage(dmg, cause);
        s.game.player.impulse({ x: (dx / l) * 2.2, y: 0.5, z: (dz / l) * 2.2 });
        s.game.audio.play('punch', { at: a.position });
      } else s.hurt(target, dmg, { x: dx / l, y: 0, z: dz / l }, a.id);
    }
  }
}

function fight(s: NpcSystem, a: Agent, target: 'player' | number, dt: number) {
  const t = s.targetPos(target);
  a.state = 'fighting'; a.pose = 'idle';
  const other = target === 'player' ? null : s.byId(target);
  if (!t || (target === 'player' ? s.playerOut() : !other || other.state === 'down')) return finish(s, a, undefined);
  const dx = t.x - a.position.x, dz = t.z - a.position.z, d = Math.hypot(dx, dz);
  if (!a.scripted && (d > 18 || s.now - a.orderAt > 25)) { s.bark(a, L.CHASE_ANY, 2, true); return finish(s, a, undefined); }
  if (a.onRoof) return comeDown(s, a, dt);
  if (d > 1.15 && !a.swinging) travel(s, a, t, d > 3 ? a.run : Math.max(2.2, a.walk * 1.6), dt, { replan: 0.4, urgent: true, reach: 1 });
  else stand(s, a, dt, yawTo(dx, dz));
  if (Math.abs(t.y - a.position.y) < 1.5) swing(s, a, target, d, 8, 15, `a blow from ${s.label(a.id)}`);
}

function setPhase(s: NpcSystem, a: Agent, phase: 'pursue' | 'lost' | 'search') {
  const c = a.chase!;
  if (c.phase === phase) return;
  c.phase = phase; c.since = s.now; c.held = 0;
  s.game.events.emit('chase-phase', { npc: a.id, phase });
}

function chase(s: NpcSystem, a: Agent, o: Extract<NpcOrder, { kind: 'chase' }>, dt: number) {
  const c = a.chase!, p = a.position, t = s.targetPos(o.target);
  if (!t) return finish(s, a, undefined);
  a.state = c.phase === 'search' ? 'searching' : 'chasing';
  a.pose = 'idle';
  const player = o.target === 'player';
  if (player && s.playerHeld()) { // someone has him: stand round
    c.seenT = s.now;
    const d = Math.hypot(t.x - p.x, t.z - p.z);
    if (d > 2.2 && !a.onRoof) travel(s, a, t, a.walk * 1.5, dt, { reach: 2 }); else stand(s, a, dt, yawTo(t.x - p.x, t.z - p.z));
    return;
  }
  // A chaser looks all round him; what one sees, those in earshot know.
  const sees = player ? s.watchesPlayer(a) : Math.hypot(t.x - p.x, t.z - p.z) < 40;
  if (player) {
    const g = s.sighting;
    if (sees) { g.t = s.now; g.by = a.id; g.x = p.x; g.z = p.z; g.at.x = t.x; g.at.y = t.y; g.at.z = t.z; }
    else if (g.t > c.seenT && g.by !== a.id && s.now - g.t < 0.5 && Math.hypot(g.x - p.x, g.z - p.z) < SHOUT) {
      c.seenT = g.t; c.at.x = g.at.x; c.at.y = g.at.y; c.at.z = g.at.z;
      if (c.phase !== 'pursue') setPhase(s, a, 'pursue');
    }
  }
  if (sees) {
    c.seenT = s.now; c.at.x = t.x; c.at.y = t.y; c.at.z = t.z;
    if (c.phase !== 'pursue') { setPhase(s, a, 'pursue'); s.bark(a, L.CHASE[a.role] ?? L.CHASE_ANY, 2, true); }
  } else if (c.phase === 'pursue' && s.now - c.seenT > 1.2) setPhase(s, a, 'lost');
  if (o.leash && Math.hypot(p.x - c.ox, p.z - c.oz) > o.leash) { s.bark(a, L.GAVE_UP, 2, true); return finish(s, a, undefined); }

  if (c.phase === 'pursue') return pursue(s, a, t, player, o.target, dt);
  if (c.phase === 'lost') {
    if (a.onRoof) {
      const roof = c.at.y - s.game.city.heightAt(c.at.x, c.at.z) > 1.5;
      roofTravel(s, a, c.at.x, c.at.z, !roof, a.run * 0.8, dt);
      if (!roof || (Math.hypot(c.at.x - p.x, c.at.z - p.z) > 1.5 && s.now - c.since < 8)) return;
    } else if (climbAfter(s, a, c.at, s.now - c.since < 14)) return;
    else if (!travel(s, a, c.at, a.run * 0.92, dt, { urgent: true, reach: 1.5 }) && s.now - c.since < 14 && a.stuckN < 3) return;
    setPhase(s, a, 'search');
    c.searchEnd = s.now + (o.search ?? 25); c.nextAsk = s.now + 1; c.asked = false;
    a.until = s.now + 2; a.route = null;
    s.bark(a, L.LOST, 2, true);
    return;
  }
  search(s, a, dt);
}

/** He was last seen up there: a man of the watch goes up to look, by the wall below the place. */
function climbAfter(s: NpcSystem, a: Agent, at: Vec3, time: boolean): boolean {
  if (!time || a.role !== 'watch' || at.y - s.game.city.heightAt(at.x, at.z) < 1.5) return false;
  const dx = at.x - a.position.x, dz = at.z - a.position.z, d = Math.hypot(dx, dz) || 1;
  if (d > 16) return false;
  return tryClimb(s, a, dx / d, dz / d);
}

function pursue(s: NpcSystem, a: Agent, t: Vec3, player: boolean, target: 'player' | number, dt: number) {
  const c = a.chase!, p = a.position, city = s.game.city;
  const dx = t.x - p.x, dz = t.z - p.z, d = Math.hypot(dx, dz) || 1e-3;
  const level = Math.abs(t.y - p.y) < 1.5;
  if (a.rand() < dt / 5) s.bark(a, L.CHASE[a.role] ?? L.CHASE_ANY, 2, true);

  // "Iziz!": a man of the watch calls on him first, and gives him the time to obey or be gone.
  a.winded = s.now - c.start > WIND;
  if (player && a.role === 'watch' && s.now - c.start < CALL_TIME && d < 30 && !a.onRoof) {
    a.pose = 'point'; s.bark(a, L.CHASE[a.role] ?? L.CHASE_ANY, 3, true);
    return stand(s, a, dt, yawTo(dx, dz));
  }
  if (player && s.game.heat.struggle?.by === a.id && d < 0.95) return stand(s, a, dt, yawTo(dx, dz)); // his hand is on him

  if (level && a.role === 'soldier') {
    swing(s, a, target, d, 16, 24, 'a soldier\'s spear-butt');
    if (d < 1.1) return stand(s, a, dt, yawTo(dx, dz));
    // The blow is dealt on the run: he does not stop for it while the other flees.
    if (a.swinging && s.pl.speed < 2) return stand(s, a, dt, yawTo(dx, dz));
  } else if (level && d < REACH) {
    if (s.now >= a.grabAt) c.held += dt;
    if (c.held >= GRAB_TIME) {
      c.held = -1.2;
      if (!player) { const o = a.order; s.shoveFrom(target as number, { x: dx / d, y: 0, z: dz / d }, 2, a.id); if (a.order === o) finish(s, a, undefined); return; }
      s.playOnce(a, 'grab', 1.2);
      // One man's hold can be broken: whether it is the end is for the grapple rules to say.
      if (a.guard || a.scripted) s.game.events.emit('player-grabbed', { by: a.id });
      else return beginOrder(s, a, { kind: 'fight', target: 'player' }); // a robbed man settles it himself
    }
  } else if (c.held > 0) c.held = Math.max(0, c.held - 2 * dt);

  const high = player ? s.pl.high : t.y - city.heightAt(t.x, t.z) > 1.5;
  if (a.onRoof) return roofTravel(s, a, t.x, t.z, !high, a.run * 0.95, dt);
  if (high) {
    // Above them. Watchmen go up where the wall is low enough; the others wait under him.
    const ux = dx / d, uz = dz / d;
    if (d < 16) {
      if ((a.role === 'watch' || a.scripted) && a.role !== 'soldier') {
        if (tryClimb(s, a, ux, uz)) { s.bark(a, L.ROOF, 2, true); return; }
        steer(s, a, t.x, t.z, a.run * 0.8, dt);
        return;
      }
      if (tryMove(s, a, 0, 0) || d < 5 || !openAhead(s, a, ux, uz)) {
        a.pose = s.now % 4 < 2 ? 'point' : 'idle';
        stand(s, a, dt, yawTo(dx, dz));
        s.bark(a, L.ROOF, 1, true);
        return;
      }
    }
    travel(s, a, t, a.run, dt, { replan: 0.5, urgent: true, reach: 2 });
    return;
  }
  if (player && city.waterAt(t.x, t.z) && d < 14 && !openAhead(s, a, dx / d, dz / d)) {
    a.pose = 'point'; stand(s, a, dt, yawTo(dx, dz)); s.bark(a, L.WATER, 1, true); return;
  }
  // Ahead of him, not at him.
  const lead = player ? Math.min(0.7, d / 12) : 0;
  let gx = t.x + s.pl.vx * lead, gz = t.z + s.pl.vz * lead;
  if (!city.walkable(gx, gz)) { gx = t.x; gz = t.z; }
  if (d < 2.5 || lineClear(s, a, t.x, t.z, 22)) { a.route = null; a.routeAt = -1e9; steer(s, a, gx, gz, d < 1 ? Math.min(a.run, s.pl.speed + 0.5) : a.run, dt, undefined, false); return; }
  s.goal.x = gx; s.goal.y = t.y; s.goal.z = gz;
  travel(s, a, s.goal, a.run, dt, { replan: 0.35 + (a.id % 5) * 0.03, urgent: true, reach: 0.8 });
}

const openAhead = (s: NpcSystem, a: Agent, ux: number, uz: number) => s.game.city.walkable(a.position.x + ux * 0.9, a.position.z + uz * 0.9);

/** At the place he was last seen: look about, try the next corners, ask whoever is standing there. */
function search(s: NpcSystem, a: Agent, dt: number) {
  const c = a.chase!, p = a.position;
  if (s.now > c.searchEnd) { s.bark(a, L.GAVE_UP, 2); return finish(s, a, undefined); }
  if (a.onRoof) return comeDown(s, a, dt);
  if (s.now > c.nextAsk) {
    c.nextAsk = s.now + 1.5;
    const w = s.whoSaw(a);
    if (w) {
      c.at.x = w.sawX; c.at.y = w.sawY; c.at.z = w.sawZ;
      if (!w.react && (w.order.kind === 'default' || w.order.kind === 'stay')) s.setReact(w, 'gawk', 2.5, w.sawX, w.sawZ, true);
      s.bark(w, L.POINTED, 3, true);
      s.game.events.emit('player-pointed-out', { by: w.id, to: a.id, at: { ...c.at } });
      w.sawPlayerT = -1e9; // told once
      setPhase(s, a, 'lost');
      return;
    }
  }
  if (s.now < a.until) { a.pose = 'search'; stand(s, a, dt, a.yaw + Math.sin((s.now + a.id) * 1.7) * 0.9); return; }
  if (!a.route) {
    const r = a.rand, k = s.graph.size ? s.game.city.nearestNode(p.x + (r() - 0.5) * 50, p.z + (r() - 0.5) * 50) : null;
    const rt = k ? s.path(p, k, false) : null;
    if (rt) a.route = rt;
    else { a.until = s.now + 1.5; return; }
  }
  if (s.follow(a, a.walk * 1.9, dt) || a.stuckN >= 2) { a.route = null; a.stuckN = 0; a.until = s.now + 2 + a.rand() * 1.5; }
}
