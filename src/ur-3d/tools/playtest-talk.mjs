// Talking to people, in the running game: npx vite in one shell, then
//   nice -n 19 node tools/playtest-talk.mjs [--url http://localhost:5180/]
// The talking is done with real keys (E, T, 1 to 4, Escape); getting to people is by teleport.
import { capture, makeContext, openGame } from './playtests/lib.mjs';
import { mkdirSync } from 'node:fs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i < 0 ? d : process.argv[i + 1]; };
const url = arg('--url', 'http://localhost:5180/'), DIR = 'shots/talk';
mkdirSync(DIR, { recursive: true });
const game = await openGame(url, { params: { quality: 'medium' }, size: [1280, 720], tries: 2 }), { page } = game;
const ctx = makeContext('talk', game, { shots: DIR, url });
/** The page's own layer goes by drawn frames, of which there are few here. */
const shot = async (tag) => { await ctx.ur(() => { for (let k = 0; k < 12; k++) __ur.render(); }); return capture(page, `${DIR}/${tag}.png`, 1); };
const state = () => ctx.ur(() => { const g = __ur.game, s = g.system('talk').state; return { ...s, options: s.options.map((o) => o.text), ids: s.options.map((o) => o.id), prompt: g.interact.current?.id ?? null, text: g.interact.current?.prompt() ?? null, heading: g.ui.heading ? { id: g.ui.heading.id, title: g.ui.heading.title } : null, said: pt.log.filter((l) => l.k === 'npc-spoke' && l.npc === window.who).map((l) => l.text) }; });
/** A real key, then a few steps for the game to take it. */
const key = async (k, steps = 6) => { await page.keyboard.down(k); await ctx.step(2); await page.keyboard.up(k); await ctx.step(steps); return state(); };
/** Stand before somebody, looking at his chest. Returns him, or null. */
const before = (pick, dist = 1.9) => ctx.ur(([src, dist]) => {
  const g = __ur.game, f = new Function('n', 'g', `return (${src})(n, g)`);
  pt.letGo(); g.heat.clear();
  for (const n of g.npcs.all.filter((q) => !q.indoors && !q.scripted && ['idle', 'working', 'talking', 'walking'].includes(q.state) && f(q, g))) {
    const at = { ...n.position };
    for (let k = 0; k < 12; k++) {
      const a = n.yaw + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.5, x = at.x - Math.sin(a) * dist, z = at.z - Math.cos(a) * dist, y = g.city.heightAt(x, z);
      if (Math.abs(y - at.y) > 0.6 || g.physics.capsuleBlocked({ x, y: y + 0.12, z }, 0.3, 1.5, 1) || !pt.clear({ x, y: y + 1.5, z }, { x: at.x, y: at.y + 1.3, z: at.z })) continue;
      __ur.tp(x, y + 0.05, z, 0, 0); __ur.step(20);
      // He may have gone on a little: step up to him again.
      const p = n.position; if (pt.flat(p, g.player.position) > 2.7 || n.indoors) break;
      pt.face({ x: p.x, y: p.y + (n.looks.age === 'child' ? 0.8 : 1.35), z: p.z }); __ur.step(12);
      if (g.system('talk').state.target !== n.id) continue;
      window.who = n.id; pt.log.length = 0;
      return { id: n.id, name: n.name, person: n.person, role: n.role };
    }
  }
  return null;
}, [pick.toString(), dist]);
/** Begin: E if it is his, else T. */
const begin = async () => { const s = await state(); return s.prompt === 'npc:talk' ? key('e') : key('t'); };
const start = (h, d = 2) => ctx.ur(([h, d]) => { const g = __ur.game; if (g.jobs.active) g.jobs.abandon(); __ur.time(h, d); g.heat.clear(); pt.hear(['npc-spoke', 'crime', 'job-started']); __ur.step(120); }, [h, d]);

try {
  await ctx.ur(() => window.__urJobs?.finish?.('opening') ?? __ur.game.jobs.complete('opening'));
  await start(10);
  await page.waitForFunction(() => __ur.game.system('talk').state.writer, null, { timeout: 30000 }).catch(() => {});
  ctx.check((await state()).writer, 'the writer\'s lines are loaded');

  // A neighbour with a name.
  let who = await before((n) => n.person && n.role === 'townsperson' && n.looks.age !== 'child' && n.regard > -10);
  ctx.expect(who, 'a named neighbour is about');
  let s = await state(); ctx.check(/^Talk to /.test(s.text ?? '') || s.prompt, 'the prompt offers him', s); await shot('1-prompt');
  s = await begin(); ctx.expect(s.with === who.id && s.said.length === 1 && s.options.length >= 3, `${who.name} speaks, and there are answers`, s); ctx.note(`${who.name}: ${s.said[0]}`);
  await shot('2-greeting');
  s = await key('1'); ctx.check(s.said.length >= 2, '1 is answered', s); ctx.note(`Who are you? ${s.said.at(-1)}`); await ctx.step(40); await shot('3-who');
  const turned = await ctx.ur(() => { const g = __ur.game, y = g.player.yaw, t = g.clock.elapsed; g.input.addVirtualLook(0.2, 0); __ur.step(30); const o = { look: Math.abs(g.player.yaw - y), time: g.clock.elapsed - t }; g.input.addVirtualLook(-0.2, 0); __ur.step(10); return o; });
  ctx.check(turned.look > 0.1 && turned.time > 0, 'the world goes on and he can look about', turned);
  s = await state(); let i = s.ids.indexOf('work'); s = await key(String(i + 1)); await ctx.step(420); s = await state();
  ctx.check(s.heading || /tomorrow|sunrise|work/i.test(s.said.join(' ')), 'asked for work, he names somebody and the compass is set', s); ctx.note(`Is there work? ${s.said.slice(-3).join(' | ')} [compass: ${s.heading?.title}]`); await shot('4-work');
  i = s.ids.indexOf('where'); s = await key(String(i + 1)); ctx.check(s.ids.every((q) => /^where:|more|back/.test(q)), 'which place?', s); await shot('5-where');
  s = await key('2', 30); ctx.check(s.heading?.id?.startsWith('talk:'), 'he points and the compass is set', s); ctx.note(`Where? ${s.said.at(-1)}`); await shot('6-pointing');
  const n0 = s.said.length;
  await page.keyboard.down('s'); await ctx.step(200); await page.keyboard.up('s'); await ctx.step(10); s = await state();
  ctx.check(s.with === null && s.options.length === 0 && s.said.length > n0, 'walking off ends it with a farewell', s); ctx.note(`Farewell: ${s.said.at(-1)}`);
  const order = await ctx.ur(() => __ur.game.npcs.orderOf(window.who).kind); ctx.check(order === 'default', 'and he goes about his day', order);

  // A keeper at his stall: E may be a sale; T speaks to him either way.
  await start(10.5);
  who = await before((n, g) => n.role === 'vendor' && g.city.anchors('stall').some((a) => g.npcs.keeperOf(a.id) === n.id && Math.hypot(a.x - n.position.x, a.z - n.position.z) < 3), 2.4);
  if (ctx.check(who, 'a stallholder is at his stall')) { await shot('7-stall-prompt'); s = await begin(); ctx.check(s.with === who.id && s.options.length >= 3, 'the stallholder talks', s); s = await key('1'); await ctx.step(30); await shot('8-stall'); ctx.note(`${who.name}: ${s.said.join(' | ')}`); s = await key('t'); ctx.check(s.with === null, 'T ends it', s); }

  // A child.
  who = await before((n) => n.looks.age === 'child', 1.7);
  if (ctx.check(who, 'a child is about')) { s = await begin(); ctx.check(s.with === who.id, 'the child talks', s); s = await key('3'); await ctx.step(30); await shot('9-child'); ctx.note(`${who.name} (child): ${s.said.join(' | ')}`); await key('t'); }

  // A watchman, first at peace, then after a cry.
  who = await before((n) => n.role === 'watch');
  if (ctx.check(who, 'a watchman is about')) { s = await begin(); ctx.check(s.with === who.id && s.options.length >= 3, 'the watchman talks', s); await ctx.step(30); await shot('10-watch'); ctx.note(`${who.name} (watch): ${s.said.join(' | ')}`); await key('t'); }

  // Somebody with work: the talk hands it over to the jobs.
  await start(9, 3);
  await ctx.ur(() => __ur.step(120));
  who = await before((n, g) => n.person && g.jobs.all.some((j) => j.state === 'available' && j.giver === n.person), 1.8) ?? await ctx.ur(() => { // not in the street yet: go to where the first of them stands
    const g = __ur.game, j = g.jobs.all.find((q) => q.state === 'available' && g.npcs.byPerson(q.giver)), n = j && g.npcs.byPerson(j.giver); if (!n) return null;
    for (let k = 0; k < 3; k++) { const p = n.position; __ur.tp(p.x + 1.2, g.city.heightAt(p.x + 1.2, p.z + 1.2) + 0.1, p.z + 1.2, 0, 0); __ur.step(120); } pt.face({ x: n.position.x, y: n.position.y + 1.3, z: n.position.z }); __ur.step(12); window.who = n.id; pt.log.length = 0; return { id: n.id, name: n.name };
  });
  if (ctx.check(who, 'a giver is about')) {
    s = await state(); ctx.check(s.prompt?.startsWith('job:take'), 'E is still the job\'s', s); await shot('11-giver-prompt');
    s = await key('t'); ctx.check(s.with === who.id && s.ids[0] === 'job', 'T speaks to him, and his work comes first', s);
    s = await key('1'); ctx.check(s.ids[0] === 'job:yes', 'he tells of it', s); await ctx.step(30); await shot('12-giver'); ctx.note(`${who.name} (job): ${s.said.join(' | ')}`);
    s = await key('1'); const job = await ctx.ur(() => __ur.game.jobs.active?.title ?? null); ctx.check(job && s.with === null, 'taking it starts the job and ends the talk', { job, s });
    await ctx.ur(() => __ur.game.jobs.abandon());
  }

  // Broken off by a crime; refused with the hunt on.
  await start(11, 3);
  who = await before((n) => n.role !== 'watch' && n.role !== 'soldier' && n.looks.age !== 'child');
  s = await begin(); ctx.check(s.with === who.id, 'another talks', s);
  await ctx.ur(() => __ur.game.events.emit('crime', { kind: 'theft', at: { ...__ur.game.player.position } })); await ctx.step(6); s = await state(); ctx.check(s.with === null, 'a theft breaks it off', s);
  await ctx.ur(() => { __ur.game.heat.clear(); __ur.game.heat.add(30, 'test'); __ur.step(2); }); s = await begin(); ctx.check(s.with === null, 'nobody knows a hunted man', s); ctx.note(`Hunted: ${s.said.at(-1)}`); await ctx.step(10); await shot('13-hunted');

  // What it costs: a talk open and shut, per step.
  await start(12, 3);
  const cost = await ctx.ur(() => { const t = __ur.game.system('talk'), a = performance.now(); for (let k = 0; k < 6000; k++) t.fixedUpdate(1 / 60); return (performance.now() - a) / 6000; }); ctx.note(`fixed step with nobody spoken to: ${cost.toFixed(4)} ms`); ctx.check(cost < 0.05, 'it costs next to nothing', cost);
  ctx.check(!game.errors.length, 'no errors on the page', game.errors);
} catch (e) { ctx.checks.push({ ok: false, msg: e.message }); await shot('failure').catch(() => {}); }
await game.browser.close();
for (const n of ctx.notes) console.log(`  ${n}`);
const bad = ctx.checks.filter((c) => !c.ok);
for (const c of bad) console.log(`FAIL ${c.msg} ${c.detail === undefined ? '' : JSON.stringify(c.detail).slice(0, 700)}`);
console.log(`${ctx.checks.length - bad.length}/${ctx.checks.length} passed`);
process.exit(bad.length ? 1 : 0);
