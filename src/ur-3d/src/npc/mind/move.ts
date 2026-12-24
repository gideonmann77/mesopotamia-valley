import * as L from './lines';
import { Footing } from './footing';
import { roundStall } from './stalls';
import type { Vec3 } from '../../core/api';
import type { Agent, Hop } from './agent';
import { inYard } from './household';
import { Route } from './route';
import type { NpcSystem } from './system';

/** Getting about: path following, steering round people and walls, climbing. */
const TURN = 9;
const near = new Int32Array(24);
/** Directions tried, in radians off the wanted one, when the way is blocked. */
const TRY = [0.6, 1.1, 1.55, 2.1];
export const MAX_CLIMB = 4.2;

export function yawTo(dx: number, dz: number): number { return Math.atan2(-dx, -dz); }

export function turn(a: Agent, yaw: number, dt: number, rate = TURN) {
  let d = (yaw - a.yaw) % (2 * Math.PI);
  if (d > Math.PI) d -= 2 * Math.PI; else if (d < -Math.PI) d += 2 * Math.PI;
  a.yaw += d * Math.min(1, rate * dt);
}

/** May he put his feet there? On a roof: a surface at about his height. */
function open(s: NpcSystem, a: Agent, x: number, z: number): boolean {
  const c = s.game.city;
  if (a.yard && !inYard(a.yard, x, z)) return false;
  if (a.yard && !a.yard.roof) return true;
  if (a.onRoof) return Math.abs(c.topAt(x, z) - a.position.y) < 0.95;
  return c.walkable(x, z) && !s.stallAt(x, z);
}

/** On a bridge, a stair or in a gate the street graph knows better than the ground does. */
function onWay(a: Agent, x: number, z: number): boolean {
  const r = a.route;
  if (!r || a.onRoof || a.yard || r.done || r.i < 1) return false;
  const p = r.pts[r.i - 1]!, q = r.pts[r.i]!;
  const dx = q.x - p.x, dz = q.z - p.z, l2 = dx * dx + dz * dz;
  if (l2 < 0.01) return false;
  const t = ((x - p.x) * dx + (z - p.z) * dz) / l2;
  if (t < -0.02 || t > 1.02) return false;
  return Math.hypot(p.x + dx * t - x, p.z + dz * t - z) < 0.6;
}

/** Take a step of (mx, mz), sliding round what is in the way. Returns the distance made. */
export function tryMove(s: NpcSystem, a: Agent, mx: number, mz: number): number {
  const p = a.position, l = Math.hypot(mx, mz);
  if (l < 1e-6) return 0;
  const ux = mx / l, uz = mz / l;
  const free = !open(s, a, p.x, p.z); // already somewhere odd: let him out
  const ok = (dx: number, dz: number) => {
    const x = p.x + dx * l, z = p.z + dz * l;
    if (free) return open(s, a, x + dx * 0.3, z + dz * 0.3) || onWay(a, x, z) || s.outward(a, x, z);
    return (open(s, a, x, z) && open(s, a, x + dx * 0.28, z + dz * 0.28)) || onWay(a, x, z);
  };
  if (ok(ux, uz)) { p.x += mx; p.z += mz; return l; }
  for (let k = 0; k < TRY.length; k++) for (let side = 0; side < 2; side++) {
    const ang = TRY[k]! * (side ? -a.slide : a.slide);
    const c = Math.cos(ang), n = Math.sin(ang);
    const dx = ux * c - uz * n, dz = ux * n + uz * c;
    if (!ok(dx, dz)) continue;
    if (side) a.slide = -a.slide;
    const k2 = k < 2 ? 0.9 : 0.6;
    p.x += dx * l * k2; p.z += dz * l * k2;
    a.vx = dx * l * k2 * 60; a.vz = dz * l * k2 * 60;
    return l * k2;
  }
  a.vx = a.vz = 0;
  return 0;
}

export function settle(s: NpcSystem, a: Agent, dt: number) {
  const p = a.position;
  p.y = Footing.ease(p.y, s.groundAt(a, p.x, p.z), dt);
}

/**
 * One step toward (tx, tz) at `speed`, giving way to neighbours and to the player.
 * Speed 0 stands, but still gives way.
 */
export function steer(s: NpcSystem, a: Agent, tx: number, tz: number, speed: number, dt: number, face?: number, brake = true) {
  const p = a.position;
  let dx = tx - p.x, dz = tz - p.z;
  const d = Math.hypot(dx, dz);
  if (d > 1e-3) { dx /= d; dz /= d; } else { dx = dz = 0; }
  if (brake && d < 0.8) speed = Math.min(speed, d * 3 + 0.15);
  let wx = dx * speed, wz = dz * speed;

  const n = s.hash.query(p.x, p.z, 1.5, near);
  for (let i = 0; i < n; i++) {
    const b = s.list[near[i]!]!;
    if (b === a || Math.abs(b.position.y - p.y) > 1.2 || b === a.partner) continue;
    const ox = p.x - b.position.x, oz = p.z - b.position.z;
    const q = Math.max(0.05, Math.hypot(ox, oz));
    if (q < 0.74) { // too close: apart
      const k = ((0.74 - q) / 0.74) * 2.6;
      // Two on the very same spot part by their numbers.
      if (q < 0.06) { const w = a.id * 2.4; wx += Math.cos(w) * k; wz += Math.sin(w) * k; } else { wx += (ox / q) * k; wz += (oz / q) * k; }
    }
    if (speed > 0.2) {
      const ahead = -(ox * dx + oz * dz) / q;
      if (ahead > 0.55) { // pass on the right, unless he is already well to that side
        const right = -ox * -dz + -oz * dx;
        const k = ((1.5 - q) / 1.5) * Math.min(speed, 2.4) * (right > 0.25 ? -0.8 : 0.8);
        wx += -dz * k; wz += dx * k;
      }
    }
  }

  // Market stalls: past the nearer end of them.
  if (speed > 0.2 && !a.onRoof && !a.yard) {
    const m = s.stallHash.query(p.x + dx, p.z + dz, 2.9, near);
    for (let i = 0; i < m; i++) {
      const q = s.stalls[near[i]!]!, k = roundStall(q, p.x, p.z, dx, dz, Math.min(2, brake ? d : 2), 0.3);
      if (k) { wx = wx * 0.55 - dz * k * speed * 1.2; wz = wz * 0.55 + dx * k * speed * 1.2; }
    }
  }

  // Wells, ovens, trees: round them.
  if (speed > 0.2 && !a.onRoof) {
    const m = s.things.query(p.x + dx * 0.6, p.z + dz * 0.6, 1.5, near);
    for (let i = 0; i < m; i++) {
      const j = near[i]!, ox = p.x - s.thingX[j]!, oz = p.z - s.thingZ[j]!, q = Math.max(0.05, Math.hypot(ox, oz)), r = s.thingR[j]! + 0.35;
      if (d < q + 0.2 && brake) continue; // it is what he is going to
      if (q < r) { wx += (ox / q) * 1.6; wz += (oz / q) * 1.6; }
      const ahead = -(ox * dx + oz * dz);
      if (ahead > 0 && ahead < 1.7) {
        const cross = ox * -dz + oz * dx; // which side of it his line passes
        if (Math.abs(cross) < r) { const w = cross >= 0 ? 1 : -1, g = ((r - Math.abs(cross)) / r) * speed * 1.1; wx += -dz * w * g; wz += dx * w * g; }
      }
    }
  }

  // The player: step aside when he walks at you, and never let him stand inside you.
  const pl = s.pl, ox = p.x - pl.x, oz = p.z - pl.z, q = Math.hypot(ox, oz);
  if (q < 2.4 && Math.abs(pl.y - p.y) < 1.4 && !pl.away) {
    const after = !!a.chase || a.order.kind === 'fight', still = pl.speed <= 1.5, room = after || pl.with === a.id || !still ? 0.85 : pl.with !== null ? 1.5 : 1.05;
    if (q < room && q > 0.01) { const k = ((room - q) / room) * 5; wx += (ox / q) * k; wz += (oz / q) * k; }
    if (still && !after && speed > 0.2 && !(brake && d < q + 0.4)) { // he stands in the road: round him
      const ahead = -(ox * dx + oz * dz);
      if (ahead > 0) {
        const cross = ox * -dz + oz * dx, w = Math.abs(cross) < 0.12 ? a.slide : Math.sign(cross); // which side of him the line passes
        if (Math.abs(cross) < room + 0.1) { const g = (room + 0.1 - Math.abs(cross)) * speed * 1.7; wx += -dz * w * g; wz += dx * w * g; }
        if (q < 1.5 && ahead > 0.5 * q && Math.hypot(a.vx, a.vz) < 0.5) {
          a.blockT += dt;
          if (a.blockT > 0.7) { s.bark(a, L.IN_THE_WAY, 2, false, 6); if (a.blockT > 1.6) { a.blockT = 0.7; a.slide = -a.slide; } }
        }
      }
    } else a.blockT = Math.max(0, a.blockT - dt);
    if (pl.speed > 1.5 && !a.chase && a.order.kind !== 'fight') {
      const ux = pl.vx / pl.speed, uz = pl.vz / pl.speed;
      const along = ox * ux + oz * uz;
      if (along > 0) {
        const cross = ox * -uz + oz * ux; // his side of the player's line
        if (Math.abs(cross) < 0.9) {
          const side = cross === 0 ? a.slide : Math.sign(cross), k = (1 - q / 2.4) * 3;
          wx += -uz * side * k; wz += ux * side * k;
        }
      }
    }
  }

  // Two in talk: behind one or the other, never through between them.
  const talk = pl.with !== null && pl.with !== a.id && !a.chase && a.order.kind !== 'fight' && q < 6 && Math.abs(pl.y - p.y) < 1.4;
  const gap = talk ? between(pl, p.x, p.z) : 9, was = { x: p.x, z: p.z };
  if (gap < 1.1) {
    const lx = pl.wx - pl.x, lz = pl.wz - pl.z, l = Math.hypot(lx, lz) || 1, side = (ox * -lz + oz * lx) / l;
    const g = ((1.1 - gap) / 1.1) * 4 * (Math.abs(side) < 0.02 ? a.slide : Math.sign(side));
    wx += (-lz / l) * g; wz += (lx / l) * g;
  }

  const k = Math.min(1, 9 * dt);
  a.vx += (wx - a.vx) * k; a.vz += (wz - a.vz) * k;
  const v = Math.hypot(a.vx, a.vz);
  if (v > 0.03) tryMove(s, a, a.vx * dt, a.vz * dt);
  if (talk) { const now = between(pl, p.x, p.z); if (now < 0.6 && now < gap) { p.x = was.x; p.z = was.z; a.vx = a.vz = 0; } }
  // Whatever pushed him, he does not walk into the player's face.
  if (q < 1.2 && !pl.away && Math.abs(pl.y - p.y) < 1.4) {
    const nx = p.x - pl.x, nz = p.z - pl.z, l = Math.hypot(nx, nz);
    const arm = a.chase || a.order.kind === 'fight' ? 0.72 : 0.78, r = Math.min(q, arm); // at arm's length, when it is him he is after
    if (l < arm && l < q && l > 0.01) { const x = pl.x + (nx / l) * r, z = pl.z + (nz / l) * r; if (open(s, a, x, z)) { p.x = x; p.z = z; } else { p.x = pl.x + ox; p.z = pl.z + oz; } }
  }
  if (face !== undefined) turn(a, face, dt);
  else if (speed > 0.1 && v > 0.25) turn(a, yawTo(a.vx, a.vz), dt);
  settle(s, a, dt);
}

/** How far a point is from the line between the player and the one he talks with. */
function between(pl: { x: number; z: number; wx: number; wz: number }, x: number, z: number): number {
  const lx = pl.wx - pl.x, lz = pl.wz - pl.z, t = Math.max(0, Math.min(1, ((x - pl.x) * lx + (z - pl.z) * lz) / (lx * lx + lz * lz || 1)));
  return Math.hypot(pl.x + lx * t - x, pl.z + lz * t - z);
}

export function stand(s: NpcSystem, a: Agent, dt: number, face?: number) {
  if (a.hop) return;
  const p = a.position;
  steer(s, a, p.x, p.z, 0, dt, face);
}

/** Is the straight way walkable? Sampled, and remembered for a quarter of a second. */
export function lineClear(s: NpcSystem, a: Agent, x: number, z: number, max = 14): boolean {
  if (s.now - a.clearAt < 0.25) return a.clear;
  a.clearAt = s.now;
  const p = a.position, dx = x - p.x, dz = z - p.z, d = Math.hypot(dx, dz);
  a.clear = false;
  if (d > max) return false;
  const c = s.game.city, ux = dx / (d || 1), uz = dz / (d || 1);
  if (a.yard) return (a.clear = inYard(a.yard, x, z));
  for (let t = 0.5; t < d - 0.2; t += 0.5) {
    const w = 0.28;
    if (!c.walkable(p.x + ux * t - uz * w, p.z + uz * t + ux * w) || !c.walkable(p.x + ux * t + uz * w, p.z + uz * t - ux * w)) return false;
  }
  return (a.clear = true);
}

/** How far to the right of the centre line there is room to walk on this stretch. */
function sideRoom(s: NpcSystem, a: Agent, r: Route): number {
  const p = r.pts[r.i - 1]!, q = r.pts[r.i]!, c = s.game.city;
  const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
  if (l < 1.5) return 0;
  const rx = -dz / l, rz = dx / l;
  for (let o = 1.8; o > 0.3; o -= 0.35) {
    let ok = true;
    for (let t = 0.2; t < 1 && ok; t += 0.3) ok = c.walkable(p.x + dx * t + rx * (o + 0.45), p.z + dz * t + rz * (o + 0.45));
    if (ok) return o * (0.55 + 0.45 * a.fit * 0.9);
  }
  return 0;
}

/** Follow the route in hand. True on arrival. */
export function followRoute(s: NpcSystem, a: Agent, speed: number, dt: number): boolean {
  const r = a.route;
  if (!r) return false;
  const pos = a.position;
  while (!r.done) {
    const p = r.pts[r.i - 1]!, q = r.pts[r.i]!;
    const dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz);
    const last = r.i === r.pts.length - 1;
    if (l < 0.05) { r.i++; continue; }
    const ux = dx / l, uz = dz / l;
    const t = (pos.x - p.x) * ux + (pos.z - p.z) * uz;
    if (last ? Math.hypot(q.x - pos.x, q.z - pos.z) < 0.45 : t > l - 0.7) { r.i++; continue; }
    if (r.sideFor !== r.i) { r.side = sideRoom(s, a, r); r.sideFor = r.i; }
    const look = Math.min(l, Math.max(0, t) + 2.2 + speed * 0.25);
    const o = last ? r.side * Math.min(1, (l - look) / 3) : r.side;
    steer(s, a, p.x + ux * look - uz * o, p.z + uz * look + ux * o, speed, dt, undefined, last);
    stuck(s, a, speed, dt);
    return false;
  }
  return true;
}

function stuck(s: NpcSystem, a: Agent, speed: number, dt: number) {
  a.stuckT += dt;
  if (a.stuckT < 1.2) return;
  const p = a.position, made = Math.hypot(p.x - a.mx, p.z - a.mz);
  if (made < speed * 0.15 * a.stuckT) a.stuckN++; else a.stuckN = 0;
  a.stuckT = 0; a.mx = p.x; a.mz = p.z;
  if (a.stuckN >= 2) { a.route = null; a.routeAt = -1e9; a.slide = -a.slide; }
}

/** Go there by the streets (or straight, when the way is clear). True on arrival. */
export function travel(s: NpcSystem, a: Agent, to: Vec3, speed: number, dt: number, opts?: { replan?: number; urgent?: boolean; reach?: number }): boolean {
  const p = a.position, d = Math.hypot(to.x - p.x, to.z - p.z);
  if (d < (opts?.reach ?? 0.6)) return true;
  if (a.yard) { steer(s, a, to.x, to.z, speed, dt); return false; }
  if (d < 14 && lineClear(s, a, to.x, to.z)) {
    a.route = null; a.routeAt = -1e9;
    steer(s, a, to.x, to.z, speed, dt);
    stuck(s, a, speed, dt);
    return false;
  }
  const moved = Math.hypot(to.x - a.routeTo.x, to.z - a.routeTo.z);
  const stale = !a.route || !(moved < 1.5);
  if (stale && s.now - a.routeAt > (a.route ? opts?.replan ?? 1 : a.stuckN > 2 ? 1 : 0.1)) {
    const r = s.path(p, to, opts?.urgent ?? false);
    if (r) { a.route = r; a.routeTo.x = to.x; a.routeTo.z = to.z; a.routeAt = s.now; }
    else if (r === null) { // no way there: as the crow flies, sliding along what is met
      a.routeAt = s.now; steer(s, a, to.x, to.z, speed, dt); stuck(s, a, speed, dt); return false;
    }
  }
  if (!a.route) { stand(s, a, dt); return false; }
  if (followRoute(s, a, speed, dt)) { a.route = null; return Math.hypot(to.x - p.x, to.z - p.z) < 2.5; }
  return false;
}

// ── off the ground ──

export function startHop(a: Agent, kind: Hop['kind'], b: Vec3, dur: number, roof: boolean) {
  a.hop = { kind, a: { ...a.position }, b, t: 0, dur, roof };
  a.route = null;
  a.vx = a.vz = 0;
  const dx = b.x - a.position.x, dz = b.z - a.position.z;
  if (Math.hypot(dx, dz) > 0.05) a.yaw = yawTo(dx, dz);
}

export function tickHop(a: Agent, dt: number): boolean {
  const h = a.hop!;
  h.t += dt;
  const t = Math.min(1, h.t / h.dur), p = a.position;
  if (h.kind === 'climb') { // up the wall, then over the edge
    const up = Math.min(1, t / 0.85), over = Math.max(0, (t - 0.8) / 0.2);
    p.y = h.a.y + (h.b.y - h.a.y) * up;
    p.x = h.a.x + (h.b.x - h.a.x) * over; p.z = h.a.z + (h.b.z - h.a.z) * over;
  } else {
    p.x = h.a.x + (h.b.x - h.a.x) * t; p.z = h.a.z + (h.b.z - h.a.z) * t;
    p.y = h.a.y + (h.b.y - h.a.y) * (h.kind === 'drop' ? t * t : t) + (h.kind === 'jump' ? 4 * 0.6 * t * (1 - t) : 0);
  }
  a.pose = h.kind === 'climb' ? 'climb' : 'sprint';
  if (t < 1) return false;
  a.onRoof = h.roof;
  a.hop = null;
  return true;
}

/** Up the wall ahead, if a roof within reach is there. */
export function tryClimb(s: NpcSystem, a: Agent, ux: number, uz: number): boolean {
  const c = s.game.city, p = a.position;
  for (let d = 0.4; d <= 1.6; d += 0.3) {
    const x = p.x + ux * d, z = p.z + uz * d;
    if (c.buildingAt(x, z) < 0) continue;
    const bx = x + ux * 0.6, bz = z + uz * 0.6;
    const top = c.topAt(bx, bz), h = top - p.y;
    if (c.buildingAt(bx, bz) < 0 || h < 0.9 || h > MAX_CLIMB) return false;
    startHop(a, 'climb', { x: bx, y: top, z: bz }, 1.5, true);
    return true;
  }
  return false;
}

/** Over the roofs toward a point: walks, leaps lanes, drops to the ground when that is where it is. */
export function roofTravel(s: NpcSystem, a: Agent, tx: number, tz: number, targetLow: boolean, speed: number, dt: number) {
  const c = s.game.city, p = a.position;
  const dx = tx - p.x, dz = tz - p.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
  if (d < 0.4 && !targetLow) { stand(s, a, dt); return; }
  const level = (k: number) => Math.abs(c.topAt(p.x + ux * k, p.z + uz * k) - p.y) < 0.95;
  if (level(0.6) && level(0.32) && (d > 0.6 || !targetLow || c.buildingAt(tx, tz) >= 0)) { steer(s, a, tx, tz, speed, dt); return; }
  for (let k = 0.8; k <= 4; k += 0.4) {
    const x = p.x + ux * k, z = p.z + uz * k, t = c.topAt(x, z), up = t - p.y, on = c.buildingAt(x, z) >= 0;
    // An upper room or a parapet too high to jump: up it by the hands. A lower roof: down onto it.
    if (on && up >= 1.6) { if (!targetLow && up <= MAX_CLIMB && k < 1.4) { startHop(a, 'climb', { x, y: t, z }, 0.5 + up * 0.35, true); return; } break; }
    if (on && up <= -3 && up > -MAX_CLIMB && !targetLow) { startHop(a, 'drop', { x, y: t, z }, 0.8, true); return; }
    if (c.buildingAt(x, z) >= 0 && up < 1.6 && up > -3) { startHop(a, 'jump', { x: x + ux * 0.3, y: c.topAt(x + ux * 0.3, z + uz * 0.3), z: z + uz * 0.3 }, 0.25 + k * 0.1, true); return; }
    if (targetLow && c.walkable(x, z)) { startHop(a, 'drop', { x, y: c.heightAt(x, z), z }, 0.7, false); return; }
  }
  steer(s, a, tx, tz, speed, dt); // slides along the parapet
}

/** The nearest ground to come down to. */
export function wayDown(s: NpcSystem, a: Agent): Vec3 | null {
  const c = s.game.city, p = a.position;
  for (let r = 1; r < 16; r += 1) for (let k = 0; k < 12; k++) {
    const w = (k / 12) * 2 * Math.PI, x = p.x + Math.cos(w) * r, z = p.z + Math.sin(w) * r;
    if (c.walkable(x, z)) return { x, y: c.heightAt(x, z), z };
  }
  return null;
}

export function comeDown(s: NpcSystem, a: Agent, dt: number) {
  const g = wayDown(s, a);
  if (!g) { a.onRoof = false; return; }
  if (Math.hypot(g.x - a.position.x, g.z - a.position.z) < 2.2) startHop(a, 'drop', g, 1.1, false);
  else roofTravel(s, a, g.x, g.z, true, a.walk * 1.6, dt);
}
