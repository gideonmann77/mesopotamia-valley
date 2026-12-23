// The tour views, let settle first (see perf-census.mjs) and without the HUD, for holding a change of drawing against
// what was there before:   node tools/perf-shots.mjs --out shots/perf/before [--quality high] [--view a,b] [--url U] [--eval "js"]
import { mkdirSync, writeFileSync } from 'node:fs';
import { setPriority } from 'node:os';
import { openGame } from './playtests/lib.mjs';
import { viewHelpers } from './playtests/views.mjs';
setPriority(19);
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const dir = opt('out', 'shots/perf/now'), want = opt('view')?.split(','), code = opt('eval');
mkdirSync(dir, { recursive: true });
const { page, browser, errors } = await openGame(opt('url', 'http://localhost:5180/'), { params: { quality: opt('quality', 'high') }, size: [1280, 720], tries: 3 });
try {
  await page.evaluate(viewHelpers);
  if (code) await page.evaluate(code);
  for (const [i, v] of (await page.evaluate(() => pt.views())).entries()) {
    if (want && !want.includes(v.name)) continue;
    const data = await page.evaluate((v) => {
      pt.stage(v); const g = __ur.game, n = () => { let k = 0; g.scene.traverse(() => k++); return k; };
      let was = -1, calm = 0; for (let i = 0; i < 900 && calm < 40; i++) { __ur.step(1); const k = n(); calm = k === was ? calm + 1 : 0; was = k; }
      for (let i = 0; i < 9; i++) { g.look.update?.(1 / 60); __ur.render(); }
      return document.getElementById('view').toDataURL('image/png');
    }, v);
    const file = `${dir}/${String(i + 1).padStart(2, '0')}-${v.name}.png`; writeFileSync(file, Buffer.from(data.split(',')[1], 'base64')); console.log(file);
  }
  for (const e of new Set(errors)) console.log('[error] ' + e.slice(0, 400));
} finally { await browser.close(); }
