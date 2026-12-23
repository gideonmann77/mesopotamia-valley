// Steps 1–8 of docs/v2/v2.validation.md, run in order and recorded. Step 9 needs a person.
//   node tools/validate.mjs [--snapshot DIR] [--only 2,3,5] [--jobs 1] [--port 5181]
// With --snapshot the tree is first copied to DIR (as it would be checked out: no node_modules, no
// dist) and everything runs there, so that `npm ci` does not pull the packages from under a running
// dev server and edits made meanwhile do not blur the result. Without it, step 1 is checked with
// `npm ci --dry-run`. Pictures and summaries are copied back to shots/. Writes
// shots/validation/validate.json; exit 0 only if every step passes.
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative, resolve } from 'node:path';
import { setPriority } from 'node:os';

setPriority(19); // the machine is shared: everything started from here gives way to its owner

const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const here = resolve(import.meta.dirname, '..'), src = resolve(here, '..'), port = opt('port', '5181'), url = `http://localhost:${port}/`;
const only = opt('only')?.split(',').map(Number), want = (n) => !only || only.includes(n);
const files = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(join(d, f.name)) : [join(d, f.name)]));

let root = here;
const snap = opt('snapshot');
if (snap) {
  const to = resolve(snap); root = join(to, 'src/ur-3d');
  if (existsSync(to) && !existsSync(join(to, '.ur-snapshot'))) { console.error(`${to} exists and is not a snapshot of mine`); process.exit(2); }
  rmSync(to, { recursive: true, force: true }); mkdirSync(to, { recursive: true }); writeFileSync(join(to, '.ur-snapshot'), new Date().toISOString());
  cpSync(here, root, { recursive: true, filter: (p) => !/^(node_modules|dist|shots)(\/|$)/.test(relative(here, p)) });
  cpSync(join(src, 'back-to-ur/content'), join(to, 'src/back-to-ur/content'), { recursive: true });
}
const results = [];
const run = (cmd, a, ms = 3600000) => { const t = Date.now(), r = spawnSync(cmd, a, { cwd: root, encoding: 'utf8', timeout: ms, maxBuffer: 1 << 28, env: { ...process.env, NO_COLOR: '1', FORCE_COLOR: '0' } }); return { code: r.status ?? 1, out: `${r.stdout ?? ''}${r.stderr ?? ''}`.trim(), seconds: Math.round((Date.now() - t) / 1000) }; };
const report = (step, name, ok, detail, output = '') => { results.push({ step, name, ok, detail, output: output.slice(-12000) }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${step}. ${name}  ${detail}`); };
const digest = (d) => Object.fromEntries(files(d).map((f) => [relative(d, f), createHash('sha256').update(readFileSync(f)).digest('hex')]));

if (want(1)) { const r = run('npm', snap ? ['ci', '--no-audit', '--no-fund'] : ['ci', '--dry-run']); report(1, snap ? 'npm ci' : 'npm ci --dry-run', r.code === 0, `exit ${r.code}, ${r.seconds} s`, r.out); }
if (want(2)) { const r = run('npm', ['run', '--silent', 'typecheck']); report(2, 'npm run typecheck', r.code === 0 && !r.out, `exit ${r.code}, ${r.out ? r.out.split('\n').filter((l) => /error/.test(l)).length + ' errors' : 'no output'}`, r.out); }
if (want(3)) { const r = run('npm', ['test']); report(3, 'npm test', r.code === 0, `exit ${r.code}; ${(/Tests .*/.exec(r.out) ?? [''])[0]}`, r.out); }
if (want(4)) {
  const d = join(root, 'src/content/data'), a = digest(d), r = run('npm', ['run', 'content']), b = digest(d), diff = [...new Set([...Object.keys(a), ...Object.keys(b)])].filter((k) => a[k] !== b[k]);
  report(4, 'npm run content', r.code === 0 && !diff.length, `exit ${r.code}; ${diff.length ? 'changed: ' + diff.join(', ') : 'data unchanged'}`, r.out);
}
if (want(5)) {
  const r = run('npm', ['run', 'build']), d = join(root, 'dist'), all = r.code === 0 && existsSync(d) ? files(d).map((f) => ({ f: relative(d, f), mb: statSync(f).size / 1048576 })).sort((p, q) => q.mb - p.mb) : [], total = all.reduce((n, f) => n + f.mb, 0);
  const ok = r.code === 0 && existsSync(join(d, 'index.html')) && all.every((f) => f.mb <= 8) && total < 60;
  report(5, 'npm run build', ok, `exit ${r.code}; dist ${total.toFixed(1)} MB in ${all.length} files, largest ${all[0]?.f} ${all[0]?.mb.toFixed(2)} MB`, r.out);
}
if (want(6) || want(7)) {
  const server = spawn('node', ['node_modules/vite/bin/vite.js', 'preview', '--host', '0.0.0.0', '--port', port, '--strictPort'], { cwd: root, stdio: 'ignore' });
  for (let i = 0; i < 60; i++) { try { if ((await fetch(url)).ok) break; } catch { /* not yet */ } await new Promise((r) => setTimeout(r, 500)); }
  if (server.exitCode !== null) { report(6, 'preview', false, `the preview server did not start on port ${port}`); }
  else {
    if (want(6)) { const r = run('node', ['tools/playtest.mjs', '--url', url, '--jobs', opt('jobs', '1')]); report(6, 'tools/playtest.mjs', r.code === 0, `exit ${r.code}; ${r.out.split('\n').at(-1)}; ${r.seconds} s`, r.out); }
    if (want(7)) { const r = run('node', ['tools/shot.mjs', '--url', url, '--tour', '--out', 'shots/validation/']); report(7, 'tools/shot.mjs --tour', r.code === 0, `exit ${r.code}; ${r.out.split('\n').filter((l) => / calls /.test(l)).length} views; to be looked at`, r.out); }
  }
  server.kill();
}
if (want(8)) {
  const t = join(tmpdir(), `ur-plan-${process.pid}`); mkdirSync(t, { recursive: true });
  const [a, b, c] = [['a', 1740], ['b', 1740], ['c', 7]].map(([n, seed]) => { const r = run('node', ['tools/plan-map.mjs', '--seed', String(seed), '--out', join(t, n + '.svg')]); return { ...r, svg: existsSync(join(t, n + '.svg')) ? readFileSync(join(t, n + '.svg'), 'utf8') : null }; });
  rmSync(t, { recursive: true, force: true });
  report(8, 'the same city twice', !!a.svg && a.svg === b.svg && !!c.svg && c.svg !== a.svg, `seed 1740 twice: ${a.svg === b.svg ? 'identical' : 'DIFFERENT'} (${a.svg?.length} bytes); seed 7: ${c.svg !== a.svg ? 'different' : 'THE SAME'}`, a.out + '\n' + c.out);
}
if (snap && existsSync(join(root, 'shots'))) cpSync(join(root, 'shots'), join(here, 'shots'), { recursive: true });
mkdirSync(join(here, 'shots/validation'), { recursive: true });
writeFileSync(join(here, 'shots/validation/validate.json'), JSON.stringify({ at: new Date().toISOString(), root, results }, null, 1));
console.log(`${results.filter((r) => r.ok).length} of ${results.length} steps pass`);
process.exit(results.every((r) => r.ok) ? 0 : 1);
