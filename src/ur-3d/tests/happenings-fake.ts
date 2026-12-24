import type { CalendarData, CityApi, CodexEntry, Interactable, PersonData, PropDef, Vec3 } from '../src/core/api';
import { AnimalsSystem } from '../src/animals/system';
import { BoatsSystem } from '../src/boats/system';
import { HappeningsSystem } from '../src/happenings/system';
import { HAPPENINGS } from '../src/happenings/events';
import { NpcSystem } from '../src/npc/mind/system';
import calendar from '../src/content/data/calendar.json';
import codex from '../src/content/data/codex.json';
import people from '../src/content/data/people.json';
import { fakeGame, nullBodies } from './npc-fakes';

/** The real people, animals, boats and happenings in the real city, with nothing drawn and no physics. */
export async function world(city: CityApi, at: { x: number; z: number }, hour = 10, day = 2) {
  const g = fakeGame({ people: people as unknown as PersonData[], hour, day }) as any;
  const uses = new Map<string, Interactable>(), found: string[] = [], burst: string[] = [];
  let next = 1, solid = 1;
  const props = new Map<number, any>();
  g.city = city;
  g.physics = {
    raycast: (o: Vec3, d: Vec3, dist: number) => { if (Math.abs(d.y) > 0.9) return null; for (let t = 1; t < dist - 0.5; t += 0.8) { const x = o.x + d.x * t, z = o.z + d.z * t, b = city.buildingAt(x, z); if (b >= 0 && o.y + d.y * t < city.topAt(x, z)) return { distance: t, point: { x, y: o.y, z }, normal: { x: 0, y: 1, z: 0 }, tag: { layer: 1 }, handle: 0 }; } return null; },
    spherecast: () => null, capsuleBlocked: () => false, addStaticBox: () => solid++, removeStatic() {}, addStaticCylinder: () => solid++,
  };
  g.interact = { add: (i: Interactable) => uses.set(i.id, i), remove: (id: string) => uses.delete(id), current: null };
  g.wallet = { grains: 500, items: new Map(), add(n: number) { this.grains += n; }, pay(n: number) { if (this.grains < n) return false; this.grains -= n; return true; }, format: (n: number) => `${n} grains`, give(k: string, q: number) { this.items.set(k, (this.items.get(k) ?? 0) + q); }, take: () => true, has: () => true };
  g.heat = { level: 0, points: 0, add(n: number) { this.points = Math.max(0, this.points + n); }, clear() { this.points = 0; }, foes: new Set<number>(), fair(n: number, on: boolean) { if (on) this.foes.add(n); else this.foes.delete(n); } };
  g.events.on('crime', (e: any) => { if (g.heat.foes.has(e.victim)) return; g.heat.points += e.kind === 'assault' ? 15 : 4; });
  g.jobs = { active: null, all: [] };
  g.content = { ...g.content, calendar: calendar as unknown as CalendarData, codex, people };
  g.codex = { discover: (id: string) => { if (!found.includes(id)) found.push(id); }, entry: (id: string) => (codex as unknown as CodexEntry[]).find((e) => e.id === id) ?? null };
  g.ui = { ...g.ui, toast() {}, banner() {}, addMarker() {}, removeMarker() {}, objective() {} };
  g.look = { burst: (k: string) => burst.push(k), addLamp: () => ({ remove() {}, setPosition() {} }), addSmoke: () => ({ remove() {}, setPosition() {} }) };
  g.props = {
    spawn: (d: PropDef) => { const p = { id: next++, kind: d.kind, position: { ...d.position }, owner: d.owner ?? null, value: d.value ?? 0, held: false, broken: false }; props.set(p.id, p); return p; },
    get: (id: number) => props.get(id) ?? null, near: () => [], remove: (id: number) => props.delete(id), smash(id: number) { const p = props.get(id); if (p) g.events.emit('prop-broken', { propId: id, kind: p.kind, at: p.position, value: 0 }); props.delete(id); }, held: null,
  };
  g.input = { down: () => false, pressed: () => false, axis: () => 0 };
  g.scene = { add() {}, remove() {} };
  const P = g.player;
  P.impulse = () => undefined;
  const npcs = new NpcSystem({ bodies: nullBodies }), animals = new AnimalsSystem(), boats = new BoatsSystem(), street = new HappeningsSystem();
  g.npcs = npcs; g.animals = animals; g.boats = boats;
  const put = (p: { x: number; z: number }) => { P.position.x = p.x; P.position.z = p.z; P.position.y = city.heightAt(p.x, p.z); P.eye.x = p.x; P.eye.y = P.position.y + 1.6; P.eye.z = p.z; };
  put(at);
  for (const s of [npcs, animals, boats, street] as any[]) await s.init(g);
  const step = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { g.clock.advance(1 / 60); for (const s of [npcs, animals, boats, street] as any[]) s.fixedUpdate(1 / 60); each?.(); g.tick++; } };
  return { g, npcs, animals, boats, street, step, put, uses, found, props, burst, me: P };
}
export { HAPPENINGS };
