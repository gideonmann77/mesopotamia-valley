// The same views of the real city at many hours from one page load, and what a frame of each costs.
//   npx vite build --outDir /some/dir          (a frozen copy: other people's edits do not reload it)
//   node tools/render-audit.mjs --dir /some/dir --out shots/render2/audit [--views home,lane,…] [--hours 6.5,12.5]
//        [--day 14] [--quality high] [--size 960x540] [--settle 40] [--cost] [--eval "js after staging"] [--query a=b&c=d]
// An hour may carry its day: 23@29. Files are <view>-<hour>[-d<day>].png. Without --dir it uses --url.
import { mkdirSync, writeFileSync } from 'node:fs';
import { auditViews, serve } from './render-lib.mjs';
import { openGame } from './playtests/lib.mjs';
import { viewHelpers } from './playtests/views.mjs';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const out = opt('out', 'shots/render2/audit'), quality = opt('quality', 'high'), day0 = Number(opt('day', 14)), settle = Number(opt('settle', 40));
const hours = opt('hours', '5.6,6.5,9,12.5,16.5,17.5,18.3,19.5,23@14,23@29').split(',').map((s) => { const [h, d] = s.split('@'); return { h: +h, d: d ? +d : day0, name: d ? `${h}-d${d}` : h }; });
const size = opt('size', '960x540').split('x').map(Number), want = opt('views', 'home,lane,market,stair,harbour,fields').split(',');
mkdirSync(out, { recursive: true });

const server = opt('dir') ? await serve(opt('dir')) : null, url = server?.url ?? opt('url', 'http://localhost:5180/');

const { page, browser, errors, log, loadMs } = await openGame(url, { params: { quality, ...Object.fromEntries(new URLSearchParams(opt('query', ''))) }, size, tries: 2 });
await page.addStyleTag({ content: '#hud, #ui, .hud, #debug { display: none !important }' });
await page.evaluate(viewHelpers);
const views = await page.evaluate(auditViews);
console.log(`loaded in ${loadMs} ms`);
for (const name of want) {
  const v = views[name]; if (!v) { console.log('no view ' + name); continue; }
  console.log(`${name}: ${[v.x, v.y, v.z, v.yaw, v.pitch].map((n) => n.toFixed(1)).join(',')}`);
  await page.evaluate((v) => pt.stage({ ...v, hour: v.h, day: v.d }), { ...v, h: hours[0].h, d: hours[0].d });
  for (const t of hours) {
    const file = `${out}/${name}-${t.name}.png`;
    await page.evaluate(([v, h, d, n, js]) => { __ur.time(h, d); __ur.step(n); __ur.time(h, d); __ur.tp(v.x, v.y + 0.1, v.z, v.yaw, v.pitch); __ur.step(1); if (js) (0, eval)(js); }, [v, t.h, t.d, settle, opt('eval', '')]);
    // One frame, straight from the canvas: half the time of a browser screenshot.
    const data = await page.evaluate(() => { __ur.render(); return document.getElementById('view').toDataURL('image/png'); });
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
    const m = args.includes('--cost') ? await page.evaluate(() => __ur.measure()) : null;
    console.log(file + (m ? `  ${m.calls} calls ${(m.tris / 1e6).toFixed(2)} M tris; view alone ${m.viewCalls} / ${(m.viewTris / 1e6).toFixed(2)} M` : ''));
  }
}
for (const l of new Set([...log.filter((l) => /render|WebGL|THREE|shader/i.test(l)), ...errors])) console.log(l.slice(0, 1500));
await browser.close(); server?.close();
