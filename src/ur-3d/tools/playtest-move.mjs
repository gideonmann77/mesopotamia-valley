// Movement playtest (docs/v2/play.md §2): drives the real game in headless Chromium.
//   node tools/playtest-move.mjs [--url http://localhost:5180/] [--city] [--shots] [--skip a,b]
// Without --city it runs the parkour course (?course=1) with the blockout city; with --city it
// free-runs the real city. Exit code 0 only if every check passes.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const real = args.includes('--city'), shots = args.includes('--shots');
const url = new URL(opt('url', 'http://localhost:5180/'));
url.searchParams.set('tool', '1'); url.searchParams.set('quality', 'low');
if (real) { if (opt('skip')) url.searchParams.set('skip', opt('skip')); else url.searchParams.set('only', 'city,player'); }
else { url.searchParams.set('course', '1'); url.searchParams.set('only', 'player'); }

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 960, height: 540 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
// Other hands edit the tree while this runs: no hot reload in the middle of a test.
await page.addInitScript(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await page.goto(url.href);
await page.waitForFunction(() => (window.__ur && window.__ur.ready) || window.__bootError, null, { timeout: 180000 });

await page.evaluate(() => {
  const u = window.__ur, P = () => u.game.player, O = { x: 0, y: 150, z: 0 };
  const KEYS = ['forward', 'back', 'left', 'right', 'sprint', 'jump', 'crouch', 'use'];
  const t = (window.t = {
    letGo() { for (const k of KEYS) u.hold(k, false); },
    hold(...k) { for (const a of k) u.hold(a, true); },
    drop(...k) { for (const a of k) u.hold(a, false); },
    at(x, y, z, yaw = 0) { t.letGo(); u.tp(O.x + x, O.y + y, O.z + z, yaw, 0); P().health = 100; u.step(5); },
    p() { const p = P().position; return { x: p.x - O.x, y: p.y - O.y, z: p.z - O.z }; },
    until(f, n = 300) { for (let i = 0; i < n; i++) { if (f()) return true; u.step(1); } return f(); },
    run(n, f) { for (let i = 0; i < n; i++) { u.step(1); f(); } },
    foot() { return P().mode === 'foot' && P().grounded; },
    inside() { const p = P().position; return u.game.physics.capsuleBlocked({ x: p.x, y: p.y + 0.06, z: p.z }, 0.25, 0.85); },
    v() { return Math.hypot(P().velocity.x, P().velocity.z); },
  });
});

let failed = 0;
const check = (name, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (${typeof got === 'object' ? JSON.stringify(got) : got})`); };
const near = (v, w, e) => Math.abs(v - w) <= e;
const ev = (f, a) => page.evaluate(f, a);
const shot = async (name) => {
  if (!shots) return;
  mkdirSync('shots/player', { recursive: true });
  await ev(() => window.__ur.render());
  await page.screenshot({ path: `shots/player/${name}.png` });
};

if (!real) {
  const speed = (keys) => ev((k) => { t.at(-50, 0, 40); t.hold(...k); __ur.step(40); const z = t.p().z; __ur.step(60); return z - t.p().z; }, keys);
  let v = await speed(['forward']); check('walk speed 4.2 m/s', near(v, 4.2, 0.1), v.toFixed(2));
  v = await speed(['forward', 'sprint']); check('sprint speed 7.4 m/s', near(v, 7.4, 0.1), v.toFixed(2));
  v = await speed(['forward', 'crouch']); check('crouch speed 2.0 m/s', near(v, 2, 0.1), v.toFixed(2));
  v = await ev(() => { t.at(-50, 0, 40); const y = t.p().y; let m = 0; __ur.press('jump'); t.run(60, () => { m = Math.max(m, t.p().y - y); }); return m; });
  check('jump rises 1.15 m', near(v, 1.15, 0.05), v.toFixed(3));
  v = await ev(() => { t.at(-40, 3, 9); t.hold('forward', 'sprint'); t.until(() => t.p().z < 0.2); __ur.press('jump'); __ur.step(60); return t.p().y; });
  check('sprint jump clears a 4.2 m gap', v > 2.9, v.toFixed(2));
  v = await ev(() => { t.at(-30, 0, 0.6); t.hold('forward'); __ur.press('jump'); t.drop('forward'); t.until(t.foot, 90); return t.p().y; });
  check('standing mantle onto 2.5 m', near(v, 2.5, 0.1), v.toFixed(2));
  v = await ev(() => { t.at(-18, 0, 8); t.hold('forward', 'sprint'); t.until(() => t.p().z < 2); __ur.press('jump'); let n = 0; while (!(t.p().y > 3.3 && t.foot()) && n < 200) { __ur.step(1); n++; } return { y: +t.p().y.toFixed(2), s: +(n / 60).toFixed(2), inside: t.inside() }; });
  check('from the street to a 3.4 m roof over its parapet, one jump', near(v.y, 3.4, 0.1) && !v.inside && v.s < 2, v);
  await shot('course-roof');
  v = await ev(() => { t.at(0, 0, 3); t.hold('forward', 'sprint'); t.until(() => t.p().z < 1.2); __ur.press('jump'); t.until(() => t.p().y > 4.1 && t.foot(), 240); return t.p().y; });
  check('wall climb to 4.2 m', near(v, 4.2, 0.1), v.toFixed(2));
  v = await ev(() => { t.at(14, 0, 3); t.hold('forward', 'sprint'); let m = 0; for (let i = 0; i < 8; i++) { __ur.press('jump'); t.run(60, () => { m = Math.max(m, t.p().y); }); } return m; });
  check('6.5 m is out of reach without the ladder', v < 4.5, v.toFixed(2));
  v = await ev(() => { t.at(12, 0, 2); t.hold('forward'); const on = t.until(() => __ur.game.player.mode === 'ladder', 90); t.until(() => t.p().y > 6.4 && t.foot(), 400); return { on, y: +t.p().y.toFixed(2) }; });
  check('the ladder leads to the 6.5 m roof', v.on && near(v.y, 6.5, 0.15), v);
  v = await ev(() => { t.at(12, 6.5, -3, 180); t.hold('forward'); const on = t.until(() => __ur.game.player.mode === 'ladder', 240); __ur.step(40); t.drop('forward'); t.hold('back'); t.until(() => t.p().y < 0.1 && t.foot(), 400); return { on, y: +t.p().y.toFixed(2), health: __ur.game.player.health }; });
  check('and down it again from the roof', v.on && v.y < 0.1 && v.health === 100, v);
  v = await ev(() => { t.at(22, 0, 6); t.hold('forward', 'sprint'); let slow = 99, kind = ''; t.until(() => t.p().z < 4); t.until(() => { slow = Math.min(slow, t.v()); if (__ur.game.player.motion.kind !== 'none') kind = __ur.game.player.motion.kind; return t.p().z < -1.6; }); return { slow: +slow.toFixed(2), kind }; });
  check('vaults a 1 m wall at speed', v.kind === 'vault' && v.slow > 7, v);
  v = await ev(() => { t.at(29, 0, 8); t.hold('forward', 'sprint'); t.until(() => t.p().z < 2.5); __ur.press('crouch', 3); const m = __ur.game.player.mode; __ur.step(70); return { m, z: +t.p().z.toFixed(2), up: !__ur.game.player.crouching }; });
  check('slides under a beam at 1.1 m', v.m === 'sliding' && v.z < -1.5 && v.up, v);
  v = await ev(() => { t.at(35, 0, 1.5); t.hold('forward', 'crouch'); t.until(() => t.p().z < -2); t.drop('crouch', 'forward'); __ur.step(30); return { crouching: __ur.game.player.crouching, inside: t.inside() }; });
  check('cannot stand under a low ceiling', v.crouching && !v.inside, v);
  const fall = (z, y, roll, yaw = 90) => ev(([z, y, roll, yaw]) => { t.at(-58.5, y, z, yaw); t.hold('forward'); t.until(() => !__ur.game.player.grounded); __ur.step(5); if (roll) t.hold('crouch'); t.until(() => __ur.game.player.grounded); const h = __ur.game.player.health; __ur.game.player.health = 100; __ur.game.player.setMode('foot'); return h; }, [z, y, roll, yaw]);
  const f = [await fall(-28.5, 3), await fall(-34.5, 6), await fall(-34.5, 6, true), await fall(-34.5, 6, false, -90), await fall(-40.5, 13)];
  check('falls: 3 m, 6 m, 6 m rolled, 6 m on hay, 13 m', f[0] === 100 && f[1] < 80 && f[1] > 65 && f[2] > 84 && f[2] < 92 && f[3] === 100 && f[4] === 0, f);
  v = await ev(() => { t.at(57, -1, -10, -90); __ur.step(30); const m = __ur.game.player.mode; t.hold('forward'); t.until(() => t.p().x > 59.4); __ur.press('jump'); t.until(() => t.foot() && t.p().y > 1.1, 120); return { m, y: +t.p().y.toFixed(2) }; });
  check('swims, and climbs out onto the quay', v.m === 'swimming' && near(v.y, 1.2, 0.1), v);
  v = await ev(() => { t.at(-18, 3.4, -2); t.hold('forward', 'sprint'); let low = 9; for (const z of [-6.9, -17.4]) { t.until(() => { low = Math.min(low, t.p().y); return t.p().z < z; }); __ur.press('jump'); } t.until(() => { low = Math.min(low, t.p().y); return t.p().z < -25; }); return { low: +low.toFixed(2), z: +t.p().z.toFixed(1) }; });
  check('runs three roofs and leaps two lanes', v.low > 3.3 && v.z < -24.9, v);
  if (shots) {
    await ev(() => { t.at(-18, 0, 9); __ur.game.player.pitch = 0.1; t.hold('forward', 'sprint'); __ur.step(20); }); await shot('course-run');
    await ev(() => { t.at(-18, 0, 0.5); t.hold('forward'); __ur.press('jump'); __ur.step(26); }); await shot('course-climb');
    await ev(() => { t.at(-50, 0, 20, -60); __ur.press('strike', 1); __ur.step(5); }); await shot('course-punch');
    await ev(() => { t.at(-18, 0, 12); __ur.press('camera'); for (let i = 0; i < 60; i++) __ur.step(1); }); await shot('course-third');
    await ev(() => __ur.press('camera'));
  }
}

// Free running by a madman: never inside geometry, never through the ground, never stuck.
const spots = real
  ? await ev(() => { const c = __ur.game.city, s = c.plan.start; const n = c.plan.nodes; const out = [[s.x, s.y, s.z]]; for (let i = 0; i < 11; i++) { const q = n[Math.floor((i + 0.5) * n.length / 11)]; if (q) out.push([q.x, q.y, q.z]); } return out; })
  : [[-18, 0, 4], [12, 0, 3], [22, 0, 3], [-3, 0, 4], [52, 0, 3], [0, 0, -15]].map(([x, y, z]) => [x, 150 + y, z]);
for (const [i, [x, y, z]] of spots.entries()) {
  const r = await ev(([x, y, z, seed, real]) => {
    let s = seed; const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
    const u = __ur, P = u.game.player; t.letGo(); u.tp(x, y, z, seed % 360, 0); u.step(10);
    let inside = 0, under = 0, dist = 0, roofs = 0, still = 0, worst = 0, bad = 0; const where = [];
    for (let k = 0; k < 90; k++) {
      t.letGo(); t.hold('forward'); if (rnd() < 0.7) t.hold('sprint'); if (rnd() < 0.1) t.hold('crouch');
      u.game.input.addVirtualLook((rnd() - 0.5) * 2, 0); if (rnd() < 0.6) u.press('jump');
      if (!real && Math.max(Math.abs(P.position.x), Math.abs(P.position.z)) > 58) u.tp(x, y, z, seed % 360, 0); // the slab's edge
      const a = { ...P.position }; const n = 8 + Math.floor(rnd() * 40); u.step(n); const b = P.position;
      const d = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z); dist += d;
      still = d < 0.05 ? still + 1 : 0; worst = Math.max(worst, still);
      bad = t.foot() && t.inside() ? bad + 1 : 0; if (bad > 1) { inside++; where.push([b.x, b.y, b.z].map((q) => +q.toFixed(2))); }
      if (b.y < u.game.city.heightAt(b.x, b.z) - 1.5) { under++; where.push([b.x, b.y, b.z].map((q) => +q.toFixed(2))); }
      if (b.y > u.game.city.heightAt(b.x, b.z) + 2) roofs++;
      P.health = 100; if (P.mode === 'down') P.setMode('foot');
    }
    return { inside, under, worst, dist: Math.round(dist), roofs, where: where.slice(0, 3) };
  }, [x, y, z, 7 + i * 31, real]);
  check(`free run ${i + 1} at ${x.toFixed(0)},${z.toFixed(0)}`, !r.inside && !r.under && r.worst < 10 && r.dist > 60, r);
}
if (real) {
  // Every water: he floats in the deep, and swimming for the nearest bank he gets out.
  const waters = await ev(() => __ur.game.city.plan.water.map((w) => w.id));
  for (const id of waters) {
    const r = await ev((id) => {
      const u = __ur, c = u.game.city, P = u.game.player, w = c.plan.water.find((q) => q.id === id), D = Math.PI / 180;
      const xs = w.outline.map((q) => q.x), zs = w.outline.map((q) => q.z);
      const x0 = Math.min(...xs), x1 = Math.max(...xs), z0 = Math.min(...zs), z1 = Math.max(...zs);
      let spot = null, E = c.plan.extent - 20;
      for (let i = 1; i < 60 && !spot; i++) for (let j = 1; j < 60 && !spot; j++) {
        const x = x0 + ((x1 - x0) * ((i * 23) % 60)) / 60, z = z0 + ((z1 - z0) * ((j * 17) % 60)) / 60;
        if (Math.abs(x) < E && Math.abs(z) < E && c.waterAt(x, z)?.id === id && w.level - c.heightAt(x, z) > 1.6) spot = [x, z];
      }
      if (!spot) return { shallow: true };
      const [x, z] = spot; t.letGo(); u.tp(x, w.level - 1, z, 0, 0); u.step(60);
      const mode = P.mode, eye = +(P.eye.y - w.level).toFixed(2);
      let best = 1e9, yaw = 0;
      for (let a = 0; a < 360; a += 10) for (let d = 2; d < 160; d += 2) {
        if (d < best && c.walkable(P.position.x - Math.sin(a * D) * d, P.position.z - Math.cos(a * D) * d)) { best = d; yaw = a; }
      }
      if (best > 1e8) return { mode, eye, bank: null };
      P.yaw = yaw * D; t.hold('forward');
      let n = 0; const out = () => P.grounded && P.mode === 'foot' && (!c.waterAt(P.position.x, P.position.z) || P.position.y > w.level - 0.3);
      while (!out() && n < best * 60 + 600) { if (n % 90 === 0) u.press('jump'); u.step(1); n++; }
      return { mode, eye, bank: best, seconds: +(n / 60).toFixed(1), out: out(), at: [P.position.x, P.position.y, P.position.z].map((q) => +q.toFixed(1)) };
    }, id);
    check(`water ${id}`, r.shallow || (r.mode === 'swimming' && r.eye > 0.1 && (r.bank === null || r.out)), r);
  }
}
const cost = await ev(() => __ur.state().cost);
console.log('fixed-step cost, ms:', Object.fromEntries(Object.entries(cost).map(([k, c]) => [k, +c.toFixed(3)])));
check('no errors on the page', errors.length === 0, errors.slice(0, 5));
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
