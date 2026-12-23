// The harness of the scripted playtests (tools/playtest.mjs): one fresh browser per script, the game
// opened with ?tool=1, and helpers that play it through window.__ur as a person would, by keys and looks.
import { chromium } from 'playwright';
import { mkdirSync, writeFileSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { pageHelpers } from './page.mjs';

export const BROWSER_ARGS = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
/** Lines the page may write as errors without failing a script. */
const ALLOWED = [/GPU stall/, /\[vite\]/, /WebSocket/];

export class PlaytestFailure extends Error {}

/** Open the game. `params` go on the URL. Returns { page, browser, errors, init, loadMs, attempts }. */
export async function openGame(url, { params = {}, size = [960, 540], tries = 1, timeout = 240000 } = {}) {
  const u = new URL(url);
  for (const [k, v] of Object.entries({ tool: '1', quality: 'low', ...params })) if (v !== null) u.searchParams.set(k, String(v));
  let last;
  for (let attempt = 1; attempt <= tries; attempt++) {
    const browser = await chromium.launch({ args: [...BROWSER_ARGS, '--js-flags=--expose-gc', '--enable-precise-memory-info'] });
    const page = await browser.newPage({ viewport: { width: size[0], height: size[1] } });
    page.setDefaultTimeout(timeout);
    // Other hands may be editing the tree: no hot reload half way through.
    await page.routeWebSocket(/.*/, () => {});
    const errors = [], init = {}, log = [];
    page.on('pageerror', (e) => errors.push(`[pageerror] ${e.message}`));
    page.on('console', (m) => {
      const t = m.text(), i = /^\[init\] (\S+): (\d+) ms/.exec(t);
      if (i) init[i[1]] = Number(i[2]);
      if (m.type() !== 'debug') log.push(`[${m.type()}] ${t}`);
      if (m.type() === 'error' && !ALLOWED.some((r) => r.test(t))) errors.push(`[console] ${t}${/Failed to load/.test(t) ? ' ' + m.location().url : ''}`);
    });
    try {
      const t0 = Date.now();
      await page.goto(u.href, { timeout });
      await page.waitForFunction(() => (window.__ur && window.__ur.ready) || window.__bootError, null, { timeout });
      const loadMs = Date.now() - t0, boot = await page.evaluate(() => window.__bootError ?? null);
      if (boot) throw new Error('the game did not start: ' + boot.split('\n').slice(0, 3).join(' '));
      await page.evaluate(pageHelpers);
      return { page, browser, errors, init, log, loadMs, attempts: attempt };
    } catch (e) {
      last = e; if (errors.length) last = new Error(`${e.message.split('\n')[0]}; page said: ${errors.slice(0, 3).join(' | ')}`);
      await browser.close().catch(() => {});
      if (attempt < tries) await new Promise((r) => setTimeout(r, 8000));
    }
  }
  throw last;
}

/** What a script is given. Everything that moves the player does so with held keys and turned looks. */
export function makeContext(name, game, { shots = 'shots/playtest', url } = {}) {
  const { page, errors } = game;
  const notes = [], checks = [];
  const ctx = {
    name, url, page, notes, checks, cpus: `${cpus().length} processors, load ${loadavg()[0].toFixed(0)}`, loadMs: game.loadMs, init: game.init, log: game.log, errors,
    /** Run a function in the page; `__ur` is the game's door and `pt` the in-page helpers (page.mjs). */
    ur: (fn, arg) => page.evaluate(fn, arg),
    /** Fixed steps, in slices so the page can breathe. */
    async step(n) { for (let i = 0; i < n; i += 300) await page.evaluate((k) => __ur.step(k), Math.min(300, n - i)); },
    seconds: (s) => ctx.step(Math.round(s * 60)),
    hold: (a, down = true) => page.evaluate(([a, d]) => __ur.hold(a, d), [a, down]),
    press: (a, steps) => page.evaluate(([a, s]) => __ur.press(a, s ?? 2), [a, steps]),
    look: (yaw, pitch = 0) => page.evaluate(([y, p]) => { __ur.look(y, p); __ur.step(1); }, [yaw, pitch]),
    release: () => page.evaluate(() => pt.letGo()),
    state: () => page.evaluate(() => __ur.state()),
    tp: (x, y, z, yaw, pitch) => page.evaluate((a) => { __ur.tp(...a); __ur.step(2); }, [x, y, z, yaw ?? 0, pitch ?? 0]),
    /** Steer to a point. Resolves to { ok, at, left, seconds, why }. */
    walkTo: (x, z, o = {}) => ctx.followPath([{ x, z }], o),
    /** Along a list of points; done in slices so a long walk does not block the page. */
    async followPath(points, { sprint = false, timeout, reach = 1, shy = false } = {}) {
      await page.evaluate(([p, o]) => pt.walkBegin(p, o), [points, { sprint, reach, timeout, shy }]);
      for (;;) { const r = await page.evaluate(() => pt.walkMore(300)); if (r) return r; }
    },
    /** Fail the script if `cond` is false. `detail` is printed with the failure. */
    expect(cond, msg, detail) {
      const d = detail === undefined ? '' : ` (${typeof detail === 'string' ? detail : JSON.stringify(detail)})`;
      checks.push({ ok: !!cond, msg, detail });
      if (!cond) throw new PlaytestFailure(msg + d);
    },
    /** The same, but the script goes on: the failure is reported at the end with any others. */
    check(cond, msg, detail) { checks.push({ ok: !!cond, msg, detail }); return !!cond; },
    note(text) { notes.push(text); },
    async shot(tag, steps = 1) {
      mkdirSync(shots, { recursive: true });
      const file = `${shots}/${name}-${tag}.png`;
      await capture(page, file, steps);
      return file;
    },
    /** Reload the page and wait for the game, as the player pressing F5. */
    async reload() {
      await page.reload();
      await page.waitForFunction(() => (window.__ur && window.__ur.ready) || window.__bootError, null, { timeout: 240000 });
      const boot = await page.evaluate(() => window.__bootError ?? null);
      if (boot) throw new Error('the game did not start after a reload: ' + boot.split('\n')[0]);
      await page.evaluate(pageHelpers);
    },
  };
  return ctx;
}

/** A picture of the page with its HUD. The software compositor can be slow; then the canvas alone is saved. */
export async function capture(page, file, steps = 1) {
  await page.evaluate((n) => { if (n) __ur.step(n); __ur.render(); }, steps);
  await page.waitForTimeout(150);
  try {
    await page.evaluate(() => __ur.render());
    await page.screenshot({ path: file, timeout: 240000 });
  } catch {
    console.log(`${file}: the browser took too long over a screenshot; saved from the canvas, without the HUD`);
    const data = await page.evaluate(() => { __ur.render(); return document.getElementById('view').toDataURL('image/png'); });
    writeFileSync(file, Buffer.from(data.split(',')[1], 'base64'));
  }
}
