// Pictures of the city from a free camera, read straight off the canvas (quicker and steadier
// than tools/shot.mjs on a loaded machine with no GPU).
//   node tools/city-shots.mjs [--url http://localhost:5180/] [--only city,render] [--size 960x540] [--hour 9] name=x,y,z,yaw,pitch …
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args.splice(i, 2)[1] : d; };
const url = new URL(opt('url', 'http://localhost:5180/')), only = opt('only', 'city,render'), [w, h] = opt('size', '960x540').split('x').map(Number), hour = Number(opt('hour', '9')), settle = Number(opt('settle', '1'));
url.searchParams.set('only', only); url.searchParams.set('tool', '1'); url.searchParams.set('quality', opt('quality', 'low'));
mkdirSync('shots/city2', { recursive: true });
const b = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await b.newPage({ viewport: { width: w, height: h } });
page.on('console', (m) => { if (m.type() !== 'debug' && !/GPU stall|vite/.test(m.text())) console.log(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => console.log('[pageerror] ' + e.message));
// No live reload: other people edit this tree while the pictures are taken.
await page.routeWebSocket(/.*/, () => {});
await page.goto(url.href, { timeout: 120000 });
await page.waitForFunction(() => window.__ur?.ready, null, { timeout: 240000 });
await page.evaluate((hh) => { window.__ur.time(hh); window.__ur.step(2); }, hour);
for (const a of args) {
  const [name, v] = a.split('='), p = v.split(',').map(Number);
  const [data, info] = await page.evaluate(([x, y, z, yaw, pitch, settle]) => {
    const g = window.__ur.game, c = g.camera;
    g.player.teleport({ x, y: y - 1.6, z }, (yaw * Math.PI) / 180); g.player.pitch = (pitch * Math.PI) / 180;
    for (let i = 0; i < settle; i++) { window.__ur.step(1); c.position.set(x, y, z); }
    c.position.set(x, y, z); c.rotation.set((pitch * Math.PI) / 180, (yaw * Math.PI) / 180, 0); c.updateMatrixWorld();
    g.city.constructor && g.system('city').update?.(0);
    for (let i = 0; i < 2; i++) g.renderer.render(g.scene, c);
    const i = g.renderer.info.render;
    return [g.renderer.domElement.toDataURL('image/jpeg', 0.9), `calls ${i.calls} tris ${(i.triangles / 1000).toFixed(0)}k`];
  }, [...p, settle]);
  writeFileSync(`shots/city2/${name}.jpg`, Buffer.from(data.split(',')[1], 'base64'));
  console.log(name, info);
}
await b.close();
