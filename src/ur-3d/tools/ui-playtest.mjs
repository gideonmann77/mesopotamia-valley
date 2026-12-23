// The screen in a real page: title, pointer lock, pause, map, journal, settings, save and load, fade.
//   node tools/ui-playtest.mjs [--url http://localhost:5180/] [--query only=ui]      exit 0 only if all pass
import { chromium } from 'playwright';
const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const url = `${opt('url', 'http://localhost:5180/')}?quality=low&${opt('query', 'only=ui')}`;
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
const page = await browser.newPage({ viewport: { width: 640, height: 400 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.routeWebSocket(/.*/, () => {});
let failed = 0;
const ok = (name, v, detail = '') => { if (!v) failed++; console.log(`${v ? 'pass' : 'FAIL'}  ${name}${v ? '' : '  ' + JSON.stringify(detail)}`); };
const st = () => page.evaluate(() => ({
  panel: document.getElementById('ui').dataset.panel ?? null, modal: __ur.game.ui.modal, paused: __ur.game.paused, locked: __ur.game.input.locked,
  tick: __ur.game.tick, hour: __ur.game.clock.hour, banner: document.querySelector('.banner.on h2')?.textContent ?? null,
}));
const is = async (name, test) => { let s; for (let i = 0; i < 40; i++) { s = await st(); if (test(s)) return ok(name, true); await page.waitForTimeout(150); } ok(name, false, s); };
const load = async () => { await page.goto(url); await page.waitForFunction(() => window.__ur?.ready && !document.getElementById('loading'), null, { timeout: 180000 }); };

await load();
await is('the title is up and the world waits', (s) => s.panel === 'title' && s.paused);
await page.keyboard.press('m'); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
await is('keys do not get past the title', (s) => s.panel === 'title');
const t0 = (await st()).tick;
await page.mouse.click(320, 100);
await is('one click takes the pointer and starts the game', (s) => !s.modal && !s.paused && s.locked && s.tick > t0);
await is('the day is announced', (s) => s.banner === 'Day 1');

await page.keyboard.press('m'); await is('M opens the map, frees the pointer, stops the clock', (s) => s.panel === 'map' && s.paused && !s.locked);
await page.keyboard.press('Tab'); await is('Tab goes from the map to the journal', (s) => s.panel === 'journal');
await page.keyboard.press('Tab'); await is('Tab again puts it away and takes the pointer back', (s) => !s.modal && !s.paused && s.locked);
await page.keyboard.press('p'); await is('P pauses', (s) => s.panel === 'pause' && s.paused);
await page.click('.pause nav button:has-text("Settings")');
await page.click('.settings .row:has-text("Invert") button:has-text("On")');
ok('a setting takes hold and is kept', await page.evaluate(() => __ur.game.settings.invertY && __ur.game.input.invertY && JSON.parse(localStorage['streets-of-ur:settings']).invertY));
await page.focus('.settings input[aria-label="Field of view"]'); await page.keyboard.press('ArrowRight');
ok('a slider answers the arrow keys', await page.evaluate(() => __ur.game.settings.fov === 79 && __ur.game.camera.fov === 79), await page.evaluate(() => __ur.game.settings.fov));
await page.keyboard.press('Escape'); await page.waitForTimeout(400); await is('Escape leaves the settings page first', (s) => s.panel === 'pause');
await page.click('.pause nav button:has-text("Save")');
await page.click('.pause nav button:has-text("Resume")'); await is('Resume', (s) => !s.modal && !s.paused);
await page.waitForTimeout(500);
await page.evaluate(() => document.exitPointerLock()); await is('losing the pointer pauses', (s) => s.panel === 'pause' && s.paused);
await page.click('.pause nav button:has-text("Resume")'); await is('and resumes', (s) => !s.modal);

const f = await page.evaluate(async () => {
  const el = document.querySelector('.fade'), at = () => Number(getComputedStyle(el).opacity), log = [];
  const g = __ur.game.ui;
  const a = g.fade(0.6, async () => { log.push(at()); await g.fade(0.4, () => { log.push('inner'); }); });
  const b = g.fade(0.4, () => { log.push('second'); });
  const c = g.fade(0.2, () => { throw new Error('x'); }).catch(() => log.push('caught'));
  await Promise.all([a, b, c]); const t = performance.now();
  while (at() > 0.02 && performance.now() - t < 5000) await new Promise((r) => setTimeout(r, 50)); // frames come seconds apart in software
  return { log, end: at(), late: Math.round(performance.now() - t) };
});
ok(`fades: black while it works, nested, queued, and back even after an error (${f.late} ms late)`, f.log[0] > 0.9 && f.log.join().endsWith('inner,second,caught') && f.end < 0.05, f);

await page.evaluate(() => { const p = __ur.game.player.position; __ur.game.player.teleport({ x: p.x + 200, y: p.y, z: p.z }); });
await page.waitForTimeout(1500);
const bits = await page.evaluate(() => { __ur.game.save.saveNow(); return JSON.parse(localStorage['streets-of-ur:save:v1']).ui.fog.b; });
await load();
await is('the title offers to continue', (s) => s.panel === 'title');
ok('Continue and New game', await page.evaluate(() => [...document.querySelectorAll('.title .choices button')].map((b) => b.textContent).join() === 'Continue,New game'));
await page.click('.title .main'); await is('Continue plays', (s) => !s.modal && s.locked);
ok('what was seen is still on the map', await page.evaluate((b) => { __ur.game.save.saveNow(); return JSON.parse(localStorage['streets-of-ur:save:v1']).ui.fog.b === b; }, bits));
const cost = await page.evaluate(() => { const u = __ur.game.system('ui'), n = 400; const t = performance.now(); for (let i = 0; i < n; i++) { __ur.game.player.yaw += 0.01; u.update(1 / 60); u.painting = false; u.paint(); } return (performance.now() - t) / n; });
ok(`a frame of the screen costs ${cost.toFixed(2)} ms`, cost < 2);
ok('no errors', errors.length === 0, errors);
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
