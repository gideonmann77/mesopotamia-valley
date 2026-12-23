// What scenery does under the player: climb a palm, cross a plank, fall into hay, onto a shade, onto rubbish.
//   node tools/playtest-scenery.mjs [--url http://localhost:5180/]     exit 0 only if every check passes
import { chromium } from 'playwright';
const i = process.argv.indexOf('--url'), url = new URL(i > 0 ? process.argv[i + 1] : 'http://localhost:5180/');
for (const [k, v] of Object.entries({ tool: 1, quality: 'low', only: 'render,city,houses,scenery,player' })) url.searchParams.set(k, v);
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] }), page = await browser.newPage({ viewport: { width: 320, height: 180 } }), errors = [];
page.on('pageerror', (e) => errors.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.routeWebSocket(/.*/, () => {});
await page.goto(url.href, { timeout: 240000 }); await page.waitForFunction(() => window.__ur?.ready || window.__bootError, null, { timeout: 400000 });
let failed = 0; const check = (name, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  ${JSON.stringify(got)}`); };
await page.evaluate(() => {
  const u = window.__ur, g = u.game, s = g.system('scenery'), keys = ['forward', 'back', 'left', 'right', 'sprint', 'jump', 'crouch', 'use'];
  window.t = { u, g, s, p: () => g.player.position, tp(x, y, z, yaw) { for (const k of keys) u.hold(k, false); s.solids.refresh(x, z); u.tp(x, y, z, yaw, 0); g.player.health = 100; s.solids.refresh(x, z); }, toward: (dx, dz) => (Math.atan2(-dx, -dz) * 180) / Math.PI,
    drop(x, y, z) { t.tp(x, y, z, 0); let n = 0; u.step(20); while (!g.player.grounded && n++ < 300) u.step(1); u.step(20); const p = t.p(); return { from: +y.toFixed(1), y: +p.y.toFixed(1), health: Math.round(g.player.health), under: g.physics.raycast({ x: p.x, y: p.y + 0.5, z: p.z }, { x: 0, y: -1, z: 0 }, 1.2, 1)?.tag?.part ?? null }; } };
});
const palm = await page.evaluate(() => {
  const { u, g, s } = t, out = [];
  for (const q of s.arrangement.solids.filter((q) => q.climb && g.city.surfaceAt(q.x, q.z) !== 'water').filter((_, i) => i % 260 === 9).slice(0, 8)) { const gy = g.city.heightAt(q.x, q.z + 1); t.tp(q.x, g.city.heightAt(q.x, q.z + 1.1) + 0.05, q.z + 1.1, 0); u.step(5); u.hold('forward', true); let top = -99, on = false; for (let i = 0; i < 420; i++) { u.step(1); top = Math.max(top, t.p().y); on ||= g.player.mode === 'ladder'; } out.push({ on, up: +(top - gy).toFixed(1), of: +(q.hy * 2).toFixed(1) }); }
  return out;
});
check('palms can be climbed to the crown', palm.every((p) => p.on && p.up > p.of * 0.7), palm);
const plank = await page.evaluate(() => {
  const { u, g, s } = t, out = [];
  for (const q of s.arrangement.planks) { const d = s.arrangement.puts.find((p) => p.model === 'planks' && p.x === q.at.x && p.z === q.at.z), c = Math.cos(d.rot), n = Math.sin(d.rot), L = q.length / 2 + 1.5, A = { x: d.x + n * L, z: d.z + c * L }, B = { x: d.x - n * L, z: d.z - c * L }; const b = g.city.plan.buildings[q.a]; t.tp(A.x, b.baseY + b.height + 0.1, A.z, t.toward(B.x - A.x, B.z - A.z)); u.step(10); u.hold('forward', true); let low = 99, ok = false; for (let i = 0; i < 200 && !ok; i++) { u.step(1); const p = t.p(); low = Math.min(low, p.y - (q.y - 0.95)); ok = Math.hypot(p.x - B.x, p.z - B.z) < 0.5; } out.push({ ok, low: +low.toFixed(2), at: [Math.round(d.x), Math.round(d.z)] }); }
  return { good: out.filter((o) => o.ok && o.low > -0.9).length, of: out.length, bad: out.filter((o) => !o.ok || o.low <= -0.9).slice(0, 8) };
});
check('planks carry him from roof to roof at a walk', plank.good >= plank.of * 0.95, plank);
for (const [name, model, parts] of [['hay', 'haystack', ['hay']], ['a rubbish heap', 'midden', ['dung_heap']], ['a shade', 'mat_shade', ['awning']], ['a reed stack', 'reed_stack', ['reed_bundle']]]) {
  const r = await page.evaluate((m) => { const l = t.s.arrangement.puts.filter((p) => p.model === m); return [1, Math.floor(l.length / 2), l.length - 2].map((i) => t.drop(l[i].x, l[i].y + 11, l[i].z)); }, model);
  check(`${name} breaks a fall of 11 m`, r.every((q) => q.health > 95 && parts.includes(q.under)), r);
}
const hide = await page.evaluate(() => ({ marsh: t.g.city.coverAt(-620, 800), street: t.g.city.coverAt(430, 345) })); check('reeds give cover', hide.marsh > 0.4 && hide.street === 0, hide);
check('no errors on the page', !errors.length, errors.slice(0, 3)); await browser.close(); process.exit(failed ? 1 : 0);
