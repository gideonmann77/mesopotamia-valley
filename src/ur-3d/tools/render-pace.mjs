// The fallback for slow machines, forced: tell the look that frames take 60 ms and watch it give up
// resolution, then one tier, then rest; and that switching tiers and resizing leave nothing behind.
//   node tools/render-pace.mjs [--dir built]
import { openGame } from './playtests/lib.mjs';
import { serve } from './render-lib.mjs';
const args = process.argv.slice(2), dir = args.indexOf('--dir') >= 0 ? args[args.indexOf('--dir') + 1] : null;
const server = dir ? await serve(dir) : null, { page, browser, errors } = await openGame(server?.url ?? 'http://localhost:5180/', { params: { quality: 'medium' }, size: [640, 360], tries: 2 });
let bad = 0; const check = (ok, what, detail = '') => { console.log(`${ok ? 'pass' : 'FAIL'}  ${what}  ${detail}`); if (!ok) bad++; };
await page.evaluate(() => { const gl = __ur.game.renderer.getContext(); for (const k of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) gl[k] = () => {}; const g = __ur.game; window.__toasts = []; const t = g.ui.toast.bind(g.ui); g.ui.toast = (m, k) => { window.__toasts.push(m); t(m, k); }; window.__log = []; });
const r = await page.evaluate(() => {
  const g = __ur.game, L = g.look, seen = []; let last = '';
  for (let i = 0; i < 4000; i++) { L.pace(60); const now = `${g.settings.quality} ×${L.paceScale}`; if (now !== last) { seen.push(`${(i * 0.06).toFixed(1)} s ${now}`); last = now; } }
  __ur.render();
  return { seen, toasts: window.__toasts, quality: g.settings.quality, shadows: g.settings.shadows, post: g.settings.post };
});
console.log('  ' + r.seen.join('\n  '));
check(r.quality === 'low' && !r.shadows && !r.post, 'medium at 60 ms a frame ends on low', JSON.stringify(r));
check(r.toasts.filter((t) => /Graphics set to low for speed/.test(t)).length === 1, 'and says so once');
const mem = await page.evaluate(() => {
  const g = __ur.game, L = g.look, out = [], set = (q, s, p) => { Object.assign(g.settings, { quality: q, shadows: s, post: p }); g.events.emit('settings-changed', {}); __ur.render(); __ur.render(); };
  for (let i = 0; i < 4; i++) { set('high', true, true); set('medium', true, true); set('low', false, false); set('high', true, true); out.push({ textures: g.renderer.info.memory.textures, programs: g.renderer.info.programs.length }); }
  g.settings.volume = 0.5; const was = L.post; g.events.emit('settings-changed', {}); out.push({ kept: L.post === was });
  return out;
});
// n8ao keeps a 96 × 81 table for each of its lives (30 kB): two a round are its, more would be ours.
check(mem[3].textures - mem[1].textures <= 4 && mem[3].programs <= mem[1].programs + 1, 'switching tiers back and forth leaves nothing of size behind', JSON.stringify(mem.slice(0, 4)));
check(mem[4].kept, 'a change that is not ours (volume) rebuilds nothing');
await page.setViewportSize({ width: 900, height: 500 }); await page.waitForTimeout(300);
const size = await page.evaluate(() => { __ur.render(); const g = __ur.game, c = g.look.post.composer.inputBuffer; const v = { x: 0, y: 0, set(x, y) { this.x = x; this.y = y; return this; }, floor() { return this; }, multiplyScalar(k) { this.x *= k; this.y *= k; return this; } }; const e = g.renderer.domElement; return { target: [c.width, c.height], canvas: [e.width, e.height] }; });
check(size.target[0] === size.canvas[0] && size.target[1] === size.canvas[1], 'resizing the window resizes the post targets', JSON.stringify(size));
for (const e of new Set(errors)) { console.log(e.slice(0, 500)); bad++; }
await browser.close(); server?.close(); process.exit(bad ? 1 : 0);
