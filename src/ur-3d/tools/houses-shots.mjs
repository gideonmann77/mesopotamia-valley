// Pictures of the houses (src/houses). node tools/houses-shots.mjs [--only name,name] [--hour H] [--skip mods] [--quality high]
// Views are found in the plan: a lane, a door, a court, a room, roofs, a ruin, a chapel front.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const url = new URL(opt('url', 'http://localhost:5180/'));
url.searchParams.set('tool', '1'); url.searchParams.set('quality', opt('quality', 'high'));
if (args.includes('--all')) { /* every module */ } else url.searchParams.set('only', opt('mods', 'render,city,houses,player'));
mkdirSync('shots/houses', { recursive: true });
const started = Date.now();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 675 } });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
page.on('console', (m) => { if (m.type() === 'error' || /^\[(houses|init|city)/.test(m.text())) console.log(m.text()); });
await page.addInitScript(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await page.goto(url.href);
await page.waitForFunction(() => (window.__ur && window.__ur.ready) || window.__bootError, null, { timeout: 240000 });
const boot = await page.evaluate(() => window.__bootError); if (boot) { console.log(boot); process.exit(1); }
const views = await page.evaluate(() => {
  const c = __ur.game.city, p = c.plan, D = 180 / Math.PI, out = {}, B = p.buildings, home = B[p.home];
  const yaw = (fx, fz, tx, tz) => Math.atan2(-(tx - fx), -(tz - fz)) * D;
  const L = (b, ox, oz) => ({ x: b.x + ox * Math.cos(b.rot) + oz * Math.sin(b.rot), z: b.z - ox * Math.sin(b.rot) + oz * Math.cos(b.rot) });
  const near = (f) => B.filter(f).sort((a, b) => Math.hypot(a.x - 430, a.z - 340) - Math.hypot(b.x - 430, b.z - 340))[0];
  const front = (b, d, side = 0, up = 0, pitch = 0) => { const q = b.doors[0], n = { x: Math.cos(q.facing), z: -Math.sin(q.facing) }, x = q.x + n.x * d - n.z * side, z = q.z + n.z * d + n.x * side; return [x, c.heightAt(x, z) + up, z, yaw(x, z, q.x, q.z), pitch]; };
  const e = p.edges.filter((q) => q.kind === 'lane' && q.width < 3).map((q) => { const a = p.nodes[q.a], b = p.nodes[q.b]; return { a, b, L: Math.hypot(a.x - b.x, a.z - b.z), d: Math.hypot((a.x + b.x) / 2 - 420, (a.z + b.z) / 2 - 340) }; }).filter((q) => q.L > 12).sort((a, b) => a.d - b.d);
  e.slice(0, 3).forEach((q, i) => { out['lane' + (i + 1)] = [q.a.x * 0.9 + q.b.x * 0.1, q.a.y, q.a.z * 0.9 + q.b.z * 0.1, yaw(q.a.x, q.a.z, q.b.x, q.b.z), 4]; });
  out.start = [p.start.x, p.start.y, p.start.z, p.start.yaw * D, -4]; out.roofs = [p.start.x, p.start.y + 7, p.start.z, p.start.yaw * D + 130, -18];
  out.block = [home.x - 30, home.baseY + 26, home.z + 40, yaw(-30, 40, 0, 0), -32];
  out.door = front(home, 2.2, 0.8, 0, -8); const s = near((b) => b.stepsDown >= 3 && b.doors[0].open); out.stepdown = front(s, 1.9, 0.3, 0, -18);
  const lob = front(home, -1.6); out.lobby = [lob[0], home.baseY + 0.05, lob[2], lob[3], -5];
  const k = home.court, q0 = L(home, k.ox - k.hx + 0.5, k.oz - k.hz + 0.6), q1 = L(home, k.ox + k.hx, k.oz + k.hz); out.court = [q0.x, home.baseY + 0.1, q0.z, yaw(q0.x, q0.z, q1.x, q1.z), 6];
  const back = L(home, 0, home.hz - 2.4), cc = L(home, k.ox, k.oz); out.room = [back.x, home.baseY + 0.1, back.z, yaw(back.x, back.z, cc.x, cc.z), 0]; out.room2 = [back.x, home.baseY + 0.1, back.z, yaw(back.x, back.z, cc.x, cc.z) + 90, -5];
  const down = (b) => { const w = L(b, b.court.ox + b.court.hx + 0.9, b.court.oz), t = L(b, b.court.ox, b.court.oz); return [w.x, b.baseY + b.height + 0.1, w.z, yaw(w.x, w.z, t.x, t.z), -48]; };
  out.courtdown = down(near((b) => b.court && b.kind === 'house' && !b.enterable && b.storeys === 1 && b.court.hx > 1.9)); out.twostorey = down(near((b) => b.court && b.storeys === 2 && b.court.hx > 1.8));
  const ruin = near((b) => b.kind === 'ruin' && b.court && b.block !== undefined); { const w = L(ruin, ruin.hx + 3, ruin.hz + 3); out.ruin = [w.x, ruin.baseY + 7, w.z, yaw(w.x, w.z, ruin.x, ruin.z), -35]; const v = L(ruin, ruin.court.ox, ruin.court.oz); out.ruinin = [v.x, ruin.baseY + 0.1, v.z, 30, 2]; }
  const ch = near((b) => b.kind === 'chapel'); out.chapel = front(ch, 2.4, 0.9, 0, -4); const chc = near((b) => b.kind === 'chapel' && b.court); out.chapelin = down(chc);
  for (const [n, id] of [['tavern', 'tavern_five_ways'], ['shop', 'cook_shop'], ['copper', 'coppersmith'], ['school', 'school_house'], ['khan', 'khan_great_way'], ['barracks', 'barracks']]) { const b = c.place(id).building; out[n] = front(b, 2.6, 1.4, 0, -4); if (b.court) out[n + 'in'] = down(b); }
  const hut = near((b) => b.kind === 'reed_hut'); out.reed = front(hut, 7, 3, 0.2, 0); out.reedin = [hut.x + 1.5, hut.baseY + 0.1, hut.z, 60, 0]; const mh = near((b) => b.kind === 'hut'); out.hut = front(mh, 7, 2, 0, 0);
  out.high = [home.x + 60, 60, home.z + 90, yaw(60, 90, 0, 0), -28];
  return out;
});
const only = opt('only'), hour = Number(opt('hour', 9)), tag = opt('tag', '');
await page.evaluate((h) => __ur.time(h), hour);
for (const [name, v] of Object.entries(views)) {
  if (only && !only.split(',').includes(name)) continue;
  const info = await page.evaluate(([x, y, z, yaw, pitch]) => {
    const u = __ur, fly = y - u.game.city.topAt(x, z) > 3; u.tp(x, y, z, yaw, pitch); u.step(1); u.game.houses?.settle(); if (!fly) u.step(12); u.tp(x, fly ? y : u.game.player.position.y, z, yaw, pitch); u.step(fly ? 1 : 2);
    u.game.houses?.settle(); u.game.renderer.info.autoReset = false; u.game.renderer.info.reset(); u.render(); const i = u.game.renderer.info.render;
    // What of the houses the camera itself sees, shadow passes left out.
    const cam = u.game.camera, F = cam.projectionMatrix.clone().multiply(cam.matrixWorldInverse), E = F.elements, planes = [0, 1, 2].flatMap((r) => [1, -1].map((s) => { const p = [0, 1, 2, 3].map((c) => E[c * 4 + 3] + s * E[c * 4 + r]), L = Math.hypot(p[0], p[1], p[2]); return p.map((v) => v / L); }));
    let own = 0, tri = 0; u.game.houses?.group.traverse((m) => { if (!m.isMesh || !m.visible) return; const s = m.geometry.boundingSphere, c = s.center.clone().applyMatrix4(m.matrixWorld); if (planes.every((p) => p[0] * c.x + p[1] * c.y + p[2] * c.z + p[3] > -s.radius)) { own++; const g = m.geometry; tri += Math.min(g.drawRange.count, g.index.count) / 3; } });
    return { calls: i.calls, tris: i.triangles, own, ownTris: Math.round(tri), y: +u.game.player.position.y.toFixed(2) };
  }, v);
  await page.evaluate(() => { for (let i = 0; i < 2; i++) { __ur.step(1); __ur.render(); } });
  await page.screenshot({ path: `shots/houses/${name}${tag}.png`, timeout: 240000 });
  console.log(name, v.map((q) => +q.toFixed(1)).join(','), JSON.stringify(info));
}
console.log(await page.evaluate(() => JSON.stringify(__ur.game.houses?.stats)));
await browser.close();
