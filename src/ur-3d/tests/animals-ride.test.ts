import { describe, expect, it } from 'vitest';
import { newRide, stepRide, turnRate, turnRadius, RIDE, type RideWorld } from '../src/animals/ride';

const DT = 1 / 60;
const flat: RideWorld = { ground: () => 0, blocked: () => false, waterDepth: () => 0, waterLevel: () => 0, scare: () => null };
const world = (o: Partial<RideWorld>): RideWorld => ({ ...flat, ...o });

function run(s: ReturnType<typeof newRide>, seconds: number, i: { throttle: number; steer?: number; gallop?: boolean; hop?: boolean }, w = flat) {
  const seen: string[] = [];
  for (let k = 0; k < Math.round(seconds / DT); k++) {
    const e = stepRide(s, { throttle: i.throttle, steer: i.steer ?? 0, gallop: !!i.gallop, hop: !!i.hop }, w, DT);
    seen.push(...e);
  }
  return seen;
}

describe('riding: speed and wind', () => {
  it('walks at 3 m/s and gallops at 8.5 m/s', () => {
    const s = newRide(0, 0, 0, 0);
    run(s, 3, { throttle: 1 });
    expect(s.speed).toBeCloseTo(3, 1);
    run(s, 3, { throttle: 1, gallop: true });
    expect(s.speed).toBeCloseTo(8.5, 1);
  });
  it('takes time to reach the gallop and to stop', () => {
    const s = newRide(0, 0, 0, 0);
    run(s, 0.3, { throttle: 1, gallop: true });
    expect(s.speed).toBeLessThan(5);
    run(s, 3, { throttle: 1, gallop: true });
    run(s, 0.3, { throttle: 0 });
    expect(s.speed).toBeGreaterThan(3);
    run(s, 2.5, { throttle: 0 });
    expect(s.speed).toBe(0);
  });
  it('has 12 s of wind, then slows to a walk, then recovers', () => {
    const s = newRide(0, 0, 0, 0);
    run(s, 11.5, { throttle: 1, gallop: true });
    expect(s.speed).toBeGreaterThan(8);
    const e = run(s, 4, { throttle: 1, gallop: true });
    expect(e).toContain('blown');
    expect(s.speed).toBeLessThan(3.5);
    // Still blown a moment later even if the rider keeps asking.
    expect(s.wind).toBeLessThan(0.5);
    run(s, 12, { throttle: 1 });
    expect(s.wind).toBe(1);
    run(s, 2.5, { throttle: 1, gallop: true });
    expect(s.speed).toBeGreaterThan(8);
  });
  it('walks backwards slowly', () => {
    const s = newRide(0, 0, 0, 0);
    run(s, 2, { throttle: -1 });
    expect(s.speed).toBeLessThan(0);
    expect(s.speed).toBeGreaterThan(-1.6);
    expect(s.z).toBeGreaterThan(0); // yaw 0 looks along -Z
  });
});

describe('riding: turning', () => {
  it('turning radius widens with speed', () => {
    let last = 0;
    for (const v of [1, 2, 3, 5, 7, 8.5]) { const r = turnRadius(v); expect(r).toBeGreaterThan(last); last = r; }
    expect(turnRadius(8.5)).toBeGreaterThan(5);
    expect(turnRadius(3)).toBeLessThan(2);
    expect(turnRate(0)).toBeGreaterThan(1);
  });
  it('steer right turns the yaw clockwise (negative)', () => {
    const s = newRide(0, 0, 0, 0);
    run(s, 1, { throttle: 1, steer: 1 });
    expect(s.yaw).toBeLessThan(-0.5);
    expect(s.x).toBeGreaterThan(0);
  });
});

describe('riding: obstacles', () => {
  it('stops dead at a wall', () => {
    const w = world({ blocked: (_x, z) => z < -20 });
    const s = newRide(0, 0, 0, 0);
    const e = run(s, 6, { throttle: 1, gallop: true }, w);
    expect(e).toContain('bump');
    expect(s.speed).toBeLessThan(0.5);
    expect(s.z).toBeGreaterThanOrEqual(-20);
  });
  it('slides along a wall met at a shallow angle', () => {
    const w = world({ blocked: (x) => x > 2 });
    const s = newRide(0, 0, 0, -0.3);
    run(s, 6, { throttle: 1 }, w);
    expect(s.z).toBeLessThan(-10);
    expect(s.x).toBeLessThanOrEqual(2);
  });
  it('refuses a step of more than 0.4 m at a walk', () => {
    const w = world({ ground: (_x, z) => (z < -5 ? 0.5 : 0) });
    const s = newRide(0, 0, 0, 0);
    run(s, 5, { throttle: 1 }, w);
    expect(s.z).toBeGreaterThan(-5.01);
    expect(s.y).toBeCloseTo(0, 2);
  });
  it('climbs a step of 0.35 m', () => {
    const w = world({ ground: (_x, z) => (z < -5 ? 0.35 : 0) });
    const s = newRide(0, 0, 0, 0);
    run(s, 5, { throttle: 1 }, w);
    expect(s.z).toBeLessThan(-8);
    expect(s.y).toBeCloseTo(0.35, 2);
  });
  it('hops an obstacle of 0.6 m at a gallop, and only then', () => {
    const w = world({ ground: (_x, z) => (z < -20 && z > -20.6 ? 0.6 : 0) });
    const a = newRide(0, 0, 0, 0);
    const e = run(a, 6, { throttle: 1, gallop: true }, w);
    expect(e).toContain('hop');
    expect(a.z).toBeLessThan(-25);
    const b = newRide(0, 0, 0, 0);
    run(b, 12, { throttle: 1 }, w);
    expect(b.z).toBeGreaterThan(-20.01);
  });
  it('will not jump a 0.9 m wall', () => {
    const w = world({ ground: (_x, z) => (z < -20 && z > -21 ? 0.9 : 0) });
    const s = newRide(0, 0, 0, 0);
    run(s, 6, { throttle: 1, gallop: true }, w);
    expect(s.z).toBeGreaterThan(-20.01);
  });
  it('never climbs a flight of stairs (a run of steps)', () => {
    const w = world({ ground: (_x, z) => (z < -5 ? Math.min(6, Math.ceil((-5 - z) / 0.3) * 0.2) : 0) });
    const s = newRide(0, 0, 0, 0);
    run(s, 10, { throttle: 1 }, w);
    expect(s.y).toBeLessThan(0.9);
  });
  it('refuses a drop off a wall', () => {
    const w = world({ ground: (_x, z) => (z < -5 ? -4 : 0) });
    const s = newRide(0, 0, 0, 0);
    run(s, 5, { throttle: 1 }, w);
    expect(s.y).toBeCloseTo(0, 2);
  });
  it('wades slowly and swims in deep water', () => {
    const w = world({ waterDepth: (_x, z) => (z < -10 ? 2.5 : z < -5 ? 0.6 : 0), waterLevel: () => 0, ground: (_x, z) => (z < -10 ? -2.5 : z < -5 ? -0.3 : 0) });
    const s = newRide(0, 0, 0, 0);
    run(s, 10, { throttle: 1, gallop: true }, w);
    expect(s.swimming).toBe(true);
    expect(s.speed).toBeLessThan(2);
    expect(s.y).toBeGreaterThan(-1.3);
  });
});

describe('riding: shying', () => {
  it('stops and brays at a fire ahead, but can be ridden away', () => {
    const w = world({ scare: (x, z) => (Math.hypot(x, z + 20) < 5 ? { x: 0, z: -20 } : null) });
    const s = newRide(0, 0, 0, 0);
    const e = run(s, 3.2, { throttle: 1, gallop: true }, w);
    expect(e).toContain('shy');
    expect(s.z).toBeGreaterThan(-18);
    const z = s.z;
    s.yaw = Math.PI;
    run(s, 2, { throttle: 1 }, w);
    expect(s.z).toBeGreaterThan(z + 2);
  });
  it('is not held for ever', () => {
    const w = world({ scare: (x, z) => (Math.hypot(x, z + 10) < 5 ? { x: 0, z: -10 } : null) });
    const s = newRide(0, 0, 0, 0);
    run(s, 14, { throttle: 1 }, w);
    expect(s.z).toBeLessThan(-14);
  });
  it('exports the numbers of play.md', () => {
    expect(RIDE.walk).toBe(3); expect(RIDE.gallop).toBe(8.5); expect(RIDE.windSeconds).toBe(12);
  });
});
