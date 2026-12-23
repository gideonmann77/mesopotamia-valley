// Draw calls and triangles in ten views against the "high" budget of architecture.md §4, and the
// cost of the fixed step. Also keeps the numbers of the performance probe (ctx.data) for the record.
import { viewHelpers } from './views.mjs';
export const params = { quality: 'high' };
export const size = [1280, 720];
const CALLS = 600, TRIS = 1.8e6, STEP = 4;
export async function run(ctx) {
  await ctx.ur(viewHelpers);
  const views = (await ctx.ur(() => pt.views())).slice(0, 10), rows = [];
  // First the step, in every place, before anything is drawn: with no GPU the drawing is done by the
  // same processors, and goes on after render() returns, so a step timed beside it measures that.
  for (const v of views) {
    rows.push(await ctx.ur((v) => {
      const g = __ur.game, all = [], per = {}; pt.stage(v); __ur.hold('forward', true); __ur.hold('sprint', true);
      for (let i = 0; i < 300; i++) { const t = performance.now(); __ur.step(1); all.push(performance.now() - t); }
      pt.letGo(); for (const [k, ms] of g.cost) if (ms > 0.02) per[k] = +ms.toFixed(2);
      all.sort((a, b) => a - b); const w = g.physics.world;
      return { view: v.name, step: +all[150].toFixed(2), mean: +(all.reduce((a, b) => a + b, 0) / 300).toFixed(2), p95: +all[285].toFixed(2), worst: +all[299].toFixed(1), colliders: w?.colliders?.len?.() ?? null, per: Object.fromEntries(Object.entries(per).sort((a, b) => b[1] - a[1])) };
    }, v));
  }
  for (const [i, v] of views.entries()) {
    await ctx.ur((v) => pt.stage(v), v);
    Object.assign(rows[i], await ctx.ur(() => { __ur.render(); return __ur.measure(); }));
  }
  const heap = await ctx.ur(() => { globalThis.gc?.(); return performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null; });
  ctx.data = { cpus: ctx.cpus, loadMs: ctx.loadMs, init: ctx.init, heapMB: heap, rows };
  for (const r of rows) ctx.note(`${r.view}: ${r.calls} calls, ${(r.tris / 1e6).toFixed(2)} M tris a frame (view alone ${r.viewCalls} / ${(r.viewTris / 1e6).toFixed(2)} M); step median ${r.step}, mean ${r.mean}, p95 ${r.p95}, worst ${r.worst} ms, ${r.colliders} colliders; ${JSON.stringify(r.per)}`);
  const over = (f) => rows.filter(f);
  const calls = over((r) => r.calls > CALLS), tris = over((r) => r.viewTris > TRIS), mean = rows.reduce((a, r) => a + r.step, 0) / rows.length;
  ctx.check(!calls.length, `no view takes more than ${CALLS} draw calls a frame, shadows and all`, calls.map((r) => `${r.view} ${r.calls}`));
  ctx.check(!tris.length, `no view has more than ${TRIS / 1e6} M triangles in it`, tris.map((r) => `${r.view} ${(r.viewTris / 1e6).toFixed(2)} M`));
  ctx.check(mean < STEP, `the fixed step costs under ${STEP} ms on average`, `${mean.toFixed(2)} ms (median step, mean of the ten places); worst place ${Math.max(...rows.map((r) => r.step)).toFixed(2)} ms`);
}
