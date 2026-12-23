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

await page.routeWebSocket(/.*/, () => {}); // no reloads half way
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
check('the watch are set on him', orders.some((o) => o.role === 'watch' && ['chase', 'goto'].includes(o.kind)), orders.map((o) => o.kind).join(' '));
const came = new Set(orders.filter((o) => o.role === 'watch').map((o) => o.id)).size;
check('two or three men come', came >= 2, came);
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

// ── running when called on ──
await ev(() => { window.__still = false; });
await fresh(500);
const sees = await ev(() => {
  const u = window.__ur, g = u.game, s = g.city.plan.start;
  // The longest straight run on open ground within 300 m, the man behind him, both looking along it.
  let d = { free: 0 };
  for (let gx = -300; gx <= 300 && d.free < 45; gx += 12) for (let gz = -300; gz <= 300 && d.free < 45; gz += 12) for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2, x = s.x + gx, z = s.z + gz; let free = -6;
    while (free < 45 && g.city.walkable(x - Math.sin(a) * free, z - Math.cos(a) * free) && !g.city.waterAt(x - Math.sin(a) * free, z - Math.cos(a) * free)) free++;
    if (free > d.free) d = { free, a, x, z };
  }
  u.tp(d.x, g.city.heightAt(d.x, d.z) + 0.1, d.z, d.a * 180 / Math.PI, 0); u.step(20);
  const p = g.player.position;
  const x = p.x + Math.sin(d.a) * 4, z = p.z + Math.cos(d.a) * 4;
  const n = g.npcs.spawn({ role: 'watch', position: { x, y: g.city.heightAt(x, z), z }, yaw: d.a, scripted: true });
  g.events.emit('crime-witnessed', { kind: 'theft', value: 720, at: { ...p }, witness: n.id });
  g.npcs.order(n.id, { kind: 'chase', target: 'player' });
  g.npcs.say(n.id, 'Iziz!');
  u.hold('forward', true); u.hold('sprint', true); u.step(200); u.hold('forward', false); u.hold('sprint', false);
  return { free: d.free, crimes: window.__log.shots.filter((k) => k === 'evading').length, points: g.heat.points };
});
if (sees.free < 25) console.log('SKIP  running: no straight ground here', sees.free);
else check('running from a man who calls adds 8, once', sees.crimes === 1 && Math.round(sees.points) === 38, JSON.stringify(sees));

// ── worse ──
await fresh(500);
for (let i = 0; i < 3; i++) await crime({ kind: 'assault' });
await crime({ kind: 'assault' }); await step(0.1); s = await look();
check('at 60 points the gates are barred', s.level === 3 && s.barred, s.points);
for (let i = 0; i < 6; i++) await crime({ kind: 'assault' });
await step(3); s = await look();
check('at level 5 the garrison is out', s.level === 5 && (await ev(() => window.__log.orders.some((o) => o.role === 'soldier'))), s.level);

// ── a soldier's blow ends it ──
await ev(() => { const g = window.__ur.game, p = g.player.position; const n = g.npcs.spawn({ role: 'soldier', position: { x: p.x + 3, y: p.y, z: p.z }, scripted: true }); g.npcs.order(n.id, { kind: 'chase', target: 'player' }); g.npcs.pursuers(); g.player.damage(500, 'a spear-butt'); });
await step(2); await page.waitForTimeout(1800); await step(0.2);
const felled = await ev(() => ({ n: window.__log.arrested.length, health: window.__ur.game.player.health, mode: window.__ur.game.player.mode, level: window.__ur.game.heat.level }));
check('knocked down by the garrison he is judged, not robbed', felled.n === 1 && felled.health >= 30 && felled.mode === 'foot' && felled.level === 0, JSON.stringify(felled));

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

// ── a real theft from a seller who is looking ──
await fresh(1000);
const stole = await ev(() => {
  const u = window.__ur, g = u.game, p = g.player.position;
  if (!g.props.pickUp) return null;
  const n = g.npcs.spawn({ role: 'vendor', position: { x: p.x, y: p.y, z: p.z - 1.5 }, yaw: Math.PI, scripted: true });
  g.npcs.order(n.id, { kind: 'stay', face: Math.PI });
  const it = g.props.spawn({ kind: 'ingot', good: 'good.copper', owner: n.id, position: { x: p.x + 0.5, y: p.y + 0.1, z: p.z - 0.5 } });
  u.step(30); g.props.pickUp(it.id); u.step(60);
  const during = { prompt: g.interact.current?.prompt() ?? null, crimes: g.heat.record.length };
  for (let i = 0; i < 8; i++) u.step(60);
  return { during, have: g.wallet.items.get('good.copper') ?? 0, stolen: g.trade.stolenQty('good.copper'), crimes: g.heat.record.length, level: g.heat.level };
});
if (!stole) console.log('SKIP  theft: no props module');
else check('unpaid after the grace it is theft, seen, and the goods are marked stolen', stole.during.crimes === 0 && stole.have > 0 && stole.stolen === stole.have && stole.crimes === 1 && stole.level === 1, JSON.stringify(stole));

// ── knocked down with nobody after him ──
await fresh(900);
await ev(() => { const g = window.__ur.game; window.__night = g.clock.day; g.events.emit('player-down', { cause: 'fists' }); });
await step(2); await page.waitForTimeout(1500); await step(0.2);
const woke = await ev(() => { const g = window.__ur.game, a = g.player.position, b = g.city.plan.start; return { grains: g.wallet.grains, day: g.clock.day - window.__night, hour: g.clock.hour, d: Math.hypot(a.x - b.x, a.z - b.z), mode: g.player.mode }; });
check('he wakes at home at dawn a third poorer', woke.grains === 600 && woke.day === 1 && Math.abs(woke.hour - 5.5) < 0.2 && woke.d < 3 && woke.mode === 'foot', JSON.stringify(woke));

// ── home ──
await fresh(100);
const has = await ev(() => {
  const g = window.__ur.game, items = g.interact.items;
  g.wallet.give('good.tin', 3);
  const u = window.__ur, s = g.city.plan.start;
  u.tp(s.x, s.y, s.z); u.step(130);
  const chest = items?.get('home:chest');
  let stored = null, bed = null;
  if (chest) {
    // Through the E key: look at it, press, press again.
    // It stands by the bed, which need not be in the room he starts in: go up to it where there is floor.
    const c = chest.position, floor = c.y - 0.6; let at = s;
    for (let k = 0; k < 16; k++) {
      const x = c.x + Math.cos(k * 0.3927) * 1.1, z = c.z + Math.sin(k * 0.3927) * 1.1;
      if (g.physics.capsuleBlocked({ x, y: floor + 0.06, z }, 0.32, 1.7, 1) || !g.physics.raycast({ x, y: floor + 0.5, z }, { x: 0, y: -1, z: 0 }, 0.8, 1)) continue;
      at = { x, y: floor + 0.02, z }; break;
    }
    const yaw = Math.atan2(-(c.x - at.x), -(c.z - at.z)) * 180 / Math.PI;
    u.tp(at.x, at.y, at.z, yaw, -40); u.step(10);
    const prompt = g.interact.current?.prompt();
    u.press('use'); const away = g.wallet.items.size; u.step(10); u.press('use');
    stored = { prompt, away, back: g.wallet.items.get('good.tin'), from: Math.hypot(c.x - s.x, c.z - s.z), stood: at !== s };
    u.tp(s.x, s.y, s.z, yaw + 180, -40); u.step(10); bed = g.interact.current?.prompt();
  }
  g.player.health = 40; window.__night = g.clock.day;
  items?.get('home:sleep:0')?.onUse();
  return { stored, bed, sleep: !!items?.get('home:sleep:0') };
});
await page.waitForTimeout(2200); await step(0.2);
const slept = await ev(() => { const g = window.__ur.game; return { day: g.clock.day - window.__night, hour: g.clock.hour, health: g.player.health, mode: g.player.mode, saved: g.save.hasSave() }; });
if (has.stored) check('the chest keeps his goods and gives them back', has.stored.away === 0 && has.stored.back >= 3, JSON.stringify(has.stored));
else console.log('SKIP  chest: no floor beside the bed in this city');
if (has.stored) check('looking away from the chest, the bed is offered', has.bed === 'Sleep until dawn', has.bed);
check('sleep passes to dawn, heals and saves', slept.day === 1 && Math.abs(slept.hour - 5.5) < 0.1 && slept.health === 100 && slept.mode === 'foot' && slept.saved, JSON.stringify(slept));

// ── a save keeps the trouble he is in ──
await fresh(100); await crime({ kind: 'assault' });
const kept = await ev(() => { const g = window.__ur.game; g.save.saveNow(); g.heat.clear(); g.save.loadNow(); return { points: g.heat.points, record: g.heat.record.length }; });
check('heat survives a save', kept.points === 15 && kept.record === 1, JSON.stringify(kept));

const errors = await ev(() => window.__ur.errors);
check('no errors in the page', errors.length === 0, errors.slice(0, 3).join(' | '));
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
