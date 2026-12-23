// Movement in the real city: speeds, the jump, a 4 m roof gap, street to roof, the ladder, the slide,
// across the canal by swimming. The places are found in the plan at run time.
export async function run(ctx) {
  // Before dawn, so that nobody is in the way.
  await ctx.ur(() => {
    __ur.time(3.5); const c = __ur.game.city, P = c.plan;
    const by = new Map(P.nodes.map((n) => [n.id, n]));
    // A straight, level, open run of at least `len` metres.
    pt.runway = (len) => {
      for (const e of P.edges) {
        const a = by.get(e.a), b = by.get(e.b), l = Math.hypot(a.x - b.x, a.z - b.z);
        if (l < len || !['street', 'processional', 'path', 'quay'].includes(e.kind) || e.width < 3) continue;
        let ok = true, y0 = c.heightAt(a.x, a.z);
        for (let k = 1; k < len && ok; k += 0.5) { const x = a.x + ((b.x - a.x) * k) / l, z = a.z + ((b.z - a.z) * k) / l; ok = c.walkable(x, z) && Math.abs(c.heightAt(x, z) - y0) < 0.6; }
        if (!ok || P.anchors.some((q) => q.kind !== 'stand' && pt.flat(q, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }) < l / 2 + 2 && Math.abs((q.x - a.x) * (b.z - a.z) - (q.z - a.z) * (b.x - a.x)) / l < 2.2)) continue;
        return { x: a.x + (b.x - a.x) / l, z: a.z + (b.z - a.z) / l, yaw: (pt.yawTo(a, b) * 180) / Math.PI };
      }
      return null;
    };
    pt.outside = (b, side, off = 0) => { // the middle of a wall (0 +x, 1 -x, 2 +z, 3 -z), and which way is out
      const s = side % 2 ? -1 : 1, w = side < 2, at = pt.toWorld(b, w ? s * b.hx : off, w ? off : s * b.hz), q = pt.toWorld(b, w ? s * (b.hx + 1) : off, w ? off : s * (b.hz + 1));
      return { at, n: { x: q.x - at.x, z: q.z - at.z } };
    };
  });
  const way = await ctx.ur(() => (window.way = pt.runway(34)));
  ctx.expect(way, 'there is a straight, clear 34 m of street to run on');
  const speed = (keys) => ctx.ur((keys) => { const P = __ur.game.player; pt.stand(way.x, way.z, way.yaw); for (const k of keys) __ur.hold(k, true); __ur.step(40); const a = { ...P.position }; __ur.step(60); const v = pt.flat(a, P.position); pt.letGo(); return +v.toFixed(2); }, keys);
  const v = { walk: await speed(['forward']), sprint: await speed(['forward', 'sprint']), crouch: await speed(['forward', 'crouch']) };
  ctx.check(Math.abs(v.walk - 4.2) < 0.25, 'walks at 4.2 m/s', v.walk);
  ctx.check(Math.abs(v.sprint - 7.4) < 0.35, 'sprints at 7.4 m/s', v.sprint);
  ctx.check(Math.abs(v.crouch - 2) < 0.25, 'crouches at 2.0 m/s', v.crouch);
  const rise = await ctx.ur(() => { const P = __ur.game.player; pt.stand(way.x, way.z, way.yaw); const y = P.position.y; let m = 0; __ur.press('jump'); for (let i = 0; i < 60; i++) { __ur.step(1); m = Math.max(m, P.position.y - y); } return +m.toFixed(2); });
  ctx.check(Math.abs(rise - 1.15) < 0.08, 'a jump rises 1.15 m', rise);
  const slide = await ctx.ur(() => { const P = __ur.game.player; pt.stand(way.x, way.z, way.yaw); __ur.hold('forward', true); __ur.hold('sprint', true); __ur.step(50); __ur.press('crouch', 3); const mode = P.mode, v0 = pt.speed(), a = { ...P.position }; __ur.step(45); const d = pt.flat(a, P.position); pt.letGo(); __ur.step(40); return { mode, speed: +v0.toFixed(1), metres: +d.toFixed(1), after: P.mode }; });
  ctx.check(slide.mode === 'sliding' && slide.metres > 3.5 && slide.after === 'foot', 'crouch at a sprint slides', slide);

  // ── street to a one-storey roof ──
  const up = await ctx.ur(() => {
    const c = __ur.game.city, P = c.plan, s = P.start, tries = [];
    for (const b of [...P.buildings].filter((b) => b.kind === 'house' && b.storeys === 1 && !b.ruined && !b.loft).sort((a, b) => pt.flat(a, s) - pt.flat(b, s))) {
      if (tries.length >= 8) break;
      for (let side = 0; side < 4; side++) {
        const { at, n } = pt.outside(b, side), g0 = c.heightAt(at.x + n.x, at.z + n.z);
        if (b.baseY + b.height - g0 > 4.1 || b.baseY + b.height - g0 < 2.8) continue;
        let ok = true; for (let d = 0.6; d < 2.6 && ok; d += 0.4) for (const o of [-0.6, 0, 0.6]) ok &&= c.walkable(at.x + n.x * d - n.z * o, at.z + n.z * d + n.x * o);
        if (!ok || P.anchors.some((a) => pt.flat(a, at) < 2.6) || b.doors.some((d) => pt.flat(d, at) < 1.4)) continue;
        // As far back as the lane allows, up to six metres.
        let back = 2; while (back < 6 && c.walkable(at.x + n.x * (back + 0.5), at.z + n.z * (back + 0.5))) back += 0.5;
        tries.push({ id: b.id, x: at.x + n.x * back, z: at.z + n.z * back, yaw: (Math.atan2(n.x, n.z) * 180) / Math.PI, back, wall: +(b.baseY + b.height - g0).toFixed(2) }); break;
      }
    }
    return tries.map((t) => {
      const P = __ur.game.player, b = __ur.game.city.plan.buildings[t.id]; pt.stand(t.x, t.z, t.yaw); P.health = 100; __ur.step(240);
      __ur.hold('forward', true); __ur.hold('sprint', true); __ur.step(Math.max(4, Math.round(((t.back - 1.6) / 6) * 60))); __ur.press('jump');
      let n = 0; const on = () => P.mode === 'foot' && P.grounded && P.position.y > b.baseY + b.height - 0.5 && __ur.game.city.buildingAt(P.position.x, P.position.z) >= 0;
      while (!on() && n < 300) { __ur.step(1); n++; if (n % 80 === 0) __ur.press('jump'); }
      const ok = on(); pt.letGo(); __ur.step(5);
      return { id: t.id, wall: t.wall, back: t.back, ok, seconds: +(n / 60).toFixed(1), y: +(P.position.y - b.baseY - b.height).toFixed(2), mode: P.mode, buried: pt.buried(), at: [P.position.x, P.position.z].map((q) => +q.toFixed(1)) };
    });
  });
  const got = up.filter((t) => t.ok && !t.buried).length;
  ctx.check(up.length >= 5 && got >= up.length - 1, 'from the street onto one-storey roofs', `${got} of ${up.length}${got < up.length ? ': ' + JSON.stringify(up.filter((t) => !t.ok || t.buried)) : ''}`);
  await ctx.shot('roof');

  // ── a two-storey roof: not by the wall, only by its ladder ──
  const two = await ctx.ur(() => {
    const g = __ur.game, c = g.city, P = c.plan, near = (q) => pt.flat(q, P.start);
    const out = { wall: null, climbs: [] };
    // One that has a street wall with nothing against it to climb by.
    for (const b of P.buildings.filter((q) => q.storeys === 2 && !q.ruined)) {
      for (let side = 0; side < 4 && !out.wall; side++) {
        const { at, n } = pt.outside(b, side), g0 = c.heightAt(at.x + n.x, at.z + n.z);
        if (![1, 2, 3].every((d) => c.walkable(at.x + n.x * d, at.z + n.z * d)) || P.anchors.some((a) => pt.flat(a, at) < 4) || b.doors.some((d) => pt.flat(d, at) < 1.5)) continue;
        pt.stand(at.x + n.x * 3, at.z + n.z * 3, (Math.atan2(n.x, n.z) * 180) / Math.PI);
        let m = 0; __ur.hold('forward', true); __ur.hold('sprint', true);
        for (let i = 0; i < 5; i++) { __ur.press('jump'); for (let k = 0; k < 60; k++) { __ur.step(1); m = Math.max(m, g.player.position.y - g0); } }
        pt.letGo(); out.wall = { id: b.id, highest: +m.toFixed(2), roof: +(b.baseY + b.height - g0).toFixed(2) };
      }
      if (out.wall) break;
    }
    // Up from the court: where the ladders stand is the house builder's business, so he is asked.
    const H = g.system('houses'); if (!H?.house) return { ...out, why: 'no houses module' };
    for (const b of P.buildings.filter((q) => q.storeys === 2 && !q.ruined && q.court).sort((p, q) => near(p) - near(q))) {
      if (out.climbs.length >= 4) break;
      const l = H.house(b).ladders?.find((q) => q.kind === 'ladder' && q.y1 > b.height); if (!l) continue;
      const d = l.side % 2 ? [0, 1, 0, -1][l.side] : [-1, 0, 1, 0][l.side], X = (o) => (l.side % 2 ? pt.toWorld(b, l.at + d * o, l.mid) : pt.toWorld(b, l.mid, l.at + d * o)), foot = X(0), at = X(1.1), floor = b.baseY + Math.max(0, l.y0);
      pt.letGo(); __ur.tp(at.x, floor + 0.15, at.z, (pt.yawTo(at, foot) * 180) / Math.PI, 0); __ur.step(240); // the house grows round him
      pt.letGo(); __ur.tp(at.x, floor + 0.15, at.z, (pt.yawTo(at, foot) * 180) / Math.PI, 0); __ur.step(30);
      const P1 = g.player, y0 = P1.position.y; __ur.hold('forward', true); let on = false, n = 0;
      for (; n < 900; n++) { __ur.step(1); on ||= P1.mode === 'ladder'; if (on && P1.mode === 'foot' && P1.grounded && P1.position.y > b.baseY + b.height - 0.4) break; }
      pt.letGo(); __ur.step(10); out.climbs.push({ id: b.id, on, from: +(y0 - b.baseY).toFixed(2), up: +(P1.position.y - b.baseY).toFixed(2), roof: +b.height.toFixed(2), seconds: +(n / 60).toFixed(1), ok: on && P1.mode === 'foot' && P1.position.y > b.baseY + b.height - 0.5 });
    }
    return out;
  });
  ctx.check(two.wall && two.wall.highest < two.wall.roof - 0.7, 'a two-storey roof cannot be had by the wall', two.wall);
  ctx.check(two.climbs.length && two.climbs.every((q) => q.ok), 'the ladder in its court leads there', two.climbs.length ? two.climbs : two.why ?? 'no two-storey house has a ladder');
  await ctx.shot('two-storey');

  // ── over the lanes ──
  const gaps = await ctx.ur(() => {
    const g = __ur.game, c = g.city, P = c.plan, found = [];
    const open = (b, x, z) => { const l = pt.toLocal(b, x, z); return !(b.court && Math.abs(l.x - b.court.ox) < b.court.hx + 0.5 && Math.abs(l.z - b.court.oz) < b.court.hz + 0.5) && !(b.loft && Math.abs(l.x - b.loft.ox) < b.loft.hx + 0.5 && Math.abs(l.z - b.loft.oz) < b.loft.hz + 0.5); };
    for (const b of P.buildings) {
      if (b.kind !== 'house' || b.ruined) continue;
      for (let side = 0; side < 4; side++) for (const o of [-0.7, -0.4, 0, 0.4, 0.7]) {
        const { at, n } = pt.outside(b, side, o * (side < 2 ? b.hz : b.hx));
        let w = 0.05; while (w < 4.4 && c.buildingAt(at.x + n.x * w, at.z + n.z * w) < 0) w += 0.05;
        const i = c.buildingAt(at.x + n.x * (w + 0.3), at.z + n.z * (w + 0.3)), t = P.buildings[i];
        if (w < 2.2 || w > 4.2 || !t || i === b.id || t.ruined || t.kind !== 'house' || Math.abs(t.baseY + t.height - b.baseY - b.height) > 0.3) continue;
        let ok = true;
        for (let d = 0.3; d < 6 && ok; d += 0.4) ok = c.buildingAt(at.x - n.x * d, at.z - n.z * d) === b.id && open(b, at.x - n.x * d, at.z - n.z * d);
        for (let d = 0.3; d < 2.2 && ok; d += 0.4) { const x = at.x + n.x * (w + d), z = at.z + n.z * (w + d); ok = c.buildingAt(x, z) === i && open(t, x, z); }
        if (ok) found.push({ from: b.id, to: i, w: +w.toFixed(2), at, n });
      }
    }
    const leap = (q) => {
      const b = P.buildings[q.from], t = P.buildings[q.to], roof = b.baseY + b.height, L = g.player; let last;
      for (const edge of [0.7, 1.1, 1.5]) { // three goes, as a person would, jumping a little earlier each time
        pt.letGo(); __ur.tp(q.at.x - q.n.x * 5.6, roof + 0.2, q.at.z - q.n.z * 5.6, (Math.atan2(-q.n.x, -q.n.z) * 180) / Math.PI, 0); __ur.step(260); L.health = 100;
        if (Math.abs(L.position.y - roof) > 0.5) { last = { ok: false, why: `no roof to stand on: ${(L.position.y - roof).toFixed(1)} m from it` }; continue; }
        __ur.hold('forward', true); __ur.hold('sprint', true); let n = 0;
        while (((L.position.x - q.at.x) * q.n.x + (L.position.z - q.at.z) * q.n.z) < -edge && n < 120) { __ur.step(1); n++; }
        const at = pt.speed(); __ur.press('jump'); let low = 99; for (n = 0; n < 100; n++) { __ur.step(1); low = Math.min(low, L.position.y); if (n > 20 && L.grounded && L.mode === 'foot' && c.buildingAt(L.position.x, L.position.z) === q.to) break; }
        pt.letGo(); __ur.step(10);
        last = { ok: c.buildingAt(L.position.x, L.position.z) === q.to && low > t.baseY + t.height - 1.9 && L.position.y > t.baseY + t.height - 0.5, w: q.w, from: q.from, to: q.to, edge, speed: +at.toFixed(1), low: +(low - roof).toFixed(2), y: +(L.position.y - roof).toFixed(2) };
        if (last.ok) return last;
      }
      return { from: q.from, to: q.to, w: q.w, ...last };
    };
    const pick = (lo, hi, k) => { const l = found.filter((q) => q.w >= lo && q.w <= hi), out = [], used = new Set(); for (const q of l) { if (used.has(q.from)) continue; used.add(q.from); out.push(q); if (out.length === k) break; } return out; };
    const lanes = pick(2.2, 3, 5).map(leap), wide = pick(3.7, 4.2, 5).map(leap);
    return { found: found.length, lanes, wide };
  });
  const cleared = (l) => l.filter((q) => q.ok).length;
  ctx.check(gaps.lanes.length && cleared(gaps.lanes) >= Math.ceil(gaps.lanes.length * 0.8), 'lanes up to 3 m are cleared roof to roof', `${cleared(gaps.lanes)} of ${gaps.lanes.length}: ${JSON.stringify(gaps.lanes.filter((q) => !q.ok))}`);
  ctx.check(gaps.wide.length && cleared(gaps.wide) >= Math.ceil(gaps.wide.length * 0.6), 'a 4 m roof gap is cleared at a sprint', `${cleared(gaps.wide)} of ${gaps.wide.length}: ${JSON.stringify(gaps.wide.filter((q) => !q.ok))}`);

  // ── the canal ──
  const swim = await ctx.ur(() => {
    const g = __ur.game, c = g.city, w = c.plan.water.find((q) => q.id === 'canal'), o = w.outline, out = [], P = g.player;
    const mids = o.map((a, i) => { const b = o[(i + 1) % o.length]; return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, l: Math.hypot(b.x - a.x, b.z - a.z), nx: -(b.z - a.z), nz: b.x - a.x }; }).filter((m) => m.l > 14);
    for (const m of mids) {
      if (out.length >= 3) break;
      const n = Math.hypot(m.nx, m.nz); let d = { x: m.nx / n, z: m.nz / n };
      const wet = (k) => c.waterAt(m.x + d.x * k, m.z + d.z * k) && w.level - c.heightAt(m.x + d.x * k, m.z + d.z * k) > 1.3;
      if (![2, 3, 4, 5].some(wet)) d = { x: -d.x, z: -d.z };
      if (![2, 3, 4, 5].some(wet) || c.bridges.some((b) => pt.flat(b.a, m) < 12)) continue;
      let k0 = 0; while (k0 > -8 && !c.walkable(m.x + d.x * k0, m.z + d.z * k0)) k0 -= 0.5;
      let k1 = 4; while (k1 < 20 && !c.walkable(m.x + d.x * k1, m.z + d.z * k1)) k1 += 0.5;
      if (k0 <= -8 || k1 >= 20) continue;
      pt.stand(m.x + d.x * (k0 - 0.5), m.z + d.z * (k0 - 0.5), (Math.atan2(-d.x, -d.z) * 180) / Math.PI);
      let swam = 0, t = 0; const far = () => (P.position.x - m.x) * d.x + (P.position.z - m.z) * d.z;
      __ur.hold('forward', true);
      for (; t < 60 * 25; t++) { __ur.step(1); if (P.mode === 'swimming') swam++; if (t % 60 === 59 && far() > k1 - 3) __ur.press('jump'); if (far() > k1 - 0.3 && P.mode === 'foot' && P.grounded && !(c.waterAt(P.position.x, P.position.z) && P.position.y < w.level - 0.2)) break; }
      pt.letGo(); __ur.step(20);
      out.push({ x: +m.x.toFixed(0), z: +m.z.toFixed(0), width: +(k1 - k0).toFixed(1), swam: +(swam / 60).toFixed(1), seconds: +(t / 60).toFixed(1), ok: swam > 30 && P.mode === 'foot' && P.grounded && far() > k1 - 1, mode: P.mode });
    }
    return out;
  });
  ctx.check(swim.length && swim.every((s) => s.ok), 'swims the canal and climbs out on the far bank', swim);
  await ctx.shot('canal');
}
