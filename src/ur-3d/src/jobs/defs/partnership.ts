import type { JobDef } from '../types';
import type { Run } from '../run';
import { beat, chase, chose, escape, escort, goTo, offer, press, scene, take, watched } from '../steps';
import { court } from '../where';

const HOUSE = 'place.family_house', RIVAL = 'place.house_of_sin_remeni_rival', GATE = 'place.dublamah';
const rival = (c: Run) => c.game.city.place(RIVAL)!.building;
const inside = (c: Run) => { const b = rival(c); return c.game.city.buildingAt(c.me.x, c.me.z) === b.id && c.me.y < b.baseY + b.height + 0.3; };
const has = (place: string) => (g: Run['game']) => !!g.city.place(place);

/** He looks at the court for three seconds and at the wall for five. */
function pace(c: Run) {
  const L = c.local, looking = c.t % 8 < 3 && !c.vars.paid;
  if (L.looking === looking || c.isDown('guard')) return;
  L.looking = looking;
  const at = court(c.game, rival(c), 0.95, 0.95), to = court(c.game, rival(c)), yaw = Math.atan2(-(to.x - at.x), -(to.z - at.z)) + (looking ? 0 : Math.PI);
  c.order('guard', { kind: 'stay', face: yaw });
  c.fix('guard', () => court(c.game, rival(c), 0.95, 0.95));
}

/** The long thread, part one: his father's tablet, out of the house of the man who denies it. */
export const tablet: JobDef = {
  id: 'job.partnership_dissolved', title: "Your father's capital", giver: 'person.amat_ninsun', source: 'job.partnership_dissolved', kind: 'retrieve', where: HOUSE,
  blurb: 'Twenty shekels went in with Sîn-rēmēni before you went north. He says the tablet is void, and he has it.',
  brief: ['Your father put twenty shekels in with Sîn-rēmēni, little master.', 'In the bad year he came and "borrowed" the tablet. Now he says there was none.', 'It is in his house on the quay. I am old. You can climb.'],
  needs: ['opening'], hours: [5, 23], when: has(RIVAL), regard: { done: 20 },
  cast: {
    guard: { name: 'Etel-pî', role: 'porter', looks: { sex: 'm', age: 'adult', build: 'heavy', carries: 'stick' }, at: (c) => court(c.game, rival(c), 0.95, 0.95), fixed: true },
    girl: { person: 'person.ahassunu', at: (c) => court(c.game, rival(c), -0.95, 0.5), fixed: true, anim: 'work' },
    amat: { person: 'person.amat_ninsun', at: (c) => c.door(HOUSE) },
  },
  first: 'go',
  steps: {
    go: goTo({ checkpoint: true, objective: "Get to Sîn-rēmēni's house on the quay", to: RIVAL, r: 22, dy: 20, next: 'inside' }),
    inside: take({
      name: 'tablet', objective: 'In by the door when the man turns his back, or over the roof. Find the tablet', prompt: "Take your father's tablet",
      prop: (c) => ({ kind: 'tablet', name: 'sealed tablet', position: court(c.game, rival(c), -0.9, -0.9) }),
      enter: (c) => { c.actor('girl'); c.actor('guard'); offer(c, 'paid', { on: 'guard', prompt: 'Give the man a shekel to count the stars', cost: 180, why: 'a man who looks away', then: (q) => { q.vars.paid = true; q.say('guard', 'I have something in my eye. Both eyes.'); } }); },
      during: (c) => {
        pace(c);
        if (!c.local.told && c.near('girl', 6)) { c.local.told = true; c.lines([['girl', 'The basket by the wall. I grind, I see nothing.'], ['girl', 'My brothers sold me into this house for five shekels.']]); c.discover('codex.how_people_became_slaves'); }
      },
      also: [{ name: 'seen', when: (c, dt) => inside(c) && !c.vars.paid && watched(c, 'guard', 1.2, dt), to: 'raised', auto: (c) => { const p = court(c.game, rival(c)); c.game.player.teleport(p); } }],
      next: 'out', broken: { fail: 'The tablet is crumbs, and your claim with it.' },
    }),
    raised: take({
      name: 'tablet', objective: 'He has seen you — take the tablet and go!', prompt: "Take your father's tablet",
      prop: (c) => ({ kind: 'tablet', name: 'sealed tablet', position: court(c.game, rival(c), -0.9, -0.9) }),
      enter: (c) => { c.game.events.emit('crime', { kind: 'trespass', at: { ...c.me }, what: "Sîn-rēmēni's house" }); c.order('guard', { kind: 'fight', target: 'player' }); },
      say: [['guard', '!Šarrāqum! Thief in the court!'], ['girl', 'The basket! Quick!']],
      next: 'out', broken: { fail: 'The tablet is crumbs, and your claim with it.' },
    }),
    out: escape({ checkpoint: true, objective: 'Away from the house', from: RIVAL, far: 45, next: 'home' }),
    home: press({ objective: 'Bring the tablet to Amat-Ninsun', on: 'amat', prompt: 'Show her the tablet', next: 'read', enter: (c) => c.dismiss('guard') }),
    read: scene({
      at: 'amat', objective: 'Look at the seals', codex: ['codex.partnerships', 'codex.envelopes'],
      say: [['amat', 'There. Your father\'s seal. And there, deep as a thumb — his.'], ['amat', 'And two who saw it. Damiq-Ea of the porters, and Awīl-ilim the scribe.'], ['amat', 'Clay does not talk in court. Men do.']],
      next: { done: 'You have the tablet. Now the witnesses' },
    }),
  },
};

const TOUGHS = ['t1', 't2'];
/** Part two: two men who were there. */
export const witnesses: JobDef = {
  id: 'job.partnership_witnesses', title: 'Two men who were there', giver: 'person.amat_ninsun', source: 'job.partnership_dissolved', kind: 'escort', where: HOUSE,
  needs: ['job.partnership_dissolved'], hours: [6, 18],
  blurb: 'The tablet names two witnesses. One drinks. The other has visitors.',
  brief: ['Damiq-Ea will swear to anything true for a bowl of beer.', 'The scribe is afraid. Men have been at his door.', 'Bring him to the merchants\' hall by the quay. They must hear it first.'],
  cast: {
    damiq: { person: 'person.damiq_ea', at: (c) => c.door('place.quay_market', 2) },
    scribe: { person: 'person.awil_ilim', at: (c) => c.door('place.school_house', 1) },
    elder: { person: 'person.ea_sharrum', at: (c) => c.door('place.merchants_assembly', 1) },
    t1: { foe: true, name: 'Gurrudum', role: 'porter', looks: { sex: 'm', build: 'heavy', beard: 'short', carries: 'none' }, at: (c) => c.door('place.school_house', 3) },
    t2: { foe: true, name: 'Sukkalīya', role: 'porter', looks: { sex: 'm', build: 'medium', carries: 'none' }, at: (c) => c.door('place.school_house', 5) },
    b1: { foe: true, name: 'Apil-Adad', role: 'porter', looks: { sex: 'm', build: 'heavy', carries: 'none' }, at: (c) => c.door('place.merchants_assembly', 6) },
    b2: { foe: true, name: 'Iddin-Erra', role: 'porter', looks: { sex: 'm', carries: 'none' }, at: (c) => c.door('place.merchants_assembly', 7) },
  },
  first: 'damiq',
  steps: {
    damiq: press({ checkpoint: true, objective: 'Buy Damiq-Ea of the porters a beer, on the quay', on: 'damiq', prompt: 'Buy him a bowl of beer', cost: 5, why: 'beer for a witness', next: 'swears' }),
    swears: scene({ at: 'damiq', objective: 'Hear him', codex: ['codex.witnesses'], say: [['damiq', 'Twenty shekels. I carried the scale. I was thirsty that day too.'], ['damiq', 'I will say it at the gate. Go to the scribe, before others do.']], next: 'school' }),
    school: goTo({ checkpoint: true, objective: 'To the scribe, at the House of Tablets', to: 'scribe', r: 9, next: 'threat', enter: (c) => { for (const t of TOUGHS) c.actor(t); } }),
    threat: scene({ at: 'scribe', r: 16, objective: 'Two men have him by the wall', say: [['t1', 'You wrote so many tablets, teacher. Who remembers one?'], ['scribe', 'I... write very many. It is true.'], ['t2', 'What are YOU looking at?']], next: 'settle' }),
    settle: beat({
      foes: TOUGHS, objective: 'Put them down, or buy them off', next: 'walk', lost: { fail: 'You woke in the lane. The scribe remembers nothing.' },
      enter: (c) => offer(c, 'bought', { on: 't1', prompt: 'Buy them off', cost: 120, why: 'two men with a poor memory' }),
      also: [chose('bought', 'bought', 't1', 'walk')],
    }),
    walk: escort({
      checkpoint: true, who: 'scribe', objective: 'Walk the scribe to the merchants\' hall by the quay', enter: (c) => { for (const t of TOUGHS) c.dismiss(t); },
      say: [['scribe', 'He had me write "partnership" when he meant "loan". Often. Not that time.'], ['scribe', 'Your father\'s was honest. I will say so. Walk close!']],
      path: (c) => c.way(c.door('place.school_house', 1), c.door('place.merchants_assembly')), bands: [{ at: 0.55, foes: ['b1', 'b2'], cry: 'Teacher! School is out!' }],
      next: 'hall', lost: { fail: 'They have the scribe. He will not remember you now.' },
    }),
    hall: scene({ at: 'elder', r: 16, objective: 'Hear him say it', codex: ['codex.merchants_of_ur'], say: [['elder', 'Say it so the back row hears, teacher.'], ['scribe', 'Twenty shekels, sealed by both. By Nanna and Šamaš.'], ['elder', 'Then let the other one swear, at the Dublamah. We will see if he dares.']], next: { done: 'Two witnesses. Now the oath' } }),
  },
};

const CROWD = ['w1', 'w2', 'w3', 'w4', 'w5'];
/** Part three: does the man dare to swear? */
export const oath: JobDef = {
  id: 'job.partnership_oath', title: 'The oath at the Dublamah', giver: 'person.amat_ninsun', source: 'job.partnership_dissolved', kind: 'chase', where: HOUSE,
  needs: ['job.partnership_witnesses'], hours: [6, 15], when: has(GATE),
  blurb: 'Sîn-rēmēni must swear before the god that he owes you nothing. Everyone will be there to see.',
  brief: ['The elders have called him to the Dublamah, this morning.', 'He must lift his hand and swear by Nanna that he owes us nothing.', 'Go and stand where he can see your face.'],
  cast: {
    rival: { person: 'person.sin_remeni', at: (c) => c.door(GATE, 1) },
    elder: { person: 'person.eriba_sin', at: (c) => c.door(GATE, 2) },
    damiq: { person: 'person.damiq_ea', at: (c) => c.door(GATE, 9) },
    bag: { foe: true, name: 'Etel-pî', role: 'porter', looks: { sex: 'm', build: 'heavy', carries: 'sack' }, at: (c) => c.door(GATE, 4), speed: 5.2 },
    ...Object.fromEntries(CROWD.map((w, i) => [w, { name: 'One of the crowd', role: 'townsperson' as const, looks: { sex: i % 2 ? 'f' as const : 'm' as const, age: i > 3 ? 'old' as const : 'adult' as const }, at: (c: Run) => c.door(GATE, 11 + i * 2) }])),
  },
  first: 'gate',
  steps: {
    gate: goTo({ checkpoint: true, objective: 'Stand in the crowd at the Dublamah', to: 'rival', r: 9, next: 'swear', during: (c) => { if (!c.local.set && c.near('rival', 70)) { c.local.set = true; for (const w of ['elder', 'damiq', 'bag', ...CROWD]) { c.actor(w); const n = c.at('rival'), a = c.actor(w); if (n && a && w !== 'elder') c.face(w, n); } } } }),
    swear: scene({
      at: 'rival', r: 14, objective: 'Watch his hand', codex: ['codex.oaths', 'codex.dublamah'],
      say: [['elder', 'Two men have spoken. Now you. By Nanna: do you owe this house?'], ['rival', 'I... The revolt took much. Many tablets were...'], ['elder', 'Lift your hand and swear it, Sîn-rēmēni.'], ['w1', 'He is sweating. Look at his hand!'], ['rival', '...I will not swear.']],
      also: [{ name: 'blow', when: (c) => c.hit.has('rival'), to: { done: 'He will not swear; the elders weigh your blow against half the debt', pay: 1800 }, auto: (c) => { const n = c.actor('rival')!; c.game.player.teleport({ x: n.position.x + 1, y: n.position.y, z: n.position.z }); c.game.npcs.shove(n.id, { x: -1, y: 0, z: 0 }, 3); } }],
      next: 'bolt',
    }),
    bolt: chase({
      who: 'bag', objective: 'His man is off with the silver — run him down!', prompt: 'Seize the bag', say: [['w2', '!The bag! His man has the silver!']],
      path: (c) => c.way(c.at('bag')!, c.door('place.great_gate')), speed: 5.1, burst: 6.8,
      caught: { done: 'He would not swear. Your father\'s capital, come home', pay: 3600 }, away: { done: 'He would not swear. Half was still in his house; the rest is on the river', pay: 1800 },
      timeout: 300, late: { done: 'He would not swear. Half was still in his house; the rest is on the river', pay: 1800 },
    }),
  },
};
