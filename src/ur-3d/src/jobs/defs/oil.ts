import type { JobDef } from '../types';
import type { Run } from '../run';
import { carry, press, scene, take } from '../steps';
import { along, front, lengthOf, named } from '../where';

const CHAPEL = 'place.hendursag_chapel';
const KITCHENS = /Kitchens/i;
const ovens = (c: Run, k = 0) => front(c.game, named(c.game.city, KITCHENS)!, k);
const jar = (c: Run) => ({ kind: 'storage_jar' as const, name: 'jar of oil', holds: 'oil' as const, value: 90, 
  // Beside the man who asked, wherever his day has him.
  position: c.spot(c.game.npcs.byPerson('person.lu_ninshubura')?.position ?? c.door(CHAPEL), 5) });

export const oil: JobDef = {
  id: 'job.oil_jar', title: 'Oil for the ovens', giver: 'person.lu_ninshubura', source: 'job.errand_offering', kind: 'carry', where: CHAPEL, hours: [6, 18],
  blurb: "A big jar of sesame oil, to the precinct kitchens before the evening's bread. It breaks.",
  brief: ['Oil, for the kitchens in the precinct. The ovens are lit already.', 'One jar. Do not run into anybody. Do not let anybody run into you.', 'Or put it on a donkey, if you have one.'],
  needs: ['opening'], when: (g) => !!g.city.place(CHAPEL) && !!named(g.city, KITCHENS), pay: 120, repeat: true,
  cast: {
    cook: { person: 'person.shep_sin', at: (c) => ovens(c, 1) },
    boy: { name: 'A boy with a hoop', role: 'child', looks: { sex: 'm', age: 'child' }, at: (c) => c.door(CHAPEL, 8), speed: 4.6 },
    porter: { name: 'A porter', role: 'porter', looks: { sex: 'm', build: 'heavy', carries: 'sack' }, at: (c) => ovens(c, 9), speed: 2.4 },
  },
  first: 'lift',
  steps: {
    lift: take({ checkpoint: true, name: 'jar', carry: true, objective: 'Take up the jar — E', prop: (c) => (c.vars['prop:jar'] = jar(c)), next: 'carry', broken: { fail: 'A month of oil, in the dust.' } }),
    carry: carry({
      name: 'jar', to: 'cook', r: 6, objective: 'Oil to the precinct kitchens. Do not drop it',
      within: (c) => Math.max(120, lengthOf(c.way(c.me, ovens(c))) / 2.1 + 40),
      during: (c) => {
        // People in a hurry, one at a third of the way and one at two thirds.
        const L = c.local, p = (L.way ??= c.way({ ...c.me }, ovens(c))), len = (L.len ??= lengthOf(p));
        for (const [who, at, cry] of [['boy', 0.33, '!Out of the way! Out of the way!'], ['porter', 0.66, '!Back! Mind your back!']] as const) {
          if (L[who]) continue;
          const q = along(p, len * at);
          if (Math.hypot(q.x - c.me.x, q.z - c.me.z) > 20) continue;
          L[who] = true;
          const n = c.actor(who), from = c.spot(along(p, Math.min(len, len * at + 16)), 2);
          if (n) { n.position.x = from.x; n.position.y = from.y; n.position.z = from.z; c.route(who, [...c.way(from, c.spot(along(p, Math.max(0, len * at - 40))))]); c.say(who, cry); }
        }
      },
      codex: ['codex.wayside_chapels'], next: 'hand', broken: { fail: 'A month of oil, in the dust.' }, late: 'slow',
    }),
    hand: press({ on: 'cook', objective: 'Give the jar to the kitchen', prompt: 'Hand over the oil', then: (c) => c.lose('jar'), next: 'thanks', timeout: 240, late: 'thanks' }),
    thanks: scene({ at: 'cook', r: 14, objective: 'Take your pay', say: [['cook', 'Whole! And hot bread for the god tonight.'], ['cook', 'The last one came with half a jar and a story.']], codex: ['codex.kitchens'], next: { done: 'Not a drop lost' } }),
    slow: press({ on: 'cook', objective: 'You are late. Bring it anyway', prompt: 'Hand over the oil', then: (c) => c.lose('jar'), next: { done: 'Late. The god ate his bread dry', pay: 40 }, late: { fail: 'The ovens are cold.' } }),
  },
};
