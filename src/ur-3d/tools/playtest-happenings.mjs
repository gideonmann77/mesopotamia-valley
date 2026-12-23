// The street in the running game: traffic on water and land, then each happening staged, watched and
// cleared away. `node tools/playtest-happenings.mjs [--only=traffic,cutpurse,…] [--shots] [--url=…]`
import { openGame } from './ride-lib.mjs';

const arg = (n, d) => { const a = process.argv.find((q) => q === `--${n}` || q.startsWith(`--${n}=`)); return a ? (a.includes('=') ? a.slice(a.indexOf('=') + 1) : true) : d; };
const only = arg('only', '') ? String(arg('only', '')).split(',') : null, shots = !!arg('shots', false), dir = 'shots/happenings';
const { browser, page, logs, shot } = await openGame(String(arg('url', 'http://localhost:5180/')), { quality: shots ? 'high' : 'low', size: shots ? [1280, 720] : [480, 270], hud: true });
let bad = 0;
process.on('uncaughtException', async (e) => { console.error(e); await browser.close(); process.exit(1); });
const ok = (yes, what) => { if (!yes) bad++; console.log(`${yes ? 'ok  ' : 'FAIL'} ${what}`); };
const want = (n) => !only || only.includes(n);
const run = (fn, a) => page.evaluate(fn, a);
const pic = async (name, steps = 0) => { if (!shots) return; if (steps) await run(() => { for (let i = 0; i < 6; i++) { __ur.step(3); __ur.render(); } }); await shot(`${dir}/${name}.png`, steps); };

await run(() => {
  const g = __ur.game, c = g.city;
  window.H = {
    st: () => __urHappen.state(),
    // Stand at `d` metres from a point, on open ground with a clear line to it, looking at it.
    look(p, d = 6, up = 1.1) {
      let best = null;
      for (let r = d; r < d + 8 && !best; r += 1) for (let k = 0; k < 16 && !best; k++) {
        const w = k * 0.3927, x = p.x + Math.cos(w) * r, z = p.z + Math.sin(w) * r;
        if (!c.walkable(x, z) || (c.coverAt?.(x, z) ?? 0) > 0.1) continue;
        const y = c.heightAt(x, z), dx = p.x - x, dz = p.z - z, dy = p.y + up - (y + 1.6), l = Math.hypot(dx, dy, dz);
        if (Math.abs(y - p.y) > 4 || g.physics.raycast({ x, y: y + 1.6, z }, { x: dx / l, y: dy / l, z: dz / l }, l - 0.8, 1)) continue;
        best = { x, y, z, yaw: Math.atan2(-dx, -dz), pitch: Math.asin(dy / l) };
      }
      if (best) __ur.tp(best.x, best.y + 0.05, best.z, best.yaw * 57.2958, best.pitch * 57.2958);
      return !!best;
    },
    node: (p) => { const n = c.nearestNode(p.x, p.z); __ur.tp(n.x, n.y + 0.05, n.z, 0, 0); },
    warm: (n = 150) => __ur.step(n),
  };
  __urHappen.hush(true); __ur.step(5);
});

// ── traffic ──
if (want('traffic')) {
  const r = await run(() => {
    __ur.time(9, 2); const q = __ur.game.city.quays.find((k) => k.id === 'karum').line[1]; H.node({ x: q.x + 6, z: q.z }); __ur.step(400);
    return H.st();
  });
  ok(r.boats.length >= 12, `${r.boats.length} boats have a trade`);
  ok(r.boats.some((b) => b.crew), `crews aboard near the quay: ${r.boats.filter((b) => b.crew).map((b) => b.trade)}`);
  const tow = await run(() => { let b = H.st().boats.filter((q) => q.trade === 'cargo')[0]; for (let i = 0; i < 6; i++) { H.node({ x: b.x + 25, z: b.z }); __ur.step(200); b = H.st().boats.find((q) => q.id === b.id); if (b.gang) break; } const n = __ur.game.npcs.near({ x: b.x, y: 0, z: b.z }, 40, (q) => /hauler/.test(q.name)); const m = n[0]?.position; if (m) H.look({ x: (m.x + b.x) / 2, y: m.y, z: (m.z + b.z) / 2 }, 13); return { b, n: n.length }; });
  ok(tow.b.gang >= 3 && tow.n >= 3, `cargo boat towed by ${tow.b.gang}`); await pic('towed', 5);
  const pole = await run(() => { __ur.time(9.5, 2); let b = H.st().boats.find((q) => q.lane === 'canal'); H.node(b); __ur.step(150); b = H.st().boats.find((q) => q.id === b.id); H.look({ x: b.x, y: -0.5, z: b.z }, 6); return b; });
  ok(pole.crew === 1, 'a boatman poles along the canal'); await pic('poled', 5);
  const fish = await run(() => { __ur.time(6.2, 3); let b = H.st().boats.find((q) => q.lane === 'fish_north'); H.node(b); __ur.step(700); b = H.st().boats.find((q) => q.id === b.id); H.look({ x: b.x, y: -0.5, z: b.z }, 9); return b; });
  ok(fish.crew === 1, 'a fisher is out at dawn'); await pic('fisher', 5);
}
if (want('ride')) {
  // Down the canal among the others: nobody sticks fast, nobody leaves the water.
  const r = await run(() => {
    __ur.time(10, 2); const g = __ur.game, b = H.st().boats.find((q) => q.lane === 'canal'), lane = __urHappen.system.boats.lanes.find((l) => l.id === 'canal').trail;
    let s = lane.nearest(b).s + (b.v >= 0 ? 24 : -24); const p = lane.at(s), mine = g.boats.spawn('reed_boat', { x: p.x, y: -0.8, z: p.z }, p.yaw + Math.PI, { moored: false }); mine.mine = true;
    H.node(p); __ur.step(30); const on = g.player.boardBoat(mine.id); let close = 99, wet = 0, moved = 0, n = 0, last = { ...mine.position };
    for (let i = 0; i < 40; i++) {
      s -= 1.2; const a = lane.at(Math.max(5, lane.nearest(mine.position).s - 7)), want = Math.atan2(-(a.x - mine.position.x), -(a.z - mine.position.z)); let d = (want - mine.yaw) % 6.2832; if (d > 3.1416) d -= 6.2832; if (d < -3.1416) d += 6.2832;
      g.input; __ur.press('forward', 0.05); if (d > 0.12) __ur.press('left', 0.4); else if (d < -0.12) __ur.press('right', 0.4); __ur.hold('forward', true); __ur.step(45);
      for (const q of H.st().boats) { const e = Math.hypot(q.x - mine.position.x, q.z - mine.position.z); if (e < close) close = e; }
      n++; if (g.city.waterAt(mine.position.x, mine.position.z)) wet++; moved += Math.hypot(mine.position.x - last.x, mine.position.z - last.z); last = { ...mine.position };
    }
    __ur.hold('forward', false); const st = H.st(); return { on, close, wet, n, moved, aboard: g.player.boat === mine.id, crews: st.boats.filter((q) => q.lost).length };
  });
  ok(r.on && r.aboard, 'aboard from first to last'); ok(r.wet === r.n, 'always on the water'); ok(r.close > 0.8, `came within ${r.close.toFixed(1)} m of another, never through it`); ok(r.moved > 15, `went ${r.moved.toFixed(0)} m`); ok(!r.crews, 'nobody overboard'); await pic('among_boats', 3);
}
if (want('carjack')) {
  const r = await run(() => { __ur.time(10, 2); const g = __ur.game; let b = H.st().boats.find((q) => q.lane === 'canal'); H.node(b); __ur.step(200); b = H.st().boats.find((q) => q.id === b.id); const on = g.player.boardBoat(b.id); __ur.step(90); const s = H.st().boats.find((q) => q.id === b.id); const m = __urHappen.system.boats.boats.find((q) => q.boat.id === b.id).crew[0]?.p.npc, w = m && g.city.waterAt(m.position.x, m.position.z); return { on, lost: s.lost, said: g.player.boat === b.id, deep: !!w && g.city.heightAt(m.position.x, m.position.z) < w.level - 0.06, pose: m?.pose, react: m?.react?.kind ?? null, order: g.npcs.orderOf(m.id) }; });
  ok(r.on && r.lost > 0 && r.said, 'taking a boat puts its boatman in the water'); ok(!r.deep || r.pose === 'swim', `and he swims (${JSON.stringify(r)})`); await pic('taken', 3);
  await run(() => { const p = __ur.game.player.position; __ur.game.boats.leave(); __ur.game.heat.clear(); H.node(p); __ur.step(60); });
}
if (want('train')) {
  const r = await run(() => {
    __ur.time(10, 2); const g = __ur.game, c = g.city;
    // A lane near home, narrow, long enough for the whole string.
    const h = c.landmark('ea_nasir') ?? c.plan.start, e = c.plan.edges.filter((q) => q.kind === 'lane' && q.width <= 2.7).map((q) => ({ q, a: c.plan.nodes[q.a], b: c.plan.nodes[q.b] })).filter((q) => Math.hypot(q.a.x - q.b.x, q.a.z - q.b.z) > 12).sort((p, q) => Math.hypot(p.a.x - h.x, p.a.z - h.z) - Math.hypot(q.a.x - h.x, q.a.z - h.z))[0];
    const far = c.plan.nodes.filter((n) => { const d = Math.hypot(n.x - e.a.x, n.z - e.a.z); return d > 40 && d < 60; })[3], L = Math.hypot(e.b.x - e.a.x, e.b.z - e.a.z), u = { x: (e.b.x - e.a.x) / L, z: (e.b.z - e.a.z) / L };
    const pts = [...c.findPath(far, e.a).points, { x: e.b.x, z: e.b.z }, c.nearestNode(e.b.x + u.x * 30, e.b.z + u.z * 30)];
    let len = 0; for (let i = 1; i < pts.length - 1; i++) len += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z);
    const w = Math.atan2(-(e.a.x - e.b.x), -(e.a.z - e.b.z)), me = { x: e.a.x + u.x * L * 0.92, z: e.a.z + u.z * L * 0.92 };
    __ur.tp(me.x, c.heightAt(me.x, me.z) + 0.05, me.z, w * 57.3, -4); __ur.step(60);
    const made = __urHappen.train(pts, 4, 'jars', len - L * 0.98); __ur.step(120);
    window.TR = { e, u, L, w }; return { made, width: e.q.width, L, t: H.st().trains.filter((t) => t.beasts) };
  });
  ok(r.made, `a train of four in a lane ${r.width} m wide`); await pic('train', 60);
  const stop = await run(() => { let held = 0; for (let i = 0; i < 40; i++) { __ur.step(30); held = Math.max(held, ...H.st().trains.map((t) => t.stopped)); if (held > 1) break; } return held; });
  ok(stop > 1, 'it stops for a man who stands in its way'); await pic('train_stopped', 5);
  const sc = await run(() => { const g = __ur.game; g.animals.startle(g.player.position, 9); __ur.step(110); window.LOST = H.st().trains.find((t) => t.scattered > 0)?.n; return H.st().trains.map((t) => t.scattered); });
  ok(sc.some((s) => s > 0), 'startled, it scatters'); await pic('train_scattered', 5);
  const back = await run(() => { const g = __ur.game; for (let i = 0; i < 90; i++) { __ur.step(60); const t = H.st().trains.find((q) => q.n === window.LOST && q.beasts); if (t && !t.scattered) return { i, n: t.beasts }; } return null; });
  ok(!!back, `the driver gathers them again (${back ? `${back.i} s, ${back.n} beasts` : 'not in 90 s'})`);
}
if (want('herd')) {
  const r = await run(() => { __ur.time(17.2, 2); const g = __ur.game, c = g.city, gate = c.plan.wall.gates.find((q) => q.id === 'great_gate'), a = c.nearestNode(gate.x + 6, gate.z), b = c.nearestNode(gate.x - 110, gate.z), p = c.findPath(a, b).points; const t = c.nearestNode(gate.x - 34, gate.z); __ur.tp(t.x, t.y + 0.05, t.z, -90, -5); __ur.step(60); const n = __urHappen.herd(p, 14); __ur.step(500); const at = H.st().herdAt; H.look(at, 9, 0.5); return { n, at, gate }; });
  ok(r.n >= 14, `${r.n} beasts driven`); ok(Math.hypot(r.at.x - r.gate.x, r.at.z - r.gate.z) > 6, 'they walk on'); await pic('herd', 5);
}
if (want('bricks')) {
  const r = await run(() => { __ur.time(12 - 0.6, 2); const s = H.st().bricks; let got = null; for (const q of s) { H.node({ x: q.at.x + 8, z: q.at.z }); __ur.step(240); const m = H.st().bricks.find((k) => k.at.x === q.at.x); if (m.crew) { got = m; break; } } if (got) H.look(got.at, 9); return { sites: s.length, got }; });
  ok(r.sites >= 3 && r.got?.crew >= 3, `${r.sites} breaches, ${r.got?.crew} carriers at one`); await pic('bricks', 30);
}
if (want('procession')) {
  const r = await run(() => { __ur.time(18.6, 2); const c = __ur.game.city, gate = c.landmark('gate_of_nanna') ?? c.landmark('court_of_nanna'), n = c.nearestNode(gate.x + 60, gate.z + 30); __ur.tp(n.x, n.y + 0.05, n.z, 0, 0); __ur.step(60); const on = __urHappen.procession(true); __ur.step(240); const p = H.st().procession; if (p) H.look(p, 9, 1.2); return { on, p }; });
  ok(r.on && !!r.p, 'the boat of light goes by'); await pic('boat_of_light', 5);
}

// ── happenings ──
const list = await run(() => __urHappen.list);
for (const id of list) {
  if (!want(id) && !(only && only.includes('happenings'))) continue;
  const r = await run((id) => {
    const g = __ur.game, c = g.city; g.heat.clear();
    __ur.time(/burglar|night_watch/.test(id) ? 22.5 : id === 'wrestlers' ? 17 : id === 'offering_bearers' ? 8 : 10, 2);
    const canal = c.plan.water.find((w) => w.id === 'canal').outline[10];
    const spots = id === 'drifting_boat' ? [canal] : [c.landmark('ea_nasir') ?? c.plan.start, c.landmark('five_ways'), c.landmark('school'), ...c.anchors('stall').filter((_, i) => i % 40 === 0)].filter(Boolean);
    let s = null;
    for (const p of spots) { H.node(p); __ur.step(40); for (let k = 0; k < 5 && !s; k++) s = __urHappen.stage(id); if (s) break; }
    if (!s) return null;
    __ur.step(/funeral|wedding|offering|prisoner|beer/.test(id) ? 260 : 170); const st = H.st(); if (st.scene) H.look(st.scene.at, id === 'drifting_boat' ? 7 : 5); return { scene: !!st.scene, people: st.people };
  }, id);
  if (!r) { ok(false, `${id}: found no place`); continue; }
  await pic(id, 12);
  const e = await run((id) => { for (let i = 0; i < 260; i++) { __ur.step(60); if (!H.st().scene) break; if (/donkey|cutpurse|funeral|wedding|prisoner|offering|beer|truant|lost|watch/.test(id) && i % 6 === 5) { const p = H.st().scene.at; H.look(p, 5); } } const st = H.st(); const uses = 0; return { over: !st.scene, last: st.last, uses, err: __ur.errors?.length ?? 0 }; }, id);
  ok(e.over && (!e.last || e.last[1] !== 'broke'), `${id}: began, played, ended (${e.last ? e.last.slice(1).join(', ') : 'nothing left'})`);
  await run(() => { H.node({ x: __ur.game.player.position.x + 90, z: __ur.game.player.position.z }); __ur.step(200); });
}
const end = await run(() => { __ur.step(600); const s = H.st(); return { things: s.things, people: s.people, cost: __ur.state().cost?.happenings, errors: __ur.errors?.length ?? 0 }; });
ok(end.people <= 30, `people about: ${end.people}; ${end.things} things out; cost ${JSON.stringify(end.cost)}`);
const errs = logs.filter((l) => /pageerror|\[error\]/.test(l) && !/404|favicon/.test(l)); ok(!errs.length, `no errors in the console${errs.length ? ': ' + errs.slice(0, 5).join(' | ') : ''}`);
await browser.close();
console.log(bad ? `${bad} failed` : 'all well'); process.exit(bad ? 1 : 0);
