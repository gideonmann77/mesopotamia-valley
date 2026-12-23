// What a frame costs, averaged over a run: triangles and draw calls by pass, with drawing itself switched off
// (three still counts), so a hundred frames take seconds without a GPU.
//   node tools/render-cost.mjs [--dir built] [--quality high,medium,low] [--views home,lane,market,roofs] [--frames 60] [--hour 9] [--by] [--query a=b]
import { openGame } from './playtests/lib.mjs';
import { viewHelpers } from './playtests/views.mjs';
import { auditViews, serve } from './render-lib.mjs';
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const server = opt('dir') ? await serve(opt('dir')) : null, url = server?.url ?? opt('url', 'http://localhost:5180/');
for (const quality of opt('quality', 'high,medium,low').split(',')) {
  const { page, browser, errors } = await openGame(url, { params: { quality, ...Object.fromEntries(new URLSearchParams(opt('query', ''))) }, size: [1280, 720], tries: 2 });
  await page.evaluate(viewHelpers);
  const views = await page.evaluate(auditViews);
  await page.evaluate(() => {
    const r = __ur.game.renderer, gl = r.getContext(), info = r.info.render, real = r.renderBufferDirect;
    for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) gl[k] = () => {};
    const ext = gl.getExtension('WEBGL_multi_draw'); if (ext) for (const k of ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL', 'multiDrawElementsInstancedWEBGL', 'multiDrawArraysInstancedWEBGL']) ext[k] = () => {};
    const tally = (window.__tally = { pass: {}, by: {} });
    r.renderBufferDirect = function (cam, scene, geo, mat, obj, group) {
      const t = info.triangles, c = info.calls; real.call(this, cam, scene, geo, mat, obj, group);
      const pass = scene === null ? `shadow ${Math.round((cam.right ?? 0))} m` : cam === __ur.game.camera ? 'view' : 'full-screen';
      const p = (tally.pass[pass] ??= { tris: 0, calls: 0, peak: 0, now: 0 }); p.tris += info.triangles - t; p.calls += info.calls - c; p.now += info.triangles - t;
      const n = pass + ' · ' + (obj.name || obj.parent?.name || obj.type).replace(/-?[\d.]+,-?[\d.]+/g, '').trim() + ' ' + (obj.material?.name ?? ''); tally.by[n] = (tally.by[n] ?? 0) + info.triangles - t;
    };
  });
  for (const name of opt('views', 'home,lane,market,roofs').split(',')) {
    const v = views[name], n = Number(opt('frames', 60)), hour = Number(opt('hour', 9));
    await page.evaluate((v) => pt.stage(v), { ...v, hour, day: 14 });
    const t = await page.evaluate(([v, n]) => {
      const g = __ur.game, T = window.__tally, yaw = v.yaw * Math.PI / 180; __ur.tp(v.x, v.y + 0.1, v.z, v.yaw, v.pitch); __ur.render(); __ur.render();
      T.pass = {}; T.by = {}; let worst = 0;
      for (let i = 0; i < n; i++) {
        // On at a run (6 m/s), eyes turning a little, the clock going as it does.
        g.clock.advance(1 / 60); g.camera.position.x -= Math.sin(yaw) * 0.1; g.camera.position.z -= Math.cos(yaw) * 0.1; g.camera.rotation.y += Math.sin(i / 15) * 0.01;
        for (const s of [g.look]) s.update?.(1 / 60);
        __ur.render(); let sum = 0; for (const p of Object.values(T.pass)) { p.peak = Math.max(p.peak, p.now); sum += p.now; p.now = 0; } worst = Math.max(worst, sum);
      }
      return { pass: T.pass, by: Object.entries(T.by).sort((a, b) => b[1] - a[1]).slice(0, 26), worst };
    }, [v, n]);
    const M = (x) => (x / 1e6).toFixed(2) + ' M', all = Object.values(t.pass);
    console.log(`${quality} ${name}: ${M(all.reduce((a, p) => a + p.tris, 0) / n)} tris, ${Math.round(all.reduce((a, p) => a + p.calls, 0) / n)} calls a frame; worst frame ${M(t.worst)}`);
    for (const [k, p] of Object.entries(t.pass)) console.log(`   ${k.padEnd(14)} ${M(p.tris / n)} mean, ${M(p.peak)} peak, ${(p.calls / n).toFixed(1)} calls`);
    if (args.includes('--by')) for (const [k, x] of t.by) console.log(`      ${(x / n / 1000).toFixed(0).padStart(5)} k  ${k}`);
  }
  for (const e of new Set(errors)) console.log(e.slice(0, 400));
  await browser.close();
}
server?.close();
