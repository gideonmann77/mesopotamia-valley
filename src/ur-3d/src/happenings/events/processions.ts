import type { Npc, Vec3 } from '../../core/api';
import { Column } from '../column';
import type { Beat, Finder, Happening, Scene, Site } from '../stage';
import { doorstep } from '../stage';
import { flat, ground, spotOf, standAt, yawTo } from '../util';
import { day, hours } from './hours';

/** Things that pass: the dead, the bride, the prisoner, the god's bread, the beer. */

/** From a street spot to a house door by a way that passes the player. */
function toDoor(f: Finder): Site | null {
  const s = f.passing(45, 45);
  if (!s) return null;
  const c = f.g.city, end = s.to!, b = c.buildingsNear(end.x, end.z, 45).filter((q) => (q.kind === 'house' || q.kind === 'big_house') && q.doors.length && !q.ruined).sort((p, q) => flat(p, end) - flat(q, end)).find((q) => doorstep(f.g, q));
  if (!b) return null;
  const at = doorstep(f.g, b)!, last = c.findPath(end, at)?.points;
  return last && last.length > 1 ? { ...s, way: [...s.way!, ...last.slice(1)], to: at, building: b } : null;
}
/** Toward a named place if it is not too far, passing the player on the way. */
function toward(place: string) {
  return (f: Finder): Site | null => {
    const s = f.passing(45, 30), goal = spotOf(f.g, place), c = f.g.city;
    if (!s || !goal) return null;
    const near = c.nearestNode(f.me.x, f.me.z), a = c.findPath(s.at, near)?.points, b = c.findPath(near, goal)?.points;
    return a && b && a.length > 1 && b.length > 1 ? { at: s.at, way: [...a, ...b.slice(1)], to: goal } : null;
  };
}
/** The player planted in the way holds it up. */
const barred = (s: Scene, c: Column) => { const n = c.trail.nearest(s.me, c.s, Math.min(c.trail.length, c.s + 2.5)); return n.d < 0.7 && n.s > c.s + 0.1 && n.s < c.s + 1.8; };
const walkOn = (s: Scene, col: Column, focus: Npc | null) => { s.each((dt) => { col.step(dt, barred(s, col)); }); if (focus) s.focus = focus.position; };

export const funeral: Happening = {
  id: 'funeral', title: 'A burial', people: 6, limit: 205, codex: ['codex.family_vault', 'codex.kispum'],
  cry: { sound: 'lament', volume: 0.8, shout: 'Stand aside for the dead!' }, watched: 'pass',
  weight: hours(7, 18, 0.9), site: toDoor,
  *play(s): Beat {
    const col = new Column(s.g, s.site.way!, 6, 0.75), bier = s.thing('bier', s.site.at);
    const who: [number, number, string, Partial<Npc['looks']>][] = [
      [0, 0, 'the eldest son', { sex: 'm', dress: 'wrap', hair: 'shaven' }], [1.0, 0, 'a bearer', { sex: 'm', dress: 'kilt' }], [3.9, 0, 'a bearer', { sex: 'm', dress: 'kilt' }],
      [5.2, -0.45, 'a wailing woman', { sex: 'f', hair: 'long', dress: 'robe' }], [5.4, 0.45, 'a wailing woman', { sex: 'f', hair: 'long', dress: 'robe' }], [6.6, 0, 'a daughter', { sex: 'f', age: 'young', dress: 'robe' }]];
    const men = who.map(([back, side, name, looks]) => { const p = col.at(back, side), n = s.npc('townsperson', name, p, looks); s.carry(n, col.walker(back, side, back === 1.0 || back === 3.9 ? 'carry_walk' : 'walk', back === 1.0 || back === 3.9 ? 'carry_idle' : 'idle')); return n; });
    s.each(() => { const p = col.at(2.45); bier.set(p.x, p.y + 1.02 + Math.abs(Math.sin(col.s * 4)) * 0.02, p.z, p.yaw); });
    walkOn(s, col, men[1] ?? null);
    let line = 0, k = 0, bowed = false, insult = false;
    yield* s.until(() => {
      if (s.t > line) { line = s.t + 8; const w = men[3 + (k++ % 2)] ?? null; s.say(w, ['A uru! My father, my father, who will pour your water?', 'He has gone down the road with no returning!', 'Ala! The door is dark! The dust is his bread!'][k % 3]!, true); if (w) s.sound('lament', w.position, 0.6); }
      if (!bowed && s.g.player.crouching && s.near(s.focus, 7)) { bowed = true; s.joined = true; s.regard(8, 16); s.say(men[0] ?? null, 'You bow to a man you never met. He would have liked you.'); }
      if (men.some((m) => s.struck(m))) insult = true;
      return col.done || insult;
    }, 185);
    if (insult) { s.branch = 'shamed'; s.regard(-15, 20); s.say(men[0] ?? null, 'At a burial! At a burial he does this!', true); yield 4; }
    s.branch ||= bowed ? 'bowed' : 'buried';
    s.say(men[0] ?? null, 'Under the floor, by his mother. Mind the step. Keep his head up.'); bier.show(false); s.focus = s.site.to!; yield 5;
  },
};

export const wedding: Happening = {
  id: 'wedding', title: 'A bride goes to her new house', people: 6, limit: 200, codex: ['codex.women', 'codex.dress'],
  cry: { sound: 'pipe', shout: 'The bride! The bride is coming!' }, watched: 'pass', dry: true,
  weight: hours(9, 20, 0.9), site: toDoor,
  *play(s): Beat {
    const col = new Column(s.g, s.site.way!, 5, 0.85), A = s.g.animals;
    const cast: [number, number, string, Partial<Npc['looks']>][] = [
      [0, 0, 'the bride’s brother', { sex: 'm', dress: 'fringed_robe', carries: 'staff' }], [1.3, -0.35, 'the bride', { sex: 'f', age: 'young', dress: 'shawl_dress', headgear: 'veil', cloth: 0xa63d2a }], [1.4, 0.45, 'her mother', { sex: 'f', dress: 'shawl_dress' }],
      [2.7, 0, 'a cousin with a basket', { sex: 'f', age: 'young', carries: 'basket' }], [8.6, -0.3, 'an uncle', { sex: 'm', dress: 'robe', headgear: 'turban' }], [8.8, 0.45, 'a child', { sex: 'f', age: 'child' }]];
    const folk = cast.map(([b, d, n, l]) => { const w = s.npc(l.age === 'child' ? 'child' : 'townsperson', n, col.at(b, d), l); s.carry(w, col.walker(b, d, 'walk', 'wave')); return w; });
    const asses = [4.3, 6.8].map((back, i) => { const p = col.at(back), b = s.beast('donkey', p, p.yaw, folk[0] ?? null); if (b) A.pack?.(b.id, i ? 'sacks' : 'jars'); return { b, back }; });
    s.each(() => { for (const q of asses) if (q.b && !q.b.ridden) { const p = col.at(q.back); A.lead?.(q.b.id, { x: p.x, z: p.z, yaw: p.yaw, speed: col.v }); } });
    walkOn(s, col, folk[1] ?? null);
    let line = 0, k = 0, gift = false;
    s.use('gift', () => (s.g.wallet.grains >= 5 ? 'Give the bride 5 grains for luck' : null), () => folk[1]!.position, () => { if (s.charge(5, 'a wedding')) { gift = true; s.say(folk[2] ?? null, 'A stranger’s silver! That is the best luck there is! Come and drink!', true); s.regard(8); } });
    yield* s.until(() => {
      if (s.t > line) { line = s.t + 9; const L: [number, string][] = [[0, 'Make way! Make way for my sister! Ten shekels and two donkeys!'], [4, 'I carried her when she was a week old. Heavier now! Ha!'], [2, 'Stand up straight. They are looking. Smile. Not so much.'], [5, 'I had three cakes!']]; const [i, t] = L[k++ % L.length]!; s.say(folk[i] ?? null, t, true); s.sound(k % 2 ? 'drum' : 'pipe', s.focus, 0.5); }
      return col.done;
    }, 150);
    s.branch = gift ? 'gave' : 'passed'; s.say(folk[0] ?? null, 'Open! Open the door! We have brought her, and she is hungry!', true); s.cheer('Sons and barley! Sons and barley!');
    if (gift && s.near(s.focus, 14)) { s.g.wallet.give('item.beer_bowl', 1); s.g.ui.toast('A bowl of wedding beer.', 'good'); }
    for (const q of asses) if (q.b) A.lead?.(q.b.id, null);
    yield 6;
  },
};

export const prisoner: Happening = {
  id: 'prisoner_march', title: 'A prisoner for the judges', people: 3, limit: 200, codex: ['codex.courts', 'codex.soldiers'],
  cry: { sound: 'drum', shout: 'They have taken a man! Look, in the rope!' }, watched: 'pass',
  weight: hours(7, 17, 0.8), site: toward('place.dublamah'),
  *play(s): Beat {
    const col = new Column(s.g, s.site.way!, 4, 1.05);
    const a = s.npc('soldier', 'a soldier', col.at(0), { sex: 'm', dress: 'soldier', carries: 'spear', headgear: 'helmet' }), p = s.npc('townsperson', 'a bound man', col.at(1.7), { sex: 'm', dress: 'loincloth', hair: 'short', beard: 'short' }, 5.2), b = s.npc('soldier', 'a soldier', col.at(3.2), { sex: 'm', dress: 'soldier', carries: 'spear', headgear: 'helmet' });
    if (!a || !p || !b) return;
    let bound = true;
    s.carry(a, col.walker(0, 0)); s.carry(b, col.walker(3.2, 0)); const w = col.walker(1.7, 0, 'walk'); s.carry(p, () => (bound ? w() : null));
    s.rope(() => (bound ? { x: a.position.x, y: a.position.y + 1, z: a.position.z } : null), () => ({ x: p.position.x, y: p.position.y + 1.05, z: p.position.z }), 0.15);
    walkOn(s, col, p);
    let line = 3, k = 0, cut = false; const bribe = s.r.int(4, 9);
    s.use('ask', () => (k > 1 ? `Slip him water and bread (${bribe} grains to the guard)` : null), () => p.position, () => { if (s.charge(bribe, 'a word with a prisoner')) { s.say(p, 'The key is under the third jar. No, do not laugh. Tell my wife I am at the Dublamah.'); s.regard(5); s.branch = 'fed'; } });
    s.use('cut', 'Cut the cord', () => p.position, () => { cut = true; }, { hold: 1.6, radius: 1.7 });
    yield* s.until(() => {
      if (s.t > line) { line = s.t + 9; const L: [Npc, string][] = [[a, 'Way! A man for the Dublamah! Way for the judges!'], [p, 'I bought that sheep! I had a seller! He was here a moment ago!'], [b, 'They all had a seller. Walk.'], [p, 'By the weapon of Sîn I will swear it! Ask me to swear it!']]; const [n, t] = L[k++ % L.length]!; s.say(n, t, true); }
      return cut || col.done || !s.able(a) && !s.able(b);
    }, 160);
    if (cut) { s.branch = 'freed'; bound = false; s.crime('theft', 90, 'a prisoner, out of the soldiers’ hands', a); s.say(p, 'I shall name a sheep after you!', true); s.order(p, { kind: 'flee', from: { ...a.position }, run: true }); s.say(a, 'The cord! He cut the cord! Seize them both!', true); s.each(() => undefined); yield 9; return; }
    s.branch ||= 'delivered'; yield 5;
  },
};

export const offerings: Happening = {
  id: 'offering_bearers', title: 'Bread for the god', people: 4, limit: 240, codex: ['codex.prebends', 'codex.nanna'],
  cry: { sound: 'drum', volume: 0.8, shout: 'Way for the bread of Nanna!' }, watched: 'pass', dry: true,
  weight: hours(5.5, 11, 1.2), site: toward('place.gate_of_nanna'),
  *play(s): Beat {
    const col = new Column(s.g, s.site.way!, 6, 0.95), A = s.g.animals;
    const first = s.npc('priest', 'an offering-priest', col.at(0), { sex: 'm', dress: 'priest', hair: 'shaven', beard: 'none' }); s.carry(first, col.walker(0, 0));
    const men = [1.7, 3.1, 4.5].map((back, i) => { const n = s.npc('priest', 'an offering-bearer', col.at(back), { sex: 'm', dress: 'priest', hair: 'shaven', beard: 'none', carries: i === 1 ? 'jar' : 'none' }); s.carry(n, col.walker(back, 0, 'carry_walk', 'carry_idle')); return { n, back, tray: i === 1 ? null : s.thing('bread_tray', s.site.at) }; });
    const sheep = s.beast('sheep', col.at(6.2), 0, first);
    s.each(() => { for (const m of men) if (m.tray) { const p = col.at(m.back); m.tray.set(p.x - Math.sin(p.yaw) * 0.34, p.y + 1.06, p.z - Math.cos(p.yaw) * 0.34, p.yaw); } if (sheep) { const p = col.at(6.2); A.lead?.(sheep.id, { x: p.x, z: p.z, yaw: p.yaw, speed: col.v }); } });
    walkOn(s, col, first);
    let line = 0, k = 0, stole = false, behind = 0, blessed = false;
    s.use('loaf', 'Take a loaf from the god’s tray', () => men[2]!.n!.position, () => { stole = true; s.g.wallet.give('item.bread', 2); s.crime('theft', 6, 'the god’s own bread (Laws of Hammurabi 6)', first); }, { radius: 1.9 });
    yield* s.until(() => {
      if (s.t > line) { line = s.t + 12; s.say(first, ['Nanna zà-mí! Bread for the lord of Ur!', 'Stand aside. This is his breakfast, not yours.', 'Sixty loaves, one sheep, one jar of ghee. Count your steps.'][k++ % 3]!, true); }
      const p = col.at(8); if (flat(p, s.me) < 3.5 && col.v > 0.3) behind += 1 / 60;
      if (behind > 12 && !blessed && !stole) { blessed = true; s.joined = true; s.say(men[2]!.n, 'You at the back. If you walk with us, carry yourself like us. Head down.'); s.regard(5); }
      if (blessed && s.g.tick % 60 === 0) for (const n of s.g.npcs.near(s.me, 16, (q) => q.role === 'priest')) n.regard = Math.max(n.regard, 25);
      return stole || col.done;
    }, 200);
    s.branch = stole ? 'robbed' : blessed ? 'followed' : 'delivered';
    if (stole) { s.say(first, 'From the tray! From the very tray! Šarrāqum!', true); yield 6; return; }
    yield 4;
  },
};

export const beer: Happening = {
  id: 'beer_porters', title: 'Beer on a pole', people: 2, limit: 150, codex: ['codex.beer'],
  cry: { sound: 'grunt', shout: 'Beer! Beer coming through!' }, watched: 'pass', dry: true,
  weight: hours(8, 19, 1), site: (f) => { const s = f.passing(40, 45), t = s && f.g.city.plan.buildings.filter((b) => b.kind === 'tavern' && b.doors.length).sort((p, q) => flat(p, s.to!) - flat(q, s.to!))[0], d = t && doorstep(f.g, t), p = s && d && flat(d, s.to!) < 160 ? f.g.city.findPath(s.to!, d)?.points : null; return s && p && p.length > 1 ? { ...s, way: [...s.way!, ...p.slice(1)], to: d! } : s; },
  *play(s): Beat {
    const col = new Column(s.g, s.site.way!, 3, 0.95), pole = s.thing('yoke', s.site.at);
    const a = s.npc('porter', 'a beer porter', col.at(0), { sex: 'm', dress: 'loincloth', build: 'heavy' }), b = s.npc('porter', 'his brother', col.at(2.1), { sex: 'm', age: 'young', dress: 'loincloth', build: 'heavy' });
    if (!a || !b) return;
    let up = true;
    s.carry(a, () => (up ? col.walker(0, 0)() : null)); s.carry(b, () => (up ? col.walker(2.1, 0)() : null));
    s.each(() => { if (up) { const p = col.at(1.05, 0.2), sway = Math.sin(col.s * 4.4) * 0.03; pole.set(p.x, p.y + 1.52 + sway, p.z, p.yaw); } });
    walkOn(s, col, a);
    let line = 0, k = 0, sip = false;
    s.use('sip', 'Buy a dip from the jar (4 grains)', () => b.position, () => { if (s.charge(4, 'a dip of beer')) { sip = true; s.g.player.restoreStamina?.(); s.g.player.tipsy = Math.min(1, (s.g.player.tipsy ?? 0) + 0.15); s.sound('drink', s.me); s.say(b, 'You never bought it. The jar was always this full.'); } }, { stays: true });
    const hit = yield* s.until(() => { if (s.t > line) { line = s.t + 11; const L: [Npc, string][] = [[a, 'Left foot! Left foot! You are carrying it like soup!'], [b, 'It is soup. It is the best soup in Ur.'], [a, 'Šikarum ṭābum! Out of the way of good beer!'], [b, 'It got lighter. Did it get lighter?']]; const [n, t] = L[k++ % L.length]!; s.say(n, t, true); } return !!s.struck(a) || !!s.struck(b) || !s.able(a) || !s.able(b) || col.done; }, 130);
    if (hit && !col.done) {
      up = false; s.branch = 'spilt'; pole.show(false); const at = standAt(s.g.city, col.at(1.05)); s.g.look.burst('shards', { ...at, y: at.y + 0.6 }, { count: 26 }); s.g.look.burst('splash', { ...at, y: at.y + 0.5 }, { count: 30, color: 0xc9a05a }); s.sound('jar_smash', at); s.crime('damage', 90, 'a great jar of beer', a, s.culprit(a, b), at);
      yield 1.5; s.pose(a, 'cower', at); s.say(b, 'The beer! Quick, lie down, there is still some in the dust!', true); s.pose(b, 'drink', at); yield 7; return;
    }
    s.branch = sip ? 'sipped' : 'delivered'; s.say(a, 'Beer! Open up! It is heavy and we are honest!', true); yield 4;
  },
};
