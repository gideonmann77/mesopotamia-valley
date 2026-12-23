// Whose are the draw calls? For each of the twelve tour views, on each tier: calls and triangles by module, the view
// of the scene apart from the shadow maps, with drawing itself switched off (three still counts), so it is quick.
//   node tools/perf-census.mjs [--url U] [--quality high,medium] [--view a,b] [--by] [--top 25] [--out shots/perf/census.json]
// Every view is first let settle: `step(n)` gives the modules one `update` however large n is, and those that build a
// few milliseconds a frame (houses) would otherwise be counted half built. "Shadow" is the mean of 24 frames (the
// wide maps are not drawn every frame); "worst" is the dearest single frame of the 24, everything counted.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { setPriority } from 'node:os';
import { openGame } from './playtests/lib.mjs';
import { viewHelpers } from './playtests/views.mjs';
setPriority(19);
const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const want = opt('view')?.split(','), out = opt('out', 'shots/perf/census.json'), all = [], BUDGET = { high: [600, 1.8e6], medium: [400, 0.9e6], low: [250, 0.4e6] };
let over = 0;
for (const quality of opt('quality', 'high,medium').split(',')) {
  const { page, browser, errors, init, loadMs } = await openGame(opt('url', 'http://localhost:5180/'), { params: { quality }, size: [1280, 720], tries: 3 });
  try {
    console.log(`\n== ${quality}: ready in ${loadMs} ms; init ${Object.entries(init).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${k} ${v}`).join(', ')}`);
    await page.evaluate(viewHelpers);
    await page.evaluate(() => {
      const g = __ur.game, r = g.renderer, gl = r.getContext(), info = r.info.render, real = r.renderBufferDirect, noop = () => {};
      window.__draw = { off: {}, ext: {} };
      for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) gl[k] = noop;
      const ext = gl.getExtension('WEBGL_multi_draw'); window.__multi = !!ext;
      if (ext) for (const k of ['multiDrawElementsWEBGL', 'multiDrawArraysWEBGL', 'multiDrawElementsInstancedWEBGL', 'multiDrawArraysInstancedWEBGL']) ext[k] = noop;
      const RULES = [[/^houses/, 'houses'], [/^(city|ground|water|bridges)/, 'city'], [/^monuments/, 'monuments'], [/^(scenery|far palms)/, 'scenery'], [/^props/, 'props'], [/^people/, 'npc'], [/^boat/, 'boats'], [/^(sky|stars|lights|lamp|bursts|smoke|motes|particles)/, 'render'], [/^(twenty|sling|find)/, 'pursuits']];
      const owner = (o) => { const seen = []; for (let q = o; q; q = q.parent) { if (q.userData?.module) return q.userData.module; if (q.name) { for (const [re, m] of RULES) if (re.test(q.name)) return m; seen.push(q.name); } } return 'other'; };
      const T = (window.__tally = { on: false, rows: {}, by: {}, frame: 0 }), who = new WeakMap();
      r.renderBufferDirect = function (cam, scene, geo, mat, obj, group) {
        const t = info.triangles, c = info.calls; real.call(this, cam, scene, geo, mat, obj, group);
        if (!T.on) return;
        const dt = info.triangles - t, dc = info.calls - c, pass = scene === null ? 'shadow' : cam === g.camera ? 'view' : 'screen';
        T.frame += dc; T.tris += dt;
        let m = who.get(obj); if (!m) who.set(obj, (m = pass === 'screen' ? 'post' : owner(obj)));
        const q = ((T.rows[m] ??= {})[pass] ??= [0, 0]); q[0] += dc; q[1] += dt;
        const n = `${pass} ${m} · ${(obj.name || obj.parent?.name || obj.type).replace(/-?[\d.]+,-?[\d.]+/g, '').trim()} [${(Array.isArray(mat) ? mat[0] : mat)?.name || ''}]`, b = (T.by[n] ??= [0, 0]); b[0] += dc; b[1] += dt;
      };
    });
    if (!(await page.evaluate(() => window.__multi))) console.log('   (no WEBGL_multi_draw here: batches count one call for every thing in them)');
    const views = (await page.evaluate(() => pt.views())).filter((v) => !want || want.includes(v.name));
    for (const v of views) {
      await page.evaluate((v) => pt.stage(v), v);
      const t = await page.evaluate((N) => {
        const g = __ur.game, T = window.__tally, count = () => { let n = 0; g.scene.traverse(() => n++); return n; };
        // Settle: until the scene has not grown for forty updates.
        let was = -1, calm = 0; for (let i = 0; i < 900 && calm < 40; i++) { __ur.step(1); const n = count(); calm = n === was ? calm + 1 : 0; was = n; }
        // Standing in the view, whatever the settling did.
        const p = g.player; for (let i = 0; i < 4; i++) __ur.render();
        T.rows = {}; T.by = {}; T.on = true; let worst = 0, worstT = 0, sum = 0, ms = 0;
        for (let i = 0; i < N; i++) { T.frame = 0; T.tris = 0; g.look.update?.(1 / 60); const t0 = performance.now(); __ur.render(); ms += performance.now() - t0; sum += T.frame; worst = Math.max(worst, T.frame); worstT = Math.max(worstT, T.tris); }
        T.on = false;
        const mean = (o) => { for (const k in o) if (Array.isArray(o[k])) o[k] = o[k].map((x) => x / N); else mean(o[k]); return o; };
        return { rows: mean(T.rows), by: mean(T.by), worst, worstT, ms: ms / N, at: { ...p.position } };
      }, 24);
      const S = (pass, i) => Object.values(t.rows).reduce((a, r) => a + (r[pass]?.[i] ?? 0), 0), M = (x) => (x / 1e6).toFixed(2);
      const row = { quality, view: v.name, viewCalls: Math.round(S('view', 0)), viewTris: Math.round(S('view', 1)), shadowCalls: Math.round(S('shadow', 0)), shadowTris: Math.round(S('shadow', 1)), screen: Math.round(S('screen', 0)), worst: t.worst, worstTris: t.worstT, drawMs: +t.ms.toFixed(2), rows: t.rows, by: t.by };
      all.push(row);
      const [bc, bt] = BUDGET[quality], bad = row.worst > bc || row.viewTris > bt; if (bad) over++;
      console.log(`${quality} ${v.name.padEnd(15)} view ${String(row.viewCalls).padStart(4)} calls ${M(row.viewTris)} M | shadow ${String(row.shadowCalls).padStart(3)} calls ${M(row.shadowTris)} M | post ${row.screen} | worst frame ${row.worst} calls ${M(row.worstTris)} M | ${row.drawMs} ms of script ${bad ? ' OVER' : ''}`);
      const mods = Object.entries(t.rows).sort((a, b) => (b[1].view?.[0] ?? 0) + (b[1].shadow?.[0] ?? 0) - (a[1].view?.[0] ?? 0) - (a[1].shadow?.[0] ?? 0));
      console.log('     ' + mods.map(([m, r]) => `${m} ${Math.round(r.view?.[0] ?? r.screen?.[0] ?? 0)}/${Math.round((r.view?.[1] ?? 0) / 1000)}k${r.shadow ? `+${Math.round(r.shadow[0])}/${Math.round(r.shadow[1] / 1000)}k` : ''}`).join('  '));
      if (args.includes('--by')) for (const [k, b] of Object.entries(t.by).sort((a, b) => b[1][args.includes('--tris') ? 1 : 0] - a[1][args.includes('--tris') ? 1 : 0]).slice(0, Number(opt('top', 25)))) console.log(`      ${b[0].toFixed(1).padStart(6)} calls ${(b[1] / 1000).toFixed(0).padStart(5)} k  ${k}`);
    }
    const heap = await page.evaluate(() => { globalThis.gc?.(); return performance.memory ? Math.round(performance.memory.usedJSHeapSize / 1048576) : null; });
    console.log(`${quality}: heap ${heap} MB after the tour`);
    all.push({ quality, heapMB: heap, init, loadMs });
    for (const e of new Set(errors)) console.log('[error] ' + e.slice(0, 300));
  } finally { await browser.close(); }
}
mkdirSync(dirname(out), { recursive: true }); writeFileSync(out, JSON.stringify(all, null, 1));
console.log(`\n${over} views over budget; written to ${out}`);
