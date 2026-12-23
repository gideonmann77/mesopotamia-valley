import type { Building, CityApi, CityPlan, EventBus, Game, PersonData, Vec3 } from '../src/core/api';
import { createEventBus } from '../src/core/events';
import { Clock } from '../src/core/clock';
import type { Bodies } from '../src/npc/body/api';

/**
 * A grid town for the npc tests: 16×16 m blocks of 3.4 m houses between 4 m lanes, streets
 * on every multiple of 20 m from -N*20 to N*20, a real street graph, and line of sight
 * worked out against the blocks. No physics, no rendering.
 */
export const N = 5;
export const PITCH = 20;
const HALF_LANE = 2;

export function fakeCity(): CityApi {
  const buildings: Building[] = [];
  for (let i = -N; i < N; i++) for (let j = -N; j < N; j++) {
    const x = (i + 0.5) * PITCH, z = (j + 0.5) * PITCH, id = buildings.length;
    buildings.push({
      id, kind: 'house', district: 'old_quarter', x, z, hx: 8, hz: 8, rot: 0, baseY: 0, height: 3.4, storeys: 1,
      doors: [{ x, z: z + 8, facing: -Math.PI / 2, width: 1, open: false }], seed: id, access: 'private',
      place: `place.b${id}`,
    });
  }
  const nodes: CityPlan['nodes'] = [], edges: CityPlan['edges'] = [];
  const W = 2 * N + 1, idx = (i: number, j: number) => (i + N) * W + (j + N);
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) nodes.push({ id: idx(i, j), x: i * PITCH, z: j * PITCH, y: 0, district: 'old_quarter' });
  for (let i = -N; i <= N; i++) for (let j = -N; j <= N; j++) {
    if (i < N) edges.push({ a: idx(i, j), b: idx(i + 1, j), width: 4, kind: 'lane' });
    if (j < N) edges.push({ a: idx(i, j), b: idx(i, j + 1), width: 4, kind: 'lane' });
  }
  const L = N * PITCH + HALF_LANE;
  const onStreet = (v: number) => Math.abs(v - Math.round(v / PITCH) * PITCH) <= HALF_LANE;
  const walkable = (x: number, z: number) => Math.abs(x) <= L && Math.abs(z) <= L && (onStreet(x) || onStreet(z));
  const buildingAt = (x: number, z: number) => buildings.findIndex((b) => Math.abs(x - b.x) <= b.hx && Math.abs(z - b.z) <= b.hz);
  const plan: CityPlan = {
    seed: 1, trueNorth: 0, extent: 400,
    districts: [{ id: 'old_quarter', name: 'Old quarter', outline: [{ x: -L, z: -L }, { x: L, z: -L }, { x: L, z: L }, { x: -L, z: L }], kind: 'quarter', blurb: '' }],
    buildings, nodes, edges, landmarks: [], water: [],
    anchors: [
      { id: 'w1', kind: 'well', x: 0, y: 0, z: 0, rot: 0, district: 'old_quarter' },
      { id: 's1', kind: 'stall', x: 20, y: 0, z: 1, rot: 0, district: 'old_quarter', what: 'fish' },
      { id: 's2', kind: 'stall', x: 40, y: 0, z: 1, rot: 0, district: 'old_quarter', what: 'bread' },
      { id: 'q1', kind: 'mooring', x: 100, y: 0, z: 0, rot: 0, district: 'old_quarter' },
    ],
    wall: { line: [], height: 8, thickness: 3, gates: [{ id: 'great', name: 'Great gate', x: 100, z: 20, rot: 0, width: 4 }], breaches: [] },
    start: { x: 0, y: 0, z: 0, yaw: 0 }, home: 0,
  };
  const nearestNode = (x: number, z: number) => {
    const c = (v: number) => Math.max(-N, Math.min(N, Math.round(v / PITCH)));
    return nodes[idx(c(x), c(z))]!;
  };
  return {
    plan, walkable, buildingAt, nearestNode,
    heightAt: () => 0,
    topAt: (x, z) => (buildingAt(x, z) >= 0 ? 3.4 : 0),
    surfaceAt: () => 'dust', districtAt: () => 'old_quarter',
    buildingsNear: (x, z, r) => buildings.filter((b) => Math.hypot(b.x - x, b.z - z) <= r),
    waterAt: () => null,
    findPath(a, b) {
      // Manhattan over the grid: along x first, then z.
      const s = nearestNode(a.x, a.z), t = nearestNode(b.x, b.z);
      const points: Vec3[] = [{ x: a.x, y: 0, z: a.z }];
      let x = s.x, z = s.z;
      points.push({ x, y: 0, z });
      while (x !== t.x) { x += Math.sign(t.x - x) * PITCH; points.push({ x, y: 0, z }); }
      while (z !== t.z) { z += Math.sign(t.z - z) * PITCH; points.push({ x, y: 0, z }); }
      points.push({ x: b.x, y: 0, z: b.z });
      let length = 0;
      for (let i = 1; i < points.length; i++) length += Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z);
      return { points, length };
    },
    randomStreetPoint: (r) => {
      const n = nodes[Math.floor(r() * nodes.length)]!;
      return { x: n.x, y: 0, z: n.z };
    },
    anchors: (kind, d) => plan.anchors.filter((a) => (!kind || a.kind === kind) && (!d || a.district === d)),
    place: (id) => {
      const b = buildings.find((q) => q.place === id);
      return b ? { building: b, door: b.doors[0]!, anchor: { x: b.x, y: 0, z: b.z + 9 } } : null;
    },
    landmark: () => null,
  };
}

/** Is the straight segment blocked by a block of houses? Sampled finely; good enough here. */
function blocked(city: CityApi, o: Vec3, d: Vec3, dist: number): number {
  for (let t = 0; t < dist; t += 0.1) {
    if (o.y + d.y * t < 3.4 && city.buildingAt(o.x + d.x * t, o.z + d.z * t) >= 0) return t;
  }
  return -1;
}

export interface FakeGame extends Game {
  said: { who: string; text: string }[];
  log: { type: string; e: any }[];
  me: { position: Vec3; velocity: Vec3; health: number; mode: string; visibility: number; yaw: number };
}

export function fakeGame(opts: { hour?: number; day?: number; people?: PersonData[]; crowd?: number } = {}): FakeGame {
  const inner = createEventBus();
  const log: { type: string; e: any }[] = [];
  const events: EventBus = { on: inner.on, emit(type, e) { log.push({ type, e }); inner.emit(type, e); } };
  const city = fakeCity();
  const said: { who: string; text: string }[] = [];
  const me = {
    position: { x: 300, y: 0, z: 300 }, velocity: { x: 0, y: 0, z: 0 }, eye: { x: 0, y: 1.62, z: 0 },
    yaw: 0, pitch: 0, mode: 'foot', grounded: true, crouching: false, sprinting: false, stamina: 1, health: 100,
    forward() { return { x: -Math.sin(this.yaw), y: 0, z: -Math.cos(this.yaw) }; },
    teleport() {}, impulse() {}, damage(n: number) { this.health -= n; }, setMode() {}, visibility: 1, mount: null, boat: null, thirdPerson: false,
  };
  const noop = () => undefined;
  const people = opts.people ?? [];
  const clock = new Clock(events, 12);
  clock.set(opts.day ?? 1, opts.hour ?? 12);
  const saves = new Map<string, { save: () => unknown; load: (d: any) => void }>();
  const game = {
    events, clock, city, player: me, me, said, log, tick: 0, paused: false,
    settings: { crowd: opts.crowd ?? 80 },
    physics: {
      raycast(o: Vec3, d: Vec3, dist: number) {
        const l = Math.hypot(d.x, d.y, d.z) || 1;
        const t = blocked(city, o, { x: d.x / l, y: d.y / l, z: d.z / l }, dist);
        return t < 0 ? null : { distance: t, point: o, normal: { x: 0, y: 1, z: 0 }, tag: { layer: 1 }, handle: 0 };
      },
    },
    content: { people, goods: [], codex: [], person: (id: string) => people.find((p) => p.id === id) ?? null, good: () => null },
    ui: { subtitle: (who: string, text: string) => said.push({ who, text }), modal: false },
    audio: { voice: noop, play: noop },
    interact: { add: noop, remove: noop, current: null },
    save: { register: (k: string, save: () => unknown, load: (d: any) => void) => saves.set(k, { save, load }), saves },
    heat: { level: 0 },
    rand: () => 0.5,
  };
  return game as unknown as FakeGame;
}

export const nullBodies = async (): Promise<Bodies> => ({
  drawn: 0, update() {},
  create: () => ({ setTransform() {}, setAnim() {}, setVisible() {}, setCarry() {}, head: (o) => o, dispose() {} }),
});

export function person(over: Partial<PersonData> & { id: string }): PersonData {
  return {
    name: over.id, tier: 'townsperson', role: 'townsperson', line: '', district: 'old_quarter',
    looks: { sex: 'm', age: 'adult' }, barks: ['Hot today.'], gossip: ['They say the wall is coming down.'],
    mark: 'invented', class: 'muskenum', ...over,
  };
}
