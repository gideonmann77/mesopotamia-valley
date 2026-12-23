import type { Npc, Vec3 } from '../../core/api';
import type { Beat, Happening } from '../stage';
import { flat, ground, standAt, yawTo } from '../util';
import { day, hours } from './hours';

/** Things that happen on one spot: at a stall, a well, a doorway, the water's edge. */

const pick = <T>(a: readonly T[], r: () => number) => a[Math.floor(r() * a.length)]!;

export const oilSlick: Happening = {
  id: 'oil_slick', title: 'Oil on the stones', people: 3, limit: 100, codex: ['codex.wages'],
  cry: { sound: 'jar_smash', volume: 0.6, shout: 'Mind your feet! There is oil on the stones!' }, watched: 'ring',
  weight: day(1), site: (f) => f.street(1.3),
  *play(s): Beat {
    const c = s.g.city, p = s.site.at, man = s.npc('porter', 'a porter', standAt(c, { x: p.x + 5, z: p.z + 3 }), { sex: 'm', dress: 'loincloth', carries: 'jar' });
    if (!man) return;
    s.hold(man, 'jar'); s.go(man, p); s.say(man, 'Sesame oil, a shekel a pot. One slip and I work till winter.'); yield* s.there(man, p, 10, 0.7);
    s.hold(man, 'none'); const jar = s.prop({ kind: 'jar', position: { x: p.x, y: p.y + 0.8, z: p.z }, holds: 'oil', owner: null, value: 0 }); s.g.props.smash(jar.id);
    s.pose(man, 'cower', p); s.say(man, 'No! No, no, no. Till winter. Till two winters.', true);
    // The slick itself: whoever runs or walks through it goes down.
    const R = 1.5, down = new Map<number, number>(); let slips = 0, sand = false, me = -9;
    s.use('sand', 'Kick dust over the oil', p, () => { sand = true; }, { hold: 1.2, radius: 2.6 });
    const fools = [0, 1].map((k) => { const at = standAt(c, c.nearestNode(p.x + (k ? 22 : -20), p.z + (k ? -9 : 12))); return s.npc(k ? 'scribe' : 'townsperson', k ? 'a hurrying scribe' : 'a passer-by', at, { sex: 'm', dress: k ? 'fringed_robe' : 'kilt', carries: k ? 'tablet' : 'none' }); });
    fools.forEach((n, k) => { if (n) s.go(n, p, k === 1); });
    yield* s.until(() => {
      if (sand) return true;
      const v = s.g.player.velocity;
      if (flat(s.me, p) < R && Math.hypot(v.x, v.z) > 3.4 && s.t - me > 3 && s.g.player.mode === 'foot') { me = s.t; slips++; s.joined = true; s.g.player.impulse({ x: v.x * 0.9, y: 1.5, z: v.z * 0.9 }); s.g.player.damage(3, 'a fall'); s.sound('slide', p); s.say(man, 'I would have warned you. I was crying.'); }
      if (s.g.tick % 6 === 0) for (const n of s.g.npcs.near(p, R)) { if (n.id === man.id || down.has(n.id) || n.state === 'down' || n.state === 'stunned' || !['walking', 'fleeing', 'chasing', 'following'].includes(n.state)) continue; down.set(n.id, s.t); slips++; s.topple(n, { x: -Math.sin(n.yaw), y: 0, z: -Math.cos(n.yaw) }, 3.4); s.sound('slide', n.position); const line = pick(['Who greased the city?', 'My back! My tablets!', 'Is this a street or a frying pan?'], s.r); if (s.r.chance(0.7)) s.g.npcs.say(n.id, line, { shout: true }); }
      return slips >= 4;
    }, 45);
    s.unuse('sand');
    if (sand) { s.branch = 'sanded'; s.sound('footstep_dust', p); s.g.look.burst('dust', p, { count: 30 }); s.pose(man, 'wave', s.me); s.say(man, 'Good thinking. Take this, it is all that did not break.'); s.g.wallet.give('good.sesame_oil', 1); s.g.ui.toast('A cup of sesame oil.', 'good'); s.regard(5); yield 4; return; }
    s.branch = slips ? 'slipped' : 'dried'; s.say(man, 'If anyone asks, it was the dog.'); yield 4;
  },
};

export const diviner: Happening = {
  id: 'diviner', title: 'A liver is read', people: 2, limit: 100, codex: ['codex.divination', 'codex.personal_god'],
  cry: { sound: 'drum', volume: 0.7, shout: 'Come and hear! They are opening the lamb!' }, watched: 'ring', dry: true,
  weight: hours(6, 18, 0.9), site: (f) => f.door((b) => b.kind !== 'ruin' && b.kind !== 'storehouse'),
  *play(s): Beat {
    const c = s.g.city, p = s.site.at, client = standAt(c, p, 2), bara = s.npc('priest', 'a diviner', p, { sex: 'm', age: 'old', dress: 'fringed_robe', headgear: 'cap', beard: 'long' }), man = s.npc('merchant', 'his client', client, { sex: 'm', dress: 'robe' });
    if (!bara || !man) return;
    s.pose(bara, 'search', client); s.pose(man, 'pray', p);
    const mid = { x: (p.x + client.x) / 2, z: (p.z + client.z) / 2 }, dish = s.thing('liver', p); dish.set(mid.x, c.heightAt(mid.x, mid.z) + 0.02, mid.z, 0.4); s.focus = p;
    let ask = false;
    s.use('ask', 'Ask what the liver says of you (6 grains)', p, () => { if (s.charge(6, 'an omen')) ask = true; });
    for (const [n, t] of [[bara, 'If the gall is long, the king’s days are long. It is long.'], [bara, 'If there is a hole in the left of the finger… there is a hole.'], [man, 'Is that good? A hole? Is my boat in the hole?'], [bara, 'A partner. A delay. Onions.'], [man, 'My partner! I knew it! My partner is blaming me for everything!']] as const) { s.say(n, t); if (yield* s.until(() => ask, 4.6)) break; }
    yield* s.until(() => ask, 9); s.unuse('ask');
    if (ask) { s.branch = 'asked'; s.pose(bara, 'talk', s.me); yield 1; yield* s.talk([bara, pick(['The station is bent like a road. A stranger from the north. He walks on roofs and calls it walking.', 'The path of the left turns back on itself. You have been in this street before. You will be again.', 'Two fingers where there should be one. Either you are lucky or this was a very odd sheep.'], s.r)], [bara, 'The god writes it. I only read. No silver back.']); } else s.branch = 'read';
    yield 4;
  },
};

export const ovenFire: Happening = {
  id: 'oven_fire', title: 'Fire!', people: 6, limit: 150, codex: ['codex.kitchens', 'codex.water'],
  cry: { sound: 'cry_fire' }, watched: 'ring',
  weight: hours(5, 21, 0.8), site: (f) => { const d = f.door(), w = d && f.g.city.anchors('well').sort((a, b) => flat(a, d.at) - flat(b, d.at))[0]; return d && { ...d, to: standAt(f.g.city, w && flat(w, d.at) < 60 ? w : f.g.city.nearestNode(d.at.x + 18, d.at.z + 9)) }; },
  *play(s): Beat {
    const c = s.g.city, p = s.site.at, b = s.site.building!, well = s.site.to!, top = { x: b.x, y: c.topAt(b.x, b.z) + 0.3, z: b.z };
    s.focus = p; let heat = 1; const d = b.doors[0]!, lintel = { x: d.x + Math.cos(d.facing) * 0.35, y: p.y + 1.9, z: d.z - Math.sin(d.facing) * 0.35 };
    // It pours from the door as well as the roof: from the street the roof cannot be seen.
    const plumes = [s.smoke(top, 3.2, 1), s.smoke(lintel, 1.5, 0.9)];
    const glow = s.lamp({ x: top.x, y: top.y + 0.4, z: top.z }); void glow;
    const wife = s.npc('townsperson', 'the householder', standAt(c, p, 1), { sex: 'f' }); s.pose(wife, 'shout', well);
    s.say(wife, 'Išātum! Fire! Fire in the kitchen!', true); s.sound('cry_fire', p);
    // Their goods, carried out into the street, for anyone with quick hands.
    const goods = ([['jar', 24, 'a jar'], ['cloth', 180, 'a shawl'], ['basket', 12, 'a basket']] as const).map(([kind, value, name], k) => { const q = standAt(c, p, k + 4); return s.prop({ kind, position: q, owner: wife?.id ?? null, value, name }); });
    const looted = new Set<number>();
    s.on('prop-taken', ((e: { propId: number; value: number }) => { if (goods.some((g) => g.id === e.propId)) looted.add(e.propId); }) as never);
    s.on('crime', ((e: { kind: string; what?: string }) => { if (e.kind === 'theft' && !e.what?.includes('25') && s.near(p, 9)) e.what = `${e.what ?? 'goods'}, from a house on fire (Laws of Hammurabi 25: “he shall be thrown into that same fire”)`; }) as never);
    const chain = [0, 1, 2, 3].map((k) => { const w = standAt(c, k % 2 ? p : well, k), n = s.npc('townsperson', 'a neighbour', w, { sex: k % 2 ? 'm' : 'f' }, 4.4); s.hold(n, 'jar'); return { n, to: k % 2 ? well : p }; });
    let threw = 0, helped = 0, carrying = false, cry = 3;
    s.use('fill', () => (carrying ? null : 'Fill a jar'), { ...well, y: well.y + 0.6 }, () => { carrying = true; s.sound('splash', well); s.g.ui.toast('A jar of water. Quick!', 'info'); }, { stays: true, radius: 2.8 });
    s.use('throw', () => (carrying ? 'Throw the water' : null), { ...p, y: p.y + 1 }, () => { carrying = false; helped++; heat -= 0.24; s.sound('splash_big', p); s.g.look.burst('splash', { ...p, y: p.y + 1.6 }, { count: 30 }); s.g.look.burst('smoke', top, { count: 10 }); }, { stays: true, radius: 3.4 });
    s.g.events.emit('noise', { at: p, radius: 24, kind: 'cry_fire' });
    yield* s.until(() => {
      for (const q of chain) if (s.able(q.n)) { const o = s.g.npcs.orderOf?.(q.n.id); if (flat(q.n.position, q.to) < 2.1) { if (q.to === p) { threw++; heat -= 0.05; s.hold(q.n, 'none'); s.g.look.burst('splash', { ...p, y: p.y + 1.4 }, { count: 14 }); s.sound('splash', p); q.to = well; } else { s.hold(q.n, 'jar'); q.to = p; } s.go(q.n, q.to, true); } else if (!o || o.kind !== 'goto') s.go(q.n, q.to, true); }
      if (s.t > cry) { cry = s.t + 7; s.say(pick([wife, ...chain.map((q) => q.n)], s.r), pick(['Išātum! Bring jars! Anything that holds water!', 'It is the dung cakes! I told her about the dung cakes!', 'Watch the goods! Watch who watches the goods!', 'The roof is mud! Mud does not burn! Keep throwing!'], s.r), true); }
      if (s.g.tick % 50 === 0) { s.g.look.burst(heat > 0.5 ? 'sparks' : 'smoke', lintel, { count: 8 }); s.g.look.burst('smoke', lintel, { count: 6, color: 0x4a423c }); }
      return heat <= 0;
    }, 75);
    plumes.forEach((q) => q?.remove()); s.unuse('fill'); s.unuse('throw');
    s.say(wife, 'Out. It is out. One oven, one mat, and all my eyebrows.');
    if (looted.size) { s.branch = 'looted'; s.joined = true; yield 2; s.say(wife, 'My shawl. Where are my things? Who takes from a burning house?', true); s.regard(-10); }
    else if (helped) { s.branch = 'helped'; yield 2; s.pose(wife, 'wave', s.me); s.say(wife, 'You ran in from the street with a jar. I saw you. Everyone saw you.'); s.regard(5 + helped * 4); s.pay(3 + helped * 3, 'help at a fire'); s.cheer('That one! He carried water like a donkey!'); }
    else s.branch = 'put_out';
    void threw; yield 5;
  },
};

export const wrestlers: Happening = {
  id: 'wrestlers', title: 'Boys wrestle for a bet', people: 7, limit: 120, codex: ['codex.wrestling'],
  cry: { sound: 'drum' }, watched: 'ring', dry: true,
  weight: hours(15, 20.5, 1.2), site: (f) => f.street(2.3),
  *play(s): Beat {
    const c = s.g.city, p = s.site.at, a = s.npc('townsperson', 'Red Belt', standAt(c, { x: p.x + 0.8, z: p.z }), { sex: 'm', age: 'young', dress: 'loincloth', build: 'heavy', cloth: 0xa63d2a }), b = s.npc('townsperson', 'the potter’s boy', standAt(c, { x: p.x - 0.8, z: p.z }), { sex: 'm', age: 'young', dress: 'loincloth', build: 'medium' });
    if (!a || !b) return;
    s.pose(a, 'idle', b.position); s.pose(b, 'idle', a.position);
    const ring = s.crowd(5, p, 3), bet = 10, red = s.r.chance(0.5); let on: 'a' | 'b' | null = null;
    s.say(ring[0] ?? a, 'Two falls of three! Who has silver? Who has eyes?', true);
    s.use('a', () => (on ? null : `Bet ${bet} grains on Red Belt`), () => a.position, () => { if (s.charge(bet, 'a bet')) on = 'a'; }, { radius: 3.6 });
    s.use('b', () => (on ? null : `Bet ${bet} grains on the potter’s boy`), () => b.position, () => { if (s.charge(bet, 'a bet')) on = 'b'; }, { radius: 3.6 });
    yield* s.until(() => !!on, 16); s.unuse('a'); s.unuse('b');
    const score = { a: 0, b: 0 }; let foul = false;
    while (score.a < 2 && score.b < 2 && !foul) {
      s.go(a, standAt(c, { x: p.x + 0.45, z: p.z })); s.go(b, standAt(c, { x: p.x - 0.45, z: p.z })); yield 2;
      const to = s.t + 3.5; let grip = 0;
      yield* s.until(() => { if (s.t > grip) { grip = s.t + 0.75; s.pose(a, 'grab', b.position); s.pose(b, 'grab', a.position); s.sound('grunt', p); s.g.look.burst('dust', p, { count: 6 }); } if (s.struck(a) || s.struck(b)) foul = true; return foul || s.t > to; }, 6);
      if (foul) break;
      // Red wins more bouts than not when the coin said so.
      const aWins = s.r.chance(red ? 0.7 : 0.3), loser = aWins ? b : a, winner = aWins ? a : b; score[aWins ? 'a' : 'b']++;
      s.topple(loser, { x: loser.position.x - winner.position.x, y: 0, z: loser.position.z - winner.position.z }, 3, winner); s.g.look.burst('dust', p, { count: 24 }); s.sound('thud', p); s.pose(winner, 'wave', s.me); ring.forEach((n, i) => { if (i < 3) s.pose(n, 'wave', p); });
      s.say(ring[1] ?? null, pick(['Down! That is a fall!', 'His mother felt that!', 'Get up! I have a fish on you!'], s.r), true); yield 3.4;
    }
    if (foul) { s.joined = true; s.branch = 'foul'; s.say(ring[0] ?? null, 'He laid hands on them! No bet! No bet!', true); if (on) s.g.wallet.add(bet, 'a bet returned'); yield 4; return; }
    const w = score.a > score.b ? 'a' : 'b'; s.branch = on ? (on === w ? 'won' : 'lost') : 'watched';
    s.say(ring[0] ?? null, w === 'a' ? 'Red Belt! Red Belt has it! Pay, pay, pay!' : 'The potter’s boy! Two falls! Look at that face!', true);
    if (on === w) { s.pay(bet * 2, 'a bet won'); s.cheer('He knew! Did you know? He knew!'); } else if (on) s.say(ring[2] ?? null, 'Never bet on the pretty one.');
    yield 5;
  },
};

export const lament: Happening = {
  id: 'lament_singer', title: 'A singer in the street', people: 6, limit: 120, codex: ['codex.festivals'],
  cry: { sound: 'balag', volume: 1, shout: 'Quiet, all of you! The old man is singing!' }, watched: 'ring', dry: true,
  weight: hours(9, 21, 0.9), site: (f) => f.street(2.2),
  *play(s): Beat {
    const p = s.site.at, old = s.npc('beggar', 'a blind singer', p, { sex: 'm', age: 'old', dress: 'wrap', beard: 'long' });
    if (!old) return;
    s.pose(old, 'sit', s.me); const ring = s.crowd(5, p, 2.9), drum = s.thing('drum', p); drum.set(p.x - Math.sin(old.yaw) * 0.5, p.y + 0.5, p.z - Math.cos(old.yaw) * 0.5, old.yaw); s.focus = old.position;
    let coins = 0, took = false;
    s.use('toss', 'Toss him a grain or two (2 grains)', p, () => { if (s.charge(2, 'a singer')) { coins++; s.say(old, ['I hear silver. I hear a kind hand behind it.', 'Again! For you I shall do the part with the owl.'][coins % 2]!); s.regard(3); } }, { stays: true });
    const bowl = s.prop({ kind: 'bowl', position: { x: p.x + 0.6, y: p.y, z: p.z + 0.3 }, owner: old.id, value: 9, name: 'the singer’s bowl' });
    s.on('prop-taken', ((e: { propId: number }) => { if (e.propId === bowl.id) took = true; }) as never);
    const verses = ['A uru-ĝu! Alas, my city. Sit, and I will tell you how it fell.', 'The storm that knows no mother. The storm that knows no wife. It came to Ur.', 'Its people littered its sides like potsherds. The walls were breached. The people moaned.', 'Ningal wept: my house where I was happy, my house like a tent, like a harvest hut, blown down.', 'And then they built it up again. They always build it up again. Who has a crust?'];
    for (const v of verses) { s.say(old, v); s.sound('balag', p, 0.6); s.sound('lament', p, 0.35); if (yield* s.until(() => took || !!s.struck(old), 7)) break; }
    if (took || !s.able(old)) { s.joined = true; s.branch = 'robbed'; ring.forEach((n) => s.pose(n, 'shout', s.me)); s.say(ring[0] ?? null, 'From a blind man! From a blind man’s bowl!', true); s.regard(-25, 16); yield 5; return; }
    s.branch = coins ? 'paid' : 'sung'; ring.forEach((n) => s.pose(n, 'wave', p)); s.say(ring[1] ?? null, 'My grandmother sang it better. But she had both eyes.'); yield 4;
  },
};

export const driftingBoat: Happening = {
  id: 'drifting_boat', title: 'A boat with nobody in it', people: 1, limit: 260, codex: ['codex.towing'],
  cry: { sound: 'splash_big', volume: 0.7, shout: 'A boat! There is a boat adrift!' },
  weight: hours(6, 19, 1.3),
  site: (f) => {
    const c = f.g.city, me = f.me;
    for (let i = 0; i < 60; i++) { const w = f.r() * 6.283, d = f.r.range(12, 50), x = me.x + Math.cos(w) * d, z = me.z + Math.sin(w) * d, b = c.waterAt(x, z); if (b && (b.kind === 'canal' || b.kind === 'harbour') && c.heightAt(x, z) < b.level - 0.5 && [0, 1.57, 3.14, 4.71].every((k) => c.waterAt(x + Math.cos(k) * 2, z + Math.sin(k) * 2))) { const bank = standAt(c, { x, z }, 0, 20); if (flat(bank, { x, z }) < 16) return { at: { x, y: b.level, z }, to: bank }; } }
    return null;
  },
  *play(s): Beat {
    const g = s.g, p = s.site.at, bank = s.site.to!, boat = g.boats.spawn('coracle', p, s.r() * 6, { owner: null, moored: false });
    const man = s.npc('boatman', 'a boatman', standAt(g.city, { x: bank.x + 5, z: bank.z + 4 }), { sex: 'm', age: 'old', dress: 'loincloth' }, 3.8);
    if (!man) return;
    boat.owner = null; s.focus = boat.position; let line = 0, sent = 0;
    const back = () => flat(boat.position, man.position) < 6.5 && (g.player.boat !== boat.id);
    s.go(man, bank, true);
    let stolenAt = 0, aboard = false, given = false;
    const ok = yield* s.until(() => {
      if (s.t > line) { line = s.t + 10; s.pose(man, 'wave', boat.position); s.say(man, pick(aboard ? ['Here! Bring her here! To me!', 'That is it! Push from the back! The other back!'] : ['My boat! She has slipped her rope! Can anybody swim?', 'Two shekels of reed and bitumen, going to the sea!'], s.r), true); }
      if (g.player.boat === boat.id) { aboard = true; s.joined = true; if (flat(boat.position, bank) > 45) stolenAt += 1 / 60; }
      if (s.t > sent && !aboard) { sent = s.t + 5; const q = standAt(g.city, boat.position, 0, 18); if (flat(q, man.position) > 5) s.go(man, q, true); }
      if (!aboard && s.t > 120) { given = true; return true; }
      return (aboard && back()) || stolenAt > 4;
    }, 240);
    if (stolenAt > 4) { s.branch = 'salvaged'; boat.mine = true; s.say(man, 'The other way! The other way! Šarrāqum!', true); s.crime('boat_theft', 180, 'a boat that had slipped its rope', man); yield 5; return; }
    if (ok && !given) { s.branch = 'returned'; g.boats.castOff?.(boat.id, false); boat.owner = man.id; s.say(man, 'She came back! They never come back! Here, for the ferryman’s son you should have been.'); s.pay(s.r.int(10, 20), 'a boat brought in'); man.regard += 40; s.regard(5); yield 5; return; }
    s.branch = 'lost'; s.say(man, 'Well. She was old. So am I.'); yield 4;
  },
};
