// Plays the people of the city in the running game and checks what they do.
//   node tools/playtest-npc.mjs [--url http://localhost:5180/] [--skip ui,audio] [--no-shots]
// Exit 0 only if every check passes. Screenshots go to shots/npc/.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const url = new URL(opt('url', 'http://localhost:5180/'));
url.searchParams.set('tool', '1');
url.searchParams.set('quality', opt('quality', 'low'));
if (opt('skip')) url.searchParams.set('skip', opt('skip'));
const shots = !args.includes('--no-shots');
mkdirSync('shots/npc', { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
page.setDefaultTimeout(240000);
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
// Others may be editing: do not let the dev server reload the page half way through.
await page.routeWebSocket(/.*/, () => {});
await page.goto(url.href);
await page.waitForFunction(() => window.__ur?.ready, null, { timeout: 240000 });

let failed = 0;
const check = (name, ok, more = '') => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${more !== '' ? '  — ' + more : ''}`); };
// Read straight from the canvas in the task that drew it: the page's own screenshot can wait minutes for
// the software compositor. (So the pictures have no HUD.)
const shot = async (name) => {
  if (!shots) return;
  const data = await page.evaluate(() => { for (let i = 0; i < 20; i++) __ur.step(1); __ur.render(); return document.getElementById('view').toDataURL('image/png'); });
  writeFileSync(`shots/npc/${name}.png`, Buffer.from(data.split(',')[1], 'base64'));
};

// Helpers that live in the page.
await page.evaluate(() => {
  const g = __ur.game;
  const t = (window.t = { log: [] });
  for (const k of ['crime-witnessed', 'player-seized', 'npc-shoved', 'npc-down', 'chase-phase', 'player-pointed-out', 'npc-spoke']) g.events.on(k, (e) => t.log.push({ k, ...e }));
  t.count = (k) => t.log.filter((l) => l.k === k).length;
  t.crowd = (r = 25) => { // the street point with most people round it
    let best = null, n = -1;
    for (const a of g.npcs.all) {
      if (a.indoors) continue;
      const c = g.npcs.all.filter((b) => !b.indoors && Math.hypot(a.position.x - b.position.x, a.position.z - b.position.z) < r).length;
      if (c > n && g.city.districtAt(a.position.x, a.position.z)?.includes('quarter')) { n = c; best = a; }
    }
    return { x: best.position.x, y: best.position.y, z: best.position.z, n };
  };
  // A straight stretch of street with nobody much on it: from a node to a neighbour at least `len` m off.
  t.stretch = (len) => {
    const p = g.city.plan, by = new Map(p.nodes.map((n) => [n.id, n]));
    for (const e of p.edges) {
      const a = by.get(e.a), b = by.get(e.b), l = Math.hypot(a.x - b.x, a.z - b.z);
      if (l < len || !['lane', 'street', 'processional'].includes(e.kind) || g.npcs.near(a, 40).length > 6) continue;
      let ok = true;
      for (let k = 0; k <= l && ok; k += 0.5) ok = g.city.walkable(a.x + ((b.x - a.x) * k) / l, a.z + ((b.z - a.z) * k) / l);
      if (ok) return { a, u: { x: (b.x - a.x) / l, z: (b.z - a.z) / l }, l };
    }
    const n = p.nodes[0]; return { a: n, u: { x: 1, z: 0 }, l: len };
  };
  t.at = (s, d) => ({ x: s.a.x + s.u.x * d, y: g.city.heightAt(s.a.x + s.u.x * d, s.a.z + s.u.z * d), z: s.a.z + s.u.z * d });
  t.yaw = (s, sign = 1) => Math.atan2(-s.u.x * sign, -s.u.z * sign);
});

// 1. The city is peopled by day and empty at night.
const day = await page.evaluate(() => { __ur.time(9.5, 2); __ur.step(120); const c = t.crowd(); __ur.tp(c.x, c.y, c.z, 0, 0); __ur.step(600); const a = __ur.game.npcs.all; return { all: a.length, out: a.filter((n) => !n.indoors).length, active: a.filter((n) => n.active).length, cap: __ur.game.settings.crowd, near: __ur.game.npcs.near(__ur.game.player.position, 30).length, cost: __ur.state().cost.npcs }; });
check('at least 300 people', day.all >= 300, day.all);
check('streets busy by day', day.out > day.all * 0.4, `${day.out} out of doors, ${day.near} within 30 m`);
check('active people capped', day.active <= day.cap && day.active > 10, `${day.active} of ${day.cap}`);
check('cost of a step under 1.5 ms', day.cost < 1.5, `${day.cost.toFixed(3)} ms`);
await page.evaluate(() => { const g = __ur.game, p = g.player.position; let bx = 0, bz = 0; for (const n of g.npcs.near(p, 18)) { bx += n.position.x - p.x; bz += n.position.z - p.z; } __ur.tp(p.x, p.y, p.z, (Math.atan2(-bx, -bz) * 180) / Math.PI, -4); });
await shot('street-day');

// 2. Nobody in a wall, and they get about.
const walk = await page.evaluate(() => {
  const g = __ur.game; let bad = 0, seen = 0, moved = 0; const last = new Map(), where = {};
  for (let i = 0; i < 60; i++) {
    __ur.step(20);
    for (const n of g.npcs.all) {
      if (!n.active || n.indoors) continue;
      seen++;
      // Those at home stand in their courts or on their roofs, at the height of the floor there.
      if (n.yard ? Math.abs(n.position.y - g.city.topAt(n.position.x, n.position.z)) > 0.4 : !g.city.walkable(n.position.x, n.position.z)) { bad++; where[n.name] = [n.role, n.state, +n.position.x.toFixed(1), +n.position.z.toFixed(1)]; }
      const l = last.get(n.id); if (l) moved += Math.hypot(n.position.x - l[0], n.position.z - l[1]);
      last.set(n.id, [n.position.x, n.position.z]);
    }
  }
  return { bad, seen, moved, where: Object.entries(where).slice(0, 8) };
});
check('people keep out of walls and water', walk.bad / walk.seen < 0.01, `${walk.bad} of ${walk.seen} ${JSON.stringify(walk.where)}`);
check('people get about', walk.moved > 200, `${walk.moved.toFixed(0)} m in 20 s`);

// 3. A theft in front of a neighbour; the same with nobody by.
const theft = await page.evaluate(() => {
  const g = __ur.game, s = t.stretch(24), n0 = t.at(s, 2), p = t.at(s, 12); window.s = s;
  const n = g.npcs.spawn({ role: 'townsperson', position: n0, yaw: t.yaw(s), pinned: true }); window.n = n;
  __ur.tp(p.x, p.y, p.z, (t.yaw(s, -1) * 180) / Math.PI, -3); __ur.step(1);
  t.log.length = 0;
  g.events.emit('crime', { kind: 'theft', at: { ...p }, what: 'a jar' });
  __ur.step(30);
  return { w: t.count('crime-witnessed'), state: n.state, regard: n.regard, sees: g.npcs.canSee(n.id, p) };
});
check('a theft in plain view is witnessed once', theft.w === 1, JSON.stringify(theft));
check('the witness stops and stares', ['gawking', 'cowering', 'fleeing', 'chasing'].includes(theft.state), theft.state);
await shot('witness');

// 4. Blows.
const blow = await page.evaluate(() => {
  const g = __ur.game; g.heat.clear?.(); t.log.length = 0;
  g.npcs.shove(n.id, { x: s.u.x, y: 0, z: s.u.z }, 5); __ur.step(2);
  const pushed = n.state; __ur.step(200);
  for (let i = 0; i < 3; i++) { g.npcs.strike(n.id, 40, { x: s.u.x, y: 0, z: s.u.z }); __ur.step(25); }
  const down = n.state; __ur.step(60 * 23);
  return { pushed, shoved: t.count('npc-shoved'), down, after: n.state, health: n.health, walk: g.city.walkable(n.position.x, n.position.z) };
});
check('a shove staggers him', blow.shoved >= 1 && ['stunned', 'down'].includes(blow.pushed), JSON.stringify(blow));
check('three blows put him down; he gets up after 20 s', blow.down === 'down' && blow.after !== 'down' && blow.health > 0, `${blow.down} → ${blow.after}`);

// 5. The watch.
const chase = await page.evaluate(() => {
  const g = __ur.game; g.npcs.despawn(n.id); g.heat.clear?.(); t.log.length = 0;
  const p = t.at(s, 18), q = t.at(s, 2);
  __ur.tp(p.x, p.y, p.z, (t.yaw(s, -1) * 180) / Math.PI, -3);
  const w = g.npcs.spawn({ role: 'watch', position: q, yaw: t.yaw(s), pinned: true, scripted: true }); window.w = w;
  g.npcs.order(w.id, { kind: 'chase', target: 'player', search: 8 });
  __ur.step(70);
  return { state: w.state, d: Math.hypot(w.position.x - p.x, w.position.z - p.z), pursuers: g.npcs.pursuers().length };
});
check('a watchman gives chase', chase.state === 'chasing' && chase.pursuers >= 1 && chase.d < 14, JSON.stringify(chase));
await shot('chase');
const seized = await page.evaluate(() => { __ur.step(240); return { n: t.count('player-seized'), mode: __ur.game.player.mode }; });
check('and lays hands on the player', seized.n >= 1, JSON.stringify(seized));
const lost = await page.evaluate(() => {
  const g = __ur.game; g.heat.clear?.(); g.player.setMode('foot');
  const q = t.at(s, 2); g.npcs.despawn(w.id);
  const v = g.npcs.spawn({ role: 'watch', position: q, yaw: t.yaw(s), pinned: true, scripted: true });
  const p = t.at(s, 20); __ur.tp(p.x, p.y, p.z); __ur.step(2); t.log.length = 0;
  g.npcs.order(v.id, { kind: 'chase', target: 'player', search: 6 }); __ur.step(20);
  __ur.tp(p.x + 300, p.y + 30, p.z + 300); __ur.step(60 * 28);
  const ph = t.log.filter((l) => l.k === 'chase-phase' && l.npc === v.id).map((l) => l.phase); g.npcs.despawn(v.id);
  return ph;
});
check('loses him, searches, gives up', lost.includes('lost') && lost.includes('search') && lost.at(-1) === 'ended', lost.join(' → '));

// 6. Through the market at a run.
const run = await page.evaluate(() => {
  const g = __ur.game; __ur.time(10, 3); __ur.step(120); const c = t.crowd(14); g.heat.clear?.();
  __ur.tp(c.x, c.y, c.z, 0, 0); __ur.step(90); t.log.length = 0;
  __ur.hold('forward', true); __ur.hold('sprint', true); let aside = 0;
  for (let i = 0; i < 40; i++) { if (i % 10 === 9) __ur.look(90, 0); __ur.step(6); aside = Math.max(aside, g.npcs.near(g.player.position, 7).filter((n) => ['gawking', 'stunned', 'talking'].includes(n.state)).length); }
  __ur.hold('forward', false); __ur.hold('sprint', false);
  return { n: c.n, aside, spoke: t.count('npc-spoke') };
});
check('people get out of the way of a runner', run.aside > 0, JSON.stringify(run));

// 7. Night.
const night = await page.evaluate(() => { __ur.time(1, 3); __ur.step(180); const a = __ur.game.npcs.all.filter((n) => !n.indoors); return { out: a.length, roles: [...new Set(a.map((n) => n.role))] }; });
check('the streets empty at night', night.out < day.out * 0.2, `${night.out} out: ${night.roles.join(', ')}`);

const errors = await page.evaluate(() => __ur.errors);
check('no errors in the page', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
