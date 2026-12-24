import { createEventBus } from '../src/core/events';
import type { Game } from '../src/core/api';

/** A Game with a real event bus and just enough of everything else for the rules of play. */
export function fakeGame() {
  const events = createEventBus();
  const saved = new Map<string, { save: () => unknown; load: (d: any) => void }>();
  const player = {
    position: { x: 0, y: 0, z: 0 }, velocity: { x: 0, y: 0, z: 0 }, mode: 'foot', grounded: true, boat: null, mount: null, yaw: 0,
    get eye() { return { x: this.position.x, y: this.position.y + 1.6, z: this.position.z }; },
    forward() { return { x: -Math.sin(this.yaw), y: 0, z: -Math.cos(this.yaw) }; },
  };
  const city = {
    plan: { buildings: [] as any[], landmarks: [] as any[], anchors: [] as any[], districts: [] as any[], home: 0 },
    districtAt: (_x: number, _z: number): string | null => 'old_quarter',
    buildingAt: (_x: number, _z: number) => -1,
    heightAt: () => 0,
    anchors(kind?: string) { return this.plan.anchors.filter((a: any) => !kind || a.kind === kind); },
    place: (_id: string): any => null,
  };
  const people: any[] = [];
  const near = (p: any, r: number, f?: (n: any) => boolean) => people.filter((n) => Math.hypot(n.position.x - p.x, n.position.z - p.z) <= r && (!f || f(n)));
  const game: any = {
    events, player, city, clock: { hour: 9, day: 1 },
    save: { register: (k: string, save: () => unknown, load: (d: any) => void) => saved.set(k, { save, load }) },
    npcs: { all: people, near, get: (id: number) => people.find((n) => n.id === id) ?? null, byPerson: (id: string) => people.find((n) => n.person === id) ?? null },
    content: { people: [], goods: [], codex: [], person: () => null, good: () => null },
  };
  const log: { type: string; e: any }[] = [];
  for (const t of ['discovered', 'silver-changed', 'item-changed', 'district-entered', 'place-entered', 'place-left'] as const) {
    events.on(t, (e) => log.push({ type: t, e }));
  }
  return { game: game as Game, raw: game, saved, log, people, player, city };
}

/** Run a system's fixed steps for so many seconds. */
export function run(sys: { fixedUpdate?(dt: number): void }, seconds: number) {
  for (let i = 0; i < Math.round(seconds * 60); i++) sys.fixedUpdate?.(1 / 60);
}
