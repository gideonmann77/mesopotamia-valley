import type { Npc } from '../../core/api';
import type { Beat, Happening } from '../stage';
import { doorstep } from '../stage';
import { flat, standAt, yawTo } from '../util';
import { day, hours, night } from './hours';

/** Doors, debts, walls and watchmen. */

const pick = <T>(a: readonly T[], r: () => number) => a[Math.floor(r() * a.length)]!;

export const neighbours: Happening = {
  id: 'neighbours_quarrel', title: 'A quarrel over a wall', people: 7, limit: 130, codex: ['codex.houses', 'codex.ward'],
  cry: { sound: 'thud', shout: 'They are at it again! Come and hear!' }, watched: 'ring',
  weight: day(1.2), site: (f) => f.door(),
  *play(s): Beat {
    const c = s.g.city, p = s.site.at, a = s.npc('townsperson', 'a householder', standAt(c, { x: p.x + 0.8, z: p.z }), { sex: 'm', age: 'adult', dress: 'robe' }), b = s.npc('townsperson', 'his neighbour', standAt(c, { x: p.x - 0.9, z: p.z + 0.5 }), { sex: 'm', age: 'old', dress: 'wrap' });
    if (!a || !b) return;
    s.pose(a, 'shout', b.position); s.pose(b, 'point', a.position);
    s.crowd(4, p, 3.2);
    const rows = s.r.chance(0.5)
      ? [[a, 'Your drain runs into my wall! My wall is soup!'], [b, 'Your wall? Your grandfather built it on my grandfather’s bricks!'], [a, 'There is a tablet! There were witnesses!'], [b, 'Your witnesses are dead! I went to the funerals!']] as const
      : [[a, 'You set your beam in the party wall! Without a word! Without a shekel!'], [b, 'A finger! One finger into the wall!'], [a, 'A finger today, and tomorrow I find you in my bed!'], [b, 'My partner blames me for everything, my wife blames me for everything, and now a wall!']] as const;
    let shoved = false;
    s.use('part', 'Step between them', () => p, () => { shoved = true; }, { radius: 2.8 });
    let hit: Npc | null = null;
    const meddled = () => { if (s.struck(a)) hit = a; else if (s.struck(b)) hit = b; return shoved || !!hit; };
    for (const [who, text] of rows) { s.say(who, text, true); s.pose(who, 'shout', who === a ? b.position : a.position); if (yield* s.until(meddled, 4.2)) break; }
    s.unuse('part');
    if (hit) { // he has struck one of them: now they agree
      s.joined = true; s.branch = 'brawl'; const n = hit as Npc; s.say(n === a ? b : a, 'He hit my neighbour! Nobody hits my neighbour but me!', true); s.order(n === a ? b : a, { kind: 'fight', target: 'player' }); yield 12; return;
    }
    if (shoved) { s.branch = 'parted'; s.pose(a, 'talk', s.me); s.pose(b, 'talk', s.me); yield* s.talk([a, 'And who are you? A judge?'], [b, 'Let him be. He has a judge’s stomach. Fine. Half the plaster. Half!'], [a, 'Half. And you mix the straw.']); s.regard(8); s.cheer('Parted, and nobody bled! Come home, everyone.'); yield 4; return; }
    const elder = s.npc('merchant', 'a ward elder', standAt(c, c.nearestNode(p.x + 24, p.z + 12)), { sex: 'm', age: 'old', dress: 'fringed_robe', headgear: 'cap', carries: 'staff', beard: 'long' }, 2.2);
    if (s.r.chance(0.5)) { s.order(a, { kind: 'fight', target: b.id }); s.order(b, { kind: 'fight', target: a.id }); yield 3; }
    s.go(elder, p); s.say(elder, 'Enough! The whole bābtum can hear you!', true); yield* s.there(elder, p, 16, 2.6);
    s.branch = 'elder'; s.pose(a, 'idle', elder?.position ?? p); s.pose(b, 'idle', elder?.position ?? p); s.pose(elder, 'talk', p);
    yield* s.talk([elder, 'I carried the clay for that wall. It belongs to both of you and it leans on both of you.'], [elder, 'You mend the drain. You mend the plaster. Tomorrow. I shall come and look.'], [b, 'He always comes and looks.']); yield 2;
  },
};

export const debtor: Happening = {
  id: 'debtor_dunned', title: 'A debt called in', people: 4, limit: 120, codex: ['codex.distraint', 'codex.no_debt_prison'],
  cry: { sound: 'thud', shout: 'The lender is at the door! Here it comes!' }, watched: 'ring',
  weight: day(1), site: (f) => f.door(),
  *play(s): Beat {
    const c = s.g.city, p = s.site.at, owes = s.npc('townsperson', 'a debtor', p, { sex: 'm', dress: 'wrap' }), lender = s.npc('merchant', 'a creditor', standAt(c, { x: p.x, z: p.z }, 1), { sex: 'm', dress: 'fringed_robe', headgear: 'turban', build: 'heavy' });
    const men = [2, 3].map((k) => s.npc('porter', 'the creditor’s man', standAt(c, p, k), { sex: 'm', build: 'heavy', dress: 'loincloth', carries: k === 2 ? 'stick' : 'none' }));
    if (!owes || !lender) return;
    const debt = s.r.int(20, 45);
    s.pose(owes, 'cower', lender.position); s.pose(lender, 'point', p); men.forEach((m) => s.pose(m, 'idle', p)); men.forEach((m) => s.foe(m));
    let paid = false, blows = false;
    s.use('pay', () => `Pay what he owes (${debt} grains)`, () => lender.position, () => { if (s.charge(debt, 'another man’s debt')) paid = true; }, { hold: 0.7, radius: 2.6 });
    const cut = () => { if (s.struck(lender) || men.some((m) => s.struck(m))) blows = true; return paid || blows; };
    for (const [who, text] of [[lender, 'Kaspam šuqul! Weigh out the silver! The harvest was in month two!'], [owes, 'The barley drowned. You saw it. Until the dates, only until the dates.'], [lender, 'Then I take what stands. The quern. The girl to grind on it. It is my right.'], [owes, 'Not her. Don’t you know that I have nobody but her?']] as const) { s.say(who, text, who === lender); if (yield* s.until(cut, 5)) break; }
    s.unuse('pay');
    if (paid) { s.branch = 'paid'; s.pose(owes, 'pray', s.me); yield* s.talk([lender, 'His silver, your silver. The scale does not ask.'], [owes, 'I do not know you. I shall name a son after you.']); owes.regard += 60; s.regard(12); s.go(lender, standAt(c, c.nearestNode(p.x + 30, p.z))); men.forEach((m) => s.order(m, { kind: 'follow', target: lender.id, distance: 1.5 })); yield 5; return; }
    if (blows) { s.joined = true; s.branch = 'driven_off'; s.say(lender, 'Hands off! There are laws! There are judges!', true); men.forEach((m) => s.order(m, { kind: 'fight', target: 'player' })); yield* s.until(() => men.every((m) => !s.able(m)), 18); s.order(lender, { kind: 'flee', from: 'player' }); men.forEach((m) => s.order(m, { kind: 'flee', from: 'player' })); s.say(owes, 'They will be back. But they will come slower.'); owes.regard += 30; yield 4; return; }
    s.branch = 'distrained'; const man = men[0] ?? null; s.go(man, p); yield 2.5; s.hold(man, 'basket'); s.say(lender, 'The pots, the stool, the good jar. Write it down. Four items.'); const off = standAt(c, c.nearestNode(p.x + 34, p.z - 14)); s.go(man, off); s.go(lender, off); s.go(men[1] ?? null, off); s.pose(owes, 'sit'); yield 3; s.say(owes, 'I weep every day. Today they carried off the stool I weep on.'); yield 6;
  },
};

export const shakedown: Happening = {
  id: 'shakedown', title: 'Soldiers at a stall', people: 3, limit: 100, codex: ['codex.soldiers', 'codex.bribery'],
  cry: { sound: 'jar_smash', volume: 0.6, shout: 'Soldiers at the stalls! Hide the good ones!' }, watched: 'ring',
  weight: hours(7.5, 17.5, 1), site: (f) => f.anchor('stall'),
  *play(s): Beat {
    const c = s.g.city, p = s.site.at, goods = s.site.anchor?.what ?? 'goods';
    const men = [1, 2].map((k) => s.npc('soldier', 'a soldier', standAt(c, p, k), { sex: 'm', dress: 'soldier', carries: 'spear', headgear: 'helmet' })), seller = s.npc('vendor', 'a stall-holder', standAt(c, p, 3), { sex: 'm', age: 'old' });
    if (!men[0] || !seller) return;
    men.forEach((m) => s.pose(m, 'point', seller.position)); s.pose(seller, 'cower', p);
    let buy = false, mocked = false; const cost = s.r.int(8, 18);
    s.use('pay', () => `Pay the soldiers off (${cost} grains)`, () => men[0]!.position, () => { if (s.charge(cost, 'for the garrison’s thirst')) buy = true; }, { hold: 0.7 });
    s.use('shout', 'Shout for the ward', () => seller.position, () => { mocked = true; });
    for (const [who, text] of [[men[0], `Kanīkka kullimanni! Your sealed tablet for the ${goods}. No? Then we shall count them ourselves.`], [seller, 'I showed it yesterday. To you. You ate two of them while you read it.'], [men[1] ?? men[0], 'The king’s men are hungry, grandfather. It is a long war.']] as const) { s.say(who, text); if (yield* s.until(() => buy || mocked, 4.8)) break; }
    s.unuse('pay'); s.unuse('shout');
    const away = () => { const q = standAt(c, c.nearestNode(p.x + 40, p.z + 20)); men.forEach((m) => s.go(m, q)); };
    if (buy) { s.branch = 'paid_off'; s.say(men[0], 'A man who understands the army.'); away(); yield 3; s.say(seller, `Take some ${goods}. Take them before the next two come.`); s.g.wallet.give('item.bread', 1); seller.regard += 40; s.regard(6); yield 4; return; }
    if (mocked) {
      s.branch = 'shamed'; s.g.ui.subtitle('You', 'Neighbours! Come and see what the king’s spears are for!'); yield 1.5; const ring = s.crowd(1, p, 3.4); void ring; s.cheer('Shame! Go and guard something!');
      yield 2; s.say(men[0], s.r.chance(0.7) ? 'It was a joke. We are all friends here.' : 'I know your face now, stranger.'); away(); seller.regard += 30; s.regard(10); yield 2; s.say(seller, 'I have waited three years for somebody to shout.'); yield 4; return;
    }
    s.branch = 'robbed'; s.hold(men[0], 'sack'); away(); s.say(men[0], 'Samsu-iluna thanks you.'); yield 3; s.say(seller, 'And they say the war is over.'); yield 5;
  },
};

export const watchCall: Happening = {
  id: 'night_watch', title: 'The watch calls the hour', people: 1, limit: 80, codex: ['codex.ward'],
  cry: { sound: 'drum', volume: 0.5 },
  weight: night(1.6), site: (f) => f.passing(38, 40),
  *play(s): Beat {
    const way = s.site.way!, man = s.npc('watch', 'the night watch', way[0]!, { sex: 'm', age: 'adult', carries: 'stick', headgear: 'headband' }, 1.5);
    if (!man) return;
    s.focus = man.position; const lamp = s.lamp({ ...man.position, y: man.position.y + 1.4 });
    s.order(man, { kind: 'route', points: way });
    const watches = ['The evening watch! Doors shut, fires low!', 'The middle watch! Sleep, Ur, the moon is awake!', 'The morning watch! Bakers, up!'], h = s.g.clock.hour;
    s.say(man, h > 18 && h < 22.5 ? watches[0]! : h >= 22.5 || h < 2 ? watches[1]! : watches[2]!, true); s.sound('drum', man.position, 0.5);
    const met = yield* s.until(() => { lamp.setPosition({ x: man.position.x, y: man.position.y + 1.4, z: man.position.z }); return s.near(man.position, 9) && s.g.npcs.canSee(man.id, s.g.player.eye, s.g.player.visibility); }, 50);
    if (!met) { s.branch = 'passed'; return; }
    s.pose(man, 'point', s.me); s.say(man, 'Iziz! Mannum atta? Who walks?', true);
    // Stand, and he is content. Run, and he is not.
    const from = { ...s.me }; let ran = false, still = 0; yield 0.9;
    yield* s.until(() => { const v = s.g.player.velocity, sp = Math.hypot(v.x, v.z); if (flat(s.me, from) > 7 || (s.g.player.sprinting && sp > 3)) ran = true; still = sp < 0.6 ? still + 1 / 60 : 0; return ran || still > 1.8; }, 9);
    s.joined = true;
    if (ran) { s.branch = 'ran'; s.say(man, 'Stop! Stop there! You see? Honest feet do not run!', true); s.crime('evading', 0, 'running from the night watch', man); s.order(man, { kind: 'chase', target: 'player', search: 12, leash: 70 }); yield 14; return; }
    s.branch = 'stood'; s.pose(man, 'talk', s.me); yield* s.talk([man, 'A man who stands when he is told. Go home by the wide street, friend. The lanes have ears.']); s.regard(3); s.order(man, { kind: 'route', points: [{ ...man.position }, ...way.slice(-3)] }); yield 5;
  },
};

export const burglar: Happening = {
  id: 'burglar', title: 'A hole in a wall', people: 3, limit: 130, codex: ['codex.house_breaking', 'codex.doors'],
  cry: { sound: 'pick', volume: 0.8 },
  weight: night(1.5), site: (f) => f.door((b) => (b.kind === 'house' || b.kind === 'big_house') && b.access === 'private'),
  *play(s): Beat {
    const c = s.g.city, b = s.site.building!, d = b.doors[0]!;
    // A little along the wall from the door, facing it.
    const along = { x: -Math.sin(d.facing), z: -Math.cos(d.facing) }, nx = Math.cos(d.facing), nz = -Math.sin(d.facing);
    const wall = [1.7, -1.7, 1.2, -1.2, 0.9].map((k) => ({ x: d.x + along.x * k + nx * 0.55, z: d.z + along.z * k + nz * 0.55 })).find((p) => c.walkable(p.x, p.z)) ?? s.site.at;
    const at = { x: wall.x, y: c.heightAt(wall.x, wall.z), z: wall.z }, thief = s.npc('townsperson', 'a burglar', at, { sex: 'm', dress: 'loincloth', build: 'slight', headgear: 'headband' }, 5);
    if (!thief) return;
    s.foe(thief); s.order(thief, { kind: 'stay', at, anim: 'work', face: yawTo(at, { x: at.x - nx, z: at.z - nz }) }); s.focus = at;
    let called = false, joined = false, dig = 0; const loot = s.r.int(45, 110);
    s.use('shout', 'Šarrāqum! Raise the cry', () => ({ x: at.x, y: at.y + 1, z: at.z }), () => { called = true; }, { radius: 6 });
    s.use('join', 'Hold the basket for him', () => ({ x: at.x, y: at.y + 0.3, z: at.z }), () => { joined = true; }, { radius: 2, hold: 1 });
    const hit = yield* s.until(() => {
      if (s.t > dig) { dig = s.t + 1.7; s.sound('pick', at, 0.5); s.g.look.burst('dust', { x: at.x - nx * 0.4, y: at.y + 0.5, z: at.z - nz * 0.4 }, { count: 8 }); if (s.near(at, 5) && s.r.chance(0.12)) s.say(thief, 'Pss. Atlak! Go away. You are standing in my light.'); }
      return called || joined || !!s.struck(thief) || !s.able(thief);
    }, 55);
    s.unuse('shout'); s.unuse('join');
    const owner = () => s.npc('townsperson', 'the householder', s.site.at, { sex: 'm', dress: 'wrap', carries: 'stick' }, 4.2);
    if (joined) {
      s.branch = 'accomplice'; s.say(thief, 'Quiet hands. Good. Half for you.'); yield 5; s.g.wallet.add(Math.round(loot / 2), 'half of what was in the wall'); s.crime('theft', loot, 'silver, through a hole in a house wall (Laws of Hammurabi 21)');
      const o = owner(); s.say(o, 'Šarrāqum! In my wall! In my own wall!', true); s.order(thief, { kind: 'flee', from: { ...s.site.at }, run: true }); s.order(o, { kind: 'chase', target: 'player', search: 5, leash: 40 }); yield 10; return;
    }
    if (hit) {
      s.joined = true; s.branch = called ? 'cried' : 'stopped'; if (called) { s.g.ui.subtitle('You', 'Šarrāqum! Thief! A thief in the wall!'); s.sound('cry_thief', at); }
      const o = owner(); s.say(o, 'Who is in my wall? Hold him!', true); s.order(thief, { kind: 'flee', from: 'player', run: true }); s.order(o, { kind: 'follow', target: thief.id, distance: 2, run: true }); yield 5;
      s.go(o, s.site.at); yield* s.there(o, s.site.at, 12, 2.5); s.pose(o, 'wave', s.me); s.say(o, 'They hang such men in front of the hole. The law says so. I shall only fill it in. Here.'); s.pay(s.r.int(15, 30), 'a burglar stopped'); s.regard(10); yield 5; return;
    }
    s.branch = 'through'; s.say(thief, 'Mud and straw. A child could.'); s.hold(thief, 'sack'); s.order(thief, { kind: 'flee', from: { ...at }, run: true }); yield 5; const o = owner(); s.say(o, 'Last year thieves broke into my house and took everything I had. Now they have come back for the rest!', true); yield 6;
  },
};
