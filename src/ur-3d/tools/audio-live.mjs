// Boot the real game with sound on, wake it with a click, throw events at it and check that it
// plays, stays within its voices and leaks nothing. Starts its own dev server.
//   node tools/audio-live.mjs [--port 5205] [--query "&skip=npc"]
import { chromium } from 'playwright';
import { createServer } from 'vite';

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const server = await createServer({ server: { port: Number(opt('port', '5205')), strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
let bad = 0; const check = (what, ok, extra = '') => { if (!ok) bad++; console.log(ok ? 'ok  ' : 'FAIL', what, extra); };
try {
  const page = await browser.newPage({ viewport: { width: 480, height: 270 } }), errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('console', (m) => { if (/audio/i.test(m.text()) && m.type() !== 'info') errs.push(m.text()); });
  const boot = async (q) => { await page.goto(`http://localhost:${server.config.server.port}/?quality=low&tool=1${q}${opt('query', '')}`); await page.waitForFunction(() => window.__ur?.ready || window.__bootError, null, { timeout: 400000 }); const e = await page.evaluate(() => window.__bootError); if (e) throw new Error('the game did not boot: ' + e); };
  const st = () => page.evaluate(() => window.__ur.game.system('audio').status());
const run = async (ms) => { const end = Date.now() + ms; while (Date.now() < end) { await page.evaluate(() => window.__ur.step(3)); await page.waitForTimeout(20); } };
  await boot('');
  await page.mouse.click(5, 5); await page.evaluate(() => { window.__ur.game.audio.play('punch'); window.__ur.step(3); });
  check('silent in tool mode', (await st()).state === 'none');
  await boot('&audio=1');
  await page.evaluate(() => window.__ur.game.audio.play('punch'));
  check('nothing before a gesture', (await st()).state === 'none');
  await page.mouse.click(5, 5); await page.waitForFunction(() => window.__ur.game.system('audio').status().state === 'running', null, { timeout: 10000 });
  check('a click wakes it', true);
  await page.evaluate(() => { // listen on the way out
    const m = window.__ur.game.system('audio').mix, a = m.ctx.createAnalyser(); a.fftSize = 32768; m.limiter.connect(a); window.__peak = 0;
    const b = new Float32Array(a.fftSize); setInterval(() => { a.getFloatTimeDomainData(b); let p = 0, s = 0; for (const v of b) { p = Math.max(p, Math.abs(v)); s += v * v; } window.__peak = Math.max(window.__peak, p); window.__rms = 20 * Math.log10(Math.sqrt(s / b.length) + 1e-9); }, 200);
    window.__ur.time(9);
  });
  const ready = await page.waitForFunction(() => { const r = window.__ur.game.system('audio').status().ready; return r > 150 && r; }, null, { timeout: 90000 }).then((h) => h.jsonValue(), () => 0);
  await run(4000);
  const calm = await st(); check('the worker made the sounds', ready > 150, `${ready} ready`); check('ambience runs', Object.keys(calm.beds).length > 0, JSON.stringify(calm)); console.log('     listener', await page.evaluate(() => { const g = window.__ur.game, c = g.camera.getWorldPosition(g.camera.position.clone()), b = g.city.plan.buildings[g.city.buildingAt(c.x, c.z)]; return JSON.stringify({ x: c.x, y: c.y, z: c.z, b: b && { kind: b.kind, baseY: b.baseY, height: b.height, court: b.court, ruined: b.ruined }, start: g.city.plan.start, status: g.system('audio').status() }); }));
  console.log('     ambience rms dBFS', (await page.evaluate(() => window.__rms)).toFixed(1));
  // The start is a roof; the copper stall's street is not, and has a smith at work.
  check('knows a roof', calm.place?.space === 'roof' || !await page.evaluate(() => window.__ur.game.city.plan.start.y > 1), calm.place?.space);
  const smith = await page.evaluate(() => { const g = window.__ur.game, a = g.city.anchors('stall').find((x) => x.what === 'copper'); if (!a) return null; window.__ur.tp(a.x + 3, a.y, a.z + 3); window.__ur.step(2); window.__ur.step(2); return g.system('audio').status(); });
  if (smith) check('hears the smith by the copper stall', smith.sites.includes('hammer_metal') && smith.place.space !== 'roof', JSON.stringify({ place: smith.place, sites: smith.sites, beds: smith.beds }));
  const cost = await page.evaluate(() => { // a brawl in a pottery, called 3000 times in one frame's time
    const g = window.__ur.game, p = g.player.position, at = { x: p.x + 2, y: p.y, z: p.z }, t = performance.now();
    for (let i = 0; i < 3000; i++) { g.events.emit('prop-broken', { propId: i, kind: i % 2 ? 'jar' : 'storage_jar', at, value: 1 }); g.audio.play('punch', { at }); g.audio.play('nonsense' + i); g.audio.voice(at, { sex: 'f', age: 'adult' }, true, { id: i }); }
    return performance.now() - t;
  });
  const storm = await st(); check('voices stay within the pool', storm.live <= 28 + 8, `live ${storm.live}, 12000 calls in ${cost.toFixed(0)} ms`);
  await page.evaluate(() => { const g = window.__ur.game; for (const [k, e] of [['heat-changed', { level: 3, previous: 0 }], ['discovered', { id: 'x' }], ['job-started', { job: 'x' }], ['silver-changed', { grains: 9, delta: 9, why: '' }]]) g.events.emit(k, e); });
  // The whole simulation can take a second a step on a busy machine with no GPU, and music is written
  // only 0.25 s ahead, so the chase is timed with the sound system alone at its proper frame rate.
  const chase = await page.evaluate(() => new Promise((done) => {
    const a = window.__ur.game.system('audio'), n0 = a.status().played, t0 = performance.now(); let last = t0, gap = 0;
    const id = setInterval(() => { const t = performance.now(); gap = Math.max(gap, t - last); a.setTension(0.7); a.update(Math.min(0.1, (t - last) / 1000)); last = t; if (t - t0 > 4000) { clearInterval(id); done({ n: a.status().played - n0, gap }); } }, 16);
  }));
  check('the chase music plays', chase.n > 15, `${chase.n} sounds in 4 s, longest frame ${chase.gap.toFixed(0)} ms`);
  await page.evaluate(() => { const g = window.__ur.game; g.heat.clear?.(); g.events.emit('heat-changed', { level: 0, previous: 3 }); }); await run(6500);
  const end = await st(); check('nothing leaks', end.live <= Object.keys(end.beds).length + 12, `live ${end.live}`);
  const pk = await page.evaluate(() => window.__peak); check('heard, not clipped', pk > 0.02 && pk < 1.0, `peak ${pk.toFixed(2)}`);
  check('update is cheap', await page.evaluate(() => { const a = window.__ur.game.system('audio'), t = performance.now(); for (let i = 0; i < 300; i++) a.update(1 / 60); window.__ms = (performance.now() - t) / 300; return window.__ms < 1; }), (await page.evaluate(() => window.__ms)).toFixed(3) + ' ms a frame');
  check('no errors', !errs.length, errs.slice(0, 5).join(' | '));
} catch (e) { bad++; console.log('FAIL', e.message); } finally { await browser.close(); await server.close(); }
process.exit(bad ? 1 : 0);
