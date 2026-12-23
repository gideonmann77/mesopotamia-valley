import type { Game } from '../../core/api';
import { hash32, rng } from '../../core/rng';
import type { JobDef } from '../types';
import { goTo, press, scene } from '../steps';
import { flat } from '../where';

const ANSWERS = ['He could have come himself. Tell him yes.', 'So. He remembers me when he needs something.', 'By Nanna, today? Tell him after the heat.', 'Good. I was starting to think he was dead.', 'I heard you. Tell him I heard you.'];

/** Each day's small street work: words carried between townspeople (their v1 hooks), and a child astray. */
export function errands(g: Game, day: number): JobDef[] {
  const r = rng(hash32('errands', day)), start = g.city.plan.start;
  const has = (id: string) => { const p = g.content.person(id); return !!p && !!g.city.place(p.work ?? p.home ?? ''); };
  const pool = (g.content.jobs ?? []).filter((j) => j.id.startsWith('hook.') && j.people?.length === 1 && j.people[0] !== j.giver && !!j.brief?.length && /^(Find|Go|Seek|Speak|Take word)/i.test(j.title ?? '') && has(j.giver) && has(j.people[0]!));
  const out: JobDef[] = [];
  for (let n = 0; n < 4 && pool.length; n++) { const j = pool.splice(Math.floor(r() * pool.length), 1)[0]!; out.push(word(g, j)); }
  const lost = [...g.city.anchors('well'), ...g.city.anchors('stall')].filter((a) => { const d = flat(a, start); return d > 60 && d < 260; });
  if (lost.length && has('person.lamassani')) out.push(child(lost[Math.floor(r() * lost.length)]!, day));
  return out;
}

function word(g: Game, j: { id: string; title: string; giver: string; people?: string[]; brief: string[]; reward?: { grains?: number } }): JobDef {
  const to = j.people![0]!, p = g.content.person(to)!;
  return {
    id: j.id, title: j.title, giver: j.giver, source: j.id, kind: 'errand', blurb: `Carry a word to ${p.name}.`, brief: j.brief.slice(0, 2), needs: ['opening'], pay: Math.max(12, (j.reward?.grains ?? 6) * 2), regard: { done: 5 },
    cast: { to: { person: to, at: (c) => c.door(p.work ?? p.home!, 1) } }, first: 'find',
    steps: {
      find: press({ on: 'to', objective: `Find ${p.name} and give the word`, prompt: 'Give the message', next: 'answer', timeout: 1500 }),
      answer: scene({ objective: 'Hear the answer', say: [['to', ANSWERS[hash32(j.id) % ANSWERS.length]!]], next: { done: 'Word carried' } }),
    },
  };
}

function child(at: { x: number; z: number }, day: number): JobDef {
  return {
    id: `errand.child.${day}`, title: 'A child astray', giver: 'person.lamassani', kind: 'errand', blurb: 'A neighbour\'s girl has wandered off after a goat. (Invented.)',
    brief: ['Have you seen a little girl? So high? She followed a goat.', 'Her mother is at the ovens and does not know yet.'], needs: ['opening'], pay: 18, regard: { done: 10 },
    cast: {
      girl: { name: 'A little girl', role: 'child', looks: { sex: 'f', age: 'child' }, at: (c) => c.spot(at, 3), speed: 3.4 },
      home: { person: 'person.lamassani', at: (c) => c.door('place.lane_of_booths', 1) },
    }, first: 'find',
    steps: {
      find: press({ on: 'girl', objective: 'Find the girl who followed the goat', prompt: 'Take her hand', next: 'back' }),
      back: goTo({ to: 'home', r: 6, objective: 'Walk her home', enter: (c) => c.order('girl', { kind: 'follow', target: 'player', distance: 1.4, run: true }), say: [['girl', 'It was a WHITE goat. It looked at me.']], next: 'home' }),
      home: scene({ objective: 'She is home', say: [['home', 'There you are! The goat! Always the goat!'], ['home', 'Nanna keep you. Here, it is not much.']], next: { done: 'Home before her mother' } }),
    },
  };
}
