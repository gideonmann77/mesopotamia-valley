import { chromium } from 'playwright';
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const p = await b.newPage({ viewport: { width: 1280, height: 720 } }); p.setDefaultTimeout(600000);
p.on('pageerror', (e) => console.log('ERR', e.message));
await p.addInitScript(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await p.goto('http://localhost:5180/?tool=1&quality=low&opening=1');
await p.waitForFunction(() => window.__ur?.ready, null, { timeout: 300000 });
const look = () => p.evaluate(() => { const g = __ur.game, n = g.npcs.byPerson('person.pirhum'); if (!n) return 'no boy'; const v = g.camera.position.clone().set(n.position.x, n.position.y + 0.8, n.position.z), cam = v.distanceTo(g.camera.position); v.project(g.camera); return { hour: g.clock.hour, step: __urJobs.step(), boy: { ...n.position }, me: { ...g.player.position }, eye: { ...g.player.eye }, dist: cam, ndc: [v.x, v.y, v.z], state: n.state, looks: n.looks, ray: g.physics.raycast(g.player.eye, { x: n.position.x - g.player.eye.x, y: n.position.y + 0.9 - g.player.eye.y, z: n.position.z - g.player.eye.z }, cam, 1) }; });
const secs = [0.3, 2.5, 5, 7]; let t = 0;
for (const s of secs) { await p.evaluate((n) => { __ur.step(n); for (let i = 0; i < 4; i++) { __ur.step(1); __ur.render(); } }, Math.round((s - t) * 60)); t = s; await p.waitForTimeout(500); console.log(s, JSON.stringify(await look())); await p.screenshot({ path: `shots/fix2/opening-${s}s.png` }); }
await b.close();
