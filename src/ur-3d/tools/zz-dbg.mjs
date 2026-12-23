// Jobs playtest (docs/v2/play.md §7): drives the real game in headless Chromium.
//   node tools/playtest-jobs.mjs [--url http://localhost:5180/] [--shots] [--only opening,carry,start,play,offer] [--skip a,b]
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
        T.face({ x: q.x, y: P.eye.y, z: q.z });
        u.hold('forward', true); u.hold('sprint', !!run);
        if (gaps && P.grounded && T.floor(p.x + (dx / d) * 0.55, p.y, p.z + (dz / d) * 0.55) < p.y - 1.2 && d > 1.2) { u.press('jump'); T.stats.jumps++; }
        if (T.n % 45 === 0) {
          if (T.was && Math.hypot(T.was.x - p.x, T.was.z - p.z) < 0.35) { T.stats.stuck++; T.side = T.stats.stuck % 2 ? 'left' : 'right'; T.sideN = 40; u.press('jump'); }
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
  return page;
}
const shot = async (page, name) => {
  if (!shots) return;
  mkdirSync('shots/jobs', { recursive: true });
  await page.evaluate(() => { for (let i = 0; i < 4; i++) { __ur.step(1); __ur.render(); } });
  await page.waitForTimeout(400);
  await page.screenshot({ path: `shots/jobs/${name}.png` });
};
const ownErrors = (page) => page.errors.filter((e) => /jobs/i.test(e));


import { readFileSync } from 'node:fs';
const t0=Date.now(); const page = await boot(process.env.OPENING ? {opening:'1'} : {}); console.log('boot', (Date.now()-t0)/1000);
const body = readFileSync(process.env.F,'utf8');
const AF = Object.getPrototypeOf(async function(){}).constructor;
await new AF('page','shot','ev',body)(page, shot, (f,a)=>page.evaluate(f,a));
console.log(page.errors.slice(0,5)); await browser.close();
