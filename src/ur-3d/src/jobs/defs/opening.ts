import type { JobDef } from '../types';
import type { Run } from '../run';
import { chase, escape, press, scene, take } from '../steps';
import { along, court, lengthOf, probe, roofRun, spot, way, yawTo } from '../where';

const HOUSE = 'place.family_house', SHOP = 'place.cook_shop';
const home = (c: Run) => c.game.city.plan.buildings[c.game.city.plan.home]!;

/** The boy's way over the roofs, worked out once and kept; by the lanes if this city has no roofs to run. */
function flight(c: Run) {
  if (!c.vars.flight) {
    const g = c.game, s = g.city.plan.start, r = roofRun(g.city, s, 52, 95, probe(g));
    const p = r?.points ?? way(g.city, c.door(HOUSE), spot(g.city, { x: s.x + 60, z: s.z }));
    c.vars.flight = p; c.vars.end = r?.end?.id ?? null;
  }
  return c.vars.flight as { x: number; y: number; z: number }[];
}
/** The first proper light: before it he is a dark shape on a dark roof. */
const LIGHT = 6.45;
/** Where he stops to crow: near enough to know him again. */
const perch = (c: Run) => along(flight(c), Math.min(5.5, lengthOf(flight(c)) / 4));
const neighbour = (c: Run) => { flight(c); const b = c.game.city.plan.buildings[c.vars.end ?? -1]; return b ?? home(c); };

/** The first morning (docs/v2/README.md "Shape of a session"): it teaches by having him do it. Invented. */
export const opening: JobDef = {
  id: 'opening', title: 'The first morning home', giver: 'person.amat_ninsun', source: 'job.errand_bread_beer', kind: 'opening',
  blurb: 'There is no bread in the house, and a boy is going over the roofs with the last good thing in it.',
  brief: [], retry: 'now',
  cast: {
    amat: { person: 'person.amat_ninsun', at: (c) => court(c.game, home(c), 0.6, 0.3), fixed: true },
    door: { person: 'person.amat_ninsun', at: (c) => c.door(HOUSE) },
    boy: { foe: true, person: 'person.pirhum', at: perch, fixed: true, speed: 6 },
    man: { name: 'An old neighbour', role: 'townsperson', looks: { sex: 'm', age: 'old', beard: 'long' }, at: (c) => court(c.game, neighbour(c), 0.9, 0.9), fixed: true },
    cook: { person: 'person.ummi_tabat', at: (c) => c.door(SHOP) },
  },
  first: 'wake',
  steps: {
    wake: scene({
      objective: 'Look round — the mouse. Walk — W A S D', checkpoint: true, marker: 'boy',
      enter: (c) => { const k = c.game.clock; if (k.hour > 4 && k.hour < LIGHT) k.skipTo(LIGHT); const b = c.actor('boy'); if (b) { c.game.player.yaw = yawTo(c.me, b.position); c.fix('boy', () => perch(c), yawTo(b.position, c.me)); } },
      say: [['amat', '!Little master! Are you awake?'], ['amat', '!That boy is on the roof! He has your mother\'s copper bowl!'], ['boy', '!You were asleep! It is mine now!']],
      codex: ['codex.city_oval'], next: 'roofs',
    }),
    roofs: chase({
      who: 'boy', objective: (c) => ((c.at('boy')?.y ?? 0) - c.me.y > 2 ? 'Back up after him — jump at a wall or take a ladder, Space' : 'After him! Run — hold Shift. Jump — Space'), prompt: 'Catch hold of him',
      path: (c) => { const f = flight(c), n = c.actor('boy')!, k = f.findIndex((q) => Math.hypot(q.x - f[0]!.x, q.z - f[0]!.z) > Math.hypot(n.position.x - f[0]!.x, n.position.z - f[0]!.z) + 0.3); return f.slice(Math.max(0, k)); },
      speed: 5.7, burst: 7, waits: 15, jeers: ['!Is that how they run in the north?', '!Grandfather! This way!', '!Mind the gap, merchant!'],
      caught: 'dropped', away: 'tossed', timeout: 240, late: 'tossed',
    }),
    dropped: take({
      name: 'bowl', objective: 'Take the bowl — E', say: [['boy', 'Ow! Take it, take it! It has a dent anyway.']],
      prop: (c) => { const p = c.vars.at ?? (c.vars.at = { ...(c.at('boy') ?? c.me) }); return { kind: 'bowl', variant: 'copper', name: 'copper bowl', position: { x: p.x + 0.5, y: p.y, z: p.z }, value: 120 }; },
      prompt: 'Take your mother\'s bowl', then: (c) => c.game.wallet.give('item.copper_bowl', 1), next: 'bread', broken: 'bread', timeout: 180, late: 'bread',
    }),
    tossed: take({
      name: 'bowl', objective: 'It fell in the neighbour\'s court — drop in and take it, E', say: [['boy', '!Catch, grandfather!']],
      prop: (c) => ({ kind: 'bowl', variant: 'copper', name: 'copper bowl', position: court(c.game, neighbour(c), -0.3, 0), value: 120 }),
      prompt: 'Take your mother\'s bowl', then: (c) => c.game.wallet.give('item.copper_bowl', 1), next: 'caughtout', broken: 'caughtout', timeout: 300, late: 'bread',
    }),
    caughtout: escape({
      objective: 'Out of here — jump at a wall to climb it, Space', from: (c) => court(c.game, neighbour(c)), far: 16, easy: true,
      enter: (c) => { c.game.heat.add(10, 'found in a neighbour\'s court'); },
      say: [['man', '!Mannum atta? Who is in my court?'], ['man', '!Neighbours! A man in the house!'], ['man', '!Wait. Nanna-mansum\'s boy? Use the DOOR!']],
      codex: ['codex.houses'],
      // The first time he is only shouted at, if he did nothing worse on the way.
      leave: (c) => { if (c.game.heat.level <= 1) c.game.heat.clear(); },
      next: 'bread', timeout: 180, late: 'bread',
    }),
    bread: press({
      checkpoint: true, on: 'cook', objective: 'Bread, from the cook-shop — follow the mark at the top', prompt: 'Buy two loaves', cost: 2, why: 'two loaves',
      enter: (c) => { c.dismiss('boy'); c.dismiss('amat'); c.dismiss('man'); },
      during: (c) => { if (!c.local.hail && c.near('cook', 9)) { c.local.hail = true; c.say('cook', '!Akalum emmum! Hot bread! Two grains, on the scale!'); } },
      then: (c) => c.game.wallet.give('item.bread', 2), next: 'news',
    }),
    news: scene({
      at: 'cook', r: 11, objective: 'Take the bread',
      say: [['cook', 'You are Ummī-waqrat\'s son. Has nobody told you?'], ['cook', 'The fever took her, month six. The old woman laid her by your father.']],
      codex: ['codex.food', 'codex.weighing_silver'], next: 'home', timeout: 60, late: 'home',
    }),
    home: press({
      checkpoint: true, on: 'door', objective: 'Take the bread home', prompt: 'Give her the bread and the bowl',
      then: (c) => { c.game.wallet.take('item.bread', 1); c.game.wallet.take('item.copper_bowl', 1); }, next: 'after',
    }),
    after: scene({
      at: 'door', r: 14, objective: 'Eat something',
      say: [['door', 'So they told you. She said your name, little master. At the end.'], ['door', 'She is under the main room, with him. I poured the water. Every month.'], ['door', 'Eat. Then go out. This city pays a man who can run.']],
      codex: ['codex.family_vault'], next: { done: 'The city is open' }, timeout: 60, late: { done: 'The city is open' },
    }),
  },
};
