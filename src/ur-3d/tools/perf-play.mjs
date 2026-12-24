// The title screen and the first minute of play on a slow machine, by the clock: every module's fixed step and frame timed
// apart, with the processor held back (Chrome's own throttle). The game boots and starts as a player's does; its frames are
// then called one after another, two steps to a frame. Drawing is left out: the calls are made, the triangles are not.
//   node tools/perf-play.mjs [--url http://localhost:5180/ | --dir built] [--throttle 4] [--seconds 60] [--quality low]
//                            [--at x,y,z --hour 9] [--sample µs --profile out.cpuprofile] [--json out.json]
import { writeFileSync } from 'node:fs';
import { setPriority, loadavg } from 'node:os';
import { openGame } from './playtests/lib.mjs';
import { serve } from './render-lib.mjs';
setPriority(19);
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const seconds = Number(opt('seconds', 60)), rate = Number(opt('throttle', 4)), quality = opt('quality', 'low'), dir = opt('dir'), server = dir ? await serve(dir) : null;
const { page, browser, errors, log } = await openGame(server?.url ?? opt('url', 'http://localhost:5180/'), { params: { quality, tool: null, log: '0' }, size: [1409, 660], tries: dir ? 1 : 2 });
try {
  await page.evaluate(() => {
    const g = __ur.game; g.stop();
    const gl = g.renderer.getContext(); for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) gl[k] = () => {};
    const ext = gl.getExtension('WEBGL_multi_draw'); if (ext) for (const k of Object.keys(Object.getPrototypeOf(ext))) if (/^multiDraw/.test(k)) ext[k] = () => {};
    // Every system's step and frame under a clock of its own.
    const T = (window.__T = { step: {}, frame: {}, frames: [], title: [], draw: [] });
    for (const s of g.systems) for (const [what, into] of [['fixedUpdate', T.step], ['update', T.frame]]) {
      if (!s[what]) continue; const f = s[what], a = (into[s.name] ??= []);
      s[what] = function (dt) { const t = performance.now(); f.call(s, dt); a.push(performance.now() - t); };
    }
    const draw = g.renderOverride; g.renderOverride = () => { const t = performance.now(); draw(); T.draw.push(performance.now() - t); };
  });
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Emulation.setCPUThrottlingRate', { rate });
  if (opt('profile')) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: Number(opt('sample', 500)) }); await cdp.send('Profiler.start'); }
  // Three seconds of the title, then he begins. Between frames the page breathes, as it does between real ones.
  await page.evaluate(async () => {
    const g = __ur.game, T = window.__T;
    for (let k = 0; k < 90; k++) { const t = performance.now(); g.frame(1 / 30 + 1e-6); T.title.push(performance.now() - t); await new Promise((ok) => setTimeout(ok, 0)); }
    T.titleFrame = Object.fromEntries(Object.entries(T.frame).map(([k, a]) => [k, a.splice(0)])); T.titleDraw = T.draw.splice(0);
    const b = [...document.querySelectorAll('#ui button')].find((q) => /new|begin|play|start/i.test(q.textContent) && q.offsetParent); (b ?? document.querySelector('#ui button')).click(); T.began = !g.paused;
  });
  const at = opt('at')?.split(',').map(Number), hour = opt('hour');
  if (at || hour) await page.evaluate(([at, hour]) => { if (hour) __ur.time(Number(hour), 2); if (at) __ur.tp(...at); }, [at, hour]);
  // He walks, turns, runs by the clock, the same way every time.
  const frames = seconds * 30;
  for (let i = 0; i < frames; i += 30) await page.evaluate(async (i) => {
    const g = __ur.game, T = window.__T;
    for (let k = i; k < i + 30; k++) {
      if (k === 60) __ur.hold('forward', true);
      if (k % 90 === 60) __ur.look(-70, 0); if (k === 600) __ur.hold('sprint', true);
      const t = performance.now(); g.frame(1 / 30 + 1e-6); T.frames.push(performance.now() - t); await new Promise((ok) => setTimeout(ok, 0));
    }
  }, i);
  if (opt('profile')) { const { profile } = await cdp.send('Profiler.stop'); writeFileSync(opt('profile'), JSON.stringify(profile)); }
  const out = await page.evaluate(() => {
    const T = window.__T, stat = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n ? { mean: a.reduce((x, y) => x + y, 0) / n, first: a[0], median: s[n >> 1], p99: s[Math.floor(n * 0.99)], max: s[n - 1], at: a.indexOf(s[n - 1]) } : null; };
    const step = Object.values(T.step), n = Math.max(...step.map((a) => a.length)), sum = Array.from({ length: n }, (_, i) => step.reduce((a, s) => a + (s[i] ?? 0), 0));
    const of = (o) => Object.fromEntries(Object.entries(o).filter(([, a]) => a.length).map(([k, a]) => [k, stat(a)])), js = T.frames.map((x, i) => x - (T.draw[i] ?? 0));
    const p = __ur.game.player.position, r = __ur.game.renderer;
    return { began: T.began, total: stat(sum), step: of(T.step), frame: of(T.frame), frames: stat(T.frames), noDraw: stat(js), draw: stat(T.draw), title: stat(T.title), titleFrame: of(T.titleFrame), titleDraw: stat(T.titleDraw), over50: js.filter((x) => x > 50).length, slowSteps: sum.map((x, i) => [i, x]).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([i, x]) => `${i}: ${x.toFixed(0)}`), at: [p.x, p.y, p.z].map((x) => +x.toFixed(1)), hour: __ur.game.clock.hour, active: __ur.game.npcs.all.filter((n) => n.active).length, people: __ur.game.npcs.all.length, colliders: __ur.game.physics.world.colliders.len(), bodies: __ur.game.physics.world.bodies.len(), pixels: [r.domElement.width, r.domElement.height], boot: __ur.bootTimes };
  });
  const row = (k, s) => `${k.padEnd(14)} mean ${s.mean.toFixed(2).padStart(6)}  median ${s.median.toFixed(2).padStart(6)}  first ${s.first.toFixed(1).padStart(7)}  p99 ${s.p99.toFixed(1).padStart(6)}  max ${s.max.toFixed(1).padStart(7)} (#${s.at})`;
  console.log(`${quality}, throttle ${rate}×, ${seconds} s of play${out.began ? '' : ' (NOT BEGUN)'}, load ${loadavg()[0].toFixed(1)}; at ${out.at}, ${out.hour.toFixed(2)} h, ${out.active} active of ${out.people}, ${out.colliders} colliders, ${out.bodies} bodies, ${out.pixels.join('×')}`);
  console.log('boot (not throttled): ' + (out.boot ?? []).filter((b) => b.ms > 60).map((b) => `${b.phase} ${b.ms}`).join(', '));
  console.log(row('TITLE FRAME', out.title));
  for (const [k, s] of Object.entries(out.titleFrame)) if (s.max > 8) console.log('  ' + row(k, s));
  console.log(row('FIXED STEP', out.total)); console.log('  slowest steps ' + out.slowSteps.join(', '));
  for (const [k, s] of Object.entries(out.step).sort((a, b) => b[1].mean - a[1].mean)) if (s.max > 5 || s.mean > 0.03) console.log('  ' + row(k, s));
  console.log(row('FRAME, no draw', out.noDraw) + `  ${out.over50} over 50 ms`); console.log(row('DRAW, calls', out.draw));
  for (const [k, s] of Object.entries(out.frame).sort((a, b) => b[1].mean - a[1].mean)) if (s.max > 8 || s.mean > 0.1) console.log('  ' + row(k, s));
  if (opt('json')) writeFileSync(opt('json'), JSON.stringify(out, null, 1));
  for (const e of new Set(errors)) console.log('ERROR ' + e.slice(0, 400));
  if (args.includes('--log')) console.log(log.join('\n'));
} finally { await browser.close(); server?.close(); }
