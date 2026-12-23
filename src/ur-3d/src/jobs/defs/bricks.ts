import type { JobDef } from '../types';
import type { Run } from '../run';
import { beat, choose, chose, goTo, offer, scene, tail, until } from '../steps';
import { flat, named, spot } from '../where';

const HEAP = 'place.south_tower_rubble', POST = 'place.gate_tower_post';
const tombs = (g: Run['game']) => named(g.city, /Mausolea/i);
/** Before the way in to the old kings' tombs. */
const pit = (c: Run, k = 0) => { const b = tombs(c.game)!; return c.spot({ x: b.x, z: b.z }, k); };
const heap = (c: Run, k = 0) => spot(c.game.city, c.door(HEAP), k);

export const bricks: JobDef = {
  id: 'job.brick_robbers', title: "The king's bricks", giver: 'person.marduk_lamassasu', source: 'job.brick_robbers', kind: 'tail', where: POST, hours: [6, 22],
  blurb: 'Baked bricks walk off the broken tower by night. The guard wants to know where they go.',
  brief: ["Bricks walk off the south tower every night. The KING'S bricks!", 'Find out where they go. Do not let them see you.', 'A shekel if you bring me a name.'],
  needs: ['opening'], after: 2, when: (g) => !!tombs(g) && !!g.city.place(HEAP), regard: { cut: -10 },
  cast: {
    thief: { foe: true, name: 'A man with a hod', role: 'porter', looks: { sex: 'm', build: 'heavy', beard: 'short', dress: 'loincloth', carries: 'basket' }, at: (c) => heap(c, 1), speed: 2 },
    mate: { foe: true, name: 'His brother', role: 'porter', looks: { sex: 'm', age: 'young', dress: 'loincloth', carries: 'sack' }, at: (c) => heap(c, 3), speed: 2.7 },
    sentry: { name: 'A soldier of the gate', role: 'soldier', looks: { sex: 'm', dress: 'soldier', headgear: 'helmet', carries: 'spear' }, at: (c) => pit(c, 2) },
    elder: { person: 'person.eriba_sin', at: (c) => c.door('place.lane_of_booths', 1) },
    colonel: { person: 'person.marduk_lamassasu', at: (c) => c.door(POST, 1) },
  },
  first: 'dusk',
  steps: {
    dusk: until({
      checkpoint: true, objective: 'Be at the broken south tower after dark', at: (c) => heap(c, 6), from: 18.8, to: 4.5, prompt: 'Sit in the rubble until dark', next: 'load',
    }),
    load: scene({ objective: 'Two men at the heap. Keep back', enter: (c) => { c.actor('thief'); c.actor('mate'); }, say: [['mate', 'These are good ones. The king is stamped on them.'], ['thief', 'Then the king can carry them. Come.']], codex: ['codex.wall_demolition'], next: 'tail' }),
    tail: tail({
      who: 'thief', with: ['mate'], objective: 'Follow them. Stay back, keep to the walls', path: (c) => c.way(c.at('thief')!, pit(c)), speed: 2.6, every: 40, max: 50,
      looks: ['Wait. Did you hear that?', 'A dog. Only a dog.', 'Keep walking.', 'I felt eyes on me.'], next: 'count', seen: 'cornered', lost: { fail: 'You lost them in the lanes.' },
    }),
    cornered: beat({
      foes: ['thief', 'mate'], objective: 'They have seen you! Fists', say: [['thief', '!You! Following honest men!']], next: 'squeal', lost: { fail: 'They left you in the lane, and the bricks went on without you.' },
    }),
    squeal: scene({ objective: 'Hear what he has to say', say: [['thief', "Enough! Enough! We only carry! Go to the old kings' tombs, see who counts them!"]], next: 'tombs' }),
    tombs: goTo({ checkpoint: true, objective: "To the mausolea of the old kings", to: (c) => pit(c), r: 24, next: 'count' }),
    count: scene({
      checkpoint: true, objective: 'See who counts them', at: 'sentry', r: 32,
      enter: (c) => { c.actor('sentry'); for (const [w, k] of [['thief', 4], ['mate', 6]] as const) if (!c.isDown(w)) c.order(w, { kind: 'stay', at: pit(c, k) }); },
      say: [['sentry', 'Twelve for the colonel. Eight for you.'], ['thief', "And these? These are out of the old kings' own wall."], ['sentry', 'Are the old kings using them? Twelve.']],
      codex: ['codex.stolen_goods'], next: 'choice',
    }),
    choice: choose({
      objective: 'Ask for a share, use your fists, or slip away and tell someone', marker: 'sentry',
      enter: (c) => offer(c, 'share', { on: 'sentry', prompt: 'Ask for your share', hold: 0.6 }),
      also: [
        chose('cut', 'share', 'sentry', 'share'),
        { name: 'fists', when: (c) => c.hit.has('sentry') || c.hit.has('thief') || c.hit.has('mate'), to: 'fight', auto: (c) => { const n = c.actor('sentry')!; c.game.player.teleport({ x: n.position.x + 1, y: n.position.y, z: n.position.z }); c.game.npcs.shove(n.id, { x: -1, y: 0, z: 0 }, 3); } },
        { name: 'slip', when: (c) => flat(pit(c), c.me) > 48, to: 'tell', auto: (c) => { const p = pit(c); c.game.player.teleport(c.spot({ x: p.x + 62, z: p.z })); } },
      ],
    }),
    share: scene({ at: 'sentry', r: 14, objective: 'Take it', say: [['sentry', 'Ha! You have eyes, merchant. Here. Now you have none.']], codex: ['codex.bribery'], next: { done: 'You were paid to be blind', pay: 240 } }),
    fight: beat({ foes: ['sentry'], objective: 'Put the soldier down', say: [['sentry', "!You raise a hand to the colonel's man?"]], next: 'tell', lost: { fail: 'You woke among the tombs with sand in your mouth.' } }),
    tell: choose({
      checkpoint: true, objective: 'Name the colonel to Erība-Sîn of the ward — or go and let the guard buy your silence', marker: 'elder',
      enter: (c) => { c.mark('other', 'colonel'); offer(c, 'name', { on: 'elder', prompt: 'Tell him whose bricks they are' }); offer(c, 'hush', { on: 'colonel', prompt: 'Tell him you saw a spear there' }); },
      also: [chose('ward', 'name', 'elder', 'named'), chose('hush', 'hush', 'colonel', 'hushed')],
    }),
    named: scene({ at: 'elder', r: 14, objective: 'Hear him', enter: (c) => c.regard('person.eriba_sin', 25), say: [['elder', 'The colonel himself. And he hangs it on our boys.'], ['elder', 'The ward will remember who said it aloud. Take this.']], next: { done: 'The ward knows who sells the wall', pay: 120 } }),
    hushed: scene({ at: 'colonel', r: 14, objective: 'Hear him', say: [['colonel', 'A spear. Many men have spears.'], ['colonel', 'Two shekels. It was dark, merchant. Very dark.']], codex: ['codex.bribery'], next: { done: 'It was very dark', pay: 360 } }),
  },
};
