// Plays with the loose things in the running game (docs/v2/play.md §3, §5).
//   node tools/playtest-props.mjs [--url http://localhost:5180/] [--only props,render,player] [--scene sprint]
// Uses the demo market (?props_demo=1); the last scene, 'city', is the whole game. Exit 0 only if every check passes.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const url = new URL(opt('url', 'http://localhost:5180/'));
url.searchParams.set('props_demo', '1'); url.searchParams.set('tool', '1'); url.searchParams.set('quality', opt('quality', 'high'));
url.searchParams.set('only', opt('only', 'props,render,player,content'));
mkdirSync('shots/props', { recursive: true });

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
let failed = 0;
const check = (name, ok, detail) => { console.log(`${ok ? 'pass' : 'FAIL'}  ${name}${detail !== undefined ? '  ' + JSON.stringify(detail) : ''}`); if (!ok) failed++; };

/** A fresh game for each scene, with a purse that works and an ear on the bus. */
async function scene(name, fn) {
  if (opt('scene') && opt('scene') !== name) return;
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(url.href);
  await page.waitForFunction(() => window.__ur?.ready, null, { timeout: 180000 });
  await page.evaluate(() => {
    const u = window.__ur, g = u.game, ev = (window.__ev = []);
    u.time(9);
    for (const k of ['crime', 'prop-broken', 'prop-taken', 'noise']) g.events.on(k, (e) => ev.push({ type: k, ...e }));
    const items = new Map(); let grains = 1000;
    g.wallet = { get grains() { return grains; }, items, add: (n) => { grains += n; }, pay: (n) => n <= grains && ((grains -= n), true), format: (n) => `${n} grains`, give: (i, q) => items.set(i, (items.get(i) ?? 0) + q), take: (i, q) => (items.get(i) ?? 0) >= q && (items.set(i, items.get(i) - q), true), has: (i, q = 1) => (items.get(i) ?? 0) >= q };
    window.__sys = g.system('props');
    window.__near = (x, z, r, kind) => g.props.near({ x, y: 0.5, z }, r).filter((p) => !kind || p.kind === kind);
  });
  await fn({
    ev: (f, a) => page.evaluate(f, a),
    count: (t) => page.evaluate((t) => window.__ev.filter((e) => e.type === t).length, t),
    shot: async (f) => { await page.evaluate(() => { window.__ur.step(1); window.__ur.render(); }); await page.waitForTimeout(200); await page.evaluate(() => window.__ur.render()); await page.screenshot({ path: `shots/props/${f}.png` }); },
  });
  check(`${name}: no errors`, errors.length === 0, errors);
  await page.close();
}

await scene('take', async ({ ev, count, shot }) => {
  // Take a jar from the pottery stall with E, then throw it at a wall.
  const r = await ev(() => {
    const u = window.__ur; u.tp(72, 0, 57.85, 0, -40); u.step(30);
    const jar = window.__near(72, 56.75, 1.5, 'jar')[0]; const e = u.game.player.eye;
    const dx = jar.position.x - e.x, dy = jar.position.y - e.y, dz = jar.position.z - e.z;
    u.tp(72, 0, 57.85, Math.atan2(-dx, -dz) * 57.2958, Math.atan2(dy, Math.hypot(dx, dz)) * 57.2958); u.step(10);
    const prompt = u.state().prompt; u.press('use'); u.step(5);
    return { prompt, held: u.game.props.held?.kind ?? null, stats: window.__sys.stats() };
  });
  check('take: the prompt offers it at a price', /^Take .* — \d+ grains$/.test(r.prompt ?? ''), r.prompt);
  check('take: it is in his hands', !!r.held, r.held);
  check('take: event', (await count('prop-taken')) === 1);
  await ev(() => { window.__ur.look(0, 35); window.__ur.step(20); });
  await shot('held-jar');
  const t = await ev(() => {
    const u = window.__ur; u.game.physics.addStaticBox({ x: 72, y: 1.5, z: 62 }, { x: 2, y: 1.5, z: 0.2 }, 0, { layer: 1, part: 'wall' });
    u.tp(72, 0, 57.85, 180, 5); u.step(3); u.hold('throw', true); u.step(20); u.hold('throw', false); u.step(60);
    return { held: u.game.props.held?.kind ?? null, broken: window.__ev.filter((e) => e.type === 'prop-broken').length, stats: window.__sys.stats() };
  });
  check('throw: his hands are empty', t.held === null);
  check('throw: it broke on the wall', t.broken === 1, t.stats);
  await ev(() => { window.__ur.step(120); });
  const crimes = await ev(() => window.__ev.filter((e) => e.type === 'crime').map((c) => c.kind));
  check('throw: breaking unpaid goods is damage, once', crimes.length === 1 && crimes[0] === 'damage', crimes);
});

await scene('smash', async ({ ev, shot }) => {
  const n = await ev(() => {
    const u = window.__ur; u.tp(72, 0, 58.05, 4, -34); u.step(30);
    const v = window.__near(72, 56.75, 1.4).filter((p) => p.kind === 'jar').slice(0, 3); v.forEach((p) => window.__sys.smash(p.id, { x: 0.5, y: 1, z: 1 })); u.step(9);
    return { smashed: v.length, bits: window.__sys.stats().bits };
  });
  check('smash: shards fly', n.bits >= n.smashed * 6, n);
  await shot('smash');
  await ev(() => window.__ur.step(90)); await shot('smash-after');
});

await scene('broadside', async ({ ev }) => {
  const r = await ev(() => {
    const u = window.__ur, g = u.game; u.tp(76, 0, 60, 0, -10); u.step(30); const t = window.__near(76, 56, 1, 'table')[0];
    u.hold('forward', true); u.hold('sprint', true); let slowest = 9, least = 1; for (let i = 0; i < 80; i++) { u.step(1); const v = g.player.velocity; if (i > 20) slowest = Math.min(slowest, Math.hypot(v.x, v.z)); least = Math.min(least, 1 - 2 * (t.q.x ** 2 + t.q.z ** 2)); }
    u.hold('forward', false); u.hold('sprint', false); return { slowest: +slowest.toFixed(1), z: g.player.position.z, tilt: +least.toFixed(2) };
  });
  check('broadside: he goes through the stall without stopping', r.slowest > 3.5 && r.z < 54, r);
  check('broadside: and the table goes over', r.tilt < 0.5, r.tilt);
});

await scene('sprint', async ({ ev, shot }) => {
  const r = await ev(() => {
    const u = window.__ur; u.tp(68, 0, 56.0, 270, -12); u.step(40);
    const before = new Map(u.game.props.near({ x: 76, y: 0.5, z: 57 }, 14).map((p) => [p.id, { ...p.position }]));
    u.hold('forward', true); u.hold('sprint', true); const x0 = u.game.player.position.x; const cost = []; for (let i = 0; i < 12; i++) { u.step(10); cost.push(+u.game.cost.get('props').toFixed(2)); }
    window.__before = before; return { from: x0, to: u.game.player.position.x, cost, physics: u.game.cost.get('physics'), stats: window.__sys.stats() };
  });
  await shot('sprint');
  const m = await ev(() => { const u = window.__ur; u.hold('forward', false); u.hold('sprint', false); u.step(200); let moved = 0, gone = 0; for (const [id, p] of window.__before) { const n = u.game.props.get(id); if (!n) gone++; else if (Math.hypot(n.position.x - p.x, n.position.y - p.y, n.position.z - p.z) > 0.15) moved++; } return { moved, gone, crimes: window.__ev.filter((e) => e.type === 'crime').length, awake: window.__sys.stats() }; });
  check('sprint: he gets through', r.to - r.from > 6, r);
  check('sprint: at least five things displaced', m.moved + m.gone >= 5, m);
  check('sprint: some break, some only roll', m.gone >= 1 && m.moved >= 3, m);
  await ev(() => { window.__ur.look(180, -10); window.__ur.step(2); }); await shot('wake');
});

const takeOne = () => { const u = window.__ur; u.tp(72, 0, 57.85, 0, -40); u.step(20); const jar = window.__near(72, 56.75, 1.5, 'jar')[0]; window.__sys.pickUp(jar.id); u.step(5); return u.game.props.held?.kind; };
await scene('steal', async ({ ev }) => {
  await ev(takeOne);
  const r = await ev(() => { const u = window.__ur; u.step(60); const early = window.__ev.filter((e) => e.type === 'crime').length; u.tp(72, 0, 75, 180, 0); u.step(600); return { early, crimes: window.__ev.filter((e) => e.type === 'crime').map(({ kind, value, what }) => ({ kind, value, what })) }; });
  check('steal: nothing yet while he stands there', r.early === 0);
  check('steal: exactly one theft when he walks off', r.crimes.length === 1 && r.crimes[0].kind === 'theft', r.crimes);
});
await scene('pay', async ({ ev }) => {
  await ev(takeOne);
  const r = await ev(() => { const u = window.__ur, g0 = u.game.wallet.grains; const id = window.__sys.stats().offered.find((x) => x.startsWith('pay:')); u.step(8); const pay = [...u.game.interact.items.values()].find((i) => i.id === id); const prompt = pay?.prompt(); pay?.onUse(); u.tp(72, 0, 75, 180, 0); u.step(600); return { prompt, paid: g0 - u.game.wallet.grains, crimes: window.__ev.filter((e) => e.type === 'crime').length, held: u.game.props.held?.kind }; });
  check('pay: he is asked for the price', / — \d+ grains$/.test(r.prompt ?? ''), r.prompt);
  check('pay: silver leaves the purse, no crime, he keeps the jar', r.paid > 0 && r.crimes === 0 && !!r.held, r);
  await ev(takeOne);
});
await scene('put back', async ({ ev }) => {
  await ev(takeOne);
  const r = await ev(() => { const u = window.__ur; u.press('drop'); u.step(30); const held = u.game.props.held; u.tp(72, 0, 75, 180, 0); u.step(600); return { held: held?.kind ?? null, broken: window.__ev.filter((e) => e.type === 'prop-broken').length, crimes: window.__ev.filter((e) => e.type === 'crime').length }; });
  check('put back: set down whole, no crime', r.held === null && r.broken === 0 && r.crimes === 0, r);
  const b = await ev(() => { const u = window.__ur; u.tp(80, 0, 57.85, 0, -30); u.step(20); const loaf = window.__near(80, 56.2, 1.5, 'bread')[0]; window.__sys.pickUp(loaf.id); u.step(8); const bag = u.game.wallet.items.get('item.bread'); const back = [...u.game.interact.items.values()].find((i) => i.id.startsWith('back:')); back?.onUse(); u.step(500); return { bag, after: u.game.wallet.items.get('item.bread'), prompt: !!back, crimes: window.__ev.filter((e) => e.type === 'crime').length }; });
  check('bag: bread goes in the bag and can be put back', b.bag >= 1 && b.after === 0 && b.crimes === 0, b);
});
await scene('awning', async ({ ev, shot }) => {
  const r = await ev(() => { const u = window.__ur; u.tp(72, 9, 55.9, 0, -20); let onMat = false, hp = u.game.player.health; for (let i = 0; i < 200; i++) { u.step(1); const y = u.game.player.position.y; if (y > 1.8 && y < 2.5 && u.game.player.grounded) onMat = true; } return { onMat, hurt: hp - u.game.player.health, y: u.game.player.position.y }; });
  check('awning: it breaks his fall and then comes down', r.onMat && r.y < 1.2 && r.hurt === 0, r);
  await ev(() => { window.__ur.tp(72, 0, 61, 0, -15); window.__ur.step(30); }); await shot('awning-down');
});
await scene('restock', async ({ ev }) => {
  const r = await ev(() => { const u = window.__ur; u.tp(72, 0, 57.85, 0, -40); u.step(20); const n0 = window.__sys.stats().props; window.__near(72, 56.75, 1.6).filter((p) => ['jar', 'pot', 'bowl'].includes(p.kind)).forEach((p) => window.__sys.smash(p.id)); u.step(20); const n1 = window.__sys.stats().props; u.game.events.emit('day-started', { day: 2 }); u.step(30); const near = window.__sys.stats().props; u.tp(72, 0, 140, 0, 0); u.step(60); return { n0, n1, near, n2: window.__sys.stats().props }; });
  check('restock: not under his nose, but once he has gone', r.n1 < r.n0 && r.n2 === r.n0, r);
});

// The whole game, in the real city: a stall with its seller, silver, and somebody to hit.
if (!opt('scene') || opt('scene') === 'city') {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const full = new URL(url); full.searchParams.delete('only'); full.searchParams.delete('props_demo');
  await page.goto(full.href); await page.waitForFunction(() => window.__ur?.ready, null, { timeout: 240000 });
  const r = await page.evaluate(() => {
    const u = window.__ur, g = u.game, s = g.system('props'), ev = []; u.time(9.5); g.events.on('crime', (e) => ev.push({ kind: e.kind, victim: e.victim, what: e.what })); g.wallet.add(5000, 'test');
    let site = null;
    for (const a of g.city.anchors('stall').slice(0, 60)) {
      const fx = Math.cos(a.rot), fz = -Math.sin(a.rot); if (g.city.buildingAt(a.x + fx * 2.2, a.z + fz * 2.2) >= 0) continue;
      u.tp(a.x + fx * 1.9, a.y + 0.3, a.z + fz * 1.9, Math.atan2(fx, fz) * 57.2958, -35); u.step(60);
      site = s.sites.find((x) => x.d.anchor === a && x.seller !== null && [...x.recs].some((q) => q.forSale && !q.spec.bag && q.spec.carry === 'hand')); if (site) break;
    }
    if (!site) return { site: null };
    const it = [...site.recs].find((q) => q.forSale && !q.spec.bag && q.spec.carry === 'hand'), price = it.value, purse = g.wallet.grains;
    u.step(6); s.pickUp(it.id); u.step(8); const id = s.stats().offered.find((x) => x.startsWith('pay:')); s.pay(site.seller); const paid = purse - g.wallet.grains; u.step(400);
    const clean = ev.filter((e) => e.kind === 'theft').length;
    const n = g.npcs.near(g.player.position, 12).find((k) => Math.abs(k.position.y - g.player.position.y) < 0.6); let hurt = null;
    if (n) { const h = n.health, x = n.position.x, z = n.position.z; const jar = g.props.spawn({ kind: 'jar', position: { x: g.player.position.x, y: g.player.position.y, z: g.player.position.z } }); g.props.hold(jar.id); const an = 0.6; u.tp(x + Math.cos(an) * 2.2, n.position.y + 0.1, z + Math.sin(an) * 2.2, Math.atan2(Math.cos(an), Math.sin(an)) * 57.2958, -8); u.step(2); const e = g.player.eye, dx = n.position.x - e.x, dy = n.position.y + 1.2 - e.y, dz = n.position.z - e.z, l = Math.hypot(dx, dy, dz); g.player.yaw = Math.atan2(-dx, -dz); g.player.pitch = Math.asin(dy / l); g.props.release({ x: dx / l * 13, y: dy / l * 13 + 1, z: dz / l * 13 }); u.step(40); hurt = { before: h, after: n.health, broken: !g.props.get(jar.id), crimes: ev.map((q) => q.kind) }; }
    return { site: site.d.anchor.id, what: it.noun, price, id, paid, clean, hurt, stats: s.stats(), cost: g.cost.get('props') };
  });
  check('city: a stall has its seller', !!r.site, r);
  if (r.site) { check('city: he pays the seller the price', r.paid === r.price && r.clean === 0 && !!r.id); if (r.hurt) check('city: a jar thrown at a man breaks on him, hurts him, and is an assault', r.hurt.broken && r.hurt.after < r.hurt.before && r.hurt.crimes.filter((k) => k === 'assault').length === 1, r.hurt); }
  await page.evaluate(() => { const u = window.__ur; u.step(20); u.render(); }); await page.waitForTimeout(300); await page.evaluate(() => window.__ur.render()); await page.screenshot({ path: 'shots/props/city.png', timeout: 120000 });
  check('city: no errors', errors.length === 0, errors);
  await page.close();
}

await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
