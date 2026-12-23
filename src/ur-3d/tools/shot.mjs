// Take screenshots of the running game without a GPU (docs/v2/architecture.md "Tools").
//   node tools/shot.mjs --out shots/name.png [--url http://localhost:5180/] [--tp x,y,z,yaw,pitch]
//        [--hour 7.5] [--day 1] [--steps 30] [--quality low|medium|high] [--size 1280x720]
//        [--eval "js run in page before the shot"] [--state]
// Several --tp values give several shots: name-1.png, name-2.png …
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { dirname } from 'node:path';

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const all = (name) => args.flatMap((a, i) => (a === '--' + name ? [args[i + 1]] : []));
const out = opt('out', 'shots/shot.png');
const [w, h] = opt('size', '1280x720').split('x').map(Number);
const quality = opt('quality', 'high');
const url = new URL(opt('url', 'http://localhost:5180/'));
url.searchParams.set('quality', quality);
url.searchParams.set('tool', '1');

mkdirSync(dirname(out), { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: w, height: h } });
const logs = [];
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`); });
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto(url.href);
await page.waitForFunction(() => window.__ur && window.__ur.ready, null, { timeout: 180000 });
const hour = opt('hour'), day = opt('day');
if (hour !== undefined) await page.evaluate(([hh, d]) => window.__ur.time(hh, d), [Number(hour), day === undefined ? undefined : Number(day)]);
const tps = all('tp');
const steps = Number(opt('steps', '20'));
const code = opt('eval');
const shots = tps.length ? tps : [null];
for (let i = 0; i < shots.length; i++) {
  if (shots[i]) {
    const [x, y, z, yaw, pitch] = shots[i].split(',').map(Number);
    await page.evaluate(([x, y, z, yaw, pitch]) => window.__ur.tp(x, y, z, yaw ?? 0, pitch ?? 0), [x, y, z, yaw, pitch]);
  }
  if (code) await page.evaluate(code);
  await page.evaluate((n) => { window.__ur.step(n); window.__ur.render(); }, steps);
  await page.waitForTimeout(300);
  await page.evaluate(() => window.__ur.render());
  const file = shots.length > 1 ? out.replace(/\.png$/, `-${i + 1}.png`) : out;
  await page.screenshot({ path: file });
  console.log('wrote', file);
}
if (args.includes('--state')) console.log(JSON.stringify(await page.evaluate(() => window.__ur.state()), null, 1));
const errs = await page.evaluate(() => window.__ur.errors);
for (const l of [...logs, ...errs.map((e) => '[error] ' + e)]) console.log(l);
await browser.close();
