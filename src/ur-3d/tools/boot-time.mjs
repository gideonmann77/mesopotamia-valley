// Where does the time go between opening the page and playing? Serves a build itself (squeezed, as tools/serve-play.mjs
// does; --plain = as python's http.server does), opens it once as a player would (no ?tool), and prints the phases
// (window.__ur.bootTimes), what came over the wire until play began, and how many shader programs were made.
//   node tools/boot-time.mjs --dir dist [--quality medium] [--size 1280x720] [--mbps 20] [--plain] [--after 10] [--shots shots/fix3]
import { chromium } from 'playwright';
import { mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setPriority } from 'node:os';
import { createPlayServer } from './serve-play.mjs';
setPriority(19);
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const server = createPlayServer({ dir: opt('dir', 'dist'), logdir: mkdtempSync(join(tmpdir(), 'ur-boot-')), log: () => {} });
await new Promise((ok) => server.listen(0, '127.0.0.1', ok));
const [w, h] = opt('size', '1280x720').split('x').map(Number), shots = opt('shots');
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
try {
  const page = await browser.newPage({ viewport: { width: w, height: h }, extraHTTPHeaders: args.includes('--plain') ? { 'accept-encoding': 'identity' } : {} });
  const cdp = await page.context().newCDPSession(page); await cdp.send('Network.enable');
  if (opt('mbps')) await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: 20, downloadThroughput: (Number(opt('mbps')) * 1e6) / 8, uploadThroughput: 1e6 });
  const files = new Map(), log = []; let ready = false;
  cdp.on('Network.requestWillBeSent', (e) => files.set(e.requestId, { url: e.request.url, bytes: 0, before: !ready }));
  cdp.on('Network.loadingFinished', (e) => { const f = files.get(e.requestId); if (f) f.bytes = e.encodedDataLength; });
  page.on('console', (m) => { if (/\[(init|render|boot|animals)\]/.test(m.text()) || m.type() === 'error') log.push(m.text()); });
  page.on('pageerror', (e) => log.push('[pageerror] ' + e.message));
  const t0 = Date.now(), url = new URL(`http://127.0.0.1:${server.address().port}/`);
  url.searchParams.set('log', '0'); if (opt('quality')) url.searchParams.set('quality', opt('quality'));
  await page.goto(url.href, { waitUntil: 'commit' });
  if (shots) { mkdirSync(shots, { recursive: true }); await page.waitForTimeout(2500); await page.screenshot({ path: `${shots}/loading.png`, timeout: 120000 }).catch(() => {}); }
  await page.waitForFunction(() => window.__ur?.ready || window.__bootError, null, { timeout: 400000, polling: 100 });
  ready = true; const wall = Date.now() - t0;
  const now = () => page.evaluate(() => ({ error: window.__bootError, times: window.__ur?.bootTimes ?? null, programs: __ur.game.renderer.info.programs.length, tier: __ur.game.settings.quality }));
  const at = await now();
  console.log(log.join('\n')); console.log(`ready after ${wall} ms of wall clock; ${at.programs} programs; quality ${at.tier}${at.error ? '; ERROR ' + at.error : ''}`);
  if (at.times) console.table(at.times);
  const sum = (l) => (l.reduce((a, f) => a + f.bytes, 0) / 1e6).toFixed(2), kind = (u) => (/\/(textures|models|fonts|audio)\//.exec(u)?.[1] ?? (/\.js/.test(u) ? 'js' : /\.wasm/.test(u) ? 'wasm' : /plan/.test(u) ? 'plan' : 'other'));
  const report = (name, l) => { const by = {}; for (const f of l) (by[kind(f.url)] ??= []).push(f); console.log(`${name}: ${sum(l)} MB in ${l.length} files  (${Object.entries(by).map(([k, v]) => `${k} ${sum(v)}`).join(', ')})`); };
  report('sent before play', [...files.values()].filter((f) => f.before && f.url.startsWith('http')));
  await page.waitForTimeout(Number(opt('after', 10)) * 1000);
  report('sent later', [...files.values()].filter((f) => !f.before && f.url.startsWith('http')));
  const end = await now(); console.log(`${opt('after', 10)} s later: ${end.programs} programs, quality ${end.tier}`);
  if (shots) await page.screenshot({ path: `${shots}/first-view.png`, timeout: 240000 });
} finally { await browser.close(); server.close(); server.closeAllConnections?.(); }
