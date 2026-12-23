import type { Npc, Vec3 } from '../../core/api';
import type { Beat, Happening, Scene } from '../stage';
import { flat, standAt, yawTo } from '../util';
import { day, hours } from './hours';

/** Things that run: thieves, donkeys, geese, schoolboys. */

const next = <T>(a: readonly T[], r: () => number) => a[Math.floor(r() * a.length)]!;
/** Is the player beside or in front of someone who runs by, close enough to matter? */
const crosses = (s: Scene, n: Npc) => flat(n.position, s.me) < 1.15 && Math.abs(n.position.y - s.me.y) < 1.6;

export const cutpurse: Happening = {
  id: 'cutpurse', title: 'A cutpurse', people: 2, limit: 110, codex: ['codex.sealed_bags'],
  cry: { sound: 'cry_thief' }, watched: 'pass',
  weight: day(1.5), site: (f) => f.passing(),
  *play(s): Beat {
    const way = s.site.way!, far = s.site.to!, thief = s.npc('townsperson', 'a cutpurse', way[0]!, { sex: 'm', age: 'young', dress: 'loincloth', build: 'slight' }, 5);
    const back = way[1] ?? way[0]!, owner = s.npc('merchant', 'a robbed merchant', standAt(s.g.city, { x: way[0]!.x + (way[0]!.x - back.x) * 0.4, z: way[0]!.z + (way[0]!.z - back.z) * 0.4 }), { sex: 'm', age: 'adult', dress: 'fringed_robe', headgear: 'turban' }, 4.1);
    if (!thief || !owner) return;
    s.foe(thief); s.focus = thief.position;
    const worth = s.r.int(60, 150);
    s.order(thief, { kind: 'route', points: way, run: true }); s.order(owner, { kind: 'follow', target: thief.id, distance: 1.5, run: true });
    s.say(owner, 'Šarrāqum! Thief! My silver!', true); s.sound('cry_thief', owner.position);
    let cried = s.t, down = false;
    // Knocked over, run into, or away down the street.
    yield () => {
      if (s.t - cried > 6 && s.able(owner)) { cried = s.t; s.say(owner, next(['Šarrāqum! Ṣabtāšu! Seize him!', 'Stop him! The one with my purse!', 'Thief! Will nobody put out a foot?'], s.r), true); }
      if (s.struck(thief) || !s.able(thief)) down = true;
      else if (crosses(s, thief) && s.g.player.motion?.kind !== 'stumble' && s.t > 1.5) { s.topple(thief, { x: thief.position.x - s.me.x, y: 0, z: thief.position.z - s.me.z }, 5); s.joined = true; down = true; }
      return down || flat(thief.position, far) < 3 || flat(thief.position, owner.position) > 34;
    };
    if (!down) { // he got away
      s.branch = 'escaped'; s.pose(owner, 'cower', far); s.say(owner, 'Gone. Sixty days’ work, down an alley.'); yield 5; return;
    }
    s.joined = true;
    const purse = s.thing('purse', { ...thief.position }), at = standAt(s.g.city, thief.position); purse.set(at.x, at.y, at.z, 1); s.focus = at;
    s.g.look.burst('dust', at, { count: 18 });
    let got = false;
    s.use('purse', 'Pick up the purse', at, () => { got = true; purse.show(false); s.sound('coins'); }, { radius: 2.2 });
    yield 1.6;
    s.order(thief, { kind: 'flee', from: 'player' }); s.say(thief, 'Take it! Take it!', true);
    s.go(owner, at, true);
    yield* s.until(() => got || flat(owner.position, at) < 1.7 || !s.able(owner), 14);
    if (!got) { // the owner was there first
      s.unuse('purse'); purse.show(false); s.branch = 'recovered'; s.pose(owner, 'wave', s.me); s.say(owner, 'Mine! Šamaš saw it, and so did I. Here, for your foot.'); yield 1; s.pay(Math.round(worth / 10), 'a merchant’s thanks'); s.regard(5); s.cheer(); yield 4; return;
    }
    let given = false;
    s.use('give', 'Give back the purse', () => owner.position, () => { given = true; }, { radius: 3 });
    s.order(owner, { kind: 'follow', target: 'player', distance: 1.8, run: true }); s.say(owner, 'That is my purse in your hand, friend.');
    yield* s.until(() => given || !s.able(owner) || flat(owner.position, s.me) > 26, 16);
    if (given) {
      s.branch = 'returned'; s.pose(owner, 'wave', s.me); s.say(owner, 'And the knot still tied! May Sîn keep you.'); s.pay(Math.round(worth / 5), 'a purse returned'); owner.regard = Math.min(100, owner.regard + 40); s.regard(10); s.cheer('That is how it is done!'); yield 5;
    } else {
      s.branch = 'kept'; s.g.wallet.add(worth, 'another man’s purse'); s.crime('theft', worth, 'a merchant’s purse', owner); s.say(owner, 'Two thieves! There were two of them! Šarrāqum!', true); yield 4;
    }
  },
};

export const boltingDonkey: Happening = {
  id: 'bolting_donkey', title: 'A runaway donkey', people: 1, limit: 90, codex: ['codex.donkeys_and_boats'],
  cry: { sound: 'donkey_bray' }, watched: 'pass',
  weight: day(1.4), site: (f) => f.passing(40, 40),
  *play(s): Beat {
    const way = s.site.way!, A = s.g.animals, a = way[0]!, b = way[1]!, ass = s.beast('donkey', a, yawTo(a, b));
    const man = s.npc('porter', 'the donkey’s master', a, { sex: 'm', dress: 'kilt', headgear: 'turban' }, 4.4);
    if (!ass || !man || !A.bolt) return;
    ass.owner = man.id; A.pack?.(ass.id, 'panniers'); s.focus = ass.position;
    s.sound('donkey_bray', ass.position); s.say(man, 'Imērka kīl! Hold my donkey! Hold her!', true);
    // It gallops from corner to corner down the way, toward the player.
    let i = 1, held = false, shouted = 0, bumped = -9;
    const run = () => { const p = way[i]!; A.bolt!(ass.id, yawTo(ass.position, p), 2); };
    run();
    s.use('halter', () => (flat(ass.position, s.me) < 2.8 ? 'Catch the halter' : null), () => ass.position, () => { held = true; }, { radius: 3 });
    let chase = 0;
    yield () => {
      if (ass.ridden) return true;
      while (i < way.length && flat(ass.position, way[i]!) < 1.6) { i++; if (i < way.length) run(); }
      if (s.g.tick % 40 === 0 && i < way.length) run();
      if (s.t > chase) { chase = s.t + 0.8; s.go(man, { ...ass.position }, true); }
      if (s.t - shouted > 7) { shouted = s.t; s.say(man, next(['Not the pots! Mind the pots!', 'She is gentle! She is gentle! Stand aside!', 'Imērka kīl! Somebody!'], s.r), true); }
      if (flat(ass.position, s.me) < 1.1 && s.t - bumped > 3 && s.g.player.mode === 'foot') { bumped = s.t; const f = { x: s.me.x - ass.position.x, z: s.me.z - ass.position.z }, l = Math.hypot(f.x, f.z) || 1; s.g.player.impulse({ x: (f.x / l) * 5, y: 2, z: (f.z / l) * 5 }); s.g.player.damage(6, 'a donkey'); s.g.look.burst('dust', s.me, { count: 14 }); s.sound('thud'); }
      return held || i >= way.length;
    };
    s.unuse('halter');
    if (ass.ridden) { s.branch = 'ridden'; s.joined = true; s.say(man, 'Not like that! Come back! That is not holding, that is taking!', true); yield 4; return; }
    if (!held) { s.branch = 'ran_on'; A.lead?.(ass.id, null); yield* s.there(man, ass.position, 14, 2.5); s.say(man, 'There, there. All that way for an onion.'); s.pose(man, 'idle', ass.position); yield 6; return; }
    s.branch = 'caught'; A.lead?.(ass.id, null); A.lead?.(ass.id, { x: ass.position.x, z: ass.position.z, yaw: ass.yaw, speed: 0 }); s.sound('grab', ass.position); s.g.look.burst('dust', ass.position, { count: 16 });
    s.go(man, { ...ass.position }, true); yield* s.there(man, ass.position, 16, 2.4);
    s.pose(man, 'wave', s.me); s.say(man, 'By the wrist, and first try! You have had donkeys. For your trouble.'); s.pay(s.r.int(6, 14), 'a donkey caught'); man.regard += 30; s.regard(4); s.cheer('Did you see him take her?');
    yield 5; A.lead?.(ass.id, null);
  },
};

export const looseGoose: Happening = {
  id: 'loose_goose', title: 'An escaped goose', people: 3, limit: 80, codex: ['codex.food'],
  cry: { sound: 'goose' }, watched: 'pass',
  weight: day(1.1), site: (f) => f.anchor('stall') ?? f.street(1.8),
  *play(s): Beat {
    const c = s.g.city, A = s.g.animals, bird = s.beast(s.r.chance(0.6) ? 'goose' : 'pig', s.site.at);
    if (!bird || !A.bolt) return;
    s.focus = bird.position;
    const kids = [0, 1, 2].map((k) => s.npc('child', 'a child', standAt(c, { x: s.site.at.x + 2 + k, z: s.site.at.z + 2 }), { sex: k === 1 ? 'f' : 'm', age: 'child' })).filter((n): n is Npc => !!n);
    const what = bird.kind === 'pig' ? 'pig' : 'goose';
    let caught = false, turn = 0, line = 0;
    s.use('catch', () => (flat(bird.position, s.me) < 2.2 ? `Grab the ${what}` : null), () => bird.position, () => { caught = true; }, { radius: 2.6 });
    const dodge = () => { const d = kids.find((k) => flat(k.position, bird.position) < 3) ?? kids[0], q = c.nearestNode(bird.position.x + (s.r() - 0.5) * 40, bird.position.z + (s.r() - 0.5) * 40); const away = d ? yawTo(d.position, bird.position) : 0; A.bolt!(bird.id, s.r.chance(0.6) ? yawTo(bird.position, q) : away + s.r.range(-0.7, 0.7), 1.6); s.sound(what === 'pig' ? 'grunt' : 'goose', bird.position); if (what === 'goose') s.g.look.burst('feathers', bird.position, { count: 8 }); };
    dodge(); s.say(kids[0] ?? null, `The ${what}! The ${what} is out! Father will skin us!`, true);
    yield* s.until(() => {
      if (s.t > turn) { turn = s.t + 1.5 + s.r(); dodge(); kids.forEach((k) => s.go(k, { ...bird.position }, true)); }
      if (s.t > line) { line = s.t + 6 + s.r() * 4; s.say(next(kids, s.r), next(['Head it off! Not that way!', 'I had it! I had it by the tail!', 'It bit me!', 'You, big one! Help us!'], s.r), true); }
      return caught;
    }, 42);
    s.unuse('catch');
    if (caught) { s.branch = 'caught'; s.joined = true; A.lead?.(bird.id, null); s.g.look.burst('feathers', bird.position, { count: what === 'goose' ? 24 : 0 }); kids.forEach((k) => s.go(k, { ...s.me }, true)); yield 1.8; s.say(kids[0] ?? null, 'He caught it! With his hands! Did you see?', true); s.g.wallet.give('item.onions', 1); s.g.ui.toast('A bunch of onions, from the children.', 'good'); s.regard(6); kids.forEach((k) => s.pose(k, 'wave', s.me)); yield 4; } else { s.branch = 'cornered'; A.lead?.(bird.id, null); s.say(kids[1] ?? null, 'Got you! Bad bird. Good bird.'); yield 4; }
    kids.forEach((k) => s.pose(k, 'idle', bird.position)); yield 2;
  },
};

export const truant: Happening = {
  id: 'truant', title: 'A boy who runs from school', people: 2, limit: 90, codex: ['codex.schools', 'codex.literacy'],
  cry: { sound: 'cry_thief', volume: 0.5, shout: 'There he goes! Out of the school gate!' }, watched: 'pass',
  weight: hours(7, 15, 1.1), site: (f) => f.passing(40, 45),
  *play(s): Beat {
    const way = s.site.way!, boy = s.npc('child', 'a schoolboy', way[1] ?? way[0]!, { sex: 'm', age: 'child', carries: 'tablet', hair: 'shaven' }, 4.6), master = s.npc('scribe', 'the school father', way[0]!, { sex: 'm', age: 'old', dress: 'fringed_robe', carries: 'stick' }, 3.6);
    if (!boy || !master) return;
    s.focus = boy.position;
    s.order(boy, { kind: 'route', points: way.slice(1), run: true }); s.order(master, { kind: 'follow', target: boy.id, distance: 1.4, run: true });
    s.say(master, 'Why are you late? Why did you talk? Why did you leave the gate?', true);
    let hid = false, told = false, last = s.t;
    s.use('hide', () => (flat(boy.position, s.me) < 2.6 ? 'Hide the boy behind you' : null), () => boy.position, () => { hid = true; }, { radius: 3 });
    yield* s.until(() => { if (s.t - last > 7) { last = s.t; if (s.r.chance(0.5)) s.say(boy, 'The one who minds the gate beat me! The one who minds the tablets beat me!', true); else s.say(master, 'Your hand is not good! Come back and I will make it good!', true); } return hid || !!s.struck(boy) || flat(boy.position, s.site.to!) < 2.5 || !s.able(boy); }, 32);
    s.unuse('hide');
    if (hid) {
      s.order(boy, { kind: 'follow', target: 'player', distance: 0.9, run: true }); s.say(boy, 'Do not tell him. Please. I did the whole list and he beat me for the last sign.');
      s.order(master, { kind: 'follow', target: 'player', distance: 2.2, run: true }); yield* s.until(() => flat(master.position, s.me) < 3.2, 14);
      s.say(master, 'You, stranger. A boy, so high, with a tablet. Which way?');
      s.use('lie', 'Point the wrong way', () => master.position, () => { told = true; }, { radius: 4 });
      yield* s.until(() => told, 7); s.unuse('lie');
      if (told) { s.branch = 'hidden'; s.say(master, 'Hah! That way always. The quay. It is always the quay.'); s.go(master, s.site.at, true); yield 4; s.say(boy, 'He will beat me tomorrow. But that is tomorrow. Here: it is my best one.'); s.g.wallet.give('item.clay_plaque', 1); s.g.ui.toast('A lump of clay with a boy’s best writing.', 'good'); s.order(boy, { kind: 'flee', from: { ...master.position } }); yield 4; return; }
      s.branch = 'given_up';
    } else s.branch = flat(boy.position, master.position) < 6 ? 'caught' : 'away';
    if (s.branch === 'away') { s.pose(master, 'cower'); s.say(master, 'My knees. He will write that line one hundred times.'); yield 4; return; }
    s.go(master, { ...boy.position }); yield* s.there(master, boy.position, 8, 1.8);
    yield* s.talk([master, 'There you are. Hand open. We begin again at the beginning.'], [boy, 'Tu, ta, ti. Nu, na, ni.']); s.order(boy, { kind: 'follow', target: master.id, distance: 1.1 }); s.go(master, s.site.at); yield 6;
  },
};

export const lostChild: Happening = {
  id: 'lost_child', title: 'A lost child', people: 2, limit: 260, codex: ['codex.names'],
  cry: { sound: 'baby', volume: 0.8, shout: 'Whose child is this? Whose little girl?' },
  weight: hours(7, 18.5, 1), site: (f) => f.street(1.2),
  *play(s): Beat {
    const c = s.g.city, girl = s.npc('child', 'a lost girl', s.site.at, { sex: 'f', age: 'child' });
    if (!girl) return;
    s.pose(girl, 'cower'); s.focus = girl.position;
    // Her door: some way off, by the streets.
    const door = c.buildingsNear(s.site.at.x, s.site.at.z, 130).filter((b) => b.kind === 'house' && b.doors.length && flat(b, s.site.at) > 55).sort((a, b) => Math.abs(flat(a, s.site.at) - 85) - Math.abs(flat(b, s.site.at) - 85)).map((b) => { const d = b.doors[0]!; return { x: d.x + Math.cos(d.facing) * 1.1, z: d.z - Math.sin(d.facing) * 1.1 }; }).find((p) => c.walkable(p.x, p.z) && c.findPath(s.site.at, p));
    if (!door) return;
    const home: Vec3 = { x: door.x, y: c.heightAt(door.x, door.z), z: door.z };
    let led = false, sob = 0;
    s.use('lead', 'Take her hand', () => girl.position, () => { led = true; });
    yield* s.until(() => { if (s.t > sob) { sob = s.t + 9; s.say(girl, next(['Ummī! Mother! Where is the door with the red post?', 'I want my mother. I followed a goat.', 'I weep every day. Today I weep more.'], s.r)); s.sound('baby', girl.position, 0.4); } return led; }, 100);
    if (!led) { s.branch = 'found'; const m = s.npc('townsperson', 'her mother', standAt(c, c.nearestNode(home.x, home.z)), { sex: 'f' }, 4); s.go(m, { ...girl.position }, true); s.say(m, 'There! There you are! What did I say about goats?', true); yield* s.there(m, girl.position, 20, 2); yield 4; return; }
    s.order(girl, { kind: 'follow', target: 'player', distance: 1.2, run: true });
    yield* s.talk([girl, 'They call me Nūr-ilī. It means light of my god. There is a red post. That way.']);
    s.g.ui.addMarker({ id: `happening:${s.n}`, position: home, kind: 'place', label: 'Her mother’s door' });
    const mother = s.npc('townsperson', 'her mother', home, { sex: 'f', dress: 'robe' }); s.pose(mother, 'search');
    s.focus = girl.position;
    const there = yield* s.until(() => flat(girl.position, home) < 5 || !s.able(girl), 150);
    s.g.ui.removeMarker(`happening:${s.n}`);
    if (!there) { s.branch = 'tired'; s.order(girl, { kind: 'stay', anim: 'sit' }); return; }
    s.branch = 'home'; s.go(girl, home, true); s.say(mother, 'Nūr-ilī! Where? Where was she?', true); yield 2;
    s.pose(mother, 'wave', s.me); yield* s.talk([mother, 'May Sîn and Ningal keep you, whoever your father is. It is not much. Eat it warm.']);
    s.g.wallet.give('item.bread', 3); s.pay(s.r.int(4, 9), 'a mother’s thanks'); s.regard(12); s.cheer('That is the man who brought the girl home.'); yield 4;
  },
};
