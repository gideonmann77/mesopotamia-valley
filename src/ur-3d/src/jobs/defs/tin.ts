import type { JobDef } from '../types';
import type { Run } from '../run';
import { chose, offer, press, scene } from '../steps';
import { breach, flat } from '../where';

const LANDING = 'place.boat_landing', SMITH = 'place.coppersmith', GATE = 'place.great_gate', TOLL = 'place.toll_station';
const TAX = 36;

/** The men at the gate see the bundle: pay them, run, or do not be there. */
function gate(c: Run) {
  const L = c.local;
  if (!L.breach) { const b = breach(c.game.city, c.door(GATE)); if (b) { L.breach = b; c.mark('breach', () => b.outside, 'objective', 'The breach'); } }
  if (L.breach && !L.through && flat(c.me, L.breach.inside) < 14) { L.through = true; c.discover('codex.wall_demolition'); c.unmark('breach'); }
  if (L.paid || L.bolted) return;
  const d = flat(c.me, c.door(GATE));
  if (d < 70) c.actor('taxman');
  if (!L.stopped) {
    if (d < 11 && c.near('taxman', 13)) {
      L.stopped = c.t; c.say('taxman', '!You with the bundle! Down with it. What is that, tin?');
      c.face('taxman');
      offer(c, 'paid', { on: 'taxman', prompt: 'Pay the toll', cost: TAX, why: 'the toll on tin', then: (q) => { q.say('taxman', 'One in ten for the king. Go in peace.'); q.discover('codex.miksum'); } });
    }
    return;
  }
  if (d > 17) { L.bolted = true; c.say('taxman', '!Stop him! He has not paid!'); c.game.heat.add(22, 'ran the toll'); c.discover('codex.miksum'); }
}

export const tin: JobDef = {
  id: 'job.tin_run', title: 'Tin that nobody saw', giver: 'person.abum_waqar', source: 'job.errand_weigh_silver', kind: 'run', where: LANDING, hours: [6, 20],
  blurb: 'A bundle of tin off a boat, to the coppersmith, without the king\'s tenth.',
  brief: ['Tin. Ilī-tūram the smith is waiting for it.', 'At the great gate they take the king\'s share. If they see it.', 'The wall has holes. The water has no wall. I only say.'],
  needs: ['opening'], after: 1, when: (g) => !!g.city.place(SMITH) && !!g.city.place(LANDING), pay: 180, repeat: true, regard: { told: -30 },
  cast: {
    boatman: { person: 'person.abum_waqar', at: (c) => c.door(LANDING, 1) },
    taxman: { name: 'A man of the toll', role: 'soldier', looks: { sex: 'm', dress: 'soldier', carries: 'staff' }, at: (c) => c.door(GATE, 3) },
    smith: { person: 'person.ili_turam', at: (c) => c.door(SMITH, 1) },
    clerk: { person: 'person.annum_pi_shamash', at: (c) => c.door(TOLL, 1) },
  },
  first: 'bundle',
  steps: {
    bundle: press({ checkpoint: true, on: 'boatman', objective: 'Take the bundle from Abum-waqar', prompt: 'Take the bundle', then: (c) => c.game.wallet.give('item.tin_bundle', 1), next: 'run' }),
    run: press({
      on: 'smith', objective: 'Tin to the smith, by the gate, a breach, or the water', prompt: 'Give him the tin', during: gate, codex: ['codex.tin_and_textiles'],
      enter: (c) => { if (!c.game.wallet.has('item.tin_bundle')) c.game.wallet.give('item.tin_bundle', 1); offer(c, 'told', { on: 'clerk', prompt: 'Show the toll-clerk the bundle', hold: 0.8 }); },
      also: [chose('told', 'told', 'clerk', 'told')], leave: (c) => c.game.wallet.take('item.tin_bundle', 1), next: 'smith', timeout: 1200,
    }),
    smith: scene({ at: 'smith', r: 14, objective: 'Take your silver', say: [['smith', 'GOOD TIN! Quietly. Good tin.'], ['smith', 'One part of this, eight of copper. And no part for the king.']], next: { done: 'Nobody saw it come in' } }),
    told: scene({ at: 'clerk', r: 14, objective: 'He is writing it down', say: [['clerk', 'Abum-waqar\'s boat. Unsealed. Hm.'], ['clerk', 'The palace thanks you. So will he, I think, differently.']], codex: ['codex.miksum'], next: { done: 'The king has his tenth, and all the rest of it', pay: 90 } }),
  },
};
