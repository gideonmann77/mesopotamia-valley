// Who holds the memory: live allocations after boot and a settled view, by module and by function (V8's sampling
// profiler, objects still alive after a collection), and the arrays of every geometry in the scene by module.
//   node tools/perf-heap.mjs [--url U] [--quality high] [--top 30]
import { chromium } from 'playwright';
import { setPriority } from 'node:os';
import { BROWSER_ARGS } from './playtests/lib.mjs';
setPriority(19);
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const browser = await chromium.launch({ args: [...BROWSER_ARGS, '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
try {
  const page = await browser.newPage({ viewport: { width: 640, height: 360 } }); page.setDefaultTimeout(240000); await page.routeWebSocket(/.*/, () => {});
  const cdp = await page.context().newCDPSession(page); await cdp.send('HeapProfiler.enable'); await cdp.send('HeapProfiler.startSampling', { samplingInterval: 65536 });
  await page.goto(`${opt('url', 'http://localhost:5180/')}?tool=1&quality=${opt('quality', 'high')}`); await page.waitForFunction(() => window.__ur?.ready || window.__bootError);
  await page.evaluate(() => { for (let i = 0; i < 60; i++) __ur.step(1); __ur.render(); });
  await cdp.send('HeapProfiler.collectGarbage');
  const { profile } = await cdp.send('HeapProfiler.getSamplingProfile'), mod = {}, fn = {}; let total = 0;
  const walk = (n, owner) => {
    const f = n.callFrame, src = /\/src\/([a-z]+)(\/[^?]*)?/.exec(f.url), dep = /node_modules\/(?:\.vite\/deps\/)?([^?]*)/.exec(f.url), here = src ? src[1] : owner, size = n.selfSize;
    if (size) { total += size; mod[here ?? '(page)'] = (mod[here ?? '(page)'] ?? 0) + size; const k = `${here ?? '-'} · ${f.functionName || '(anonymous)'} ${(src?.[0] ?? dep?.[1] ?? '').split('/').slice(-2).join('/')}:${f.lineNumber + 1}`; fn[k] = (fn[k] ?? 0) + size; }
    for (const c of n.children ?? []) walk(c, here);
  };
  walk(profile.head, null);
  const MB = (x) => (x / 1048576).toFixed(1).padStart(7), show = (o, n) => Object.entries(o).sort((a, b) => b[1] - a[1]).slice(0, n).forEach(([k, v]) => console.log(`${MB(v)} MB  ${k}`));
  console.log(`live, sampled: ${MB(total)} MB; the page says ${await page.evaluate(() => { gc(); return Math.round(performance.memory.usedJSHeapSize / 1048576); })} MB`);
  show(mod, 20); console.log('by function'); show(fn, Number(opt('top', 30)));
  console.log('arrays of geometry in the scene'); show(await page.evaluate(() => { const seen = new Set(), by = {}; __ur.game.scene.traverse((o) => { const g = o.geometry; if (!g) return; let n = ''; for (let q = o; q && !n; q = q.parent) n = q.name; n = (n || o.type).split(/[ :]/)[0]; for (const a of [...Object.values(g.attributes), g.index, o.instanceMatrix, o.instanceColor]) if (a?.array && !seen.has(a.array)) { seen.add(a.array); by[n] = (by[n] ?? 0) + a.array.byteLength; } }); return by; }), 16);
} finally { await browser.close(); }
