// Jobs playtest (docs/v2/play.md §7): drives the real game in headless Chromium.
//   node tools/playtest-jobs.mjs [--url http://localhost:5180/] [--shots] [--only opening,offer,carry,start,play,ride,leads,reload,scenes] [--skip a,b]
// The opening and the oil jar are played by real input (look, walk, sprint, jump, E); the other jobs
// by the jobs module's own autopilot, which teleports between goals and acts there.
// Exit code 0 only if every check passes.
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const shots = args.includes('--shots'), only = opt('only')?.split(',');
const want = (k) => !only || only.includes(k);
let failed = 0;
const check = (name, ok, got) => { if (!ok) failed++; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}  (${typeof got === 'object' ? JSON.stringify(got) : got})`); };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
async function boot(params) {
  const url = new URL(opt('url', 'http://localhost:5180/'));
  for (const [k, v] of Object.entries({ tool: '1', quality: 'low', ...params })) url.searchParams.set(k, v);
  if (opt('skip')) url.searchParams.set('skip', opt('skip'));
  const page = await browser.newPage({ viewport: { width: 1120, height: 630 } });
  page.setDefaultTimeout(600000);
  page.errors = [];
  page.on('pageerror', (e) => page.errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') page.errors.push(m.text()); });
  await page.addInitScript(() => { window.WebSocket = class extends EventTarget { send() {} close() {} }; });
  await page.goto(url.href);
  await page.waitForFunction(() => (window.__ur && window.__ur.ready) || window.__bootError, null, { timeout: 300000 });
  const bad = await page.evaluate(() => window.__bootError ? String(window.__bootError) : null);
  if (bad) throw new Error('boot: ' + bad);
  await tools(page);
  return page;
}
/** The scripted player's hands and feet, put into the page. */
async function tools(page) {
  await page.evaluate(() => {
    const u = window.__ur, g = u.game, J = window.__urJobs, KEYS = ['forward', 'back', 'left', 'right', 'sprint', 'jump', 'crouch', 'use'];
    const T = (window.T = {
      log: [], subs: [],
      letGo() { for (const k of KEYS) u.hold(k, false); },
      p: () => ({ ...g.player.position }),
      d: (q) => Math.hypot(q.x - g.player.position.x, q.z - g.player.position.z),
      face(q, up = 0) { const e = g.player.eye, dx = q.x - e.x, dz = q.z - e.z; g.player.yaw = Math.atan2(-dx, -dz); g.player.pitch = Math.atan2(q.y + up - e.y, Math.hypot(dx, dz)); },
      floor(x, y, z) { const h = g.physics.raycast({ x, y: y + 0.8, z }, { x: 0, y: -1, z: 0 }, 30, 1); return h ? h.point.y : -99; },
      stats: { jumps: 0, stuck: 0, falls: 0 },
      /** One step of a player making for a point: jumps gaps ahead and what stops him. */
      toward(q, run, gaps) {
        const P = g.player, p = P.position, dx = q.x - p.x, dz = q.z - p.z, d = Math.hypot(dx, dz) || 1;
        T.n = (T.n ?? 0) + 1;
        if (P.mount !== null) {
          // A donkey is steered with left and right, whatever the rider looks at.
          const b = g.animals.all.find((q) => q.id === P.mount); let e = (Math.atan2(-dx, -dz) - b.yaw) % (2 * Math.PI);
          if (e > Math.PI) e -= 2 * Math.PI; else if (e < -Math.PI) e += 2 * Math.PI;
          u.hold('left', e > 0.12); u.hold('right', e < -0.12); u.hold('forward', true); u.hold('sprint', Math.abs(e) < 0.6);
          // Nose against something: back off and come at it from the other side.
          T.balk = Math.abs(b.speed) < 0.4 ? (T.balk ?? 0) + 1 : 0;
          if (T.balk > 40 && !(T.back > 0)) { T.back = 70; T.sway = T.sway === 'left' ? 'right' : 'left'; }
          if (T.back > 0) { T.back--; T.balk = 0; u.hold('sprint', false); u.hold('forward', false); u.hold('back', true); u.hold('left', T.sway === 'left'); u.hold('right', T.sway === 'right'); if (!T.back) u.hold('back', false); }
          u.step(1); return;
        }
        T.face({ x: q.x, y: P.eye.y, z: q.z });
        u.hold('forward', true); u.hold('sprint', !!run);
        if (gaps && P.grounded && T.floor(p.x + (dx / d) * 0.55, p.y, p.z + (dz / d) * 0.55) < p.y - 1.2 && d > 1.2) { u.press('jump'); T.stats.jumps++; }
        if (P.mount === null && P.grounded && T.n - (T.hopAt ?? -99) > 25 && g.physics.raycast({ x: p.x, y: p.y + 0.35, z: p.z }, { x: dx / d, y: 0, z: dz / d }, 0.75, 1) && !g.physics.raycast({ x: p.x, y: p.y + 1.7, z: p.z }, { x: dx / d, y: 0, z: dz / d }, 0.9, 1)) { T.hopAt = T.n; u.press('jump'); T.stats.jumps++; }
        if (T.n % 45 === 0) {
          if (T.was && Math.hypot(T.was.x - p.x, T.was.z - p.z) < 0.35) { T.stats.stuck++; T.side = T.stats.stuck % 2 ? 'left' : 'right'; T.sideN = 40; if (P.mount === null) u.press('jump'); }
          T.was = { ...p };
        }
        if (T.sideN > 0) { T.sideN--; u.hold(T.side, true); if (!T.sideN) { u.hold('left', false); u.hold('right', false); } }
        u.step(1);
      },
      /** Through points by foot; stops when `stop()` says so. */
      follow(pts, o = {}) {
        let i = 0;
        for (let n = 0; n < (o.steps ?? 6000); n++) {
          if (o.stop?.()) { T.letGo(); return 'stopped'; }
          while (i < pts.length && T.d(pts[i]) < (o.r ?? 0.9)) i++;
          if (i >= pts.length) { T.letGo(); return 'there'; }
          T.toward(pts[i], o.run, o.gaps);
        }
        T.letGo(); return `gave up at ${i}/${pts.length}`;
      },
      way(q) { return g.city.findPath(g.player.position, q)?.points ?? [q]; },
      use(q, steps) { T.letGo(); T.face(q); u.step(2); if (steps) { u.hold('use', true); u.step(steps); u.hold('use', false); u.step(2); } else { u.press('use'); u.step(3); } },
      now: () => ({ job: g.jobs.active?.id ?? null, step: J?.step() ?? null, line: g.jobs.active?.objective ?? null }),
      npc: (person) => g.npcs.byPerson(person),
      /** Play the active job by its autopilot through a list of exits. */
      play(id, exits) {
        const from = T.log.length, trail = [];
        if (!J.start(id)) return { started: false };
        for (const out of exits) {
          const s = J.step(), k = T.log.length;
          let n = 0;
          for (; n < 60 * 300 && J.step() === s && T.log.length === k; n++) { J.autopilot(out); u.step(1); }
          trail.push(`${s}/${out}:${(n / 60).toFixed(1)}s`);
          if (J.step() === null) break;
        }
        const end = T.log.slice(from).filter((l) => /completed|failed/.test(l)).pop() ?? 'unfinished at ' + J.step();
        if (J.step() !== null) g.jobs.abandon();
        u.step(300);
        return { started: true, end, trail };
      },
    });
    for (const t of ['job-started', 'job-step', 'job-completed', 'job-failed']) g.events.on(t, (e) => T.log.push(`${t} ${e.job} ${e.step ?? e.reason ?? ''}`.trim()));
    const say = g.ui.subtitle.bind(g.ui); g.ui.subtitle = (w, t, s) => { T.subs.push(`${w}: ${t}`); return say(w, t, s); };
  });
}
const shot = async (page, name) => {
  if (!shots) return;
  mkdirSync('shots/jobs', { recursive: true });
  await page.evaluate(() => { for (let i = 0; i < 4; i++) { __ur.step(1); __ur.render(); } });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `shots/jobs/${name}.png` });
};
const ownErrors = (page) => page.errors.filter((e) => /jobs|\/ui\//i.test(e));

if (want('opening')) {
  const page = await boot({ opening: '1' }), ev = (f, a) => page.evaluate(f, a);
  await ev(() => { __ur.step(90); }); await shot(page, 'opening-1-wake');
  let r = await ev(() => ({ ...T.now(), at: T.p(), subs: T.subs.slice() }));
  check('a new game begins with the opening', r.job === 'opening', r);
  r = await ev(() => { let n = 0; while (__urJobs.step() === 'wake' && n++ < 1800) __ur.step(1); const b = T.npc('person.pirhum'); return { ...T.now(), boy: b && { ...b.position }, d: b && T.d(b.position) }; });
  check('the boy runs', r.step === 'roofs' && !!r.boy, r);
  await ev(() => { T.face(T.npc('person.pirhum').position, 1); __ur.step(20); }); await shot(page, 'opening-2-boy');
  // Real feet over the roofs, along the way the boy takes; E when he is in reach.
  const leg = (steps) => ev((n) => {
    const route = __urJobs.vars().flight; T.k ??= 0;
    const boy = T.npc('person.pirhum'); let how = 'running', hi = -99;
    for (let i = 0; i < n && __urJobs.step() === 'roofs'; i++) {
      while (T.k < route.length - 1 && T.d(route[T.k]) < 0.8) T.k++;
      const b = boy.position, near = Math.hypot(b.x - T.p().x, b.z - T.p().z);
      if (near < 1.9 && Math.abs(b.y - T.p().y) < 1.2) { T.use({ x: b.x, y: b.y, z: b.z }, 0); how = 'grabbed'; continue; }
      T.toward(near < 3.5 && Math.abs(b.y - T.p().y) < 0.6 ? b : route[T.k], T.d(route[T.k]) > 2.2, true);
      hi = Math.max(hi, T.p().y);
      if (T.p().y < route[0].y - 3.2) { if (T.up !== false) T.stats.falls++; T.up = false; how = 'climbing back'; } else T.up = true;
    }
    T.letGo(); return { how, k: T.k, of: route.length, ...T.now(), at: T.p(), stats: T.stats, boy: { ...boy.position } };
  }, steps);
  r = await leg(150); await shot(page, 'opening-3-chase');
  for (let i = 0; i < 14 && r.step === 'roofs'; i++) r = await leg(300);
  check('over the roofs by running and jumping', ['dropped', 'tossed'].includes(r.step) && r.stats.jumps > 0, r);
  if (r.step === 'roofs') await ev(() => { for (let i = 0; i < 600 && __urJobs.step() === 'roofs'; i++) { __urJobs.autopilot('caught'); __ur.step(1); } });
  r = await ev(() => {
    __ur.step(90);
    const g = __ur.game, bowl = () => g.props.near(g.player.position, 14).find((q) => q.name === 'copper bowl'), way = __urJobs.step();
    for (let i = 0; i < 1500 && ['dropped', 'tossed'].includes(__urJobs.step()); i++) {
      const b = bowl() ?? __urJobs.system.run.local.at; if (!b) { __ur.step(1); continue; }
      if (T.d(b.position) < 1.7 && Math.abs(b.position.y - T.p().y) < 1.6) T.use(b.position, 0); else { T.toward(b.position, false, false); if (i > 900) { __urJobs.autopilot('next'); T.helped = true; } }
    }
    T.letGo(); return { helped: !!T.helped, way, ...T.now(), bowl: g.wallet.has('item.copper_bowl') };
  });
  check('takes the bowl', r.bowl && ['bread', 'caughtout'].includes(r.step), r);
  if (r.step === 'caughtout') {
    await ev(() => __ur.step(60)); await shot(page, 'opening-4-court');
    // Out again by jumping at the lowest side, as anyone would; helped after twenty seconds.
    r = await ev(() => { const s = { ...__ur.game.city.plan.start, y: 0 }; for (let i = 0; i < 1500 && __urJobs.step() === 'caughtout'; i++) { if (i > 1200) __urJobs.autopilot('next'); T.toward(s, false, true); } T.letGo(); return { ...T.now(), at: T.p(), heat: __ur.game.heat.level }; });
    check('gets out of the court again', r.step === 'bread', r);
  }
  // Down off the roof by its nearest edge, and through the streets.
  const walkTo = (person, label) => ev(([who, hold]) => {
    const g = __ur.game, n = T.npc(who), at = () => n.position, t0 = g.clock.hour;
    const down = g.city.nearestNode(T.p().x, T.p().z);
    if (T.p().y > g.city.heightAt(T.p().x, T.p().z) + 1.5) T.follow([{ x: down.x, y: 0, z: down.z }], { steps: 1200, r: 1.5, stop: () => T.p().y < g.city.heightAt(T.p().x, T.p().z) + 0.6 });
    const got = T.follow(T.way(at()), { run: true, steps: 9000, r: 1.3, stop: () => T.d(at()) < 2 });
    T.letGo(); __ur.step(10); T.face(at(), 1); __ur.step(1);
    return { got, d: +T.d(at()).toFixed(1), ...T.now(), hours: +(g.clock.hour - t0).toFixed(2), health: g.player.health, stats: T.stats };
  }, [person, label]);
  r = await walkTo('person.ummi_tabat'); check('finds the cook-shop on foot', r.d < 2.8, r); await shot(page, 'opening-5-cookshop');
  r = await ev(() => { const g = __ur.game, s = g.wallet.grains; T.use(T.npc('person.ummi_tabat').position, 0); for (let i = 0; i < 3 && __urJobs.step() === 'bread'; i++) { const p = T.npc('person.ummi_tabat').position; T.use({ x: p.x, y: p.y + 1.1, z: p.z }, 45); } return { ...T.now(), paid: s - g.wallet.grains, bread: g.wallet.has('item.bread') }; });
  check('buys bread with weighed silver', r.paid === 2 && r.bread, r);
  await ev(() => __ur.step(60)); await shot(page, 'opening-6-news');
  await ev(() => { let n = 0; while (__urJobs.step() === 'news' && n++ < 2400) __ur.step(1); });
  r = await walkTo('person.amat_ninsun'); check('walks home', r.d < 2.8 && r.step === 'home', r);
  r = await ev(() => { for (let i = 0; i < 3 && __urJobs.step() === 'home'; i++) { const p = T.npc('person.amat_ninsun').position; T.use({ x: p.x, y: p.y + 1.1, z: p.z }, 45); } __ur.step(60); return T.now(); });
  await shot(page, 'opening-7-home');
  r = await ev(() => { let n = 0; while (__urJobs.step() && n++ < 2400) __ur.step(1); return { log: T.log.slice(-2), subs: T.subs }; });
  check('the opening is done', r.log.at(-1) === 'job-completed opening', r.log); console.log('  ' + r.subs.join('\n  '));
  await shot(page, 'opening-8-banner');
  r = await ev(() => { __ur.step(600); return __ur.game.jobs.all.filter((j) => j.state === 'available').map((j) => j.title); });
  check('at least three jobs are offered next', r.length >= 3, r);
  check('no errors from jobs', ownErrors(page).length === 0, ownErrors(page).slice(0, 3));
  await page.close();
}

let page = null;
const main = async () => (page ??= await boot({}));

if (want('offer')) {
  const ev = async (f, a) => (await main()).evaluate(f, a);
  let r = await ev(() => {
    __ur.time(9, 1); __ur.step(400);
    const j = __ur.game.jobs.all.find((q) => q.id === 'job.oil_jar'), n = T.npc(j.giver); T.subs.length = 0;
    const c = __ur.game.city, p = n.position; let s = null;
    for (let a = 0; a < 16 && !s; a++) { const x = p.x + Math.cos(a) * 4.5, z = p.z + Math.sin(a) * 4.5; if (c.walkable(x, z)) s = { x, y: c.heightAt(x, z), z }; }
    __ur.tp(s.x, s.y + 0.1, s.z, 0, 0); __ur.step(20); T.face(p, 1.4); __ur.step(40);
    return { state: j.state, d: T.d(p), subs: T.subs };
  });
  check('a giver calls him by name', r.subs.some((s) => /Nūr-Sîn!/.test(s)), r); await shot(page, 'offer-1-called');
  r = await ev(() => { __ur.step(300); T.face(T.npc('person.lu_ninshubura').position, 1.4); __ur.step(1); return T.subs; }); check('and says what he wants', r.length > 1, r);
  await shot(page, 'offer-2-brief');
}

if (want('carry')) {
  const ev = async (f, a) => (await main()).evaluate(f, a);
  let r = await ev(() => {
    __ur.time(9, 1); __ur.step(300); const n = T.npc('person.lu_ninshubura');
    if (T.d(n.position) > 3) { const c = __ur.game.city; T.follow([], {}); for (let a = 0; a < 16; a++) { const x = n.position.x + Math.cos(a) * 2, z = n.position.z + Math.sin(a) * 2; if (c.walkable(x, z)) { __ur.tp(x, c.heightAt(x, z) + 0.1, z, 0, 0); break; } } __ur.step(40); }
    for (let i = 0; i < 3 && !__ur.game.jobs.active; i++) { const p = n.position; T.use({ x: p.x, y: p.y + 1.3, z: p.z }, 60); }
    return { ...T.now(), d: T.d(n.position) };
  });
  check('takes the job by holding E', r.job === 'job.oil_jar', r);
  if (r.job !== 'job.oil_jar') await ev(() => __urJobs.start('job.oil_jar'));
  r = await ev(() => {
    const g = __ur.game, jar = () => g.props.near(g.player.position, 30).find((q) => q.name === 'jar of oil');
    __ur.step(20);
    for (let i = 0; i < 1200 && __urJobs.step() === 'lift'; i++) { const b = jar(); if (!b) { __ur.step(1); continue; } if (T.d(b.position) < 1.7) T.use({ ...b.position, y: b.position.y + 0.3 }, 0); else T.toward(b.position, false, false); }
    T.letGo(); return { ...T.now(), held: g.props.held?.name };
  });
  check('lifts the jar', r.held === 'jar of oil' && r.step === 'carry', r); await shot(page, 'carry-1-jar');
  r = await ev(() => {
    const g = __ur.game, at = () => { let q = null; for (const [, a] of __urJobs.system.run.actors ?? []) if (g.npcs.get(a.id)?.person === 'person.shep_sin') q = g.npcs.get(a.id).position; return q; };
    const cook = __urJobs.system.run.at('cook');
    T.goal = cook; const s0 = T.stats.stuck, t = g.clock.hour * 75, a = T.follow(T.way(cook), { steps: 2500, r: 1.3 });
    return { a, left: Math.round(T.d(cook)), ...T.now(), held: g.props.held?.name, secs: Math.round(g.clock.hour * 75 - t), stuck: T.stats.stuck - s0 };
  });
  console.log('  ' + JSON.stringify(r)); await shot(page, 'carry-2-street');
  r = await ev(() => { const g = __ur.game; const a = T.follow(T.way(T.goal), { steps: 20000, r: 1.3, stop: () => __urJobs.step() !== 'carry' }); return { a, left: Math.round(T.d(T.goal)), ...T.now(), health: g.player.health, stuck: T.stats.stuck }; });
  check('carries it to the kitchens whole, on foot, in time', r.step === 'hand', r); await shot(page, 'carry-3-kitchen');
  r = await ev(() => { for (let i = 0; i < 3 && __urJobs.step() === 'hand'; i++) { const p = T.npc('person.shep_sin').position; T.follow([p], { r: 2, steps: 300 }); T.use({ x: p.x, y: p.y + 1.1, z: p.z }, 45); } let n = 0; while (__urJobs.step() && n++ < 1500) __ur.step(1); return T.log.at(-1); });
  check('is paid for it', r === 'job-completed job.oil_jar', r); await shot(page, 'carry-4-banner');
}

const PLAYS = {
  'job.seized_runaway': ['next', 'caught', 'next', 'freed', 'next'],
  'job.brick_robbers': ['next', 'next', 'next', 'next', 'slip', 'ward', 'next'],
  'job.partnership_dissolved': ['next', 'next', 'next', 'next', 'next'],
  'job.partnership_witnesses': ['next', 'next', 'next', 'next', 'next', 'next', 'next'],
  'job.partnership_oath': ['next', 'next', 'caught'],
  'job.tin_run': ['next', 'next', 'next'],
  'job.ransom': ['next', 'next', 'next', 'next'],
  'job.tavern_debt': ['next', 'next', 'swing', 'next', 'next', 'grab', 'next'],
  'job.donkey_race': ['next', 'won', 'next'],
};
if (want('start')) {
  const ev = async (f, a) => (await main()).evaluate(f, a);
  const r = await ev(() => __ur.game.jobs.all.map((j) => { __urJobs.start(j.id); __ur.step(30); const n = T.now(), ok = n.job === j.id && !!n.line; __ur.game.jobs.abandon(); __ur.step(2); return [j.id, ok, n.line]; }));
  for (const [id, ok, line] of r) check(`${id} starts`, ok, line);
}
if (want('play')) {
  const ev = async (f, a) => (await main()).evaluate(f, a);
  await ev(() => { __ur.time(9, 2); __ur.step(60); });
  for (const [id, exits] of Object.entries(PLAYS)) {
    if (opt('job') && !opt('job').split(',').includes(id)) continue;
    if (id === 'job.brick_robbers') await ev(() => __ur.time(17, 2)); else await ev(() => { const c = __ur.game.clock; if (c.hour < 7 || c.hour > 16) __ur.time(9, c.day + 1); });
    await ev(() => { __ur.game.player.health = 100; __ur.game.heat.clear(); __ur.game.wallet.add(400, 'tool'); });
    const r = await ev(([a, b]) => T.play(a, b), [id, exits]);
    check(`${id} played to its end`, r.end === `job-completed ${id}`, r);
    if (id === 'job.tavern_debt') await shot(page, 'banner');
  }
}
if (want('ride')) {
  // The race ridden by real input: up on the lent donkey and round, against the other two.
  const ev = async (f, a) => (await main()).evaluate(f, a);
  await ev(() => { __ur.time(9, 4); __ur.step(60); __ur.game.wallet.add(400, 'tool'); __ur.game.player.health = 100; __ur.game.heat.clear(); __urJobs.start('job.donkey_race'); for (let i = 0; i < 600 && __urJobs.step() === 'stake'; i++) { __urJobs.autopilot('next'); __ur.step(1); } __urJobs.system.run.auto = false; });
  let r = await ev(() => { const g = __ur.game, b = g.animals.all.find((a) => a.id === __urJobs.vars().donkey); __ur.tp(b.position.x + 1, b.position.y + 0.1, b.position.z, 0, 0); __ur.step(5); const up = g.player.ride?.(b.id); __ur.step(60); return { up, mount: g.player.mount, ...T.now() }; });
  check('up on the lent donkey', r.mount !== null, r);
  // Ridden down the middle of the street as a rider does it: eyes on the course a little ahead, a gallop while the beast has wind.
  const lap = (steps) => ev((n) => {
    const g = __ur.game, L = __urJobs.system.run?.local; if (!L?.path) return { log: T.log.at(-1) };
    const P = L.path, len = [0]; for (let i = 1; i < P.length; i++) len.push(len[i - 1] + Math.hypot(P[i].x - P[i - 1].x, P[i].z - P[i - 1].z));
    const at = (s) => { let i = 1; while (i < P.length - 1 && len[i] < s) i++; const l = len[i] - len[i - 1] || 1, t = Math.max(0, Math.min(1, (s - len[i - 1]) / l)); return { x: P[i - 1].x + (P[i].x - P[i - 1].x) * t, y: P[i].y, z: P[i - 1].z + (P[i].z - P[i - 1].z) * t }; };
    T.s ??= 0; let falls = 0, balks = [], was = 0;
    for (let k = 0; k < n && __urJobs.step() === 'race' && g.player.mount !== null; k++) {
      let b = T.s, d = 1e9; for (let s = T.s; s < Math.min(T.s + 12, len.at(-1)); s += 0.5) { const e = T.d(at(s)); if (e < d - 1e-6) { d = e; b = s; } }
      T.s = b; T.toward(at(Math.min(len.at(-1), T.s + 5)), true);
      if (T.back > 0 && !was) balks.push([Math.round(T.s), +T.p().x.toFixed(1), +T.p().z.toFixed(1)]); was = T.back > 0;
    }
    T.letGo();
    return { at: Math.round(T.s), of: Math.round(len.at(-1)), gate: L.gate, them: L.s?.map(Math.round), mount: g.player.mount, balks, ...T.now(), log: T.log.at(-1) };
  }, steps);
  r = await lap(1500); console.log('  ' + JSON.stringify(r)); await shot(page, 'race-ridden');
  r = await lap(18000);
  check('the race is ridden to the finish and won', r.step === 'won' && r.mount !== null, r); await shot(page, 'race-won');
  await ev(() => { __ur.game.jobs.abandon(); __ur.step(60); });
}
if (want('leads')) {
  // "Where was the action happening? How do I find it?": a fresh game, the opening skipped, and nothing done but wait.
  const page = await boot({ opening: '1' }), ev = (f, a) => page.evaluate(f, a);
  await ev(() => { __ur.step(60); __ur.game.jobs.abandon(); });
  let r = await ev(() => { let n = 0; const u = __ur.game.ui; while (!u.heading && n < 1800) { __ur.step(10); n += 10; } __ur.step(30); return { secs: n / 60, heading: u.heading?.title, note: u.heading?.note, subs: T.subs.slice(-2), tip: u.hud.snapshot().tip }; });
  check('the keys are told once', !!r.tip, r.tip);
  check('skipping the opening leaves one clear lead', !!r.heading && r.secs < 20, r);
  await ev(() => { const l = __ur.game.ui.heading, p = typeof l.at === 'function' ? l.at() : l.at; T.face(p, 1); __ur.step(20); });
  await shot(page, 'leads-compass');
  for (const [key, name] of [['map', 'map'], ['journal', 'journal']]) {
    await ev((k) => { __ur.press(k); __ur.step(2); }, key); await page.waitForTimeout(400);
    r = await page.evaluate(() => [...document.querySelectorAll('.todo button')].filter((b) => b.offsetParent).map((b) => b.innerText.replace(/\n+/g, ' | ')));
    check(`things to do on the ${name}: at least three`, r.length >= 3, r);
    await shot(page, `leads-${name}`);
    if (name === 'map') {
      const was = await ev(() => __ur.game.ui.heading?.id);
      await page.locator('.todo button:not(:disabled):not(.on)').first().click();
      const now = await ev(() => __ur.game.ui.heading?.id); check('picking one sets the compass to it', !!now && now !== was, { was, now });
    }
    await ev((k) => { __ur.press(k); __ur.step(2); }, key); await page.waitForTimeout(200);
  }
  check('no errors from the leads', ownErrors(page).length === 0, ownErrors(page).slice(0, 4));
  await page.close();
}
if (want('reload')) {
  // Saved in the middle of a job, the page loaded again, and the job goes on.
  const page = await boot({}), ev = (f, a) => page.evaluate(f, a);
  for (const [id, exits] of [['job.oil_jar', ['next']], ['job.seized_runaway', ['next']]]) {
    const before = await ev(([j, outs]) => {
      __ur.time(9, 3); __ur.step(60); if (!__urJobs.start(j)) return { started: false };
      for (const o of outs) { const s = __urJobs.step(); for (let i = 0; i < 9000 && __urJobs.step() === s; i++) { __urJobs.autopilot(o); __ur.step(1); } }
      __ur.step(60); const n = T.now(); __ur.game.save.saveNow(); return { ...n, held: __ur.game.props.held?.name, at: T.p() };
    }, [id, exits]);
    check(`${id}: under way when saved`, before.job === id, before);
    await page.reload(); await page.waitForFunction(() => window.__ur?.ready, null, { timeout: 300000 });
    const after = await ev(() => {
      const g = __ur.game, ok = g.save.loadNow(); __ur.step(240);
      const p = g.player.position; return { ok, job: g.jobs.active?.id, step: __urJobs.step(), objective: g.jobs.active?.objective, at: { ...p } };
    });
    check(`${id}: goes on after loading`, after.ok && after.job === id && !!after.step && Math.hypot(after.at.x - before.at.x, after.at.z - before.at.z) < 60, after);
    // And can still be finished.
    const end = await ev(() => { let o = null; __ur.game.events.on('job-completed', () => (o = 'completed')); __ur.game.events.on('job-failed', (e) => (o = 'failed: ' + e.reason)); for (let i = 0; i < 60 * 400 && !o; i++) { __urJobs.autopilot(); __ur.step(1); } return o ?? 'stuck at ' + __urJobs.step(); });
    check(`${id}: and can be finished`, end === 'completed', end);
    await page.reload(); await page.waitForFunction(() => window.__ur?.ready, null, { timeout: 300000 }); await tools(page);
  }
  check('no errors after reloading', ownErrors(page).length === 0, ownErrors(page).slice(0, 4));
  await page.close();
}
if (want('scenes') && shots) {
  // Pictures of moments in the middle of jobs.
  const ev = async (f, a) => (await main()).evaluate(f, a);
  const moment = async (id, exits, out, steps, name, who, hour = 10, back = 6) => {
    await ev(([h]) => { __ur.time(h, 3); __ur.step(20); __ur.game.player.health = 100; __ur.game.heat.clear(); }, [hour]);
    const r = await ev(([a, b, o, n, w, k]) => {
      if (!__urJobs.start(a)) return 'not started';
      for (const e of b) { const s = __urJobs.step(); for (let i = 0; i < 18000 && __urJobs.step() === s; i++) { __urJobs.autopilot(e); __ur.step(1); } }
      if (o) for (let i = 0; i < n; i++) { __urJobs.autopilot(o); __ur.step(1); } else __ur.step(n);
      const p = __urJobs.system.run?.at(w); if (!p) return `no ${w} at ${__urJobs.step()}`;
      const c = __ur.game.city; for (let i = 0; i < 24; i++) { const x = p.x + Math.cos(i * 0.8) * k, z = p.z + Math.sin(i * 0.8) * k; if (c.walkable(x, z)) { __ur.tp(x, c.heightAt(x, z) + 0.1, z, 0, 0); break; } }
      __ur.step(10); T.face(p, 1); __ur.step(2); T.face(p, 1); return T.now();
    }, [id, exits, out, steps, who, back]);
    console.log(name, JSON.stringify(r)); await shot(page, name); await ev(() => { __ur.game.jobs.abandon(); __ur.step(60); });
  };
  await moment('job.seized_runaway', ['next', 'caught'], null, 200, 'scene-runaway-tablet', 'youth', 10, 3);
  await moment('job.tavern_debt', ['next'], null, 60, 'scene-tavern', 'm1', 16, 4);
  await moment('job.partnership_oath', ['next'], null, 600, 'scene-oath', 'rival', 9, 5);
  await moment('job.brick_robbers', ['next', 'next'], null, 200, 'scene-bricks-tail', 'thief', 17, 12);
  await moment('job.donkey_race', ['next'], null, 420, 'scene-race', 'ada', 9, 7);
}
if (page) check('no errors from jobs', ownErrors(page).length === 0, ownErrors(page).slice(0, 4));
await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
