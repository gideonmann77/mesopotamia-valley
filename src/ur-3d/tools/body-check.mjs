// Behaviour of the bodies in the browser: one-shot clips return, carries swap, levels follow the
// camera, nothing leaks when people come and go, and what it costs.  node tools/body-check.mjs [--url …]
import { chromium } from 'playwright';
const i = process.argv.indexOf('--url'), url = i > 0 ? process.argv[i + 1] : 'http://localhost:5180/';
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 320, height: 200 } });
await page.routeWebSocket(/.*/, () => {}); page.setDefaultTimeout(300000);
const errs = []; page.on('pageerror', (e) => errs.push(e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(m.text().slice(0, 400)); });
await page.goto(url + '?tool=1&only=render&quality=high');
await page.waitForFunction(() => window.__ur?.ready);
const r = await page.evaluate(async () => {
  const g = __ur.game, { createBodies } = await import('/src/npc/body/index.ts'), t0 = performance.now(), B = await createBodies(g), load = performance.now() - t0;
  const out = [], ok = (n, v, x) => out.push([v ? 'ok  ' : 'FAIL', n, x ?? '']);
  const tick = (n) => { for (let k = 0; k < n; k++) { g.tick++; B.poseTex.clearUpdateRanges(); B.lookTex.clearUpdateRanges(); B.update(1 / 60); } };
  g.camera.position.set(0, 1.6, 305); g.camera.lookAt(0, 1, 300);
  const b = B.create({ sex: 'm', age: 'adult', dress: 'fringed_robe', beard: 'short', carries: 'none' }, 9);
  b.setTransform(0, 0, 300, Math.PI); b.setAnim('walk'); tick(5);
  ok('near body is at level 0', b.level === 0, b.level);
  b.setAnim('punch', { once: true }); tick(3); ok('punch plays', b.anim === 'punch'); b.setAnim('run'); tick(3); ok('a loop asked for meanwhile waits', b.anim === 'punch'); tick(90); ok('then goes to it', b.anim === 'run', b.anim);
  b.setAnim('down'); tick(120); ok('stays down', b.anim === 'down'); const h = b.head({ x: 0, y: 0, z: 0 }); ok('head is low when down', h.y < 0.6, h.y.toFixed(2));
  b.setAnim('getup'); tick(150); ok('gets up to idle', b.anim === 'idle', b.anim); b.head(h); ok('head is up again', h.y > 1.5, h.y.toFixed(2));
  const n0 = b.insts.length; b.setCarry('jar'); tick(2); ok('jar appears', b.insts.length === n0 + 1); b.setCarry('none'); tick(2); ok('jar goes', b.insts.length === n0);
  for (const [z, l] of [[320, 1], [350, 2], [420, 3], [700, -1]]) { g.camera.position.z = z; tick(2); ok(`level at ${z - 300} m`, b.level === l, b.level); }
  g.camera.position.z = 305;
  // steady walk: the planted foot must not slide
  b.setAnim('walk'); let z = 300; const R = B.data.rigs.m.rest, foot = (J) => { const o = b.row * 53 * 12 + J * 12, q = B.pose; return [4, 8].map((r) => q[o + r] * R[J * 3] + q[o + r + 1] * R[J * 3 + 1] + q[o + r + 2] * R[J * 3 + 2] + q[o + r + 3]); };
  let slide = 0, m = 0, low = 1, last = null, side = 0; for (let k = 0; k < 240; k++) { z += 1.3 / 60; b.setTransform(0, 0, z, Math.PI); tick(1); const l = foot(29), r = foot(33), s = l[0] < r[0] ? 1 : 2, f = s === 1 ? l : r, w = z + f[1] * b.spec.scale; if (k > 90) { low = Math.min(low, f[0]); if (last !== null && s === side) { slide += Math.abs(w - last); m++; } } last = w; side = s; }
  ok('planted foot slides under 0.35 m/s', m > 10 && (slide / m) * 60 < 0.35, ((slide / Math.max(1, m)) * 60).toFixed(3) + ' m/s over ' + m);
  ok('feet stay out of the ground', low > -0.03, low.toFixed(3));
  // come and go
  const free = B.freeRows.length; for (let round = 0; round < 3; round++) { const L = []; for (let k = 0; k < 60; k++) { const c = B.create({ sex: k % 2 ? 'f' : 'm', age: 'adult' }, k); c.setTransform((k % 10) - 5, 0, 300 - k / 10, 0); L.push(c); } tick(3); L.forEach((c) => c.dispose()); tick(1); }
  ok('rows come back', B.freeRows.length === free, `${B.freeRows.length}/${free}`); ok('parts come back', B.near.mesh.instanceCount === b.insts.length, B.near.mesh.instanceCount);
  // cost
  const P = []; for (let k = 0; k < 250; k++) { const c = B.create({ sex: k % 2 ? 'f' : 'm', age: ['adult', 'young', 'old', 'child'][k % 4], carries: ['none', 'jar', 'basket', 'none'][k % 4] }, k * 3); c.setAnim('walk'); P.push(c); }
  const go = (t) => P.forEach((c, k) => c.setTransform(((k * 37) % 60) - 30, 0, 298 - ((k * 13) % 110) + t, Math.PI));
  let worst = 0; for (let k = 0; k < 200; k++) { go(k * 0.02); const t1 = performance.now(); tick(1); worst = Math.max(worst, performance.now() - t1); }
  const med = []; for (let k = 0; k < 300; k++) { go(8 + k * 0.02); const t1 = performance.now(); tick(1); med.push(performance.now() - t1); } med.sort((a, b) => a - b); ok('median frame under 2 ms for 250 people', med[150] < 2, med[150].toFixed(2) + ' ms');
  const v = (b) => `${b.mesh._nextVertexStart} verts ${b.mesh._geometryCount} pieces`;
  return { out, medianFrame: med[150].toFixed(2) + ' ms, posed ' + B.stats.posed, load: load.toFixed(0) + ' ms', worst: worst.toFixed(0) + ' ms (all new clothes cut in one frame)', near: v(B.near), far: v(B.far), poses: B.baked.size, levels: B.stats.levels };
});
for (const l of r.out) console.log(...l); delete r.out; console.log(r); if (errs.length) console.log('errors', errs);
await browser.close(); process.exit(errs.length ? 1 : 0);
