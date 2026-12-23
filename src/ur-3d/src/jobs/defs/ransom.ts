import type { JobDef } from '../types';
import { escort, press, scene } from '../steps';

const BARRACKS = 'place.house_of_abisum', STORE = 'place.ganunmah', LANDING = 'place.boat_landing';

/** He did carry a spear for the rebel; the city has not forgotten, and his uncle will have to answer for him. */
export const ransom: JobDef = {
  id: 'job.ransom', title: 'The nephew among the prisoners', giver: 'person.ilsu_ibbisu', source: 'job.ransom', kind: 'escort', where: STORE, hours: [6, 17],
  blurb: 'Buy a prisoner out of the colonel\'s house and walk him across the city alive.',
  brief: ['My nephew sits among the prisoners at the colonel\'s house.', 'Here is the purse. Thirty shekels, counted before the god.', 'Bring him to me on foot. Some people here... remember things.'],
  needs: ['opening'], after: 3, when: (g) => !!g.city.place(BARRACKS) && !!g.city.place(STORE), pay: 180, regard: { boat: -15 },
  cast: {
    clerk: { person: 'person.shumi_kum', at: (c) => c.door(BARRACKS, 1) },
    nephew: { name: 'The nephew', role: 'townsperson', looks: { sex: 'm', age: 'young', build: 'slight', hair: 'long', beard: 'short', dress: 'loincloth', carries: 'none' }, at: (c) => c.door(BARRACKS, 3) },
    uncle: { person: 'person.ilsu_ibbisu', at: (c) => c.door(STORE, 1) },
    a1: { foe: true, name: 'A man with a scar', role: 'porter', looks: { sex: 'm', build: 'heavy', beard: 'short', carries: 'none' }, at: (c) => c.door(BARRACKS, 7) },
    a2: { foe: true, name: 'His cousin', role: 'porter', looks: { sex: 'm', carries: 'none' }, at: (c) => c.door(BARRACKS, 8) },
    b1: { foe: true, name: 'A mason', role: 'porter', looks: { sex: 'm', build: 'heavy', carries: 'none' }, at: (c) => c.door(STORE, 7) },
    b2: { foe: true, name: 'A mason', role: 'porter', looks: { sex: 'm', beard: 'long', carries: 'none' }, at: (c) => c.door(STORE, 8) },
  },
  first: 'pay',
  steps: {
    pay: press({ checkpoint: true, on: 'clerk', objective: "Take the purse to the clerk at the colonel's house", prompt: 'Hand over the purse', next: 'out', codex: ['codex.ransom'] }),
    out: scene({ checkpoint: true, at: 'nephew', r: 14, objective: 'They are bringing him out', enter: (c) => { c.actor('nephew'); }, say: [['clerk', 'Thirty. Weighed. Take him, he eats too much.'], ['nephew', 'You are from my uncle? Then walk. Do not say my name.']], next: 'walk' }),
    walk: escort({
      who: 'nephew', objective: 'Walk him to his uncle at the Ganunmah. Keep him close', path: (c) => c.way(c.door(BARRACKS), c.door(STORE)),
      bands: [{ at: 0.3, foes: ['a1', 'a2'], cry: 'I know that face! He carried a spear for Rim-Sîn!' }, { at: 0.72, foes: ['b1', 'b2'], cry: 'There he is! My brother is dead of you!' }],
      during: (c) => {
        const L = c.local;
        if (L.told || !L.met?.includes(0) || !['a1', 'a2'].every((f) => c.down.has(f))) return;
        L.told = true; c.discover('codex.rim_sin_ii');
        c.lines([['nephew', 'It is true. I was hungry. They gave bread with the spear.'], ['nephew', 'They will ask my uncle for me. There is a boat at the landing...']]);
        c.mark('boat', LANDING, 'objective', 'The boat');
      },
      also: [{ name: 'boat', when: (c) => !!c.local.told && c.near(LANDING, 9, 9) && c.near('nephew', 14, 9), to: 'boat', auto: (c) => {
        const f = (c.local.on as string[]).find((q) => !c.down.has(q)), n = c.actor('nephew')!;
        if (!c.local.told) { c.def.steps['walk']!.auto(c, 'next'); return; }
        if (f) c.down.add(f);
        c.game.player.teleport(c.door(LANDING)); n.position.x = c.me.x + 1; n.position.y = c.me.y; n.position.z = c.me.z;
      } }],
      next: 'uncle', lost: { fail: 'They have him. His uncle has paid for a dead man.' },
    }),
    uncle: scene({ at: 'uncle', r: 16, objective: 'He is home', say: [['uncle', 'Inside. Quickly. Who saw you?'], ['nephew', 'Everyone, uncle.'], ['uncle', 'Then the temple will say it bought a gardener. Here. Your shekel.']], next: { done: 'He is behind the temple wall' } }),
    boat: scene({ at: LANDING, r: 14, objective: 'He is going', say: [['nephew', 'Tell him I was sold south. He will sleep better.'], ['nephew', 'Take this ring. It was a dead man\'s before it was mine.']], codex: ['codex.reconquest'], next: { done: 'Gone down the river. His uncle will not have to answer for him', pay: 90 } }),
  },
};
