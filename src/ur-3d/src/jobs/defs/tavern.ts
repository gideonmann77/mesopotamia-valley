import type { JobDef } from '../types';
import { beat, choose, chose, goTo, offer, scene } from '../steps';

const INN = 'place.tavern_reed_boat';
const MEN = ['m1', 'm2', 'm3'];

/** He had the silver in his belt all along. */
export const tavern: JobDef = {
  id: 'job.tavern_debt', title: 'Not in my house', giver: 'person.beltani', source: 'hook.abum_waqar_2', kind: 'brawl', where: INN, hours: [14, 23.5],
  blurb: 'Three men have come to the Reed Boat to collect from Yaškur-El. Bēltāni wants them gone.',
  brief: ['Three men want Yaškur-El\'s arm for a debt. At my door!', 'If men make trouble in my house and I am silent, the king\'s law has MY head.', 'Get them out. Fists. No blood on my mats.'],
  needs: ['opening'], after: 1, when: (g) => !!g.city.place(INN), repeat: false, pay: 180,
  cast: {
    alewife: { person: 'person.beltani', at: (c) => c.door(INN, 1) },
    debtor: { person: 'person.yaskur_el', at: (c) => c.door(INN, 3) },
    m1: { foe: true, name: 'A collector', role: 'porter', looks: { sex: 'm', build: 'heavy', beard: 'short', carries: 'none' }, at: (c) => c.door(INN, 5) },
    m2: { foe: true, name: 'His partner', role: 'porter', looks: { sex: 'm', build: 'medium', carries: 'none' }, at: (c) => c.door(INN, 6) },
    m3: { foe: true, name: 'Their friend', role: 'porter', looks: { sex: 'm', build: 'heavy', hair: 'shaven', carries: 'none' }, at: (c) => c.door(INN, 8) },
  },
  first: 'go',
  steps: {
    go: goTo({ checkpoint: true, objective: 'To the door of the Reed Boat', to: INN, r: 11, dy: 9, next: 'words', during: (c) => { if (!c.local.set && c.near(INN, 45, 20)) { c.local.set = true; for (const w of ['debtor', ...MEN]) c.actor(w); } } }),
    words: scene({
      at: 'debtor', r: 13, objective: 'Hear them out', codex: ['codex.beer'], enter: (c) => { for (const w of ['debtor', ...MEN]) c.actor(w); },
      say: [['m1', 'A shekel, Yaškur-El. Or we take the arm you drink with.'], ['debtor', 'I have nothing! By Šamaš, not a grain!'], ['m2', 'And you, what do you want?']], next: 'settle',
      also: [{ name: 'swing', when: (c) => MEN.some((m) => c.hit.has(m)), to: 'fight', auto: (c) => { const n = c.actor('m1')!; c.game.player.teleport({ x: n.position.x + 1, y: n.position.y, z: n.position.z }); c.game.npcs.shove(n.id, { x: -1, y: 0, z: 0 }, 3); } }],
    }),
    settle: choose({
      objective: 'Put them out — left mouse to strike. Or pay his debt', marker: 'm1',
      enter: (c) => offer(c, 'pay', { on: 'm1', prompt: "Pay Yaškur-El's debt", cost: 180, why: "Yaškur-El's debt", hold: 0.6 }),
      also: [
        chose('pay', 'pay', 'm1', 'belt'),
        { name: 'swing', when: (c) => MEN.some((m) => c.hit.has(m)) || c.t > 25, to: 'fight', auto: (c) => { const n = c.actor('m1')!; c.game.player.teleport({ x: n.position.x + 1, y: n.position.y, z: n.position.z }); c.game.npcs.shove(n.id, { x: -1, y: 0, z: 0 }, 3); } },
        { name: 'side', when: (c) => c.hit.has('debtor'), to: 'belt', auto: (c) => { const n = c.actor('debtor')!; c.game.player.teleport({ x: n.position.x + 1, y: n.position.y, z: n.position.z }); c.game.npcs.shove(n.id, { x: -1, y: 0, z: 0 }, 3); } },
      ],
    }),
    fight: beat({ foes: MEN, objective: 'Three of them. Fists', say: [['m1', '!Then we take yours!'], ['alewife', '!Not the jars! NOT THE JARS!']], next: 'belt', lost: { fail: 'You were thrown in the canal road with the slops.' } }),
    belt: scene({
      checkpoint: true, at: 'debtor', r: 16, objective: 'Something has fallen from his belt', codex: ['codex.sealed_bags', 'codex.oaths'],
      enter: (c) => { const p = c.at('debtor')!; c.put('purse', { kind: 'sack', name: 'purse of silver', position: { x: p.x + 0.7, y: p.y, z: p.z + 0.2 } }); for (const m of MEN) if (c.has(m)) c.dismiss(m, c.door('place.quay_market')); },
      say: [['alewife', 'What is THAT?'], ['debtor', 'That? That is... that was not there before.']], next: 'purse',
    }),
    purse: choose({
      objective: 'Give the purse to Bēltāni, or let him pick it up', marker: 'debtor',
      enter: (c) => { offer(c, 'grab', { on: 'purse', prompt: 'Pick up the purse and give it to Bēltāni', radius: 3 }); offer(c, 'leave', { on: 'debtor', prompt: 'Look the other way' }); },
      also: [chose('grab', 'grab', 'purse', 'hers'), chose('leave', 'leave', 'debtor', 'his'), { name: 'gone', when: (c) => c.t > 60 || !c.near('debtor', 25, 9), to: 'his', auto: (c) => { const p = c.at('debtor')!; c.game.player.teleport({ x: p.x + 40, y: p.y, z: p.z }); } }],
    }),
    hers: scene({ objective: 'Hear her', enter: (c) => { c.lose('purse'); c.regard('person.yaskur_el', -30); }, say: [['alewife', 'Forty days he drinks on my tally with THIS on him!'], ['alewife', 'Two shekels are yours. The first beer also.']], next: { done: 'Bēltāni has her tally paid', pay: 360 } }),
    his: scene({ objective: 'He is thanking you', enter: (c) => { c.lose('purse'); c.regard('person.yaskur_el', 30); }, say: [['debtor', 'It is for my daughter. Brother, I will not forget it.']], next: { done: 'Quiet at the Reed Boat' } }),
  },
};
