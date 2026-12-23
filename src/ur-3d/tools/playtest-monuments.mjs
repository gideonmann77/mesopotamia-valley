// Walks the monuments in the real game: node tools/playtest-monuments.mjs [--url http://localhost:5180/]
// The same walks run headless in tests/monuments.test.ts; here the houses, scenery and props are in the way too.
import { chromium } from 'playwright';
const i = process.argv.indexOf('--url'), url = new URL(i >= 0 ? process.argv[i + 1] : 'http://localhost:5180/');
url.searchParams.set('tool', '1'); url.searchParams.set('quality', 'low'); url.searchParams.set('skip', 'npc,animals,boats,audio,ui');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 320, height: 180 } }); page.setDefaultTimeout(600000);
page.on('console', (m) => { if (/\[monuments\]/.test(m.text())) console.log(m.text()); });
await page.addInitScript(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await page.goto(url.href); await page.waitForFunction(() => window.__ur?.ready || window.__bootError, null, { timeout: 300000 });
const { M, W } = await page.evaluate(async () => {
  const wall = await import('/src/monuments/wall.ts'), water = await import('/src/monuments/water.ts'), zig = await import('/src/monuments/ziggurat.ts');
  const u = window.__ur, c = u.game.city, P = u.game.player, F = (f, x, z) => ({ x: f.x + x * Math.cos(f.rot) + z * Math.sin(f.rot), z: f.z - x * Math.sin(f.rot) + z * Math.cos(f.rot) });
  window.go = (start, pts) => {
    u.tp(start.x, start.y ?? c.heightAt(start.x, start.z) + 0.3, start.z, 0, 0); u.step(10); let n = 0, reached = 0, low = 99;
    u.hold('forward', true); u.hold('sprint', true);
    for (const p of pts) { let best = 1e9, still = 0, ok = false; while (still < 90) { const q = P.position, d = Math.hypot(p.x - q.x, p.z - q.z); low = Math.min(low, q.y); if (d < 1.2) { ok = true; break; } if (d < best - 0.05) { best = d; still = 0; } else still++; P.yaw = Math.atan2(-(p.x - q.x), -(p.z - q.z)); u.step(1); P.health = 100; n++; } if (!ok) break; reached++; }
    u.hold('forward', false); u.hold('sprint', false); const q = P.position;
    return { ok: reached === pts.length, reached: `${reached}/${pts.length}`, seconds: +(n / 60).toFixed(1), low: +low.toFixed(1), at: [q.x, q.y, q.z].map((v) => +v.toFixed(1)) };
  };
  const plan = c.plan, z = plan.buildings.find((b) => b.kind === 'ziggurat'), gate = plan.wall.gates.find((g) => g.id === 'great_gate'), runs = wall.layRuns(c.wallRuns, plan.wall.breaches), out = {};
  const route = zig.ZIG_ROUTE.map(([x, , q]) => F(z, x, q)); out['ziggurat to the top'] = [{ ...route[0], y: 10.2 }, route.slice(1)];
  const b = [...c.bridges].sort((p, q) => Math.hypot(p.a.x - gate.x, p.a.z - gate.z) - Math.hypot(q.a.x - gate.x, q.a.z - gate.z))[0], flip = Math.hypot(b.a.x - gate.x, b.a.z - gate.z) > Math.hypot(b.b.x - gate.x, b.b.z - gate.z), [p, q] = flip ? [b.b, b.a] : [b.a, b.b];
  out['great gate and bridge to the quay'] = [F(gate, 0, 15), [F(gate, 0, 0), F(gate, 0, -10), p, q]];
  const r = runs.find((k) => k.L > 120 && k.stairs.length && k.tops.length < 9), f = r.stairs[0], S = wall.WALL, end = f.x + f.dir * (S.stair.run + 0.8), side = S.half + S.stair.width / 2;
  out['wall stair'] = [{ ...F(r.frame, f.x - f.dir * 1.2, side), y: 8.5 }, [F(r.frame, end, side), F(r.frame, end, 0.2)]];
  let k = runs.findIndex((q) => q.torn[0]), far = 0; const pts = [], s0 = F(runs[k].frame, 14, 0.3); for (; far < 200; k++) { far += runs[k].L; pts.push(F(runs[k].frame, runs[k].L - (runs[k].torn[1] ? 14 : 0.5), 0.3)); if (runs[k].torn[1]) break; }
  out['200 m of wall-walk'] = [{ ...s0, y: 13.2 }, pts];
  plan.wall.breaches.forEach((h, j) => { const near = [...c.wallRuns].sort((a, d) => Math.min(Math.hypot(a.a.x - h.x, a.a.z - h.z), Math.hypot(a.b.x - h.x, a.b.z - h.z)) - Math.min(Math.hypot(d.a.x - h.x, d.a.z - h.z), Math.hypot(d.b.x - h.x, d.b.z - h.z)))[0].out; out[`breach ${j + 1}`] = [{ x: h.x + near.x * 14, z: h.z + near.z * 14 }, [h, { x: h.x - near.x * 13, z: h.z - near.z * 13 }]]; });
  const leg = water.quayLegs(c.quays.find((n) => n.id === 'north_harbour_west'), (x, y) => c.heightAt(x, y))[0], sx = leg.steps[1], a = F(leg.frame, sx + 3.4, -0.85); out['out of the harbour'] = [{ ...a, y: Math.max(-2, c.heightAt(a.x, a.z) + 0.1) }, [F(leg.frame, sx - 2.4, -0.85), F(leg.frame, sx - 2.6, 1)]];
  window.walks = out; window.gateF = [F(gate, 0, 12), F(gate, 0, -10)]; return { M: Object.keys(out), W: 0 };
});
let failed = 0; const say = (n, ok, v) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${n}  ${JSON.stringify(v)}`); };
for (const n of M) { const r = await page.evaluate((n) => go(...walks[n]), n); say(n, r.ok, r); }
const bar = await page.evaluate(() => {
  const u = __ur, h = u.game.heat, had = Object.getOwnPropertyDescriptor(h, 'gatesBarred'); u.tp(gateF[0].x, 3, gateF[0].z, 0, 0);
  Object.defineProperty(h, 'gatesBarred', { value: true, configurable: true }); u.step(90); const shut = go(gateF[0], [gateF[1]]);
  if (had) Object.defineProperty(h, 'gatesBarred', had); else delete h.gatesBarred; u.tp(gateF[0].x, 3, gateF[0].z, 0, 0); u.step(90); return { shut, open: go(gateF[0], [gateF[1]]) };
});
say('barred gate stops him, and opens again', !bar.shut.ok && bar.open.ok, bar);
await browser.close(); process.exit(failed ? 1 : 0);
