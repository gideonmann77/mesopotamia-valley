import { createEventBus } from '../src/core/events';
import type { CityApi, Game } from '../src/core/api';
import { createCityApi } from '../src/city/queries';
import { generatePlan } from '../src/city/plan';
import { Content } from '../src/content';

let city: CityApi | null = null;
/** The real city, made once a file. */
export const theCity = () => (city ??= createCityApi(generatePlan(1740)));

/** A game with the real plan and content, and people, things and beasts that do as they are told without a body or a wall. */
export function jobsGame(opts: { blind?: boolean; people?: boolean; beasts?: boolean } = {}) {
  const events = createEventBus(), log: { type: string; e: any }[] = [], saved = new Map<string, { save(): any; load(d: any): void }>();
  for (const t of ['job-offered', 'job-started', 'job-step', 'job-completed', 'job-failed', 'crime'] as const) events.on(t, (e: any) => log.push({ type: t, e }));
  const c = theCity(), start = c.plan.start;
  const player: any = {
    position: { ...start }, yaw: 0, health: 100, mode: 'foot', mount: null, boat: null, visibility: 1, grounded: true,
    get eye() { return { ...this.position, y: this.position.y + 1.6 }; },
    forward() { return { x: -Math.sin(this.yaw), y: 0, z: -Math.cos(this.yaw) }; },
    teleport(p: any, yaw?: number) { this.position = { x: p.x, y: p.y, z: p.z }; if (yaw !== undefined) this.yaw = yaw; },
    setMode() {},
  };
  const people: any[] = [], said: string[] = [], subs: string[] = [];
  let ids = 1;
  const npcs: any = {
    all: people, get: (id: number) => people.find((n) => n.id === id) ?? null, byPerson: (p: string) => people.find((n) => n.person === p) ?? null,
    near: () => [], order(id: number, o: any) { const n = this.get(id); if (n) { n.o = o; n.i = 0; } }, orderOf: (id: number) => npcs.get(id)?.o ?? { kind: 'default' },
    spawn(d: any) { const n = { id: ids++, person: d.person ?? null, name: d.name ?? d.person ?? '', role: d.role, position: { ...d.position }, yaw: 0, state: 'idle', active: true, regard: 0, met: false, indoors: false, speed: d.speed, o: { kind: 'stay' }, i: 0, hp: 100 }; people.push(n); return n; },
    despawn(id: number) { const i = people.findIndex((n) => n.id === id); if (i >= 0) people.splice(i, 1); },
    say(id: number, t: string) { said.push(t); }, label: (id: number) => npcs.get(id)?.name,
    canSee(id: number, p: any) { if (opts.blind) return false; const n = this.get(id); const dx = p.x - n.position.x, dz = p.z - n.position.z, d = Math.hypot(dx, dz); return d < 12 && (dx * -Math.sin(n.yaw) + dz * -Math.cos(n.yaw)) / (d || 1) > 0.5; },
    shove(id: number) { events.emit('npc-shoved', { npc: id, by: 'player' } as any); },
    strike(id: number, dmg: number) { const n = this.get(id); events.emit('npc-struck', { npc: id, by: 'player', damage: dmg } as any); n.hp -= dmg; if (n.hp <= 0) { n.state = 'down'; events.emit('npc-down', { npc: id, by: 'player' } as any); } },
  };
  const go = (n: any, p: any, v: number, dt: number) => {
    const dx = p.x - n.position.x, dz = p.z - n.position.z, d = Math.hypot(dx, dz);
    if (d > 0.01) n.yaw = Math.atan2(-dx, -dz);
    if (d <= v * dt) { n.position.x = p.x; n.position.z = p.z; n.position.y = p.y; return true; }
    n.position.x += (dx / d) * v * dt; n.position.z += (dz / d) * v * dt; n.position.y += (p.y - n.position.y) * Math.min(1, v * dt / d); return false;
  };
  const move = (dt: number) => { for (const n of people) {
    const o = n.o, v = n.speed ?? 1.4;
    if (n.state === 'down') continue;
    if (o.kind === 'goto') go(n, o.to, o.run ? 4.5 : v, dt);
    else if (o.kind === 'stay') { if (o.at) go(n, o.at, 1.4, dt); if (o.face !== undefined) n.yaw = o.face; }
    else if (o.kind === 'route') { if (n.i < o.points.length && go(n, o.points[n.i], v, dt)) n.i++; }
    else if (o.kind === 'follow' || o.kind === 'fight') { const t = o.target === 'player' ? player.position : npcs.get(o.target)?.position; if (t && Math.hypot(t.x - n.position.x, t.z - n.position.z) > (o.distance ?? 1)) go(n, t, 6, dt); }
  } };
  const things: any[] = [], props: any = {
    held: null, get: (id: number) => things.find((p) => p.id === id) ?? null, near: () => [],
    spawn(d: any) { const p = { ...d, id: ids++, position: { ...d.position }, held: false, broken: false }; things.push(p); return p; },
    remove(id: number) { const i = things.findIndex((p) => p.id === id); if (i >= 0) things.splice(i, 1); if (this.held?.id === id) this.held = null; },
    smash(id: number) { const p = this.get(id); if (p) { p.broken = true; this.remove(id); events.emit('prop-broken', { propId: id } as any); } },
    hold(id: number) { const p = this.get(id); if (p) { p.held = true; this.held = p; } }, release() { if (this.held) { this.held.held = false; this.held.position = { ...player.position }; this.held = null; } },
  };
  const beasts: any[] = [], animals: any = {
    all: beasts, near: (p: any, r: number) => beasts.filter((a) => Math.hypot(a.position.x - p.x, a.position.z - p.z) < r),
    spawn(kind: string, position: any, o: any) { const a = { id: ids++, kind, position: { ...position }, yaw: 0, ...o, loads: [] }; beasts.push(a); return a; },
    remove(id: number) { const i = beasts.findIndex((a) => a.id === id); if (i >= 0) beasts.splice(i, 1); },
    load(id: number, what: string) { beasts.find((a) => a.id === id).loads.push(what); return true; }, unload(id: number) { beasts.find((a) => a.id === id).loads.pop(); return true; },
  };
  if (opts.beasts !== false) animals.spawn('donkey', { x: 0, y: 0, z: 0 }, {});
  const uses = new Map<string, any>(), markers = new Map<string, any>(), banners: string[][] = [], items: Record<string, number> = {}, codex: string[] = [];
  let line: string | null = null;
  const content = new Content();
  const game: any = {
    events, player, city: c, npcs, props, animals, boats: { all: [] }, physics: { raycast: () => null },
    interact: { add: (i: any) => uses.set(i.id, i), remove: (id: string) => uses.delete(id) },
    ui: { subtitle: (_: string, t: string) => subs.push(t), toast() {}, banner: (...a: string[]) => banners.push(a), objective: (t: string | null) => { line = t; }, addMarker: (m: any) => markers.set(m.id, m), removeMarker: (id: string) => markers.delete(id), fade: async (_: number, f?: () => void) => { f?.(); } },
    clock: { hour: 8, day: 1, skipTo(h: number) { if (h < this.hour) this.day++; this.hour = h; } },
    heat: { level: 0, points: 0, record: [], add(p: number) { this.points += p; this.level = this.points >= 10 ? 1 : 0; }, clear() { this.points = 0; this.level = 0; }, foes: new Set<number>(), fair(n: number, on: boolean) { if (on) this.foes.add(n); else this.foes.delete(n); } },
    wallet: { grains: 5760, add(n: number) { this.grains += n; }, pay(n: number) { if (n > this.grains) return false; this.grains -= n; return true; }, format: (n: number) => `${n} gr`, give(id: string, n: number) { items[id] = (items[id] ?? 0) + n; }, take(id: string, n: number) { if (!items[id]) return false; items[id]! -= n; return true; }, has: (id: string) => !!items[id] },
    codex: { discover: (id: string) => codex.push(id), entry: () => null }, audio: { play() {} },
    save: { register: (k: string, save: any, load: any) => saved.set(k, { save, load }) },
  };
  content.init?.(game as Game);
  game.content ??= content;
  return { game: game as Game, raw: game, events, log, saved, player, npcs, people, move, props, things, animals, beasts, uses, markers, banners, items, codex, said, subs, line: () => line };
}
export type JobsGame = ReturnType<typeof jobsGame>;
