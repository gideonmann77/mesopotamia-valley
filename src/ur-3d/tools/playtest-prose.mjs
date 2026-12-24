// The writing over the city, in the running game: a walk through four quarters, with a thought, a place
// card, something read and a line overheard, each seen to come and go; then pictures by day and by night.
//   nice -n 19 node tools/playtest-prose.mjs [--url http://localhost:5180/] [--shots shots/prose]
import { capture, makeContext, openGame } from './playtests/lib.mjs';

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
const url = arg('url', 'http://localhost:5180/'), shots = arg('shots', 'shots/prose');
const game = await openGame(url, { params: { prose: 'full' }, size: [1280, 720], tries: 2 });
const c = makeContext('prose', game, { shots, url }), { page } = game;
const P = () => page.evaluate(() => { const s = __ur.game.system('prose').state; return { ...s, spots: undefined }; });
/** Step until something of this kind shows; the state then, or null. */
async function until(kind, seconds, match) {
  for (let i = 0; i < seconds * 2; i++) { await c.step(30); const s = await P(); if (s.showing?.kind === kind && (!match || match.test(s.showing.trigger))) return s; }
  return null;
}
async function clears(what, seconds = 30) {
  const id = (await P()).showing?.id;
  for (let i = 0; i < seconds * 2; i++) { await c.step(30); if ((await P()).showing?.id !== id) return c.check(true, `${what} clears`); }
  return c.check(false, `${what} clears`);
}
const onGlass = async (sel) => { await page.waitForTimeout(600); return page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const r = e.getBoundingClientRect(); return { text: e.textContent, on: e.classList.contains('on'), in: r.left >= -2 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight, box: [r.left, r.top, r.right, r.bottom].map(Math.round) }; }, sel); };
const pic = async (tag) => { await page.waitForTimeout(600); await capture(page, `${shots}/${tag}.png`, 0); console.log(`${shots}/${tag}.png`); };
/** Stand before a readable that has been settled on a real surface, and look at it. */
async function before(find) {
  const s = await page.evaluate((f) => {
    const sys = __ur.game.system('prose'), s = sys.state.spots.filter((x) => (!f.type || x.type === f.type) && (!f.on || x.on === f.on) && (!f.id || x.id === f.id))[f.nth ?? 0];
    if (!s) return null;
    const d = s.on === 'wall' ? 1.5 : 1.1, g = __ur.game, x = s.x + s.nx * d, z = s.z + s.nz * d;
    __ur.tp(x, Math.max(g.city.heightAt(x, z), s.y > g.city.heightAt(s.x, s.z) + 2.2 ? s.y : -99) + 0.1, z, 0, 0); __ur.step(90);
    return s;
  }, find);
  if (!s) return null;
  await c.step(60);
  const at = await page.evaluate((id) => __ur.game.system('prose').state.spots.find((x) => x.id === id).at, s.id);
  if (!at) return { ...s, at: null };
  await page.evaluate((a) => { const p = __ur.game.player, e = p.eye, dx = a.x - e.x, dy = a.y - e.y, dz = a.z - e.z; p.yaw = Math.atan2(-dx, -dz); p.pitch = Math.atan2(dy, Math.hypot(dx, dz)); __ur.step(2); }, at);
  return { ...s, at };
}
let failed = null;
try {
  await page.evaluate(() => __ur.time(9, 1));
  // ── a walk through four quarters ──
  const met = new Set(), seen = {};
  const quarters = await page.evaluate(() => {
    const g = __ur.game, out = [];
    for (const d of ['old_quarter', 'east_quarter', 'clergy_quarter', 'karum']) {
      const at = { old_quarter: [430, 360], east_quarter: [520, 170], clergy_quarter: [180, 180], karum: [645, 180] }[d], n = g.city.plan.nodes.filter((x) => x.district === d).sort((a, b) => Math.hypot(a.x - at[0], a.z - at[1]) - Math.hypot(b.x - at[0], b.z - at[1]));
      const far = n.find((x) => { const l = Math.hypot(x.x - n[0].x, x.z - n[0].z); return l > 45 && l < 80; });
      const path = far && g.city.findPath({ x: n[0].x, z: n[0].z }, { x: far.x, z: far.z });
      out.push({ d, from: { x: n[0].x, z: n[0].z }, points: path?.points ?? [] });
    }
    return out;
  });
  for (const q of quarters) {
    await page.evaluate(({ x, z }) => { const g = __ur.game; __ur.tp(x, g.city.heightAt(x, z) + 0.1, z, 0, 0); __ur.step(60); }, q.from);
    await page.evaluate((pts) => pt.walkBegin(pts, { sprint: false, reach: 1.2, timeout: 60 }), q.points);
    for (let i = 0; i < 160; i++) {
      const done = await page.evaluate(() => pt.walkMore(30)), s = await P();
      if (s.showing) { met.add(q.d); (seen[s.showing.kind] ??= new Set()).add(s.showing.text); }
      if (done) break;
    }
    await c.release(); await c.seconds(6);
  }
  c.check(met.size === 4, 'every quarter of the walk has something written over it', [...met]);
  c.check(seen.place?.size >= 2, 'place cards on the way', [...(seen.place ?? [])].map((t) => t.slice(0, 40)));
  c.check(seen.thought?.size >= 1, 'a thought on the way', [...(seen.thought ?? [])]);

  // ── a place card ──
  await c.seconds(15);
  await page.evaluate(() => __ur.game.events.emit('place-entered', { place: 'place.dublamah' }));
  const card = await until('place', 25, /dublamah/); c.check(card, 'a card at a named place');
  const cg = await onGlass('.p-card'); c.check(cg?.on && cg.in, 'the card is on the glass, whole', cg);
  await pic('place-day'); await clears('the card');

  // ── a thought against a bright wall, and one by night ──
  await c.seconds(50);
  await page.evaluate(() => { const n = __ur.game.city.nearestNode(430, 360); __ur.time(12, 2); __ur.tp(n.x, __ur.game.city.heightAt(n.x, n.z) + 0.1, n.z, 0, 0); __ur.step(60); });
  const th = await until('thought', 110); c.check(th, 'a thought when he stands still', th?.showing);
  const tg = await onGlass('.p-thought'); c.check(tg?.on && tg.in, 'the thought is on the glass, whole', tg);
  await pic('thought-day'); await clears('the thought');

  // ── something to read, by looking and by the key ──
  let read = null, tried = 0;
  for (; tried < 8 && !read; tried++) {
    const s = await before({ on: 'wall', type: 'scratch', nth: tried }); if (!s?.at) continue;
    read = await until('reading', 4);
    if (!read) { await c.press('use'); read = await until('reading', 2); }
  }
  c.check(read, 'something to read on a wall', { tried, text: read?.showing.text });
  const rg = await onGlass('.p-read'); c.check(rg?.on && rg.in, 'the clay is on the glass, whole', rg);
  await pic('read-wall-day');
  await page.evaluate(() => { const p = __ur.game.player.position, n = __ur.game.city.nearestNode(p.x + 14, p.z); __ur.tp(n.x, __ur.game.city.heightAt(n.x, n.z) + 0.1, n.z); }); await clears('what he read', 4);

  // ── a letter in the street ──
  for (let i = 0, ok = null; i < 6 && !ok; i++) { const s = await before({ type: 'letter', on: 'floor', nth: i }); if (s?.at) { ok = await until('reading', 4); if (ok) { await pic('read-letter'); c.check(true, 'a letter in the street'); } } if (i === 5 && !ok) c.check(false, 'a letter in the street'); }

  // ── the street talks ──
  const heard = await page.evaluate(() => {
    const g = __ur.game, said = (window.__said = []), was = g.npcs.say.bind(g.npcs);
    g.npcs.say = (id, text, o) => { said.push({ id, text, ambient: !!o?.ambient }); was(id, text, o); };
    return g.npcs.all.length;
  });
  await page.evaluate(() => __ur.time(9, 2));
  let over = null;
  for (const [x, z] of [[430, 360], [645, 180], [560, 170], [405, 335]]) {
    if (over) break;
    await page.evaluate(([x, z]) => { const g = __ur.game, n = g.city.nearestNode(x, z); __ur.tp(n.x, g.city.heightAt(n.x, n.z) + 0.1, n.z); __ur.step(120); }, [x, z]);
    for (let i = 0; i < 40 && !over; i++) {
      // Turn toward whoever stands together, as anyone would.
      await page.evaluate(() => {
        const g = __ur.game, p = g.player, l = g.npcs.near(p.position, 11, (n) => n.active && !n.indoors && ['idle', 'talking', 'working'].includes(n.state));
        const a = l.find((n) => l.some((m) => m !== n && Math.hypot(m.position.x - n.position.x, m.position.z - n.position.z) < 3.4)) ?? l[0];
        if (a) { p.yaw = Math.atan2(-(a.position.x - p.eye.x), -(a.position.z - p.eye.z)); p.pitch = 0; } else p.yaw += 0.8;
      });
      over = await until('overheard', 1) ?? null;
    }
  }
  c.check(over, 'a line overheard', over?.showing);
  if (over) { await c.step(20); const lab = await page.evaluate(() => { const s = __ur.game.system('ui'); return { said: window.__said.filter((x) => x.text === __ur.game.system('prose').state.showing?.text), bottom: [...document.querySelectorAll('.subs .sub')].map((e) => e.textContent) }; }); c.check(lab.said[0]?.ambient && !lab.bottom.some((t) => t.includes(over.showing.text)), 'it hangs over the speaker, not at the bottom', lab); await pic('overheard-day'); await clears('the overheard line'); }

  // ── a page of his own ──
  await c.seconds(62); await page.evaluate(() => { __ur.game.events.emit('slept', { day: 5 }); });
  const pg = await until('chapter', 60); c.check(pg, 'a page in the morning', pg?.showing);
  const pgl = await onGlass('.p-card'); c.check(pgl?.on && pgl.in, 'the page is on the glass, whole', pgl);
  await pic('page-day'); await clears('the page', 40);

  // ── by night ──
  await page.evaluate(() => { const n = __ur.game.city.nearestNode(430, 360); __ur.time(22, 3); __ur.tp(n.x, __ur.game.city.heightAt(n.x, n.z) + 0.1, n.z, 0, 0); __ur.step(60); });
  c.check(await until('thought', 110), 'a thought by night'); await pic('thought-night'); await clears('it');
  for (let i = 2, ok = null; i < 9 && !ok; i++) { const s = await before({ on: 'wall', type: 'notice', nth: i }); if (s?.at) { ok = await until('reading', 4); if (ok) { await pic('read-night'); c.check(true, 'a notice by night'); } } }

  // ── the watch after him: silence ──
  await page.evaluate(() => { const g = __ur.game; g.heat.add(g.heat.level >= 2 ? 0 : 60, 'playtest'); __ur.step(30); g.events.emit('district-entered', { district: 'south_quarter', previous: null }); });
  const lv = await page.evaluate(() => __ur.game.heat.level); let spoke = 0;
  if (lv >= 2) { for (let i = 0; i < 16; i++) { await c.step(30); const h = await page.evaluate(() => __ur.game.heat.level); if (h >= 2 && (await P()).showing) spoke++; } c.check(!spoke, 'nothing is shown while the watch is after him', lv); }
  await page.evaluate(() => __ur.game.heat.clear());

  // ── the collection ──
  await page.keyboard.press('KeyB'); await page.waitForTimeout(200);
  const w = await page.evaluate(() => ({ open: __ur.game.system('prose').state.open, paused: __ur.game.paused, tabs: document.querySelector('.w-tabs')?.textContent }));
  c.check(w.open && w.paused, 'the Writings open with B, and the city waits', w); await pic('writings');
  await page.keyboard.press('KeyD'); await page.waitForTimeout(100); await pic('writings-places');
  await page.keyboard.press('KeyB'); const cl = await page.evaluate(() => ({ open: __ur.game.system('prose').state.open, paused: __ur.game.paused }));
  c.check(!cl.open && !cl.paused, 'and close again', cl);

  // ── every readable near a long walk settles on something solid ──
  const set = await page.evaluate(async () => {
    const sys = __ur.game.system('prose'), out = { tried: 0, settled: 0, lost: [] };
    for (const s of sys.state.spots.filter((_, i) => i % 6 === 0)) {
      const d = 1.6, x = s.x + s.nx * d, z = s.z + s.nz * d; __ur.tp(x, (s.y > __ur.game.city.heightAt(x, z) + 2.4 ? s.y : __ur.game.city.heightAt(x, z)) + 0.1, z); __ur.step(150);
      const n = sys.state.spots.find((q) => q.id === s.id); out.tried++; if (n.at) out.settled++; else out.lost.push(`${s.type} ${s.on} ${s.x.toFixed(0)},${s.z.toFixed(0)}`);
    }
    return out;
  });
  c.check(set.settled >= set.tried * 0.85, 'what is to be read lies on real walls and ground', set);
  c.check(!c.errors.length, 'no errors in the page', c.errors.slice(0, 3));
} catch (e) { failed = e; } finally { await game.browser.close(); }
for (const k of c.checks) console.log(`${k.ok ? 'ok  ' : 'FAIL'} ${k.msg}${k.detail === undefined ? '' : `  ${JSON.stringify(k.detail).slice(0, 300)}`}`);
if (failed) console.log(`stopped: ${failed.message}`);
process.exit(failed || c.checks.some((k) => !k.ok) ? 1 : 0);
