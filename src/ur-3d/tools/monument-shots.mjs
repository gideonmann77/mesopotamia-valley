// Pictures of the monuments: positions in the precinct's own grid or on the map.
//   node tools/monument-shots.mjs name=x,y,z,yaw,pitch[@hour] … [--uv] [--skip a,b] [--quality high] [--size WxH]
// With --uv the first two numbers are u (along bearing 145°) and v (along 55°) and yaw is measured
// so that 0 looks along -v (toward the stair face). Prints draw calls and triangles for each.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const [w, h] = opt('size', '1280x720').split('x').map(Number), uv = args.includes('--uv');
const url = new URL(opt('url', 'http://localhost:5180/'));
url.searchParams.set('tool', '1'); url.searchParams.set('quality', opt('quality', 'high'));
url.searchParams.set('skip', opt('skip', 'npc,animals,props,boats,audio,ui')); if (opt('only')) { url.searchParams.delete('skip'); url.searchParams.set('only', opt('only')); }
mkdirSync('shots/monuments', { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('console', (m) => { if (m.type() === 'error' || /\[monuments\]/.test(m.text())) console.log(m.text()); });
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.addInitScript(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
await page.goto(url.href);
await page.waitForFunction(() => (window.__ur && window.__ur.ready) || window.__bootError, null, { timeout: 240000 });
const R = (-55 * Math.PI) / 180;
for (const a of args.filter((s) => /^[\w-]+=[-\d.]/.test(s))) {
  const [name, rest] = a.split('='), [p, hour] = rest.split('@'); let [x, y, z, yaw = 0, pitch = 0] = p.split(',').map(Number);
  if (uv) { const u = x, v = z; x = u * Math.cos(R) - v * Math.sin(R); z = -u * Math.sin(R) - v * Math.cos(R); yaw += 125; }
  const out = await page.evaluate(([x, y, z, yaw, pitch, hour]) => {
    const u = window.__ur; if (hour !== undefined) u.time(hour);
    // Hold the camera where asked, whatever is underfoot.
    u.tp(x, y, z, yaw, pitch); u.step(2); u.tp(x, y, z, yaw, pitch);
    const c = u.game.camera; c.position.set(x, y + 1.62, z); c.rotation.set((pitch * Math.PI) / 180, (yaw * Math.PI) / 180, 0, 'YXZ'); c.updateMatrixWorld();
    u.step(3); c.position.set(x, y + 1.62, z); c.rotation.set((pitch * Math.PI) / 180, (yaw * Math.PI) / 180, 0, 'YXZ'); c.updateMatrixWorld();
    for (let i = 0; i < 3; i++) u.render();
    const i = u.game.renderer.info.render; return { calls: i.calls, tris: i.triangles, x: +x.toFixed(1), z: +z.toFixed(1) };
  }, [x, y, z, yaw, pitch, hour === undefined ? undefined : Number(hour)]);
  await page.screenshot({ path: `shots/monuments/${name}.png`, timeout: 240000 }); console.log(name, JSON.stringify(out));
}
await browser.close();
