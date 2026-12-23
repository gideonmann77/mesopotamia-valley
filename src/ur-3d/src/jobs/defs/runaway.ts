import type { JobDef, Rule } from '../types';
import { chase, choose, chose, goTo, offer, press, scene } from '../steps';
import { breach, flat } from '../where';

const TOWER = 'place.gate_tower_post', STORE = 'place.ganunmah';

const loose: Rule = {
  name: 'slips', to: { fail: 'You looked round and he was not there.' },
  when: (c, dt) => { const p = c.at('youth'); c.local.apart = p && flat(p, c.me) > 40 ? (c.local.apart ?? 0) + dt : 0; return c.local.apart > 12; },
  auto: (c) => { const p = c.at('youth')!; if (flat(p, c.me) < 60) c.game.player.teleport({ x: p.x + 140, y: p.y, z: p.z }); },
};

/** He was a slave, and bought himself free; the man who sends you knows it. */
export const runaway: JobDef = {
  id: 'job.seized_runaway', title: 'The young man at the tower', giver: 'person.annum_pi_sin', source: 'job.seized_runaway', kind: 'chase', where: STORE, hours: [6, 19],
  blurb: 'The soldiers at the gate tower are holding a slave of Annum-pî-Sîn. He wants him back.',
  brief: ['The soldiers have my slave at the gate tower. They mean to sell him!', 'He is mine. Bring him here.', 'A shekel for you. And watch his feet, he runs.'],
  needs: ['opening'], when: (g) => !!g.city.place(TOWER) && !!g.city.place(STORE) && g.city.plan.wall.breaches.length > 0, pay: 180, regard: { freed: -25 },
  cast: {
    youth: { foe: true, name: 'The young man', role: 'slave', looks: { sex: 'm', age: 'young', build: 'slight', dress: 'loincloth', hair: 'short', carries: 'none' }, at: (c) => c.door(TOWER, 2), speed: 5.3 },
    guard: { person: 'person.habil_dadu', at: (c) => c.door(TOWER, 4) },
    owner: { person: 'person.annum_pi_sin', at: (c) => c.door(STORE, 1) },
  },
  first: 'go',
  steps: {
    go: goTo({ checkpoint: true, objective: 'Find him at the gate tower', to: 'youth', r: 8, next: 'bolt', during: (c) => { if (!c.local.set && c.near('youth', 45)) { c.local.set = true; c.actor('guard'); } } }),
    bolt: chase({
      who: 'youth', objective: 'He is making for the breach — run him down!',
      say: [['guard', '!Hey! Hold that one!'], ['youth', '!Not back there! By Šamaš, never!']],
      path: (c) => { const a = c.at('youth')!, b = breach(c.game.city, a)!; return [...c.way(a, b.inside), ...c.way(b.inside, b.outside).slice(1)]; },
      caught: 'tablet', away: { fail: 'He is through the wall and into the reeds.' }, timeout: 300, late: { fail: 'He is through the wall and into the reeds.' },
    }),
    tablet: scene({
      checkpoint: true, at: 'youth', r: 10, objective: 'He is holding something out',
      say: [['youth', 'Look. Look! Ten shekels. My own silver, for my own head.'], ['youth', 'That is his seal on it. HIS. Two winters ago.'], ['youth', 'He thinks the clay was lost in the war.']],
      codex: ['codex.how_people_became_slaves'], next: 'choice',
    }),
    choice: choose({
      objective: 'Take him back, or let him go', marker: 'youth',
      enter: (c) => { c.face('youth'); offer(c, 'arm', { on: 'youth', prompt: 'Take him by the arm', hold: 0.6 }); c.use('open', { position: () => { const p = c.at('youth') ?? c.me; return { x: p.x, y: p.y + 0.4, z: p.z }; }, radius: 3.2, hold: 0.5, priority: 6, prompt: () => null, onUse: () => { c.local.open = true; } }); },
      also: [
        chose('take', 'arm', 'youth', 'lead'),
        // Turning one's back on him is answer enough.
        { name: 'freed', when: (c) => !c.near('youth', 9, 9), to: 'freed', auto: (c) => { const p = c.at('youth')!; c.game.player.teleport(c.spot({ x: p.x + 14, z: p.z })); } },
      ],
    }),
    lead: goTo({
      objective: 'Walk him to the Ganunmah — or turn him loose, E', to: 'owner', r: 7, next: 'hand',
      enter: (c) => { c.order('youth', { kind: 'follow', target: 'player', distance: 1.6, run: true }); offer(c, 'loose', { on: 'youth', prompt: 'Let him go', hold: 0.8 }); },
      say: [['youth', 'You can read. Read it! Read it once!']],
      also: [loose, chose('freed', 'loose', 'youth', 'freed')],
    }),
    hand: press({
      objective: 'Hand him over', on: 'owner', prompt: 'Hand him over', next: 'paid',
      say: [['owner', 'There he is. And what is that in his hand? Give me that.'], ['youth', 'Read it to him! Read it!']],
      enter: (c) => offer(c, 'loose', { on: 'youth', prompt: 'Let him go', hold: 0.8 }), also: [chose('freed', 'loose', 'youth', 'freed')],
    }),
    paid: scene({ at: 'owner', r: 14, objective: 'Take your shekel', say: [['owner', 'A tablet? I see broken clay.'], ['owner', 'Your shekel. You saw nothing here.']], codex: ['codex.runaways'], next: { done: 'He broke the tablet under his heel' } }),
    freed: scene({
      objective: 'He is running', codex: ['codex.runaways'],
      enter: (c) => { const a = c.at('youth')!, b = breach(c.game.city, a); c.pace('youth', 6); if (b) c.route('youth', [...c.way(a, b.inside), ...c.way(b.inside, b.outside).slice(1)]); },
      say: [['youth', '!Nanna give you sons!']], next: { done: 'He is free, as his tablet says. Nobody will pay you for it', pay: 0 },
    }),
  },
};
