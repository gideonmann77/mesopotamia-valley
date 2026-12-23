import type { CodexEntry, Game, JobInfo, Marker } from '../core/api';
import type { FogGrid } from './logic';
import type { Hud } from './hud';
import type { MapPanel } from './map';
import type { Journal } from './journal';
import type { Menu } from './menu';

/**
 * `?ui_demo=1`: every element of the screen in every state, with made-up slots, so it can be
 * looked at without the rest of the game. Tools call `__uiDemo.show(name)` (tools/ui-shots.mjs);
 * in a browser it walks through them by itself.
 */
interface Parts {
  refog(): void;
  open(p: 'title' | 'pause' | 'map' | 'journal'): void; close(): void; readonly fog: FogGrid; map: MapPanel; journal: Journal; menu: Menu; visited: Set<string>;
  meet(id: string, name: string, words: string): void;
}

const CODEX: CodexEntry[] = [
  { id: 'd.weigh', topic: 'money', title: 'Silver goes by weight', mark: 'attested', source: 'Published loan and sale tablets from Ur', text: 'There are no coins. Silver is cut, coiled and weighed against polished stones, 180 grains of barley to the shekel.\n\nA merchant carries his own weights, and watches the other man’s.' },
  { id: 'd.oath', topic: 'law', title: 'An oath at the gate', mark: 'inferred', source: 'City bible §9', text: 'Where there are no witnesses, a man swears by the god at the Dublamah.' },
  { id: 'd.cry', topic: 'law', title: 'The hue and cry', mark: 'invented', text: 'When someone shouts thief, the ward comes out with sticks.' },
  { id: 'd.zig', topic: 'places', title: 'The ziggurat of Nanna', mark: 'attested', source: 'Woolley 1939', text: 'Ur-Namma’s mountain of baked brick and bitumen, already more than three centuries old.' },
];
const JOBS: JobInfo[] = [
  { id: 'a', title: 'A runaway in the lanes', giver: 'person.warad_sin', state: 'active', blurb: 'He was seen by the coppersmiths. If he reaches the reeds nobody will find him.', objective: 'Catch him before he reaches the reeds' },
  { id: 'b', title: 'The family capital', giver: 'person.sin_remeni', state: 'available', blurb: 'Your father’s partner holds the tablet, and says he has never heard of it.' },
  { id: 'c', title: 'Nine jars, whole', giver: 'person.alewife', state: 'done', blurb: '' },
  { id: 'd', title: 'Brick robbers', giver: 'person.mason', state: 'failed', blurb: 'Somebody is selling the city wall by the donkey-load.' },
];
const PEOPLE: Record<string, [string, string]> = {
  'person.ea_nasir': ['Ea-nāṣir', 'Copper merchant, home from Dilmun with a great many opinions about ingots.'],
  'person.amat_ninsun': ['Amat-Ninsun', 'Kept your family’s house while you were in the north.'],
  'person.warad_sin': ['Warad-Sîn', 'Overseer of the ward; knows every door on the lane.'],
  'person.sin_remeni': ['Sîn-rēmēni', 'Your father’s partner.'],
};

export function startDemo(game: Game, hud: Hud, parts: Parts, auto: boolean) {
  const g = game as any;
  const heat = { level: 0, cooling: 0, seen: false, record: [], add() {}, clear() {}, bribe: () => false };
  const interact = { add() {}, remove() {}, current: null as any, holdProgress: 0 };
  const format = (n: number) => [n >= 180 ? `${Math.floor(n / 180)} shekels` : '', n % 180 ? `${n % 180} grains` : ''].filter(Boolean).join(' ') || 'no silver';
  const wallet = { grains: 5790, items: new Map([['good.tin', 10], ['good.barley', 120], ['good.carnelian_string', 1]]), format, add() {}, pay: () => false, give() {}, take: () => false, has: () => false };
  const goods: Record<string, any> = { 'good.tin': { name: 'Tin', unit: 'mina', price: 720 }, 'good.barley': { name: 'Barley', unit: 'sila', price: 0.6 }, 'good.carnelian_string': { name: 'String of carnelian', unit: 'count', price: 900 } };
  const jobs = { all: JOBS, active: null as JobInfo | null, start: () => false, abandon() { jobs.active = null; }, complete() {} };
  const codex = { found: CODEX, total: 126, discover() {}, has: () => true, entry: (id: string) => CODEX.find((e) => e.id === id) ?? null };
  const content = { people: [], goods: [], codex: CODEX, good: (id: string) => goods[id] ?? null, person: (id: string) => (PEOPLE[id] ? { id, name: PEOPLE[id]![0], line: PEOPLE[id]![1], district: 'old_quarter', mark: id.endsWith('ninsun') ? 'invented' : 'attested' } : null) };
  const player = game.player; // the real one: only its bars are borrowed
  const body = { health: 100, stamina: 1 };
  const fakePlayer = new Proxy(player, { get: (t, k) => (k === 'health' ? body.health : k === 'stamina' ? body.stamina : typeof (t as any)[k] === 'function' ? (t as any)[k].bind(t) : (t as any)[k]) });
  const install = () => Object.assign(g, { heat, interact, wallet, jobs, codex, content, player: fakePlayer });

  /** A point so many metres ahead and to the right. */
  const at = (ahead: number, right: number, up = 2.2) => { const p = player.position, s = Math.sin(player.yaw), c = Math.cos(player.yaw); return { x: p.x - s * ahead + c * right, y: p.y + up, z: p.z - c * ahead - s * right }; };
  const mark = (id: string, kind: Marker['kind'], pos: any, label?: string) => game.ui.addMarker({ id, kind, position: pos, label });
  const clear = () => {
    parts.close(); heat.level = 0; heat.cooling = 0; heat.seen = false; interact.current = null; interact.holdProgress = 0; body.health = 100; body.stamina = 1; jobs.active = null;
    for (const id of [...hud.markers.keys()]) game.ui.removeMarker(id);
    game.ui.objective(null);
  };
  const states: Record<string, () => unknown> = {
    quiet: () => {},
    objective: () => {
      jobs.active = JOBS[0]!;
      mark('o', 'objective', at(42, 6), 'The runaway'); mark('g', 'giver', at(24, -9), 'Warad-Sîn'); mark('b', 'buyer', at(30, 17), 'Buys dates'); mark('d', 'donkey', at(20, -26)); mark('x', 'danger', at(18, 2), 'Watchman');
    },
    offscreen: () => { mark('o', 'objective', at(-40, 30), 'The tablet'); mark('x', 'danger', at(-10, -20)); game.ui.objective('Get the tablet out by way of the roof'); },
    prompt: () => { interact.current = { prompt: () => 'Take jar (the potter Ilī-iddinam’s) — 12 grains' }; },
    hold: () => { interact.current = { prompt: () => 'Hear Warad-Sîn out', hold: 1 }; interact.holdProgress = 0.62; },
    speech: () => { game.ui.subtitle('a porter', 'Out of the way! Out of the way!', 60); game.ui.subtitle('Ea-nāṣir', 'The copper is good copper.', 60); game.ui.subtitle('Amat-Ninsun', 'Years without a word, and he comes home over the neighbours’ roof with a stolen jar under his arm.', 60); },
    toasts: () => {
      game.events.emit('silver-changed', { grains: 0, delta: 12, why: 'sold dates' }); game.events.emit('item-changed', { item: 'good.barley', qty: 60, delta: -60 });
      game.ui.toast('The ward will remember this', 'bad');
      game.events.emit('discovered', { id: 'd.weigh' }); game.events.emit('discovered', { id: 'd.cry' });
    },
    heat2seen: () => { heat.level = 2; heat.seen = true; }, heat3cooling: () => { heat.level = 3; heat.cooling = 0.4; }, heat5: () => { heat.level = 5; heat.seen = true; },
    vitals: () => { body.health = 62; body.stamina = 0.4; }, lowhealth: () => { body.health = 16; body.stamina = 0.1; },
    day: () => game.events.emit('day-started', { day: 3 }),
    passed: () => game.ui.banner('The runaway is taken', 'Two shekels of silver from the overseer', 60),
    judgment: () => { const p = player.position; game.events.emit('player-arrested', { fines: 254, crimes: [{ kind: 'theft', at: p, what: 'a jar of sesame oil', value: 36 }, { kind: 'shove', at: p }, { kind: 'shove', at: p }, { kind: 'evading', at: p }], judgment: undefined }); },
    dusk: () => { const d = game.clock.day; game.clock.set(d, 17.9); game.stepManually(1); game.clock.set(d, 18.1); },
    title: () => parts.open('title'), pause: () => parts.open('pause'),
    settings: () => { parts.open('pause'); parts.menu.show('settings'); }, controls: () => { parts.open('pause'); parts.menu.show('controls'); },
    newgame: () => { parts.open('pause'); parts.menu.show('new'); }, credits: () => { parts.open('pause'); parts.menu.show('credits'); },
    jobs: () => { jobs.active = JOBS[0]!; parts.open('journal'); parts.journal.show('jobs'); },
    people: () => { for (const [id, [name]] of Object.entries(PEOPLE)) parts.meet(id, name, id.endsWith('nasir') ? 'The copper is good copper.' : ''); parts.open('journal'); parts.journal.show('people'); },
    codex: () => { parts.open('journal'); parts.journal.show('codex'); }, purse: () => { parts.open('journal'); parts.journal.show('purse'); },
    map: () => { mark('o', 'objective', at(80, 20), 'The runaway'); parts.open('map'); },
    mapseen: () => {
      const p = player.position;
      for (let i = 0; i < 60; i++) parts.fog.reveal(p.x + Math.sin(i / 7) * i * 7, p.z - i * 9, 60);
      for (const d of game.city.plan.districts) parts.visited.add(d.id);
      parts.open('map'); parts.map.view(p.x, p.z - 200, 1100);
    },
    mapall: () => { parts.fog.reveal(0, 0, 1e5); for (const d of game.city.plan.districts) parts.visited.add(d.id); parts.open('map'); parts.map.view(0, 0, 1700); },
    mapclose: () => { parts.open('map'); parts.map.view(player.position.x, player.position.z, 260); },
  };
  const show = (name: string) => { install(); clear(); states[name]!(); };
  (window as any).__uiDemo = { names: Object.keys(states), show, refog: parts.refog };
  if (!auto) return;
  let i = 0;
  const names = Object.keys(states).filter((n) => n !== 'title');
  setInterval(() => show(names[i++ % names.length]!), 5000);
}
