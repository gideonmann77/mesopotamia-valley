// What the playtests and the tour know how to do inside the page. Sent whole into the page by
// page.evaluate, so everything lives in this one function.
export function pageHelpers() {
  const u = window.__ur, g = u.game, D = Math.PI / 180;
  const KEYS = ['forward', 'back', 'left', 'right', 'sprint', 'jump', 'crouch', 'use', 'strike', 'throw', 'drop'];
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  let walk = null;
  const pt = (window.pt = {
    log: [],
    letGo() { for (const k of KEYS) u.hold(k, false); },
    /** Yaw in radians that looks from a to b. */
    yawTo: (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z)),
    flat: (a, b) => Math.hypot(a.x - b.x, a.z - b.z),
    speed: () => Math.hypot(g.player.velocity.x, g.player.velocity.z),
    /** Turn the view, by looking, to face a point; pitch too when the point has a y. */
    face(p) {
      const e = g.player.eye, yaw = pt.yawTo(e, p), pitch = p.y === undefined ? 0 : Math.atan2(p.y - e.y, Math.hypot(p.x - e.x, p.z - e.z));
      g.input.addVirtualLook(wrap(yaw - g.player.yaw), pitch - g.player.pitch); u.step(1);
    },
    until(f, n) { for (let i = 0; i < n; i++) { if (f()) return true; u.step(1); } return !!f(); },
    /** Stand on the ground at a point. */
    stand(x, z, yawDeg = 0, pitchDeg = 0) { pt.letGo(); u.tp(x, g.city.heightAt(x, z) + 0.1, z, yawDeg, pitchDeg); u.step(20); },
    hear(kinds) { pt.log.length = 0; for (const k of kinds) if (!pt.heard.has(k)) { pt.heard.add(k); g.events.on(k, (e) => pt.log.push({ k, ...e })); } },
    heard: new Set(),
    count: (k, f) => pt.log.filter((l) => l.k === k && (!f || f(l))).length,
    /** Is the body inside something solid? */
    buried() { const p = g.player.position; return g.physics.capsuleBlocked({ x: p.x, y: p.y + 0.08, z: p.z }, 0.24, 1.5, 1); },
    /** Nothing solid between two points? */
    clear(a, b) { const d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z); if (l < 0.01) return true; return !g.physics.raycast(a, { x: d.x / l, y: d.y / l, z: d.z / l }, l - 0.05, 1); },
    toLocal(b, x, z) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.rot), s = Math.sin(b.rot); return { x: dx * c - dz * s, z: dx * s + dz * c }; },
    toWorld(b, x, z) { const c = Math.cos(b.rot), s = Math.sin(b.rot); return { x: b.x + x * c + z * s, z: b.z - x * s + z * c }; },

    // ── walking ──
    walkBegin(points, o) {
      let len = 0, a = g.player.position; for (const p of points) { len += pt.flat(a, p); a = p; }
      walk = { points, i: 0, o, t: 0, limit: (o.timeout ?? len / (o.sprint ? 4 : 2.4) + 25) * 60, best: 1e9, stuck: 0, dodge: 0, freed: 0 };
    },
    walkMore(n) {
      const w = walk, P = g.player;
      const end = (ok, why) => { pt.letGo(); u.step(2); const at = { x: +P.position.x.toFixed(1), y: +P.position.y.toFixed(1), z: +P.position.z.toFixed(1) }; return { ok, why, at, point: w.i, of: w.points.length, left: +pt.flat(P.position, w.points[Math.min(w.i, w.points.length - 1)]).toFixed(1), seconds: +(w.t / 60).toFixed(1), freed: w.freed, mode: P.mode }; };
      for (let k = 0; k < n; k++) {
        const to = w.points[w.i], d = pt.flat(P.position, to), last = w.i === w.points.length - 1;
        if (d < (last ? w.o.reach : Math.max(w.o.reach, 1.2))) { if (last) return end(true); w.i++; w.best = 1e9; w.stuck = 0; continue; }
        if (w.t > w.limit) return end(false, 'out of time');
        if (w.freed > 14) return end(false, 'stuck');
        if (P.mode === 'seized' || P.mode === 'down' || P.mode === 'cutscene') return end(false, `player ${P.mode}`);
        // A man of the watch in the way: say so, and let the script choose another street.
        if (w.o.shy && w.t > 20 && w.t % 10 === 0 && g.npcs.pursuers().some((m) => { const e = pt.flat(m.position, P.position); return e < 16 && Math.abs(m.position.y - P.position.y) < 2 && Math.abs(wrap(pt.yawTo(P.position, m.position) - P.yaw)) < 0.7; })) return end(false, 'a man ahead');
        if (w.t % 4 === 0) {
          const want = pt.yawTo(P.position, to), turn = wrap(want + (w.dodge > 0 ? w.side * 0.9 : 0) - P.yaw);
          g.input.addVirtualLook(turn, -P.pitch);
          u.hold('forward', Math.abs(turn) < 1.2); u.hold('sprint', !!w.o.sprint);
        }
        if (w.dodge > 0) w.dodge--;
        // No nearer in a second: jump at it, then try round it.
        if (d < w.best - 0.15) { w.best = d; w.stuck = 0; } else if (++w.stuck > 60) {
          w.freed++; w.stuck = 0; w.best = d; w.dodge = 40; w.side = w.freed % 2 ? 1 : -1;
          u.hold('jump', true); u.step(2); u.hold('jump', false); w.t += 2;
        }
        u.step(1); w.t++;
      }
      return null;
    },
  });
}
