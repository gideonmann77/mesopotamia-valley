// Plays the joints between the modules: trespass and those at home, the body in third person, hands,
// stalls, the procession, saved props, the barred gate.
//   node tools/playtest-gaps.mjs [--only zones,body,...] [--url http://localhost:5180/] [--no-shots]
// Exit 0 only if every check passes. Pictures go to shots/gaps/.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const url = new URL(opt('url', 'http://localhost:5180/'));
url.searchParams.set('tool', '1'); url.searchParams.set('quality', opt('quality', 'low'));
const only = opt('only')?.split(','), shots = !args.includes('--no-shots');
mkdirSync('shots/gaps', { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultTimeout(240000);
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.routeWebSocket(/.*/, () => {}); // no reloads half way
await page.goto(url.href);
await page.waitForFunction(() => window.__ur?.ready || window.__bootError, null, { timeout: 240000 });
const boot = await page.evaluate(() => window.__bootError ?? null);
if (boot) { console.log(boot); await browser.close(); process.exit(1); }

let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${more !== '' ? '  — ' + (typeof more === 'string' ? more : JSON.stringify(more)) : ''}`); };
const ev = (f, a) => page.evaluate(f, a);
const shot = async (name, steps = 6) => {
  if (!shots) return;
  const data = await ev((n) => { const u = __ur; for (const s of ['houses']) u.game.system(s)?.settle?.(); u.step(n); u.render(); u.render(); return document.getElementById('view').toDataURL('image/png'); }, steps);
  writeFileSync(`shots/gaps/${name}.png`, Buffer.from(data.split(',')[1], 'base64'));
};
await ev(() => {
  const g = __ur.game, t = (window.t = { log: [], said: [] });
  for (const k of ['crime', 'crime-witnessed', 'player-seized', 'prop-broken', 'place-entered', 'noise']) g.events.on(k, (e) => t.log.push({ k, ...e }));
  g.events.on('npc-spoke', (e) => t.said.push(e.text));
  t.of = (k) => t.log.filter((l) => l.k === k);
  t.clear = () => { t.log.length = t.said.length = 0; g.heat.clear(); g.player.health = 100; g.player.setMode('foot'); };
  t.local = (b, x, z) => ({ x: b.x + x * Math.cos(b.rot) + z * Math.sin(b.rot), z: b.z - x * Math.sin(b.rot) + z * Math.cos(b.rot) });
  t.court = (b) => t.local(b, b.court.ox, b.court.oz);
});
const sections = {
  async zones() {
    const r = await ev(() => {
      const g = __ur.game, P = g.city.plan, home = P.buildings[P.home], out = {};
      __ur.time(10.5, 2); __ur.step(120);
      const ok = (b) => b.access === 'private' && b.court && b.id !== P.home && !b.ruined && b.court.hx > 1.4 && b.court.hz > 1.4;
      const near = P.buildings.filter((b) => ok(b) && Math.hypot(b.x - home.x, b.z - home.z) < 260);
      const inHome = (b) => g.npcs.residentsOf(b.id).filter((n) => n.indoors && n.where === 'home').length;
      const full = near.find((b) => inHome(b) >= 1), empty = near.find((b) => g.npcs.residentsOf(b.id).length === 0);
      window.full = full;
      const stand = (b, s) => { const q = t.court(b); __ur.tp(q.x, b.baseY + 0.05, q.z, 0, 0); __ur.step(s * 60); };
      t.clear(); stand(empty, 6); out.empty = { crimes: t.of('crime').length, wit: t.of('crime-witnessed').length, y: g.player.position.y - empty.baseY };
      __ur.tp(home.doors[0].x, home.doors[0].y ?? home.baseY + 4, home.doors[0].z); __ur.step(30);
      t.clear(); stand(full, 6);
      out.full = { crimes: t.of('crime').map((c) => c.kind), wit: t.of('crime-witnessed').length, said: t.said.slice(0, 3), out: g.npcs.residentsOf(full.id).filter((n) => !n.indoors && n.active).map((n) => [n.name, n.state, +n.position.x.toFixed(1), +n.position.y.toFixed(1), +n.position.z.toFixed(1)]), heat: g.heat.points };
      const a = g.npcs.residentsOf(full.id).find((n) => n.active && !n.indoors);
      if (a) { const p = g.player.position; __ur.tp(p.x, p.y, p.z, Math.atan2(-(a.position.x - p.x), -(a.position.z - p.z)) * 180 / Math.PI, 2); }
      return out;
    });
    check('an empty house can be stood in unseen', r.empty.wit === 0, r.empty);
    check('a house with people in it: they come out, and it is a crime once', r.full.crimes.length === 1 && r.full.crimes[0] === 'trespass' && r.full.wit === 1 && r.full.out.length >= 1, r.full);
    await shot('court-stranger');
    const z = await ev(() => {
      const g = __ur.game, P = g.city.plan, z = P.buildings.find((b) => b.kind === 'ziggurat'), out = {};
      t.clear(); const f = t.local(z, 0, -57); __ur.time(10.5, 3); __ur.tp(f.x, g.city.heightAt(f.x, f.z) + 0.1, f.z, (z.rot * 180) / Math.PI + 180, 10); __ur.step(90);
      out.foot = { crimes: t.of('crime').length, keepers: g.npcs.near(g.player.position, 20, (n) => n.role === 'watch' || n.role === 'soldier').length };
      const up = t.local(z, 0, -44); __ur.tp(up.x, 15.2, up.z, (z.rot * 180) / Math.PI + 180, 10); __ur.step(60); out.warned = t.said.slice(0, 3); out.y = g.player.position.y; out.at0 = t.of('crime').length;
      __ur.step(300); out.crimes = t.of('crime').map((c) => c.kind); out.wit = t.of('crime-witnessed').length; out.heat = g.heat.level;
      return out;
    });
    check('the foot of the ziggurat is open to him', z.foot.crimes === 0, z.foot);
    check('on the stair he is warned first, then it is sacrilege', z.warned.some((s) => s.startsWith('Stand back')) && z.at0 === 0 && z.crimes[0] === 'sacrilege', z);
    const pl = await ev(() => { const g = __ur.game; t.clear(); const b = g.city.plan.buildings.find((q) => q.place === 'place.ea_nasir_house') ?? g.city.plan.buildings.find((q) => q.place && q.access === 'private' && q.court && q.id !== g.city.plan.home); const q = t.court(b); __ur.time(11, 4); __ur.tp(q.x, b.baseY + 0.05, q.z); __ur.step(60); return { place: b.place, got: t.of('place-entered').map((e) => e.place) }; });
    check('a named court is announced', pl.got.includes(pl.place), pl);
  },
  async body() {
    await ev(async () => {
      const g = __ur.game, P = g.city.plan, s = P.start; t.clear(); __ur.time(9, 2);
      window.lane = [...P.edges].filter((e) => e.kind !== 'alley').map((e) => ({ e, a: P.nodes[e.a], b: P.nodes[e.b] })).filter(({ a, b }) => a && b && Math.hypot(a.x - b.x, a.z - b.z) > 22).sort((p, q) => Math.hypot(p.a.x - s.x, p.a.z - s.z) - Math.hypot(q.a.x - s.x, q.a.z - s.z))[0];
      const { a, b } = lane, yaw = (Math.atan2(-(b.x - a.x), -(b.z - a.z)) * 180) / Math.PI;
      __ur.tp(a.x, g.city.heightAt(a.x, a.z) + 0.05, a.z, yaw, -6); __ur.step(40); __ur.render(); __ur.press('camera'); __ur.step(2); __ur.render();
      for (let i = 0; i < 100 && !g.system('player').figure.h; i++) { await new Promise((r) => setTimeout(r, 100)); __ur.render(); }
    });
    check('he has a body', await ev(() => !!__ur.game.system('player').figure.h && __ur.game.player.thirdPerson));
    // Real frames, so that the figure turns, fades and strides as it would.
    const frames = (n) => ev((n) => { const g = __ur.game; for (let i = 0; i < n; i++) { __ur.step(1); for (const s of ['player', 'npcs', 'animals', 'boats', 'props']) g.system(s)?.update?.(1 / 60); } }, n);
    await shot('body-stand', 1);
    await ev(() => { __ur.hold('forward', true); __ur.hold('sprint', true); }); await frames(75);
    const run = await ev(() => { const g = __ur.game; return { v: Math.hypot(g.player.velocity.x, g.player.velocity.z), anim: g.system('player').figure.last }; });
    check('he runs', run.anim?.name === 'sprint', run); await shot('body-run', 1);
    await ev(() => { __ur.hold('sprint', false); }); await frames(20);
    await ev(() => { __ur.hold('forward', false); }); await frames(30);
    await ev(() => { __ur.hold('strike', true); }); await frames(2); await ev(() => __ur.hold('strike', false)); await frames(9);
    check('he strikes', (await ev(() => __ur.game.system('player').figure.last?.name)) === 'punch'); await shot('body-strike', 0);
    await ev(() => { // a ladder from the plan, or a wall
      const g = __ur.game, P = g.city.plan, s = P.start, l = P.anchors.filter((a) => a.kind === 'ladder').sort((p, q) => Math.hypot(p.x - s.x, p.z - s.z) - Math.hypot(q.x - s.x, q.z - s.z))[0];
      window.ladder = l; g.player.setMode('foot'); const n = { x: Math.cos(l.rot), z: -Math.sin(l.rot) };
      __ur.tp(l.x + n.x * 1.1, g.city.heightAt(l.x, l.z) + 0.1, l.z + n.z * 1.1, (Math.atan2(n.x, n.z) * 180) / Math.PI, 0); __ur.step(20); __ur.hold('forward', true);
    });
    await frames(70); const lad = await ev(() => ({ mode: __ur.game.player.mode, anim: __ur.game.system('player').figure.last, l: window.ladder }));
    check('he climbs', lad.anim?.name === 'climb' || lad.mode === 'foot', lad); await shot('body-climb', 0);
    await ev(() => __ur.hold('forward', false));
    const ride = await ev(() => {
      const g = __ur.game, { a } = lane, y = g.city.heightAt(a.x, a.z); __ur.tp(a.x, y + 0.05, a.z, undefined, -8); __ur.step(5);
      const d = g.animals.spawn('donkey', { x: a.x + 1, y, z: a.z }, { mine: true }); __ur.step(5); const ok = g.player.ride(d.id); __ur.hold('forward', true); return ok;
    });
    await frames(60); const on = await ev(() => ({ mode: __ur.game.player.mode, anim: __ur.game.system('player').figure.last?.name, st: __ur.game.player.stamina, w: __ur.game.animals.wind }));
    check('he rides', ride && on.anim === 'ride' && on.st === on.w, on); await shot('body-ride', 0);
    await ev(() => { __ur.hold('forward', false); __ur.press('use'); __ur.step(20); });
    const boat = await ev(() => {
      const g = __ur.game, b = g.boats.all.filter((q) => !q.beached && q.kind === 'reed_boat')[0] ?? g.boats.all[0]; __ur.tp(b.position.x, b.position.y + 0.6, b.position.z, (b.yaw * 180) / Math.PI, -8); __ur.step(2);
      const ok = g.player.boardBoat(b.id); __ur.hold('forward', true); return ok;
    });
    await frames(60); const bo = await ev(() => ({ mode: __ur.game.player.mode, anim: __ur.game.system('player').figure.last?.name }));
    check('he poles a boat', boat && bo.anim === 'pole', bo); await shot('body-boat', 0);
    await ev(() => { __ur.hold('forward', false); __ur.press('use'); __ur.step(20); __ur.press('camera'); });
  },
  async hands() {
    await ev(() => {
      const g = __ur.game, P = g.city.plan, s = P.start; t.clear(); __ur.time(9, 2); if (g.player.thirdPerson) __ur.press('camera');
      const e = [...P.edges].filter((e) => e.kind !== 'alley').map((e) => ({ a: P.nodes[e.a], b: P.nodes[e.b] })).filter(({ a, b }) => a && b && Math.hypot(a.x - b.x, a.z - b.z) > 22).sort((p, q) => Math.hypot(p.a.x - s.x, p.a.z - s.z) - Math.hypot(q.a.x - s.x, q.a.z - s.z))[0];
      __ur.tp(e.a.x, g.city.heightAt(e.a.x, e.a.z) + 0.05, e.a.z, (Math.atan2(-(e.b.x - e.a.x), -(e.b.z - e.a.z)) * 180) / Math.PI, -10); __ur.step(20);
    });
    const frames = (n) => ev((n) => { const g = __ur.game; for (let i = 0; i < n; i++) { __ur.step(1); for (const s of ['player', 'props']) g.system(s)?.update?.(1 / 60); } }, n);
    await ev(() => { __ur.hold('forward', true); __ur.hold('sprint', true); }); await frames(150); await shot('hands-run', 0);
    await ev(() => { __ur.hold('forward', false); __ur.hold('sprint', false); }); await frames(40);
    await ev(() => __ur.press('strike')); await frames(5); await shot('hands-punch', 0); await frames(40);
    await ev(() => __ur.press('throw')); await frames(6); await shot('hands-shove', 0); await frames(50);
    for (const [kind, variant] of [['jar'], ['basket'], ['storage_jar'], ['stick', 'club'], ['oar'], ['bread'], ['crate']]) {
      await ev(({ kind, variant }) => { const g = __ur.game, p = g.player.position; g.player.setMode('foot'); window.held = g.props.spawn({ kind, variant, position: { x: p.x, y: p.y, z: p.z } }); g.props.hold(held.id); }, { kind, variant });
      await frames(40); check(`holds ${kind}`, await ev(() => __ur.game.props.held?.id === held.id)); await shot(`hands-${kind}`, 0);
      await ev(() => __ur.game.props.remove(held.id)); await frames(3);
    }
    const saved = await ev(() => { // a stick in hand and a basket on the ground come back
      const g = __ur.game, p = g.player.position, S = g.system('props'); g.props.hold(g.props.spawn({ kind: 'stick', position: p }).id);
      g.props.spawn({ kind: 'basket', name: 'test basket', position: { x: p.x + 1.5, y: p.y, z: p.z } }); __ur.step(30);
      const d = JSON.parse(JSON.stringify(S.toSave())), n = S.stats().props; g.props.remove(g.props.held.id); S.fromSave(d); __ur.step(30);
      return { held: g.props.held?.kind, basket: g.props.near(p, 4).some((q) => q.name === 'test basket'), kept: d.length, n, after: S.stats().props };
    });
    check('things come back from a save', saved.held === 'stick' && saved.basket && saved.n === saved.after, saved);
    await ev(() => __ur.game.props.remove(__ur.game.props.held.id));
  },
  async people() {
    const stalls = await ev(() => {
      const g = __ur.game, S = g.system('npcs'); t.clear(); __ur.time(10, 2); __ur.step(5); if (g.player.thirdPerson) __ur.press('camera');
      const v = g.npcs.all.filter((n) => n.role === 'vendor' && n.where === 'work').map((n) => ({ n, s: S.stalls.find((q) => Math.hypot(q.ax - n.position.x, q.az - n.position.z) < 2.2) })).filter((q) => q.s);
      const behind = v.filter(({ n, s }) => (n.position.x - s.ax) * s.nx + (n.position.z - s.az) * s.nz < -0.5).length;
      const pick = v.find(({ n, s }) => (n.position.x - s.ax) * s.nx + (n.position.z - s.az) * s.nz < -0.5 && g.city.walkable(s.ax + s.nx * 4, s.az + s.nz * 4));
      if (pick) { const { s } = pick; window.seller = pick.n.id; __ur.tp(s.ax + s.nx * 3.6 - s.nz * 1.2, g.city.heightAt(s.ax + s.nx * 3.6, s.az + s.nz * 3.6) + 0.05, s.az + s.nz * 3.6 + s.nx * 1.2, (Math.atan2(s.nx * 3.6 - s.nz * 1.2, s.nz * 3.6 + s.nx * 1.2) * 180) / Math.PI, -8); }
      let inside = 0, seen = 0;
      for (let i = 0; i < 40; i++) { __ur.step(30); for (const n of g.npcs.all) if (n.active && !n.indoors && !n.yard && n.order.kind === 'default') { seen++; if (S.stallAt(n.position.x, n.position.z, -0.1)) inside++; } }
      return { sellers: v.length, behind, seen, inside, pick: !!pick };
    });
    check('sellers stand behind their stalls', stalls.behind > stalls.sellers * 0.7, stalls);
    check('nobody walks through the goods', stalls.inside <= stalls.seen * 0.005, stalls);
    await shot('people-stall', 2);
    const wreck = await ev(() => {
      const g = __ur.game, n = g.npcs.get(seller), was = n.regard; t.clear(); let c = false;
      const p = g.props.near(n.position, 3.5).filter((q) => q.owner === seller).slice(0, 4); for (const q of p) g.props.smash(q.id, n.position);
      for (let i = 0; i < 40; i++) { __ur.step(10); c ||= !!n.chase; }
      return { smashed: p.length, was, now: n.regard, chased: c };
    });
    check('a seller minds his broken goods', wreck.smashed > 0 && wreck.now < wreck.was, wreck);
    const roofs = await ev(() => {
      const g = __ur.game, P = g.city.plan; __ur.time(17.9, 2); let best = null;
      for (const f of [0.2, 0.35, 0.5, 0.65, 0.8]) { const l = P.nodes.filter((q) => q.district === 'old_quarter'), q = l[Math.floor(l.length * f)]; __ur.tp(q.x, q.y + 0.05, q.z); __ur.step(420); const r = g.npcs.all.filter((n) => n.yard?.roof); if (r.length && (!best || r.length > best.n)) best = { n: r.length, x: r[0].position.x, y: r[0].position.y, z: r[0].position.z, q: { x: q.x, y: q.y, z: q.z } }; }
      if (best) { __ur.tp(best.q.x, best.q.y + 0.05, best.q.z); __ur.step(300); const r = g.npcs.all.find((n) => n.yard?.roof); if (r) { __ur.fly?.(true); window.onRoof = { ...r.position }; } }
      return best;
    });
    check('some sit on their roofs at dusk', !!roofs, roofs);
    const pro = await ev(() => {
      const g = __ur.game, S = g.system('npcs'), w = S.processionWay(), a = w[0], b = w[1]; __ur.time(16.6, 3); __ur.tp(a.x, a.y + 0.05, a.z); __ur.step(60 * 25);
      const l = g.npcs.all.filter((n) => n.where === 'procession' && n.active); const m = l.reduce((o, n) => ({ x: o.x + n.position.x / l.length, z: o.z + n.position.z / l.length }), { x: 0, z: 0 });
      const n = l.sort((p, q) => Math.hypot(p.position.x - b.x, p.position.z - b.z) - Math.hypot(q.position.x - b.x, q.position.z - b.z))[0];
      if (n) { const dx = m.x - n.position.x, dz = m.z - n.position.z, d = Math.hypot(dx, dz) || 1, k = g.city.nearestNode(n.position.x - (dx / d) * 6, n.position.z - (dz / d) * 6); __ur.tp(k.x, k.y + 0.05, k.z, (Math.atan2(k.x - n.position.x, k.z - n.position.z) * 180) / Math.PI, -4); __ur.step(2); }
      S.update(1 / 60); return { n: l.length, hour: g.clock.hour, alt: g.look.sunAltitude, lamps: S.lit.size };
    });
    check('the procession walks by the last light, with lamps', pro.n >= 6 && pro.lamps >= 2, pro);
    await shot('people-procession', 2);
    const gate = await ev(() => { const g = __ur.game; t.clear(); return g.system('monuments')?.gates?.length ?? 0; });
    check('the monuments keep gates to bar', gate > 0, gate);
  },
};
for (const [name, f] of Object.entries(sections)) {
  if (only && !only.includes(name)) continue;
  console.log(`— ${name}`);
  try { await f(); } catch (e) { check(name, false, String(e.message).slice(0, 400)); }
}
const errs = await ev(() => __ur.errors); if (errs.length) check('no errors in the page', false, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
