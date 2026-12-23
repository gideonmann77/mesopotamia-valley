// Several views and hours from one page load, for judging the look (src/render).
//   node tools/render-shots.mjs [--url http://localhost:5202/] [--query render_demo=1&only=render] [--quality high]
//        [--size 1280x720] [--out shots/render] [--eval "js"] name:hour:day:x,y,z,yaw,pitch …
// With no views listed it takes the standard set of the demo scene.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
const args = process.argv.slice(2), views = [];
const o = { url: 'http://localhost:5202/', query: 'render_demo=1&only=render', quality: 'high', size: '1280x720', out: 'shots/render', eval: '' };
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) o[args[i].slice(2)] = args[++i]; else views.push(args[i]);
const LANE = '700,0,16,0,6', TOWER = '700,0,-86,0,10', CANAL = '690,0,58,215,2', ROOF = '690.5,3.6,24,-30,-4';
if (!views.length) views.push(`dawn:6.2:1:${TOWER}`, `dawn-canal:6.3:1:${CANAL}`, `noon:12:1:${LANE}`, `late:16.5:1:${LANE}`, `late-roof:16.5:1:${ROOF}`, `late-canal:16.7:1:${CANAL}`, `dusk:18:1:${ROOF}`, `dusk-lane:18.5:1:${LANE}`, `fullmoon:22:14:${LANE}`, `fullmoon-tower:21:14:${TOWER}`, `newmoon:22:29:${LANE}`);
const [w, h] = o.size.split('x').map(Number);
mkdirSync(o.out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log(`[${m.type()}] ${m.text().slice(0, 1500)}`); });
page.on('pageerror', (e) => console.log('[pageerror] ' + e.stack));
await page.goto(`${o.url}?tool=1&quality=${o.quality}&${o.query}`);
await page.waitForFunction(() => (window.__ur && window.__ur.ready) || window.__bootError, null, { timeout: 240000 });
const err = await page.evaluate(() => window.__bootError); if (err) { console.log(err); process.exit(1); }
await page.addStyleTag({ content: '#hud, #ui, .hud { display: none !important }' });
for (const v of views) {
  const [name, hour, day, at] = v.split(':'), [x, y, z, yaw, pitch] = at.split(',').map(Number), t0 = Date.now();
  await page.evaluate(([hr, d, x, y, z, yaw, pitch, js]) => { const u = window.__ur; u.time(hr, d); u.tp(x, y, z, yaw, pitch); u.step(8); u.time(hr, d); u.tp(x, y, z, yaw, pitch); u.step(2); if (js) (0, eval)(js); u.render(); u.render(); }, [+hour, +day, x, y, z, yaw || 0, pitch || 0, o.eval]);
  await page.waitForTimeout(150);
  await page.screenshot({ path: `${o.out}/${name}.png` });
  const s = await page.evaluate(() => { const i = window.__ur.game.renderer.info.render; return `${i.calls} calls ${(i.triangles / 1000) | 0}k tris`; });
  console.log(`${o.out}/${name}.png  ${s}  ${Date.now() - t0} ms`);
}
await browser.close();
