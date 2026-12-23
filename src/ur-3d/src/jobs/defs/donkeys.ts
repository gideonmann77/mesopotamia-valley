import type { Game } from '../../core/api';
import type { JobDef } from '../types';
import type { Run } from '../run';
import { press, race, scene } from '../steps';
import { door, ways } from '../where';

const YARD = 'place.donkey_yard';
/** Out from the yard, in at the great gate, along under the wall and home again. */
const STOPS = [YARD, 'place.toll_station', 'place.great_gate', 'place.masons_yard', 'place.great_gate', 'place.merchants_assembly', YARD];
const course = (g: Game) => ways(g.city, ...STOPS.filter((s) => g.city.place(s)).map((s) => door(g, s)));

function lend(c: Run) {
  if (c.game.animals.all.some((a) => a.id === c.vars.donkey)) return;
  const a = c.game.animals.spawn('donkey', c.door(YARD, 4), { mine: true });
  if (a) { c.vars.donkey = a.id; c.ownAnimal(a.id); }
}

/** No donkey race is recorded at Ur. Invented. */
export const donkeys: JobDef = {
  id: 'job.donkey_race', title: 'Once round the gate', giver: 'person.habil_kinum', kind: 'race', where: YARD, hours: [6, 19],
  blurb: 'A shekel each in the bowl. Through the great gate, round the mason\'s yard and home. (Invented.)',
  brief: ['You ride like a man who walks! A shekel says so.', 'In at the great gate, round the mason\'s yard, and back here.', 'I lend you a donkey. A good one. Mostly.'],
  needs: ['opening'], after: 2, when: (g) => g.animals.all.length > 0 && !!g.city.place(YARD), repeat: true, pay: 540,
  cast: {
    master: { person: 'person.habil_kinum', at: (c) => c.door(YARD, 1) },
    ada: { person: 'person.ada', at: (c) => c.door(YARD, 5) },
    itti: { name: 'A caravan man', role: 'porter', looks: { sex: 'm', build: 'slight', headgear: 'turban', carries: 'none' }, at: (c) => c.door(YARD, 6) },
  },
  first: 'stake',
  steps: {
    stake: press({ on: 'master', objective: 'Put your shekel in the bowl', prompt: 'Put in your stake', cost: 180, why: 'a stake', then: lend, next: 'race' }),
    race: race({
      course: (c) => course(c.game), rivals: ['ada', 'itti'], enter: lend, gates: 8, codex: ['codex.donkeys_and_boats'],
      say: [['master', '!Up! Up on them! At the shout!']], won: 'won', 
      // A race has always cost somebody a basket: while he is in the saddle a few knocks bring nobody running.
      during: (c) => { if (c.game.player.mount !== null && c.game.heat.level > 0 && c.game.heat.level < 3) c.game.heat.clear(); },
      lost: { fail: 'Beaten by a man on a pack-saddle. Your shekel is his' },
    }),
    won: scene({ objective: 'Three shekels in the bowl', at: YARD, r: 30, say: [['ada', 'Your donkey is a wild ass. I say it before Nanna.'], ['master', 'Pay him! Pay him! Next time I ride myself.']], next: { done: 'First home' }, timeout: 60, late: { done: 'First home' } }),
  },
};
