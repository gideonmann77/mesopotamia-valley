// What happened in a recorded session (src/telemetry), in two minutes' reading.
//   node tools/review-play.mjs [latest | all | <session id or its beginning> | file.jsonl]
//        [--logdir /home/ubuntu/ur-play-logs] [--json] [--full] [--map path.svg|path.png]
// A file saved with F9 can be given as it is. `all` lists the sessions, one line each. `--full`: the timeline uncut.
import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

/** Lines to records: broken ones left out, sent twice counted once, in order. */
export function parse(text) {
  const by = new Map(); let bad = 0;
  for (const l of text.split('\n')) {
    if (!l.trim()) continue;
    try { const r = JSON.parse(l); if (typeof r?.k !== 'string' || typeof r.t !== 'number' || typeof r.n !== 'number') throw 0; if (!by.has(r.n)) by.set(r.n, r); } catch { bad++; }
  }
  return { records: [...by.values()].sort((a, b) => a.n - b.n), bad };
}

const clock = (t) => `${String(Math.floor(t / 60)).padStart(2)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const span = (s) => (s < 90 ? `${Math.round(s)} s` : `${Math.floor(s / 60)} min ${Math.round(s % 60)} s`);
const at = (p) => (p ? `(${p.map((v) => Math.round(v)).join(', ')})` : '');
const compass = (yaw) => ['north', 'north-west', 'west', 'south-west', 'south', 'south-east', 'east', 'north-east'][Math.round((yaw ?? 0) / 45) % 8];
const quant = (sorted, q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : 0);
const asc = (a) => [...a].sort((x, y) => x - y);
const add = (m, k, v) => m.set(k, (m.get(k) ?? 0) + v);
const top = (m, n = 99) => [...m].sort((a, b) => b[1] - a[1]).slice(0, n);

/** Everything the report says, as data. `age`: seconds since the last line was written, if known. */
export function review(records, { age = Infinity } = {}) {
  const of = (k) => records.filter((r) => r.k === k), one = (k) => of(k)[0] ?? null;
  const start = one('start') ?? {}, boot = one('boot') ?? {}, samples = of('s'), events = of('e'), names = boot.names ?? {};
  const place = (id) => (id ? names[id] ?? id : 'open country');
  const play = samples.filter((s) => !s.pause), last = records.at(-1), first = records[0];
  const r = {
    session: start.sid ?? null, at: start.at ?? null, build: start.build ?? null, ua: start.ua ?? '', gpu: boot.gpu ?? null, quality: boot.quality ?? null,
    screen: start.screen ?? null, window: start.win ?? null, dpr: start.dpr ?? null, cores: start.cores ?? null, seed: boot.seed ?? null,
    seconds: last && first ? last.t - first.t : 0, played: play.length ? play.reduce((n, s) => n + (s.dt ?? 1), 0) : 0,
    ready: one('ready')?.t ?? null, firstFrame: one('first-frame')?.t ?? null, booted: boot.t ?? null,
  };

  // The picture's pace, while playing.
  const fps = asc(play.map((s) => s.fps)), steps = play.reduce((n, s) => n + (s.steps ?? 0), 0);
  r.fps = fps.length ? { median: quant(fps, 0.5), p5: quant(fps, 0.05), min: fps[0], max: fps.at(-1),
    under30: play.reduce((n, s) => n + (s.fps < 30 ? s.dt ?? 1 : 0), 0) / r.played, hitches: play.filter((s) => s.ms > 100).length,
    // Under 12 frames a second the game runs slower than the clock (five steps a frame at most).
    speed: steps / (60 * r.played) } : null;
  r.draw = play.length ? { calls: quant(asc(play.map((s) => s.calls)), 0.5), callsMax: Math.max(...play.map((s) => s.calls)), tris: quant(asc(play.map((s) => s.tris)), 0.5), trisMax: Math.max(...play.map((s) => s.tris)),
    sim: quant(asc(play.map((s) => s.sim ?? 0)), 0.5), simMax: Math.max(...play.map((s) => s.sim ?? 0)), heapFrom: play.find((s) => s.heap)?.heap ?? null, heapTo: play.findLast((s) => s.heap)?.heap ?? null } : null;
  r.worst = [];
  // Halted frames count here too: a map that takes a second to open is a second he waited.
  for (const s of [...samples].sort((a, b) => b.ms - a.ms)) {
    if (r.worst.length >= 10) break;
    if (r.worst.some((w) => Math.abs(w.t - s.t) < 3)) continue; // one stumble, told once
    r.worst.push({ t: s.t, ms: s.ms, fps: s.fps, p: s.p, place: place(s.dist), facing: compass(s.yaw), see: s.see ?? null, people: s.ppl, calls: s.calls, tris: s.tris, top: s.top ?? null, panel: typeof s.pause === 'string' ? s.pause : null });
  }
  r.tiers = records.filter((x) => x.k === 'tier' || x.k === 'scale').map((x) => ({ t: x.t, what: x.k === 'tier' ? `quality ${x.from} to ${x.to} (${x.by})` : `resolution scale ${x.from} to ${x.to} (governor)` }));
  r.errors = [];
  for (const e of of('err')) { const old = r.errors.find((o) => o.message === e.m); if (old) old.count = Math.max(old.count, e.c); else r.errors.push({ t: e.t, message: e.m, from: e.from, count: e.c }); }
  for (const g of of('gl')) r.errors.push({ t: g.t, message: `WebGL ${g.what}`, from: 'gl', count: 1 });

  // Where he went.
  const districts = new Map(), modes = new Map(), cells = new Map(), rates = new Map(); let distance = 0;
  const jumps = of('tp');
  play.forEach((s, i) => {
    const w = s.dt ?? 1; add(districts, place(s.dist), w); add(modes, s.m, w); add(cells, `${Math.floor(s.p[0] / 100)},${Math.floor(s.p[2] / 100)}`, w);
    (rates.get(place(s.dist)) ?? rates.set(place(s.dist), []).get(place(s.dist))).push(s.fps);
    const b = play[i - 1];
    if (b && s.t - b.t < 5 && !jumps.some((j) => j.t >= b.t && j.t <= s.t)) distance += Math.hypot(s.p[0] - b.p[0], s.p[2] - b.p[2]);
  });
  r.went = { distance: Math.round(distance), cells: cells.size, modes: Object.fromEntries(top(modes)),
    districts: top(districts).map(([name, seconds]) => ({ name, seconds, fps: quant(asc(rates.get(name)), 0.5) })),
    haunts: top(cells, 3).map(([c, seconds]) => { const [x, z] = c.split(',').map((v) => v * 100 + 50); return { x, z, seconds }; }) };

  r.timeline = timeline(records, place);
  const n = (e, f = () => true) => events.filter((x) => x.e === e && f(x.d ?? {})).length;
  const mine = (d) => d.by === undefined || d.by === 'player';
  const crimes = new Map(); for (const e of events) if (e.e === 'crime' && mine(e.d ?? {})) add(crimes, e.d.kind, 1);
  r.law = { crimes: Object.fromEntries(top(crimes)), witnessed: n('crime-witnessed', mine), maxHeat: Math.max(0, ...samples.map((s) => s.heat ?? 0), ...events.filter((e) => e.e === 'heat-changed').map((e) => e.d.level)),
    hotSeconds: play.reduce((n, s) => n + (s.heat > 0 ? s.dt ?? 1 : 0), 0), grabbed: n('player-grabbed'), loose: n('player-loose'), seized: n('player-seized'), arrested: n('player-arrested') };

  const jobs = new Map();
  for (const e of events) {
    if (!/^job-/.test(e.e) || !e.d?.job) continue;
    const id = e.d.job;
    if (e.e === 'job-offered') { if (!jobs.has(id)) jobs.set(id, { job: id, title: e.d.title ?? id, state: 'offered', runs: 0 }); continue; }
    const j = jobs.get(id) ?? jobs.set(id, { job: id, title: e.d.title ?? id, state: 'offered', runs: 0 }).get(id);
    if (e.e === 'job-started') Object.assign(j, { state: 'open', from: e.t, runs: j.runs + 1, steps: 0, seconds: null, reason: null });
    else if (e.e === 'job-step') { j.steps = (j.steps ?? 0) + 1; j.step = e.d.step; }
    else { j.state = e.e === 'job-completed' ? 'done' : e.d.reason === 'You let it go.' ? 'abandoned' : 'failed'; j.reason = e.d.reason ?? null; if (j.from !== undefined) j.seconds = e.t - j.from; }
  }
  for (const j of jobs.values()) if (j.state === 'open') j.seconds = last.t - j.from;
  r.jobs = [...jobs.values()];

  const prompts = new Map(), keys = new Map(); let mouse = 0, misses = 0;
  for (const i of of('in')) {
    for (const [k, c] of Object.entries(i.keys ?? {})) add(keys, k, c);
    mouse += i.mouse ?? 0; misses += i.miss ?? 0;
    for (const [text, [shown, sec, used, tries]] of Object.entries(i.prompts ?? {})) {
      const p = prompts.get(text) ?? { text, shown: 0, seconds: 0, used: 0, tries: 0 };
      p.shown += shown; p.seconds += sec; p.used += used; p.tries += tries ?? 0; prompts.set(text, p);
    }
  }
  const all = [...prompts.values()];
  r.prompts = { kinds: all.length, shown: all.reduce((s, p) => s + p.shown, 0), used: all.reduce((s, p) => s + p.used, 0), pressedOnNothing: misses,
    taken: all.filter((p) => p.used).sort((a, b) => b.used - a.used).slice(0, 10), ignored: all.filter((p) => !p.used).sort((a, b) => b.seconds - a.seconds).slice(0, 10) };
  r.input = { keys: Object.fromEntries(top(keys)), mouse };
  r.discovered = events.filter((e) => e.e === 'discovered').length; r.finds = of('find').map((f) => f.title);
  const purse = events.filter((e) => e.e === 'silver-changed'); r.silver = { got: purse.reduce((s, e) => s + Math.max(0, e.d.delta), 0), spent: -purse.reduce((s, e) => s + Math.min(0, e.d.delta), 0), left: purse.at(-1)?.d.grains ?? null };

  r.stuck = [];
  for (const s of of('stuck')) {
    const o = r.stuck.find((x) => Math.hypot(x.p[0] - s.p[0], x.p[2] - s.p[2]) < 3);
    if (o) o.times++; else r.stuck.push({ t: s.t, p: s.p, yaw: s.yaw, mode: s.m, place: place(s.dist), held: !!s.held, times: 1 });
  }
  r.stuck.sort((a, b) => b.times - a.times);
  r.hurt = [...events.filter((e) => e.e === 'player-down').map((e) => ({ t: e.t, p: e.p, what: `down: ${e.d.cause}` })), ...of('under').map((e) => ({ t: e.t, p: e.p, what: `below the ground (ground is at ${e.ground})` })),
    ...play.flatMap((s, i) => (i && play[i - 1].hp - s.hp >= 10 ? [{ t: s.t, p: s.p, what: `lost ${play[i - 1].hp - s.hp} health in a second (${s.m})` }] : []))].sort((a, b) => a.t - b.t);

  // Stood still, looked nowhere, pressed nothing.
  r.idle = []; let from = null;
  const quiet = (a, b) => Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2]) < 0.5 && Math.abs(a.yaw - b.yaw) < 2 && b.t - a.t < 5;
  const close = (s) => { if (from && s.t - from.t >= 15) r.idle.push({ t: from.t, seconds: Math.round(s.t - from.t), p: from.p, place: place(from.dist) }); from = null; };
  play.forEach((s, i) => { const b = play[i - 1]; if (!b) return; if (quiet(b, s)) from ??= b; else close(b); });
  if (play.length) close(play.at(-1));
  r.panels = {}; for (const p of of('panel')) if (p.was) { const o = (r.panels[p.was] ??= { times: 0, seconds: 0 }); o.times++; o.seconds = Math.round((o.seconds + p.for) * 10) / 10; }

  // How it ended.
  const end = records.findLast((x) => x.k === 'end'), s = samples.at(-1), hidden = records.findLast((x) => x.k === 'vis');
  r.end = { t: last?.t ?? 0, how: end && end.n >= last.n - 1 ? 'the page was closed or reloaded' : age < 20 ? 'still running' : hidden?.hidden ? 'the tab was in the background and never came back' : 'the log just stops: a crash, a closed laptop or a lost connection',
    p: s?.p ?? null, place: s ? place(s.dist) : null, mode: s?.m ?? null, heat: s?.heat ?? null, health: s?.hp ?? null, paused: s?.pause ? records.findLast((x) => x.k === 'panel')?.open || 'paused' : null, fps: s?.fps ?? null,
    job: r.jobs.findLast((j) => j.state === 'open')?.title ?? null, last60: r.timeline.filter((e) => e.t >= (last?.t ?? 0) - 60) };
  r.end.fpsLast60 = quant(asc(play.filter((x) => x.t >= r.end.t - 60).map((x) => x.fps)), 0.5);
  return r;
}

const SAY = {
  'crime': (d) => (d.by === undefined || d.by === 'player' ? `CRIME ${d.kind}${d.what ? `: ${d.what}` : ''}${d.value ? ` (worth ${d.value})` : ''}` : null),
  'crime-witnessed': (d) => (d.by === undefined || d.by === 'player' ? `seen by ${d.witness}` : null),
  'heat-changed': (d) => `heat ${d.previous} to ${d.level}`,
  'player-arrested': (d) => `ARRESTED, fined ${d.fines}`, 'player-down': (d) => `DOWN: ${d.cause}`, 'player-respawned': (d) => `back on his feet at ${at(d.at)}`,
  'player-seized': (d) => `SEIZED by ${d.by}`, 'player-grabbed': (d) => `grabbed by ${d.by}`, 'player-loose': (d) => `got loose from ${d.by} (${d.how})`,
  'player-pointed-out': (d) => `${d.by} shows ${d.to} where he went`, 'chase-phase': (d) => `chase: ${d.npc} ${d.phase}`,
  'district-entered': (d, place) => `enters ${place(d.district)}`, 'place-entered': (d) => `goes into ${d.place}`, 'place-left': () => null,
  'prop-broken': (d) => `broke ${d.kind}`, 'prop-taken': (d) => `took ${d.kind}${d.owner ? ` of ${d.owner}` : ''}`, 'damage-paid': (d) => `paid ${d.owner} ${d.value} for the damage`,
  'npc-shoved': (d) => `shoved ${d.npc}`, 'npc-struck': (d) => `struck ${d.npc}`, 'npc-down': (d) => `${d.npc} is down`, 'npc-spoke': () => null,
  'animal-mounted': () => 'mounts', 'animal-dismounted': () => 'dismounts', 'boat-boarded': () => 'boards a boat', 'boat-left': () => 'leaves the boat',
  'job-offered': (d) => `job offered: ${d.title ?? d.job}`, 'job-started': (d) => `JOB STARTED: ${d.title ?? d.job}`, 'job-step': (d) => `  job step ${d.step}${d.objective ? `: ${d.objective}` : ''}`,
  'job-completed': (d) => `JOB DONE: ${d.title ?? d.job}`, 'job-failed': (d) => `JOB FAILED: ${d.title ?? d.job} (${d.reason})`,
  'discovered': (d) => `learned: ${d.title ?? d.id}`, 'silver-changed': (d) => `silver ${d.delta > 0 ? '+' : ''}${d.delta} (${d.why})`, 'item-changed': (d) => `${d.delta > 0 ? '+' : ''}${d.delta} ${d.name ?? d.item}`,
  'day-started': (d) => `day ${d.day} begins`, 'night-fell': () => 'night falls', 'slept': () => 'slept', 'weather': (d) => (d.rain ? 'it rains' : null),
  'happening': (d) => (d.phase === 'began' ? `in the street: ${d.id} at ${at(d.at)}` : d.outcome && d.outcome !== 'done' ? `  ${d.id} over (${d.outcome})` : null),
  'game-saved': () => null, 'game-loaded': () => 'saved game loaded', 'map-revealed': () => 'saw the land from a height',
};
function phrase(r, place) {
  switch (r.k) {
    case 'e': { const f = SAY[r.e]; return f ? f(r.d ?? {}, place) : r.e; }
    case 'ready': return 'the world is ready'; case 'first-frame': return null;
    case 'use': return `E: ${r.prompt}`; case 'find': return `FOUND ${r.title}${r.where ? `, ${r.where}` : ''}`;
    case 'panel': return r.open ? `opens ${r.open}` : `closes ${r.was} after ${r.for} s`;
    case 'stuck': return `STUCK (${r.m}) at ${at(r.p)}`; case 'under': return `BELOW THE GROUND at ${at(r.p)}`; case 'tp': return `moved at once from ${at(r.from)} to ${at(r.p)}`;
    case 'tier': return `quality ${r.from} to ${r.to} (${r.by})`; case 'scale': return `resolution scale ${r.from} to ${r.to}`;
    case 'err': return r.c === 1 ? `ERROR ${r.m.slice(0, 110)}` : null; case 'gl': return `WebGL ${r.what}`;
    case 'vis': return r.hidden ? 'tab hidden' : 'tab shown'; case 'end': return `session ends: ${r.why}`;
    default: return null;
  }
}
/** What happened, in words; the same thing over again within 20 s is one line. */
export function timeline(records, place = (d) => d) {
  const out = [], rank = (r) => ({ crime: 0, 'crime-witnessed': 1 })[r.e] ?? 2;
  // Cause before effect: the recorder hears of a crime after those who answer it in the same instant.
  for (const r of [...records].sort((a, b) => a.t - b.t || rank(a) - rank(b) || a.n - b.n)) {
    const what = phrase(r, place); if (!what) continue;
    const same = out.findLast((o) => o.what === what && r.t - o.until < 20);
    if (same) { same.times++; same.until = r.t; } else out.push({ t: r.t, until: r.t, what, times: 1, p: r.p ?? null });
  }
  return out;
}

export function format(r, { full = false } = {}) {
  const o = [], h = (s) => o.push('', s.toUpperCase()), k = (n) => (n >= 1e6 ? `${(n / 1e6).toFixed(2)} M` : n >= 1000 ? `${Math.round(n / 1000)} k` : String(Math.round(n))), pc = (v) => `${Math.round(v * 100)} %`;
  const list = (rows, none) => { if (rows.length) o.push(...rows.map((x) => '  ' + x)); else o.push('  ' + none); };
  const row = (e) => `${clock(e.t)}  ${e.what}${e.times > 1 ? `  x${e.times}` : ''}`;
  o.push(`STREETS OF UR, session ${r.session ?? '?'}, ${r.at ?? 'date unknown'}`);
  o.push(`  ${browser(r.ua)}, ${r.gpu ?? 'GPU unknown'}, ${r.cores ?? '?'} cores, screen ${r.screen?.join('x') ?? '?'}, window ${r.window?.join('x') ?? '?'} at ${r.dpr ?? '?'}x`);
  o.push(`  quality ${r.quality ?? '?'}, build ${r.build ?? '?'}, seed ${r.seed ?? '?'}`);
  o.push(`  lasted ${span(r.seconds)}, of it ${span(r.played)} in play; world built after ${r.booted?.toFixed(1) ?? '?'} s, ready ${r.ready?.toFixed(1) ?? 'never'} s, first frame ${r.firstFrame?.toFixed(1) ?? 'never'} s`);
  h('How it ran');
  if (r.fps) {
    o.push(`  frames a second: median ${r.fps.median}, worst twentieth ${r.fps.p5}, lowest second ${r.fps.min}, best ${r.fps.max}; under 30 for ${pc(r.fps.under30)} of the time; ${r.fps.hitches} seconds with a frame over 100 ms`);
    if (r.fps.speed < 0.95) o.push(`  THE GAME RAN SLOW: at ${pc(r.fps.speed)} of real time`);
    o.push(`  draw calls ${r.draw.calls} (most ${r.draw.callsMax}), triangles ${k(r.draw.tris)} (most ${k(r.draw.trisMax)}), fixed step ${r.draw.sim} ms (most ${r.draw.simMax})${r.draw.heapTo ? `, heap ${r.draw.heapFrom} to ${r.draw.heapTo} MB` : ''}`);
    o.push('  worst moments:');
    list(r.worst.map((w) => `  ${clock(w.t)}  ${Math.round(w.ms)} ms (${w.fps} fps)  ${w.panel ? `[${w.panel} open] ` : ''}${w.place} ${at(w.p)}, facing ${w.facing}${w.see ? ` to ${w.see}` : ''}, ${w.people} people, ${w.calls} calls, ${k(w.tris)} tris${w.top ? `; ${w.top}` : ''}`), 'none');
  } else o.push('  never got into play');
  o.push('  quality changes:'); const changes = r.tiers.map((t) => `  ${clock(t.t)}  ${t.what}`);
  list(changes.length > 14 && !full ? [...changes.slice(0, 7), `  ... ${changes.length - 14} more (--full) ...`, ...changes.slice(-7)] : changes, '  none');
  h('Errors'); list(r.errors.map((e) => `${clock(e.t)}  ${e.count > 1 ? `at least ${e.count} times: ` : ''}${e.message}`), 'none');
  h('Where he went');
  o.push(`  ${k(r.went.distance)} m, in ${r.went.cells} squares of 100 m; ${Object.entries(r.went.modes).map(([m, s]) => `${m} ${span(s)}`).join(', ')}`);
  list(r.went.districts.map((d) => `${d.name}: ${span(d.seconds)}, median ${d.fps} fps`), 'nowhere');
  if (r.went.haunts.length) o.push(`  most time around ${r.went.haunts.map((c) => `(${c.x}, ${c.z}) ${span(c.seconds)}`).join('; ')}`);
  h('What happened');
  const line = r.timeline, cut = !full && line.length > 90;
  if (cut) o.push(...line.slice(0, 50).map((e) => '  ' + row(e)), `  ... ${line.length - 90} more (--full) ...`, ...line.slice(-40).map((e) => '  ' + row(e))); else list(line.map(row), 'nothing');
  h('The law');
  o.push(`  crimes: ${Object.entries(r.law.crimes).map(([c, n]) => `${c} ${n}`).join(', ') || 'none'}; witnessed ${r.law.witnessed}; highest heat ${r.law.maxHeat}, hot for ${span(r.law.hotSeconds)}; grabbed ${r.law.grabbed}, got loose ${r.law.loose}, seized ${r.law.seized}, arrested ${r.law.arrested}`);
  h('Jobs'); list(r.jobs.map((j) => `${j.title}: ${j.state === 'open' ? 'still open at the end' : j.state}${j.seconds != null ? `, ${span(j.seconds)}` : ''}${j.runs > 1 ? `, ${j.runs} tries` : ''}${j.steps ? `, ${j.steps} steps${j.state !== 'done' ? ` (last: ${j.step})` : ''}` : ''}${j.reason ? `; ${j.reason}` : ''}`), 'none offered');
  o.push(`  silver: got ${r.silver.got}, spent ${r.silver.spent}${r.silver.left !== null ? `, has ${r.silver.left} grains` : ''}; learned ${r.discovered} things; found ${r.finds.length ? r.finds.join(', ') : 'nothing lost'}`);
  h('What E offered');
  o.push(`  ${r.prompts.shown} times something (${r.prompts.kinds} kinds), used ${r.prompts.used}; pressed with nothing there ${r.prompts.pressedOnNothing}`);
  if (r.prompts.taken.length) { o.push('  used:'); list(r.prompts.taken.map((p) => `  ${p.text}: ${p.used} of ${p.shown}`)); }
  if (r.prompts.ignored.length) { o.push('  seen, not used:'); list(r.prompts.ignored.map((p) => `  ${p.text}: ${p.shown} times, ${span(p.seconds)}${p.tries ? `, held too briefly ${p.tries} times` : ''}`)); }
  o.push(`  keys: ${Object.entries(r.input.keys).map(([a, n]) => `${a} ${n}`).join(', ') || 'none'}; mouse ${k(r.input.mouse)} px`);
  o.push(`  panels: ${Object.entries(r.panels).map(([p, v]) => `${p} ${v.times} (${span(v.seconds)})`).join(', ') || 'none opened'}`);
  h('Trouble');
  list([...r.stuck.map((s) => `stuck${s.times > 1 ? ` ${s.times} times` : ''} at (${s.p.join(', ')}), ${s.place}, ${s.mode}, facing ${compass(s.yaw)}${s.held ? ', while held' : ''}, first at ${clock(s.t)}`), ...r.hurt.map((e) => `${clock(e.t)}  ${e.what} at ${at(e.p)}`)], 'never stuck, never down');
  list(r.idle.map((i) => `idle ${span(i.seconds)} from ${clock(i.t)}, ${i.place} ${at(i.p)}`), 'never idle for 15 s');
  h('The last minute');
  o.push(`  ${r.end.how} at ${clock(r.end.t)}; ${r.end.place ? `in ${r.end.place} ${at(r.end.p)}, ${r.end.mode}, heat ${r.end.heat}, health ${r.end.health}, ${r.end.fpsLast60} fps` : 'before play began'}${r.end.paused ? `, with ${r.end.paused} open` : ''}${r.end.job ? `, during "${r.end.job}"` : ''}`);
  list(r.end.last60.slice(-25).map(row), 'nothing happened');
  return o.join('\n') + '\n';
}
function browser(ua) {
  const b = /(Edg|OPR|Firefox|Chrome|Version)\/(\d+)/.exec(ua.replace(/Chrome(?=.*(Edg|OPR)\/)/, '')), os = /Windows|Mac OS X|CrOS|Android|Linux/.exec(ua)?.[0] ?? '';
  return b ? `${{ Edg: 'Edge', OPR: 'Opera', Version: 'Safari' }[b[1]] ?? b[1]} ${b[2]} on ${os}` : ua || 'browser unknown';
}

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** The path over the outlines the log carries: north up, colour by pace, marks where he was stuck or took harm. */
export function mapSvg(records) {
  const map = records.find((r) => r.k === 'boot')?.map, s = records.filter((r) => r.k === 's' && !r.pause);
  if (!map || !s.length) return null;
  const xs = s.map((r) => r.p[0]), zs = s.map((r) => r.p[2]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
  const half = Math.max(Math.max(...xs) - cx, Math.max(...zs) - cz, 120) * 1.15, u = half / 500;
  const pts = (l) => { let t = ''; for (let i = 0; i < l.length; i += 2) t += `${l[i]},${l[i + 1]} `; return t; };
  const o = [`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${cx - half} ${cz - half} ${half * 2} ${half * 2}" width="1200" height="1200" font-family="sans-serif" font-size="${14 * u}"><rect x="${cx - half}" y="${cz - half}" width="${half * 2}" height="${half * 2}" fill="#efe6d0"/>`];
  for (const [, l] of map.districts) o.push(`<polygon points="${pts(l)}" fill="#e0d0a8" fill-opacity=".5" stroke="#a89468" stroke-width="${u}"/>`);
  for (const l of map.water) o.push(`<polygon points="${pts(l)}" fill="#a9c4c9"/>`);
  o.push(`<polygon points="${pts(map.wall)}" fill="none" stroke="#7b5a3a" stroke-width="${3 * u}"/>`);
  for (let i = 1; i < s.length; i++) if (s[i].t - s[i - 1].t < 5) o.push(`<line x1="${s[i - 1].p[0]}" y1="${s[i - 1].p[2]}" x2="${s[i].p[0]}" y2="${s[i].p[2]}" stroke="${s[i].fps < 20 ? '#b3261e' : s[i].fps < 40 ? '#c77700' : '#1f6f43'}" stroke-width="${3 * u}" stroke-linecap="round"/>`);
  for (const [name, x, z] of map.landmarks) o.push(`<circle cx="${x}" cy="${z}" r="${3 * u}" fill="#5a4630"/><text x="${x + 5 * u}" y="${z + 4 * u}" fill="#5a4630">${esc(name)}</text>`);
  for (const r of records) if (r.k === 'stuck' || r.k === 'under' || r.e === 'player-down' || r.e === 'player-seized') o.push(`<circle cx="${r.p[0]}" cy="${r.p[2]}" r="${6 * u}" fill="none" stroke="#b3261e" stroke-width="${2 * u}"/><text x="${r.p[0] + 8 * u}" y="${r.p[2] - 6 * u}" fill="#b3261e">${esc(r.e ?? r.k)} ${clock(r.t).trim()}</text>`);
  for (const [r, c, w] of [[s[0], '#1f6f43', 'start'], [s.at(-1), '#222', 'end']]) o.push(`<circle cx="${r.p[0]}" cy="${r.p[2]}" r="${5 * u}" fill="${c}"/><text x="${r.p[0] + 8 * u}" y="${r.p[2] + 14 * u}" fill="${c}">${w}</text>`);
  return o.join('\n') + '\n</svg>\n';
}

async function main() {
  const args = process.argv.slice(2), values = new Set(['--logdir', '--map']), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
  const want = args.find((a, i) => !a.startsWith('--') && !values.has(args[i - 1])) ?? 'latest', dir = opt('logdir', '/home/ubuntu/ur-play-logs'), json = args.includes('--json');
  const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.jsonl')).map((f) => ({ file: join(dir, f), id: f.slice(0, -6), at: statSync(join(dir, f)).mtimeMs })).sort((a, b) => a.at - b.at) : [];
  const read = (f) => { const { records, bad } = parse(readFileSync(f.file, 'utf8')); return { records, bad, r: review(records, { age: (Date.now() - f.at) / 1000 }) }; };
  const die = (m) => { console.error(m); process.exit(1); };
  if (want === 'all') {
    if (!files.length) die(`no sessions in ${dir}`);
    const all = files.map((f) => read(f).r);
    if (json) return console.log(JSON.stringify(all));
    for (const [i, r] of all.entries()) console.log(`${files[i].id}  played ${span(r.played)}, ${r.fps ? `median ${r.fps.median} fps` : 'no play'}, ${r.went.distance} m, ${r.jobs.filter((j) => j.state === 'done').length} jobs done, ${Object.values(r.law.crimes).reduce((a, b) => a + b, 0)} crimes, ${r.errors.length} errors; ${r.end.how}`);
    return;
  }
  let f = existsSync(want) && statSync(want).isFile() ? { file: resolve(want), at: statSync(want).mtimeMs } : null;
  if (!f && want === 'latest') f = files.at(-1) ?? die(`no sessions in ${dir}`);
  if (!f) { const hit = files.filter((x) => x.id.startsWith(want)); f = hit.length === 1 ? hit[0] : die(hit.length ? `which? ${hit.map((x) => x.id).join(' ')}` : `no session ${want} in ${dir}`); }
  const { records, bad, r } = read(f);
  if (!records.length) die(`${f.file}: nothing in it that can be read`);
  console.log(json ? JSON.stringify(r) : format(r, { full: args.includes('--full') }));
  if (bad) console.error(`(${bad} lines could not be read)`);
  const out = opt('map');
  if (out) {
    const svg = mapSvg(records); if (!svg) die('no path to draw');
    if (out.endsWith('.png')) {
      const { chromium } = await import('playwright'), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1200, height: 1200 } });
      await p.setContent(`<body style="margin:0">${svg}`); await p.screenshot({ path: out }); await b.close();
    } else writeFileSync(out, svg);
    console.error(`map: ${out}`);
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) await main();
