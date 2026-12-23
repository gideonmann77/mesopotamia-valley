// Take screenshots of the running game without a GPU (docs/v2/architecture.md "Tools").
//   node tools/shot.mjs --out shots/name.png [--url http://localhost:5180/] [--tp x,y,z,yaw,pitch]
//        [--hour 7.5] [--day 1] [--steps 30] [--quality low|medium|high] [--size 1280x720]
//        [--eval "js run in page before the shot"] [--state]
// Several --tp values give several shots: name-1.png, name-2.png …
//   node tools/shot.mjs --tour --out shots/validation/ [--url …] [--view name,name] [--size 1600x900]
// takes the twelve views of docs/v2/v2.validation.md step 7 (tools/playtests/views.mjs), with the HUD
// as the player has it, and writes views.json beside them.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setPriority } from 'node:os';

setPriority(19); // the machine is shared: everything started from here gives way to its owner

const args = process.argv.slice(2);
const opt = (name, def) => { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] : def; };
const all = (name) => args.flatMap((a, i) => (a === '--' + name ? [args[i + 1]] : []));
const out = opt('out', 'shots/shot.png');
const [w, h] = opt('size', '1280x720').split('x').map(Number);
const quality = opt('quality', 'high');
if (args.includes('--tour')) { await tour(); process.exit(process.exitCode ?? 0); }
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

/** The twelve views. Exit 1 if one could not be taken or the page reported an error. */
async function tour() {
  const { openGame, capture } = await import('./playtests/lib.mjs'), { viewHelpers } = await import('./playtests/views.mjs');
  const dir = opt('out', 'shots/validation/').replace(/\/?$/, '/'), [tw, th] = opt('size', '1600x900').split('x').map(Number), want = opt('view')?.split(',');
  const at = new URL(opt('url', 'http://localhost:5180/'));
  mkdirSync(dir, { recursive: true });
  const { page, browser, errors } = await openGame(at.href, { params: { quality }, size: [tw, th], tries: at.port === '5180' ? 3 : 1 });
  await page.evaluate(viewHelpers);
  const views = (await page.evaluate(() => pt.views())).map((v, i) => ({ n: i + 1, ...v })).filter((v) => !want || want.includes(v.name)), record = [];
  for (const v of views) {
    const file = `${dir}${String(v.n).padStart(2, '0')}-${v.name}.png`;
    try {
      await page.evaluate((v) => pt.stage(v), v);
      await capture(page, file, 2);
      const draw = await page.evaluate(() => { const s = __ur.state(); return { ...__ur.measure(), at: s.player.position, grounded: s.player.grounded, people: __ur.game.npcs.near(__ur.game.player.position, 40, (n) => !n.indoors).length, hud: [...document.querySelectorAll('#ui *')].filter((e) => !e.children.length && e.textContent.trim() && e.checkVisibility?.({ checkOpacity: true })).map((e) => e.textContent.trim()).slice(0, 12) }; });
      record.push({ ...v, file, ...draw });
      console.log(`${file}  ${v.what}  ${draw.calls} calls ${(draw.tris / 1e6).toFixed(2)} M tris, ${draw.people} people within 40 m`);
    } catch (e) { errors.push(`${v.name}: ${e.message.split('\n')[0]}`); console.log(`${file}  FAIL: ${e.message.split('\n')[0]}`); }
  }
  writeFileSync(`${dir}views.json`, JSON.stringify(record, null, 1));
  for (const e of [...new Set(errors)]) console.log(`[error] ${e}`);
  process.exitCode = errors.length || record.length < views.length ? 1 : 0;
  await browser.close();
}
