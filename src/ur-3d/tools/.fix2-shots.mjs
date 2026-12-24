import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs'; mkdirSync('shots/fix2', { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(600000);
p.on('pageerror', (e) => console.log('ERR', e.message));
await p.addInitScript(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await p.goto('http://localhost:5180/?tool=1&quality=low'); await p.waitForFunction(() => window.__ur?.ready, null, { timeout: 300000 });
const t0 = Date.now(), ev = (f, a) => p.evaluate(f, a), snap = async (n) => { await ev(() => { __ur.step(2); __ur.render(); __ur.step(1); __ur.render(); }); await p.waitForTimeout(400); await p.screenshot({ path: `shots/fix2/${n}.png` }); console.log(n, ((Date.now() - t0) / 1000).toFixed(0) + 's'); };
const face = `window.F=(q,up=0)=>{const g=__ur.game,e=g.player.eye,dx=q.x-e.x,dz=q.z-e.z;g.player.yaw=Math.atan2(-dx,-dz);g.player.pitch=Math.atan2(q.y+up-e.y,Math.hypot(dx,dz));}`;
await ev(face);
// 1. a happening with its ring, words over heads; then the same as it was before
await ev(() => { __ur.time(10, 3); __ur.step(120); });
const stage = (id) => ev(async (id) => { const S = __ur.game.system('happenings'), g = __ur.game; let s = null; for (let i = 0; i < 12 && !s; i++) { s = S.stage(id, true); __ur.step(20); } if (!s) return 'no ' + id;
  const c = s.site?.at ?? s.focus; let best = null; for (let i = 0; i < 48; i++) { const a = i * 0.65, r = 6 + (i % 4), x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r; if (!g.city.walkable(x, z)) continue; const y = g.city.heightAt(x, z), d = { x: c.x - x, y: 0, z: c.z - z }; if (!g.physics.raycast({ x, y: y + 1.6, z }, d, Math.hypot(d.x, d.z), 1)) { best = { x, y, z }; break; } }
  if (best) __ur.tp(best.x, best.y + 0.1, best.z, 0, 0); let n = 0; const H = g.ui.hud; const near = () => H.snapshot().overhead.filter((o) => o.shown).length;
  do { F({ ...s.focus, y: g.city.heightAt(c.x, c.z) }, 1.1); __ur.step(5); await null; await null; n += 5; } while (n < 2400 && !(n > 400 && near() > 0));
  return { id: s.def.title, n, ring: s.ring?.length, h: H.snapshot().overhead, subs: H.snapshot().subtitles, pings: H.snapshot().pings }; }, id);
for (const id of ['neighbours_quarrel', 'wrestlers']) { console.log(id, JSON.stringify(await stage(id))); await snap(`ring-${id}`); }
await ev(async () => { const g = __ur.game, S = g.system('happenings'), s = S.scene, u = g.ui; u.__proto__.overheadWas = u.overhead; u.overhead = undefined; const H = u.hud; for (let i = 0; i < 400 && !H.snapshot().subtitles?.length; i++) { __ur.step(5); await null; } }); await snap('speech-before-same-scene');
await ev(() => { delete __ur.game.ui.overhead; });
// 2. the street near a stall
await ev(async () => { const g = __ur.game, s = g.city.anchors('stall')[40]; const n = g.city.nearestNode(s.x, s.z); __ur.tp(n.x, n.y + 0.1, n.z, 0, 0); __ur.step(120); let k = 0; const H = g.ui.hud; while (k++ < 900) { const o = [...H.spoken.values()].filter((q) => q.dist < 10)[0]; if (o) F({ ...g.npcs.get(o.npc).position }, 1.4); __ur.step(5); await null; await null; if (H.snapshot().overhead.some((q) => q.shown)) break; } });
await snap('speech-after-street'); console.log(JSON.stringify(await ev(() => __ur.game.ui.hud.snapshot().overhead)));
// 3. finds
await ev(() => { const f = __ur.game.system('pursuits').finds, L = f.things.slice(0, 4); for (const t of L) { __ur.tp(t.spot.x, t.spot.y + 0.1, t.spot.z, 0, 0); __ur.step(20); F(t.spot, 0); __ur.step(5); __ur.press('use'); __ur.step(30); } });
console.log('finds', await ev(() => __ur.game.codex.kept.length));
await ev(() => { __ur.press('journal'); __ur.step(2); }); await p.locator('.journal button', { hasText: /^Finds/ }).first().click({ timeout: 8000 }); await snap('journal-finds'); await ev(() => { __ur.press('journal'); __ur.step(2); });
// 4. the map before and after a viewpoint
const v = await ev(() => { const v = __ur.game.system('pursuits').views.left.slice().sort((a, b) => b.y - a.y)[0]; return { ...v }; });
await ev((v) => { const g = __ur.game, n = g.city.nearestNode(v.x, v.z); __ur.tp(n.x, n.y + 0.1, n.z, 0, 0); __ur.step(60); __ur.press('map'); __ur.step(2); }, v); await snap('map-before-viewpoint'); await ev(() => { __ur.press('map'); __ur.step(2); });
await ev((v) => { __ur.tp(v.x, v.y + 0.1, v.z, 0, 0); __ur.step(420); __ur.press('map'); __ur.step(2); }, v); await snap('map-after-viewpoint'); console.log(JSON.stringify(v), await ev(() => __ur.game.system('pursuits').views.left.length));
await b.close();
