// Scripted play: runs tools/playtests/<name>.mjs against the real game in headless Chromium.
//   node tools/playtest.mjs [--url http://localhost:5180/] [--list] [--stop] [--verbose] [--jobs 1] [--timeout 900] [name…]
// One line per script, ending `ok` or `FAIL: reason`. All scripts run even when one fails, unless
// --stop is given (--keep-going, the default, may be written out). Exit 0 only if every script passes.
// Writes shots/playtest/summary.json and the scripts' pictures beside it.
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { makeContext, openGame, PlaytestFailure } from './playtests/lib.mjs';
import { setPriority } from 'node:os';

setPriority(19); // the machine is shared: everything started from here gives way to its owner

export const SCRIPTS = ['boot', 'move', 'city', 'people', 'mischief', 'watch', 'ride', 'job', 'day', 'perf'];

const args = process.argv.slice(2), VALUED = new Set(['--url', '--jobs', '--timeout']);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const has = (n) => args.includes('--' + n);
const names = args.filter((a, i) => !a.startsWith('--') && !VALUED.has(args[i - 1]));
if (has('list')) { console.log(SCRIPTS.join('\n')); process.exit(0); }
for (const a of args) if (a.startsWith('--') && !VALUED.has(a) && !['--stop', '--keep-going', '--verbose'].includes(a)) { console.error(`unknown option ${a}`); process.exit(2); }
for (const n of names) if (!existsSync(new URL(`./playtests/${n}.mjs`, import.meta.url)) || ['lib', 'page'].includes(n)) { console.error(`no script "${n}"; there are: ${SCRIPTS.join(', ')}`); process.exit(2); }

const url = opt('url', 'http://localhost:5180/'), limit = Number(opt('timeout', '900')) * 1000;
// The dev server serves a tree that others may be editing, so a broken moment is given a second and a
// third try; a built site has no such excuse.
const tries = new URL(url).port === '5180' ? 3 : 1;
const queue = names.length ? names : [...SCRIPTS], width = Math.max(...queue.map((n) => n.length)), results = [];
mkdirSync('shots/playtest', { recursive: true });

async function play(name) {
  const t0 = Date.now(), out = { name, ok: false, reason: '', seconds: 0, checks: [], notes: [], attempts: 0 };
  let game, ctx, timer;
  try {
    const script = await import(`./playtests/${name}.mjs`);
    game = await openGame(url, { params: script.params, size: script.size, tries });
    out.attempts = game.attempts;
    ctx = makeContext(name, game, { url });
    const late = new Promise((_, no) => { timer = setTimeout(() => no(new PlaytestFailure(`not finished after ${limit / 1000} s`)), limit); });
    await Promise.race([script.run(ctx), late]);
    const bad = ctx.checks.filter((c) => !c.ok);
    if (bad.length) out.reason = bad.map((c) => c.msg + (c.detail === undefined ? '' : ` (${typeof c.detail === 'string' ? c.detail : JSON.stringify(c.detail)})`)).join('; ');
    const inPage = await game.page.evaluate(() => window.__ur.errors).catch(() => []);
    const errors = [...new Set([...game.errors, ...inPage])];
    if (errors.length) out.reason += `${out.reason ? '; ' : ''}${errors.length} errors on the page: ${errors.slice(0, 3).join(' | ')}`;
    out.ok = !out.reason;
  } catch (e) {
    const before = ctx?.checks.filter((c) => !c.ok && !e.message.startsWith(c.msg)).map((c) => c.msg) ?? [];
    out.reason = [...before, e instanceof PlaytestFailure ? e.message : `${e.message}`.split('\n').slice(0, 2).join(' ')].join('; ');
    if (game?.errors.length) out.reason += `; page said: ${game.errors.slice(0, 3).join(' | ')}`;
  } finally { clearTimeout(timer); await game?.browser.close().catch(() => {}); }
  if (ctx) { out.checks = ctx.checks; out.notes = ctx.notes; out.data = ctx.data; }
  out.seconds = Math.round((Date.now() - t0) / 1000);
  results.push(out);
  if (has('verbose')) { for (const c of out.checks) console.log(`    ${c.ok ? 'pass' : 'FAIL'}  ${c.msg}${c.detail === undefined ? '' : '  ' + JSON.stringify(c.detail)}`); for (const n of out.notes) console.log(`    note  ${n}`); }
  console.log(`${name.padEnd(width)}  ${String(out.seconds).padStart(4)} s  ${out.checks.filter((c) => c.ok).length}/${out.checks.length} checks  ${out.ok ? 'ok' : 'FAIL: ' + out.reason}`);
  return out.ok;
}

let stop = false;
const worker = async () => { while (queue.length && !stop) if (!(await play(queue.shift())) && has('stop')) stop = true; };
await Promise.all(Array.from({ length: Number(opt('jobs', '1')) }, worker));
const passed = results.filter((r) => r.ok).length;
writeFileSync('shots/playtest/summary.json', JSON.stringify({ url, at: new Date().toISOString(), passed, of: results.length, results }, null, 1));
console.log(`${passed} of ${results.length} scripts pass`);
process.exit(passed === results.length ? 0 : 1);
