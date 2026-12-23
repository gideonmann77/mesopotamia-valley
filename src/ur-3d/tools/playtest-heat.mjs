// Plays the rules of crime, judgment, trade and home in the running game.
//   node tools/playtest-heat.mjs [--url http://localhost:5211/] [--fake]
// Uses the real modules that are there; where people, props or the purse are missing (or with
// --fake for the people) it installs simple stand-ins. Exit 0 only if every check passes.
import { chromium } from 'playwright';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const url = new URL(opt('url', 'http://localhost:5211/'));
url.searchParams.set('tool', '1'); url.searchParams.set('quality', 'low');
const fake = args.includes('--fake');
if (fake) url.searchParams.set('skip', 'npc');

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 640, height: 360 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error') console.log('[console]', m.text()); });
let failed = 0;
const check = (name, ok, extra = '') => { console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra !== '' ? `  (${extra})` : ''}`); if (!ok) failed++; };
const ev = (f, a) => page.evaluate(f, a);
const step = (s) => ev((n) => { for (let i = 0; i < n; i += 60) window.__ur.step(Math.min(60, n - i)); }, Math.round(s * 60));

await page.goto(url.href);
await page.waitForFunction(() => window.__ur?.ready || window.__bootError, null, { timeout: 240000 });
const boot = await ev(() => window.__bootError ?? null);
if (boot) { console.log(boot); await browser.close(); process.exit(1); }

const using = await ev(() => {
  const g = window.__ur.game, real = { npcs: g.npcs.all.length > 0, wallet: 'items' in g.wallet && typeof g.wallet.toJSON !== 'undefined' };
  const log = window.__log = { orders: [], arrested: [], heat: [], shots: [] };
  g.events.on('player-arrested', (e) => log.arrested.push(e));
  g.events.on('heat-changed', (e) => log.heat.push(e.level));
  g.events.on('crime-witnessed', (e) => log.shots.push(e.kind));
  if (!g.wallet.give || g.wallet.pay(0, '') === false) {
    const w = { grains: 0, items: new Map(), format: (n) => `${n} grains`,
      add(n, why) { this.grains += n; g.events.emit('silver-changed', { grains: this.grains, delta: n, why }); },
      pay(n, why) { if (this.grains < n) return false; this.add(-n, why); return true; },
      has(i, q = 1) { return (this.items.get(i) ?? 0) >= q; },
      give(i, q) { this.items.set(i, (this.items.get(i) ?? 0) + q); g.events.emit('item-changed', { item: i, qty: this.items.get(i), delta: q }); },
      take(i, q) { if (!this.has(i, q)) return false; const n = this.items.get(i) - q; if (n) this.items.set(i, n); else this.items.delete(i); g.events.emit('item-changed', { item: i, qty: n, delta: -q }); return true; } };
    g.wallet = w; real.wallet = false;
  } else real.wallet = true;
  if (!g.content.goods.length) {
    const goods = [{ id: 'good.tin', name: 'Tin', unit: 'mina', price: 720, prop: 'ingot', mark: 'attested' }];
    g.content = { people: [], goods, codex: [], person: () => null, good: (i) => goods.find((x) => x.id === i) ?? null };
  }
  if (!real.npcs) {
    // Men who run straight at him, and see him within 40 m unless __blind.
    const all = []; let id = 1;
    const get = (i) => all.find((n) => n.id === i) ?? null;
    const N = g.npcs = {
      all, get, byPerson: () => null,
      near: (p, r, f) => all.filter((n) => Math.hypot(n.position.x - p.x, n.position.z - p.z) <= r && (!f || f(n))),
      spawn(d) { const n = { id: id++, person: d.person ?? null, name: d.name ?? '', role: d.role, looks: {}, position: { ...d.position }, yaw: 0, state: 'idle', district: null, health: 100, active: true, regard: 0, order: { kind: 'default' } }; all.push(n); return n; },
      despawn(i) { const k = all.findIndex((n) => n.id === i); if (k >= 0) all.splice(k, 1); },
      order(i, o) { const n = get(i); if (n) { n.order = o; n.state = o.kind === 'chase' ? 'chasing' : 'idle'; } },
      orderOf: (i) => get(i)?.order, say() {}, shove() {}, strike() {},
      canSee(i, p) { const n = get(i); return !window.__blind && !!n && Math.hypot(n.position.x - p.x, n.position.z - p.z) < 40; },
      pursuers: () => all.filter((n) => n.state === 'chasing'),
    };
    const step0 = g.stepManually.bind(g);
    g.stepManually = (n) => { for (let i = 0; i < n; i++) { step0(1); if (window.__still) continue; const p = g.player.position; for (const m of all) if (m.order.kind === 'chase') { const dx = p.x - m.position.x, dz = p.z - m.position.z, d = Math.hypot(dx, dz); if (d > 0.7) { m.position.x += dx / d * 0.107; m.position.z += dz / d * 0.107; m.position.y = p.y; } } } };
  }
  const order = g.npcs.order.bind(g.npcs);
  g.npcs.order = (i, o) => { log.orders.push({ id: i, role: g.npcs.get(i)?.role, kind: o.kind }); order(i, o); };
  return real;
});
console.log('using', JSON.stringify(using));

/** Put him in a street with silver, a clean slate and daylight. */
const fresh = (grains) => ev((grains) => {
  const u = window.__ur, g = u.game, L = window.__log;
  g.heat.clear(); g.player.health = 100;
  // Men left over from the last scene are not to spoil this one.
  for (const n of [...g.npcs.all]) if (!n.person && (n.role === 'watch' || n.role === 'soldier')) g.npcs.despawn(n.id);
  L.orders.length = L.arrested.length = L.heat.length = L.shots.length = 0;
  u.time(10);
  const s = g.city.plan.start;
  const near = [...g.city.plan.nodes].sort((a, b) => Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z)).find((n) => g.city.walkable(n.x, n.z));
  const at = near ?? { x: 0, z: 0 };
  u.tp(at.x, g.city.heightAt(at.x, at.z) + 0.1, at.z);
  if (g.wallet.grains > grains) g.wallet.pay(g.wallet.grains - grains, 'test'); else g.wallet.add(grains - g.wallet.grains, 'test');
  u.step(30);
  return { ...g.player.position };
}, grains);
const crime = (e) => ev((e) => { const g = window.__ur.game; g.events.emit('crime-witnessed', { at: { ...g.player.position }, witness: 0, ...e }); }, e);
const look = () => ev(() => { const g = window.__ur.game; return { level: g.heat.level, points: g.heat.points, cooling: g.heat.cooling, seen: g.heat.seen, barred: g.heat.gatesBarred, grains: g.wallet.grains, mode: g.player.mode, p: { ...g.player.position }, record: g.heat.record.length, squad: g.npcs.pursuers().map((n) => n.role) }; });

// ── caught ──
const start = await fresh(10000);
await crime({ kind: 'theft', value: 720, what: 'a mina of tin' });
await step(0.1);
let s = await look();
check('a witnessed theft of 720 grains is 30 points, level 2', s.level === 2 && Math.round(s.points) === 30, s.points);
await step(5);
const orders = await ev(() => window.__log.orders);
check('the watch are set on him', orders.some((o) => o.role === 'watch' && o.kind === 'chase'), `${orders.filter((o) => o.kind === 'chase').length} chase orders`);
s = await look();
check('two or three men come', s.squad.filter((r) => r === 'watch').length >= 2, s.squad.join(','));
let caught = false;
for (let i = 0; i < 60 && !caught; i++) { await step(1); await page.waitForTimeout(40); caught = await ev(() => window.__log.arrested.length > 0); }
check('standing still, he is seized and judged', caught);
await page.waitForTimeout(1200);
s = await look();
check('threefold taken from the purse', s.grains === 10000 - 2160, s.grains);
check('heat is gone and the record clean', s.level === 0 && s.record === 0);
check('he is put out elsewhere, on his feet', Math.hypot(s.p.x - start.x, s.p.z - start.z) > 5 && s.mode === 'foot', `${s.mode} ${s.p.x.toFixed(0)},${s.p.z.toFixed(0)}`);
const said = await ev(() => window.__log.arrested[0]?.judgment);
check('the judgment is read line by line', said?.lines?.length === 1 && said.lines[0].grains === 2160, said?.lines?.[0]?.text);

// ── a poor man works ──
await fresh(0);
const day = await ev(() => { const g = window.__ur.game; for (const [k, q] of [...g.wallet.items]) g.wallet.take(k, q); return g.clock.day; });
await crime({ kind: 'theft', value: 20 }); await crime({ kind: 'theft', value: 20 });
await ev(() => { const g = window.__ur.game; g.events.emit('player-seized', { by: 0 }); });
await page.waitForTimeout(2500); await step(0.2);
const worked = await ev(() => ({ day: window.__ur.game.clock.day, days: window.__log.arrested[0]?.judgment?.days }));
check('what he cannot pay is worked off (120 grains, 20 days)', worked.days === 20 && worked.day === day + 20, JSON.stringify(worked));

// ── away ──
await fresh(500);
await crime({ kind: 'theft', value: 720 });
await step(1);
// Gone from sight: far off, and (with stand-in people) nobody looking.
await ev(() => { const g = window.__ur.game, p = g.player.position; window.__blind = true; window.__still = true;
  const far = g.city.plan.nodes.filter((n) => Math.hypot(n.x - p.x, n.z - p.z) > 250 && g.city.walkable(n.x, n.z))[0];
  const to = far ?? { x: p.x + 200, z: p.z + 3 }; window.__ur.tp(to.x, g.city.heightAt(to.x, to.z) + 0.1, to.z); });
await step(20); s = await look();
check('unseen, heat holds while they search', s.level === 2 && s.cooling > 0 && !s.seen, s.cooling.toFixed(2));
await step(140); s = await look();
check('then it dies away to nothing', s.level === 0 && s.record === 0, `level ${s.level}, ${s.points} points`);
const steps = await ev(() => window.__log.heat);
check('one level at a time', JSON.stringify(steps.slice(-2)) === '[1,0]', steps.join(' '));

// ── bribe ──
await ev(() => { window.__blind = false; window.__still = true; });
await fresh(500);
await crime({ kind: 'theft', value: 720 });
const paid = await ev(() => {
  const u = window.__ur, g = u.game, p = g.player.position;
  const n = g.npcs.spawn({ role: 'watch', position: { x: p.x + 2, y: p.y, z: p.z }, scripted: true });
  g.npcs.order(n.id, { kind: 'chase', target: 'player' }); u.step(1);
  const ok = g.heat.bribe(); return { ok, grains: g.wallet.grains, level: g.heat.level };
});
check('a watchman takes 80 grains at level 2 and sees nothing', paid.ok && paid.grains === 420 && paid.level === 0, JSON.stringify(paid));

// ── worse ──
await fresh(500);
for (let i = 0; i < 3; i++) await crime({ kind: 'assault' });
await crime({ kind: 'assault' }); await step(0.1); s = await look();
check('at 60 points the gates are barred', s.level === 3 && s.barred, s.points);
for (let i = 0; i < 6; i++) await crime({ kind: 'assault' });
await step(3); s = await look();
check('at level 5 the garrison is out', s.level === 5 && (await ev(() => window.__log.orders.some((o) => o.role === 'soldier'))), s.level);

// ── selling ──
await ev(() => { window.__still = true; });
await fresh(0);
const sale = await ev(() => {
  const u = window.__ur, g = u.game, p = g.player.position;
  const n = g.npcs.spawn({ role: 'merchant', position: { x: p.x, y: p.y, z: p.z - 2 }, scripted: true });
  g.npcs.order(n.id, { kind: 'stay' });
  g.wallet.give('good.tin', 2);
  const first = g.trade.sell(n.id, 'good.tin', 1), one = g.wallet.grains;
  const second = g.trade.sell(n.id, 'good.tin', 1), two = g.wallet.grains - one;
  g.wallet.give('good.tin', 1); n.regard = -50;
  const hated = g.trade.sell(n.id, 'good.tin', 1), refuses = g.trade.refuses(n.id);
  return { first, one, second, two, hated, refuses };
});
check('a merchant buys tin, the second mina for less', sale.first && sale.second && sale.one > sale.two && sale.two > 300, JSON.stringify(sale));
check('one who hates him will not deal', !sale.hated && sale.refuses);

// ── knocked down with nobody after him ──
await fresh(900);
await ev(() => { const g = window.__ur.game; window.__night = g.clock.day; g.events.emit('player-down', { cause: 'fists' }); });
await step(2); await page.waitForTimeout(1500); await step(0.2);
const woke = await ev(() => { const g = window.__ur.game, a = g.player.position, b = g.city.plan.start; return { grains: g.wallet.grains, day: g.clock.day - window.__night, hour: g.clock.hour, d: Math.hypot(a.x - b.x, a.z - b.z), mode: g.player.mode }; });
check('he wakes at home at dawn a third poorer', woke.grains === 600 && woke.day === 1 && Math.abs(woke.hour - 5.5) < 0.2 && woke.d < 3 && woke.mode === 'foot', JSON.stringify(woke));

const errors = await ev(() => window.__ur.errors);
check('no errors in the page', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
