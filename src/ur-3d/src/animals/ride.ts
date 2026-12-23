/**
 * Riding a donkey (docs/v2/play.md §4), as pure logic: a point with a heading, a speed and
 * wind. The world is asked through RideWorld so that tests can fake it. Yaw 0 looks along -Z
 * and grows counter-clockwise; steer +1 is to the right.
 */

export const RIDE = {
  walk: 3, gallop: 8.5, back: 1.3, wade: 2.2, swim: 1.5,
  windSeconds: 12, recoverSeconds: 10,
  /** Wind needed before a blown donkey will gallop again. */
  blownUntil: 0.35,
  accel: 5.5, coast: 4.5, brake: 11,
  step: 0.4, hop: 0.6, drop: 1.5,
  /** Nose and rump, measured from the middle of the back. */
  nose: 0.85, rump: 0.6,
  shyRange: 5, shyHold: 1.3, shyCalm: 7,
  gravity: 15,
} as const;

export interface RideWorld {
  /** Height of the walkable surface under a point, seen from height `y`; null if none in reach. */
  ground(x: number, z: number, y: number): number | null;
  /** True if a wall stands at this point for a body whose feet are at `y`. */
  blocked(x: number, z: number, y: number): boolean;
  /** Metres of water over the ground here (0 = dry), and the level of its surface. */
  waterDepth(x: number, z: number): number;
  waterLevel(x: number, z: number): number;
  /** Something frightening within shyRange of the point (a fire, a soldier), or null. */
  scare(x: number, z: number): { x: number; z: number } | null;
}

export interface RideState {
  x: number; y: number; z: number; yaw: number;
  /** Along the heading; negative is backing. */
  speed: number;
  /** 1 fresh, 0 blown. */
  wind: number;
  blown: boolean;
  vy: number;
  airborne: boolean;
  swimming: boolean;
  /** Seconds he still refuses to go on, and seconds in which he will not shy again. */
  shy: number; calm: number;
  /** Slope under the feet, radians, nose up positive. */
  pitch: number;
  /** Smoothed rate of turn, for leaning. */
  turning: number;
  /** Rise climbed lately; a run of steps (a stair) fills it and he stops. */
  climbed: number;
}

export type RideEvent = 'blown' | 'bump' | 'hop' | 'land' | 'shy' | 'refuse' | 'splash';

export function newRide(x: number, y: number, z: number, yaw: number): RideState {
  return { x, y, z, yaw, speed: 0, wind: 1, blown: false, vy: 0, airborne: false, swimming: false, shy: 0, calm: 0, pitch: 0, turning: 0, climbed: 0 };
}

const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Radians per second at full steer. */
export function turnRate(speed: number): number {
  const v = Math.abs(speed);
  return 2.1 / (1 + Math.max(0, v - 2) * 0.09);
}
/** Metres: 0.5 m or so at a slow walk, about 6 m at the gallop. */
export function turnRadius(speed: number): number { return Math.abs(speed) / turnRate(speed); }

const events: RideEvent[] = [];

/** One fixed step. Mutates `s`; the returned list is reused by the next call. */
export function stepRide(
  s: RideState, input: { throttle: number; steer: number; gallop: boolean; hop?: boolean }, w: RideWorld, dt: number,
): RideEvent[] {
  events.length = 0;
  const throttle = clamp(input.throttle, -1, 1), steer = clamp(input.steer, -1, 1);
  s.calm = Math.max(0, s.calm - dt);
  s.shy = Math.max(0, s.shy - dt);
  s.climbed = Math.max(0, s.climbed - dt * 0.25);

  // Heading.
  const rate = turnRate(s.speed) * (s.swimming ? 0.5 : 1) * (s.airborne ? 0.2 : 1);
  const want = -steer * rate * (s.speed < -0.1 ? -1 : 1);
  s.turning += (want - s.turning) * Math.min(1, 9 * dt);
  s.yaw += s.turning * dt;
  const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw);

  // Wind.
  const depth = w.waterDepth(s.x, s.z);
  const wading = depth > 0.25 && s.y < w.waterLevel(s.x, s.z);
  const galloping = input.gallop && throttle > 0.1 && !s.blown && !wading && s.shy <= 0;
  if (galloping) {
    s.wind = Math.max(0, s.wind - dt / RIDE.windSeconds);
    if (s.wind <= 0) { s.blown = true; events.push('blown'); }
  } else {
    s.wind = Math.min(1, s.wind + (dt / RIDE.recoverSeconds) * (Math.abs(s.speed) < 0.5 ? 1.5 : 1));
    if (s.blown && s.wind >= RIDE.blownUntil) s.blown = false;
  }

  // Shying at what lies ahead.
  if (s.calm <= 0 && s.speed > 0.3 && !s.airborne) {
    const f = w.scare(s.x, s.z);
    if (f) {
      const dx = f.x - s.x, dz = f.z - s.z, d = Math.hypot(dx, dz) || 1;
      if ((dx * fx + dz * fz) / d > 0.45) {
        s.shy = RIDE.shyHold; s.calm = RIDE.shyCalm; s.speed = Math.min(s.speed, 1.5); events.push('shy');
      }
    }
  }

  // Speed along the heading.
  let target = throttle >= 0 ? throttle * (galloping ? RIDE.gallop : RIDE.walk) : throttle * RIDE.back;
  if (s.swimming) target = clamp(target, -0.6, RIDE.swim);
  else if (wading) target = clamp(target, -RIDE.back, RIDE.wade);
  if (s.shy > 0) target = Math.min(target, s.shy > RIDE.shyHold - 0.7 ? -0.9 : 0);
  if (!s.airborne) {
    const slowing = Math.abs(target) < Math.abs(s.speed) || target * s.speed < 0;
    const a = !slowing ? RIDE.accel : throttle < 0 || s.shy > 0 || wading ? RIDE.brake : RIDE.coast;
    const dv = target - s.speed;
    s.speed += clamp(dv, -a * dt, a * dt);
  }

  // Move, refusing walls, steps, stairs and drops.
  if (Math.abs(s.speed) > 1e-4) {
    const dir = Math.sign(s.speed), reach = dir > 0 ? RIDE.nose : RIDE.rump;
    const step = s.speed * dt;
    const open = (vx: number, vz: number) => {
      const len = Math.hypot(vx, vz) || 1;
      const px = s.x + vx + (vx / len) * reach, pz = s.z + vz + (vz / len) * reach;
      if (w.blocked(px, pz, s.y)) return false;
      if (s.airborne) return true;
      const g = w.ground(px, pz, s.y);
      if (g === null) return w.waterDepth(px, pz) > 0;
      if (s.y - g > RIDE.drop && w.waterDepth(px, pz) <= 0) return false;
      return g - s.y <= RIDE.step || (s.swimming && g - s.y < 1.3);
    };
    // Look ahead for something to hop.
    if (galloping && !s.airborne && s.speed > 5.5) {
      const near = RIDE.nose + s.speed * 0.13;
      const g = w.ground(s.x + fx * near, s.z + fz * near, s.y);
      if (g !== null && g - s.y > RIDE.step - 0.12 && g - s.y <= RIDE.hop + 0.02 && !w.blocked(s.x + fx * near, s.z + fz * near, g)) hop();
    }
    if (input.hop && !s.airborne && !s.swimming && s.speed > 2) hop();
    let vx = fx * step, vz = fz * step;
    if (open(vx, vz)) { s.x += vx; s.z += vz; }
    else {
      const fast = Math.abs(s.speed);
      // Try sliding along: keep whichever axis is free, if he met it at a shallow angle.
      const ax = open(vx, 0) ? vx : 0, az = ax === 0 && open(0, vz) ? vz : 0;
      const kept = Math.hypot(ax, az) / (Math.abs(step) || 1);
      if (kept > 0.7) { s.x += ax; s.z += az; s.speed *= 1 - 0.6 * dt; }
      else {
        if (fast > 1) events.push(fast > 5 ? 'bump' : 'refuse');
        s.speed = 0;
      }
    }
  } else if (input.hop && !s.airborne && !s.swimming) hop();

  // Height.
  const d2 = w.waterDepth(s.x, s.z);
  const g = w.ground(s.x, s.z, s.y);
  const wasSwimming = s.swimming;
  if (d2 > 1.15 && s.y <= w.waterLevel(s.x, s.z) + 0.05 && (g === null || g < w.waterLevel(s.x, s.z) - 1.1)) {
    s.swimming = true; s.airborne = false; s.vy = 0;
    s.y += (w.waterLevel(s.x, s.z) - 1.0 - s.y) * Math.min(1, 8 * dt);
    if (!wasSwimming) events.push('splash');
  } else {
    s.swimming = false;
    const floor = g ?? s.y;
    if (s.airborne) {
      s.vy -= RIDE.gravity * dt;
      s.y += s.vy * dt;
      if (s.y <= floor && s.vy <= 0) { s.y = floor; s.vy = 0; s.airborne = false; events.push('land'); }
    } else if (floor < s.y - 0.5) { s.airborne = true; s.vy = 0; }
    else {
      const dy = floor - s.y;
      if (dy > 0.12) {
        s.climbed += dy;
        // Step after step after step: a stair. He plants his feet.
        if (s.climbed > 0.55 && s.speed > 0) { s.speed = -0.6; s.shy = Math.max(s.shy, 0.6); events.push('refuse'); }
      }
      s.y = Math.abs(dy) > 0.05 && Math.abs(dy) < RIDE.step + 0.1 ? s.y + dy * Math.min(1, 14 * dt) : floor;
    }
  }
  const front = w.ground(s.x + fx * 0.5, s.z + fz * 0.5, s.y), back = w.ground(s.x - fx * 0.5, s.z - fz * 0.5, s.y);
  let pitch = 0;
  if (s.airborne) pitch = clamp(s.vy * 0.07, -0.3, 0.3);
  else if (!s.swimming && front !== null && back !== null) pitch = clamp(Math.atan2(front - back, 1), -0.35, 0.35);
  s.pitch += (pitch - s.pitch) * Math.min(1, 8 * dt);
  return events;

  function hop() { s.airborne = true; s.vy = 5.1; events.push('hop'); }
}
