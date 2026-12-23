// Pursuits playtest (docs/v2/README.md "The free city"): drives the real game in headless Chromium.
//   node tools/playtest-pursuits.mjs [--url http://localhost:5180/] [--shots] [--only finds,squares,sling,views,tavern,race,net]
// Exit code 0 only if every check passes. Pictures go to shots/pursuits/.
import { capture, openGame } from './playtests/lib.mjs';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const shots = args.includes('--shots'), only = opt('only')?.split(',');
let failed = 0;
const check = (name, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (${typeof got === 'object' ? JSON.stringify(got) : got})`); };
const { page, browser, errors, loadMs } = await openGame(opt('url', 'http://localhost:5180/'), { tries: 2, size: [1120, 630], params: { quality: opt('quality', 'low') } });
console.log(`loaded in ${(loadMs / 1000).toFixed(0)} s`);
const ev = (f, a) => page.evaluate(f, a);
const shot = async (name) => { if (!shots) return; mkdirSync('shots/pursuits', { recursive: true }); await capture(page, `shots/pursuits/${name}.png`, 1); };
const part = async (name, f) => { if (only && !only.includes(name)) return; console.log(`-- ${name}`); try { await ev(() => pt.letGo()); await f(); } catch (e) { check(`${name} ran to the end`, false, e.message.split('\n').slice(0, 4).join(' ')); } };

await ev(() => {
  const u = __ur, g = u.game, P = g.system('pursuits');
  window.P = P; window.K = {
    /** The free city by day: no job, no heat, silver in the belt. */
    free(hour = 11) { pt.letGo(); if (g.jobs.active) g.jobs.abandon?.(); g.heat.clear(); { const d = (g.clock.hour - hour + 24) % 24; if (d > 1.5) g.clock.skipTo(hour); } g.player.health = 100; g.player.setMode('foot'); if (g.wallet.grains < 400) g.wallet.add(400); u.step(5); },
    /** Let a second of play go by, drawing as it goes. */
    go(s, f) { for (let i = 0; i < s * 60; i += 6) { u.step(6); if (f?.()) return true; } return false; },
    text: () => document.body.innerText.replace(/\s+/g, ' '),
    prompt: () => g.interact.current?.id ?? null,
  };
  pt.hear(['crime', 'prop-broken', 'map-revealed', 'npc-knocked']);
});

await part('finds', async () => {
  const at = await ev(() => {
    K.free(); const r = [], g1 = __ur.game;
    // One of each kind of place: stand by it, see that it is settled on something, and touch it.
    for (const k of new Set(P.finds.list.map((t) => t.spot.place))) {
      const t = P.finds.list.find((q) => q.spot.place === k); __ur.tp(t.spot.x + 3, t.y + 1, t.spot.z + 3, 0, 0); g1.player.health = 100; K.go(2.5);
      const h = g0(t); r.push({ k, name: t.find.name, settled: t.settled, me: +g1.player.position.y.toFixed(2), under: t.settled ? 0 : JSON.stringify(g1.physics.raycast({ x: t.spot.x, y: t.y + 5, z: t.spot.z }, { x: 0, y: -1, z: 0 }, 20, 1)?.point ?? null), plan: +t.spot.y.toFixed(2), y: +t.y.toFixed(2), blocked: h });
    }
    function g0(t) { const g = __ur.game; return g.physics.capsuleBlocked({ x: t.spot.x, y: t.y + 0.08, z: t.spot.z }, 0.2, 0.9, 1); }
    return r;
  });
  for (const r of at) console.log('     ', JSON.stringify(r));
  check('every kind of place has its find on a real surface', at.every((r) => r.settled), at.filter((r) => !r.settled).map((r) => r.k));
  const roof = await ev(() => { K.free(8.5); const t = P.finds.list.find((q) => q.spot.place === 'loft'); window.T = t; const g = __ur.game; __ur.tp(t.spot.x + 2, t.y + 0.1, t.spot.z + 1.2, 0, 0); K.go(1); pt.face({ x: t.spot.x, y: t.y, z: t.spot.z }); K.go(0.5); return { spark: !!t.spark, n: P.finds.count, d: pt.flat(t.spot, g.player.position) }; });
  await shot('find-glint');
  check('it glints when he is near', roof.spark, roof);
  const got = await ev(() => { const n = P.finds.count, g = __ur.game; __ur.tp(T.spot.x + 0.4, T.y + 0.1, T.spot.z, 0, 0); K.go(1.2); return { before: n, after: P.finds.count, says: /Finds \d+\/60/.exec(K.text())?.[0] }; });
  await shot('find-taken');
  check('touching it takes it', got.after === got.before + 1 && !!got.says, got);
  const sac = await ev(() => { pt.log.length = 0; const t = P.finds.list.find((q) => q.spot.route === 'sacred' && q.spot.place === 'stage'); __ur.tp(t.spot.x, t.y + 0.1, t.spot.z, 0, 0); K.go(1); return pt.log.filter((l) => l.k === 'crime').map((l) => l.kind); });
  check('taking the god\'s things is sacrilege', sac.includes('sacrilege'), sac);
  const sale = await ev(() => {
    K.free(); const g = __ur.game, t = P.finds.list.find((q) => q.find.owner && !P.finds.got.has(q.n)); __ur.tp(t.spot.x, t.y + 0.1, t.spot.z, 0, 0); K.go(1);
    const h = g.plan ?? g.city.plan.buildings[g.city.plan.home].doors[0]; const c = { x: h.x + Math.cos(h.facing) * 2, z: h.z - Math.sin(h.facing) * 2 }; pt.stand(c.x, c.z); const me = { ...g.player.position };
    const id = g.npcs.spawn({ role: 'merchant', name: 'Test', looks: { sex: 'm' }, position: { x: me.x + 1.1, y: me.y, z: me.z + 0.3 }, pinned: true, scripted: true }).id;
    const s = g.wallet.grains; K.go(1); pt.face({ x: me.x + 1.1, y: me.y + 1.2, z: me.z + 0.3 }); K.go(0.7); const p = K.prompt(); __ur.hold('use', true); K.go(1.2); __ur.hold('use', false); const out = { p, silver: g.wallet.grains - s, item: t.find.name, kept: P.finds.kept.size }; g.npcs.despawn(id); return out;
  });
  check('a find can be sold to a man who wants it', sale.silver > 0, sale);
});

await part('squares', async () => {
  const sit = await ev(() => {
    K.free(11); const g = __ur.game, b = P.squares.boards.find((q) => !q.tavern && q.skill < 2); window.B = b;
    pt.stand(b.seat.x, b.seat.z); K.go(2); pt.face({ x: b.x, y: b.y + 0.4, z: b.z }); K.go(1);
    return { here: P.squares.here?.id, prompt: K.prompt(), silver: g.wallet.grains };
  });
  check('a man sits at the board in the square', sit.prompt === 'squares:sit', sit);
  await shot('squares-stand');
  await ev(() => { __ur.press('use'); K.go(1.6); }); await shot('squares-stake');
  const done = await ev(async () => {
    const g = __ur.game, S = P.squares, before = g.wallet.grains, games = []; let guard = 0, shotAt = null;
    __ur.press('use'); K.go(0.2); const staked = before - g.wallet.grains;
    window.MID = null;
    while (S.on && S.phase !== 'over' && guard++ < 6000) { if (S.phase === 'throw') __ur.press('use'); else if (S.phase === 'choose') { if (S.pos.men[0].some((m) => m > 6 && m < 15) && S.moves.length > 1 && !window.MID) { window.MID = 1; break; } __ur.press('use'); } __ur.step(6); }
    return { staked, phase: S.phase, men: S.pos.men, guard };
  });
  check('his stake goes on the board', done.staked > 0, done);
  await shot('squares-play');
  const end = await ev(() => {
    const g = __ur.game, S = P.squares, stake = S.stake; let guard = 0; const t0 = { ...S.tally }, s0 = g.wallet.grains;
    while (S.on && S.phase !== 'over' && guard++ < 8000) { if (S.phase === 'throw') __ur.press('use'); else if (S.phase === 'choose') { const k = S.moves.findIndex((m) => m.to === 8 || m.to === 4 || m.to === 14 || S.takes(m)); if (k >= 0) S.pick = k; __ur.press('use'); } __ur.step(6); }
    const r = { ended: S.ended, mode: g.player.mode, phase: S.phase, men: S.pos.men, guard, stake, change: g.wallet.grains - s0, tally: S.tally, was: t0, minutes: +(guard * 6 / 3600).toFixed(1) }; return r;
  });
  await shot('squares-over');
  const won = end.tally.won > end.was.won;
  check('a whole game is played to its end and the silver settled', end.phase === 'over' && (won ? end.change === end.stake * 2 : end.change === 0 && end.tally.lost > end.was.lost), end);
  const up = await ev(() => { K.go(3.5); return { on: P.squares.on, mode: __ur.game.player.mode }; }); check('he is on his feet again', !up.on && up.mode === 'foot', up);
  const leave = await ev(() => { const b = B; pt.stand(b.seat.x, b.seat.z); pt.face({ x: b.x, y: b.y + 0.4, z: b.z }); K.go(1); const g = __ur.game, was = { prompt: K.prompt(), opp: P.squares.extras.get('opp')?.state, heat: g.heat.level, here: P.squares.here?.id, mode: g.player.mode, d: +pt.flat(b, g.player.position).toFixed(2) }; __ur.press('use'); K.go(1.5); const on = P.squares.on; __ur.press('back'); K.go(0.5); return { was, on, ended: P.squares.ended, after: P.squares.on, mode: __ur.game.player.mode }; });
  check('stepping back gets up', leave.on && !leave.after && leave.mode === 'foot', leave);
});

await part('sling', async () => {
  const pot = await ev(() => {
    K.free(10); const g = __ur.game, q = P.range.ground, S = P.sling; window.Q = q; S.owned = true; S.better = true; S.bullets = 16;
    pt.stand(q.line.x, q.line.z); K.go(1.5); __ur.press('drop'); K.go(0.4);
    const at = { x: q.line.x + q.ux * 11, z: q.line.z + q.uz * 11 }; at.y = g.city.heightAt(at.x, at.z); pt.log.length = 0;
    const p = g.props.spawn({ kind: 'pot', position: at, owner: null, value: 1 }); K.go(0.5); let tries = 0;
    // Aim as a man learns to: hold, watch the drop, correct.
    for (; tries < 10 && !p.broken; tries++) { const d = pt.flat(at, g.player.position); pt.face({ x: at.x, y: at.y + 0.1 + (tries % 5) * 0.12 - 0.2, z: at.z }); __ur.hold('strike', true); K.go(1.3); __ur.hold('strike', false); K.go(1.2); }
    return { ready: S.ready, tries, broken: pt.count('prop-broken'), left: S.bullets, d: pt.flat(at, g.player.position) };
  });
  check('a sling bullet breaks a pot at 11 m', pot.broken > 0, pot);
  await ev(() => { pt.stand(Q.line.x, Q.line.z); pt.face({ ...Q.mark, y: Q.mark.y + 1 }); __ur.hold('strike', true); K.go(0.9); }); await shot('sling-whirl');
  await ev(() => { __ur.hold('strike', false); K.go(1); });
  const man = await ev(() => {
    const g = __ur.game, S = P.sling, q = Q, at = { x: q.line.x + q.ux * 6, y: 0, z: q.line.z + q.uz * 6 }; at.y = g.city.heightAt(at.x, at.z); pt.log.length = 0; S.bullets = 16;
    const id = g.npcs.spawn({ role: 'townsperson', name: 'A mark', looks: { sex: 'm', age: 'adult' }, position: at, pinned: true, scripted: true }).id; g.npcs.order(id, { kind: 'stay' }); K.go(0.6); let i = 0;
    for (; i < 6 && !pt.count('crime'); i++) { const n = g.npcs.get(id); pt.face({ x: n.position.x, y: n.position.y + 1.5, z: n.position.z }); __ur.hold('strike', true); K.go(1.2); __ur.hold('strike', false); K.go(0.8); }
    const n = g.npcs.get(id), r = { i, crimes: pt.log.filter((l) => l.k === 'crime').map((l) => l.kind), state: n?.state, stunned: S.stunned.length }; g.npcs.despawn(id); g.heat.clear(); return r;
  });
  check('a man hit by it is an assault', man.crimes.includes('assault'), man);
  const range = await ev(() => {
    K.free(10.5); const g = __ur.game, S = P.sling, R = P.range; S.owned = false; S.ready = false; S.bullets = 0; pt.stand(Q.line.x, Q.line.z); K.go(2);
    const n = R.extras.ready('b0'); if (!n) return { boy: false }; pt.face({ x: n.position.x, y: n.position.y + 0.9, z: n.position.z }); K.go(0.5); const prompt = K.prompt(); const s = g.wallet.grains; R.begin(); K.go(0.5); pt.face({ ...Q.mark, y: Q.mark.y + 0.5 });
    return { boy: true, prompt, lent: S.lent, ready: S.ready, pots: R.pots.length, stake: s - g.wallet.grains };
  });
  await shot('sling-range');
  check('the boys lend him a sling and take his bet', range.boy && range.lent && range.pots === 3 && range.stake > 0, range);
  const won = await ev(() => { const g = __ur.game, R = P.range, S = P.sling; S.better = true; let i = 0; for (; i < 14 && R.on; i++) { const p = R.pots.find((q) => !q.broken); if (!p) break; pt.face({ x: p.position.x, y: p.position.y, z: p.position.z }); __ur.hold('strike', true); K.go(1.3); __ur.hold('strike', false); K.go(1.3); } K.go(2); return { on: R.on, i, broken: R.broken, left: S.bullets, owned: S.owned, round: R.round }; });
  check('the pots can be broken: the round is won and the sling is his', !won.on && won.owned && won.left > 0 && won.round === 1, won);
  const duck = await ev(() => {
    K.free(9); const g = __ur.game, S = P.sling; S.owned = true; S.better = true; S.bullets = 16; if (!S.ready) S.take(true);
    const d = g.animals.all.filter((a) => a.kind === 'duck'); if (!d.length) return { ducks: 0 };
    const a = d[0]; let i = 0, spot = null;
    for (let r = 5; r < 26 && !spot; r += 2) for (let k = 0; k < 16; k++) { const x = a.position.x + Math.cos(k / 2.55) * r, z = a.position.z + Math.sin(k / 2.55) * r; if (g.city.walkable(x, z) && !g.city.waterAt(x, z)) { spot = { x, z, r }; break; } }
    if (!spot) return { ducks: d.length, spot: null }; pt.stand(spot.x, spot.z); K.go(1);
    const n0 = g.animals.all.length;
    for (; i < 14 && !S.fallen.length; i++) { S.bullets = 16; const t = g.animals.all.filter((q) => q.kind === 'duck').sort((p, q) => pt.flat(p.position, g.player.position) - pt.flat(q.position, g.player.position))[0]; const dd = pt.flat(t.position, g.player.position); pt.face({ x: t.position.x, y: t.position.y + 0.15 + (dd / 60) ** 2, z: t.position.z }); __ur.hold('strike', true); K.go(1.2); pt.face({ x: t.position.x, y: t.position.y + 0.15 + (dd / 60) ** 2, z: t.position.z }); __ur.hold('strike', false); K.go(0.8); }
    if (S.fallen.length) pt.face(S.fallen[0].at); return { ducks: d.length, spot, i, down: S.fallen.length };
  });
  check('a duck can be brought down', duck.down > 0, duck);
  await shot('sling-duck');
});

await part('views', async () => {
  const v = await ev(() => { K.free(8); const V = P.views, v = V.views.find((q) => q.id === 'great_gate'); pt.log.length = 0; __ur.tp(v.x, v.y + 2, v.z, 0, 0); K.go(1.8); const r = { y: __ur.game.player.position.y, vy: v.y, looking: V.looking, map: pt.count('map-revealed'), seen: V.seen.size }; K.go(1.6); return r; });
  check('coming up to a high place turns the view and opens the map', v.looking && v.map === 1, v);
  await shot('view-gate');
  const skip = await ev(() => { __ur.hold('forward', true); K.go(0.3); __ur.hold('forward', false); return P.views.looking; }); check('a step ends it', !skip, skip);
  const all = await ev(() => P.views.views.map((v) => { if (P.views.seen.has(v.id)) return [v.id, true]; __ur.tp(v.x, v.y + (v.id === 'grove' ? 3.4 : 1.5), v.z, 0, 0); K.go(3.4); const ok = P.views.seen.has(v.id); P.views.look = null; return [v.id, ok, +(__ur.game.player.position.y - v.y).toFixed(1)]; }));
  check('every high place can be stood on', all.every((a) => a[1]), all);
  await ev(() => { const v = P.views.views.find((q) => q.id === 'old_quarter'); __ur.game.clock.skipTo(17.6); __ur.game.heat.clear(); __ur.tp(v.x, v.y + 1, v.z, 0, 0); K.go(1); P.views.reach(v); K.go(4.5); }); await shot('view-roofs');
});

await part('tavern', async () => {
  const t = await ev(() => {
    K.free(15); const g = __ur.game, b = P.tavern.houses.find((q) => q.place === 'place.tavern_reed_boat') ?? P.tavern.houses[0], c = pt; const m = { x: b.x + b.court.ox * Math.cos(b.rot) + b.court.oz * Math.sin(b.rot), z: b.z - b.court.ox * Math.sin(b.rot) + b.court.oz * Math.cos(b.rot) };
    __ur.tp(m.x, b.baseY + 0.3, m.z, 0, 0); K.go(5); const T = P.tavern; if (T.jar) { const j = T.jar.at, d = pt.flat(j, m); __ur.tp(j.x + (m.x - j.x) / d * 2.3, j.y + 0.1, j.z + (m.z - j.z) / d * 2.3, 0, 0); K.go(0.3); pt.face({ ...j, y: j.y + 0.7 }); } K.go(0.5);
    return { here: T.here?.name, jar: !!T.jar, man: !!T.extras.ready('man'), a: !!T.extras.ready('a') };
  });
  check('the tavern has its jar, its drinkers and its wrestler', t.jar && t.man && t.a, t);
  await shot('tavern-court');
  const beer = await ev(() => { const g = __ur.game, T = P.tavern, j = T.jar.at, me = g.player.position, d = pt.flat(j, me) || 1; __ur.tp(j.x + (me.x - j.x) / d * 1.2, j.y + 0.1, j.z + (me.z - j.z) / d * 1.2, 0, 0); K.go(0.3); pt.face({ ...j, y: j.y + 0.8 }); const s = g.wallet.grains; K.go(0.3); const p = K.prompt(); __ur.hold('use', true); K.go(1.6); __ur.hold('use', false); K.go(0.3); return { p, paid: s - g.wallet.grains, tipsy: +g.player.tipsy.toFixed(2) }; });
  check('beer through a straw', beer.paid >= 3 && beer.tipsy > 0, beer);
  const talk = await ev(() => { P.tavern.talk.wait = 0.1; P.tavern.talk.reply = ''; K.go(2); const T = P.tavern, me = __ur.game.player.position, w = (k) => { const n = T.extras.get(k); return n && [n.state, +pt.flat(n.position, me).toFixed(1), +(n.position.y - me.y).toFixed(1)]; }; return { ...T.talk, here: T.here?.name, a: w('a'), b: w('b'), wife: w('wife'), slow: T.slow.t, court: T.here?.court }; }); await shot('tavern-talk'); check('the drinkers talk', !!talk.reply || talk.wait > 1, talk);
  const bout = await ev(() => { const g = __ur.game, T = P.tavern, n = T.extras.ready('man'), me = g.player.position, d = pt.flat(n.position, me) || 1; __ur.tp(n.position.x + (me.x - n.position.x) / d * 1.3, n.position.y + 0.1, n.position.z + (me.z - n.position.z) / d * 1.3, 0, 0); K.go(0.5); pt.face({ x: n.position.x, y: n.position.y + 1.2, z: n.position.z }); K.go(0.3); const p = K.prompt(); T.begin(); window.S0 = g.wallet.grains; for (let i = 0; i < 90 && !T.bout?.open; i++) __ur.step(3); __ur.step(2); return { p, on: !!T.bout, open: T.bout?.open }; });
  await shot('tavern-wrestle'); check('he takes hold', bout.on, bout);
  const won = await ev(() => { const g = __ur.game, T = P.tavern; let n = 0; while (T.bout && n++ < 1500) { if (T.bout.open && !T.bout.took) __ur.press('strike', 2); __ur.step(3); } return { n, wins: T.wins, change: g.wallet.grains - S0, mode: g.player.mode }; });
  check('timing throws him and pays', won.wins > 0 && won.change > 0 && won.mode === 'foot', won);
  const law = await ev(() => { const g = __ur.game, T = P.tavern; pt.log.length = 0; const w = T.extras.ready('wife') ?? T.wifeOf(T.here); g.heat.add(60, 'test'); K.go(0.5); if (w) { const f = w.position, me = g.player.position; w.yaw; pt.face(f); } T.cried = -999; let i = 0; for (; i < 30 && T.cried < 0; i++) { K.go(0.5); } const r = { wife: !!w, level: g.heat.level, cried: T.cried > 0 }; g.heat.clear(); return r; });
  check('she cries out on an outlaw', law.cried, law);
});

await part('race', async () => {
  const r = await ev(() => {
    K.free(10); const R = P.race, s = R.squares[0]; __ur.tp(s.x - 1, s.y + 0.2, s.z + 1.7, 0, 0); K.go(5); const n = R.extras.ready('r0'); if (n) pt.face({ x: n.position.x, y: n.position.y + 1.2, z: n.position.z }); K.go(0.5);
    const p = K.prompt(); R.begin(); K.go(1); if (s.course) pt.face(s.course[Math.min(4, s.course.length - 1)]); return { squares: R.squares.length, lads: !!n, p, phase: R.phase, posts: R.me?.posts.length, points: s.course?.length };
  });
  await shot('race-start'); check('the lads line up', r.phase === 'ready' && r.lads, r);
  const mid = await ev(() => { K.go(4.5); const g = __ur.game, R = P.race; const n = g.npcs.get(R.rivals[0].id); if (n) { __ur.tp(n.position.x - 1, n.position.y + 0.1, n.position.z + 1, 0, 0); const c = R.here.course, k = c.findIndex((q) => pt.flat(q, n.position) > 6 && pt.flat(q, n.position) < 25); } K.go(0.2); if (n) pt.face({ x: n.position.x + n.velocity?.x * 2 || n.position.x, y: n.position.y + 1, z: n.position.z + n.velocity?.z * 2 || n.position.z }); return { phase: R.phase, ran: R.rivals.map((q) => +(q.run.score(g.npcs.get(q.id)?.position ?? { x: 0, z: 0 })).toFixed(1)) }; });
  await shot('race-run');
  const end = await ev(async () => { const g = __ur.game, R = P.race, c = R.here.course, s = g.wallet.grains; let i = 0, t = 0; const me = () => g.player.position;
    // He keeps their pace a little better: carried along the course at 7 m/s from the last post passed.
    while (R.phase === 'run' && t < 150) { const q = R.me.posts[R.me.next]; if (!q) break; const d = pt.flat(q, me()), k = Math.min(1, 0.7 / Math.max(d, 0.01)); __ur.tp(me().x + (q.x - me().x) * k, g.city.heightAt(me().x + (q.x - me().x) * k, me().z + (q.z - me().z) * k) + 0.05, me().z + (q.z - me().z) * k, 0, 0); __ur.step(6); t += 0.1; }
    K.go(0.5); return { phase: R.phase, won: R.won, change: g.wallet.grains - s, t: +t.toFixed(0) }; });
  check('first home takes the pot', end.won > 0 && end.change > 0, end);
  const slow = await ev(() => { K.free(10); const g = __ur.game, R = P.race; R.ranDay.clear(); const s = R.squares[0]; __ur.tp(s.x + 2, s.y + 0.2, s.z + 1, 0, 0); K.go(3); R.begin(); let t = 0; while (R.phase !== 'none' && t < 170) { K.go(1); t++; if (t % 20 === 0 || t === 6) { (window.LG ??= []).push(R.rivals.map((q) => q.run.next)); } } return { t, phase: R.phase, log: window.LG }; });
  check('the lads get round by themselves', slow.phase === 'none' && slow.t < 90, slow);
});

await part('net', async () => {
  const r = await ev(() => {
    K.free(17.2); const g = __ur.game, N = P.net; N.owned = true; const m = g.city.plan.anchors.filter((a) => a.kind === 'mooring'); let spot = null;
    for (const a of m) { for (let k = 0; k < 16 && !spot; k++) { const x = a.x + Math.cos(k / 2.55) * 3, z = a.z + Math.sin(k / 2.55) * 3; if (!g.city.waterAt(x, z) && g.city.walkable(x, z)) for (let j = 0; j < 16; j++) { const wx = x + Math.cos(j / 2.55) * 7.5, wz = z + Math.sin(j / 2.55) * 7.5, w = g.city.waterAt(wx, wz); if (w && w.level - g.city.heightAt(wx, wz) > 0.5 && g.city.heightAt(x, z) - w.level < 2.5) { pt.stand(x, z); pt.face({ x: wx, y: g.player.position.y - 0.5, z: wz }); K.go(0.6); if (K.prompt() === 'net:cast') { spot = { x, z, wx, wz }; break; } } } } if (spot) break; }
    if (!spot) return { spot }; pt.stand(spot.x, spot.z); pt.face({ x: spot.wx, y: g.player.position.y - 0.5, z: spot.wz }); K.go(1); const p = K.prompt(); const n0 = g.wallet.has?.('item.grilled_fish') ?? 0; let got = 0, casts = 0;
    for (; casts < 6 && !got; casts++) { __ur.hold('use', true); let i = 0; __ur.step(4); while (N.state === 'gather' && N.t - N.risen > 0.3 && i++ < 600) __ur.step(2); __ur.step(6); __ur.hold('use', false); if (casts === 0) { } K.go(0.45); got = N.got; if (!got) K.go(3); }
    return { p, state: N.state, got, casts };
  });
  const seen = await ev(() => { const N = P.net, g = __ur.game; K.go(2.5); for (const n of g.npcs.near(g.player.position, 6)) g.npcs.shove(n.id, { x: g.player.forward().x * -1, y: 0, z: -g.player.forward().z }, 0); __ur.hold('use', true); K.go(0.6); const st = N.state; __ur.hold('use', false); K.go(0.4); pt.face(N.at); __ur.step(1); return { st, now: N.state, mesh: !!N.mesh?.visible, at: N.at, from: { ...g.player.eye } }; });
  await shot('net-cast'); check('the net is seen in the air', seen.mesh, seen); check('the cast net takes fish', r.got > 0, r);
  await ev(() => K.go(2.5));
});

await part('save', async () => {
  const r = await ev(() => { const g = __ur.game, t = P.finds.list.find((q) => q.spot.place === 'loft' && !P.finds.got.has(q.n)); __ur.tp(t.spot.x, t.y + 0.1, t.spot.z, 0, 0); K.go(1); P.sling.owned = true; P.views.seen.add('kiln'); const n = P.finds.count; g.save.saveNow(); P.finds.got.clear(); P.finds.kept.clear(); P.sling.owned = false; P.views.seen.clear(); g.save.loadNow(); return { n, after: P.finds.count, sling: P.sling.owned, views: P.views.seen.size }; });
  check('what he has found is kept in the save', r.n > 0 && r.after === r.n && r.sling && r.views > 0, r);
});

const cost = await ev(() => { K.free(12); const g = __ur.game; pt.stand(P.squares.boards[3].x + 5, P.squares.boards[3].z); K.go(5); const near = g.cost.get('pursuits'); __ur.tp(700, 6, -300, 0, 0); K.go(5); return { near: +near.toFixed(3), far: +g.cost.get('pursuits').toFixed(3) }; });
check('costs little', cost.far < 0.3, cost);
check('no errors on the page', errors.length === 0, errors.slice(0, 6));
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed'); process.exit(failed ? 1 : 0);
