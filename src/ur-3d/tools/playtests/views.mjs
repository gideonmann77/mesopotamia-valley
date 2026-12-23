// The twelve views of the tour (docs/v2/v2.validation.md step 7), found in the plan at run time so
// that they follow the city when it changes. Runs in the page after page.mjs: pt.views() gives
// [{ name, what, x, y, z, yaw, pitch, hour, day }] with angles in degrees; y is where the feet stand.
export function viewHelpers() {
  const g = window.__ur.game, c = g.city, P = c.plan, DEG = 180 / Math.PI;
  const by = new Map(P.nodes.map((n) => [n.id, n]));
  const ground = (x, z) => c.heightAt(x, z);
  const seg = (e) => { const a = by.get(e.a), b = by.get(e.b), l = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { e, a, b, l, u: { x: (b.x - a.x) / l, z: (b.z - a.z) / l } }; };
  const from = (p, to, o = {}) => ({ x: p.x, y: o.y ?? ground(p.x, p.z), z: p.z, yaw: pt.yawTo(p, to) * DEG, pitch: o.pitch ?? 0 });
  /** How far one can walk (and so see) from p along a direction. */
  const open = (p, u, most = 60) => { let d = 0; while (d < most && c.walkable(p.x + u.x * d, p.z + u.z * d)) d += 0.5; return d; };
  /** The direction from p with the longest view. */
  const longest = (p, most) => { let best = { d: -1 }; for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2, u = { x: Math.sin(a), z: Math.cos(a) }, d = open(p, u, most); if (d > best.d) best = { d, u }; } return best; };
  /** A spot within r of p where a man can stand, seeing q over open ground. */
  const beside = (q, r0, r1, want) => { let best = null; for (let r = r0; r <= r1; r += 1) for (let k = 0; k < 32; k++) { const a = (k / 32) * Math.PI * 2, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r; if (!c.walkable(x, z)) continue; const u = { x: (q.x - x) / r, z: (q.z - z) / r }, s = open({ x, z }, u, r) / r + (want ? want({ x, z }) : 0); if (!best || s > best.s) best = { x, z, s }; } return best; };
  const place = (id) => c.place(id).building;

  /** For how many metres along u from p there is a wall close by on both hands. */
  const walled = (p, u) => { let n = 0; for (let d = 1; d < 26; d += 1) { const side = (s) => { for (let k = 0.6; k < 3; k += 0.4) if (c.buildingAt(p.x + u.x * d - u.z * k * s, p.z + u.z * d + u.x * k * s) >= 0) return true; return false; }; if (!c.walkable(p.x + u.x * d, p.z + u.z * d)) break; if (side(1) && side(-1)) n++; } return n; };
  const lane = (lo, hi, score) => P.edges.filter((e) => e.kind === 'lane' && e.width >= lo && e.width <= hi).map(seg).filter((s) => s.l > 9 && c.districtAt(s.a.x, s.a.z) === 'old_quarter' && c.walkable(s.a.x, s.a.z))
    .map((s) => { const p = { x: s.a.x + s.u.x * 1.5, z: s.a.z + s.u.z * 1.5 }; return { s, p, d: open(p, s.u, 50), v: 0 }; }).map((q) => ({ ...q, v: score(q) })).sort((a, b) => b.v - a.v)[0];

  pt.views = () => {
    const out = [], add = (name, what, hour, v, day = 2) => out.push({ name, what, hour, day, ...v });
    const st = P.start, zig = c.landmark('ziggurat'), z = P.buildings.find((b) => b.kind === 'ziggurat');
    add('roof-dawn', 'the home roof at dawn, toward the ziggurat', 5.9, { x: st.x, y: st.y, z: st.z, yaw: pt.yawTo(st, zig) * DEG, pitch: 1 });

    const l = lane(2.2, 3.2, (q) => walled(q.p, q.s.u) + q.d / 20); add('lane-noon', 'a lane of the old quarter at noon', 12, { ...from(l.p, l.s.b), pitch: 2 });

    const five = c.landmark('five_ways'), chapel = place('place.ninshubur_chapel'), cv = beside(chapel.doors[0], 6, 12);
    add('carfax', 'Carfax (the Five Ways) with its chapel', 9.5, { ...from(cv, chapel), pitch: 4 });

    const stalls = P.anchors.filter((a) => a.kind === 'stall'), way = P.edges.filter((e) => e.name === 'The Great Way').map(seg).filter((s) => c.walkable(s.a.x, s.a.z));
    const gw = way.flatMap((s) => [s, { ...s, a: s.b, b: s.a, u: { x: -s.u.x, z: -s.u.z } }]).map((s) => { const p = { x: s.a.x + s.u.x, z: s.a.z + s.u.z }; return { s, p, n: stalls.filter((a) => { const f = (a.x - p.x) * s.u.x + (a.z - p.z) * s.u.z, o = Math.abs((a.x - p.x) * s.u.z - (a.z - p.z) * s.u.x); return f > 2 && f < 34 && o < 7; }).length, d: open(p, s.u, 40) }; }).sort((a, b) => b.n + b.d / 10 - a.n - a.d / 10)[0];
    add('great-way', 'the great way with its stalls and crowd, mid-morning', 9.5, from(gw.p, gw.s.b));

    const foot = pt.toWorld(z, 6, -68); add('ziggurat-stair', 'the foot of the ziggurat stair', 8.5, { ...from(foot, pt.toWorld(z, 0, -20)), pitch: 14 });

    const gi = place('place.ningal_temple'), k = gi.court ?? { ox: 0, oz: 0, hx: 6, hz: 6 }, ga = pt.toWorld(gi, k.ox - k.hx * 0.7, k.oz - k.hz * 0.7);
    add('giparu-court', 'the stela court of the Giparu', 10.5, { ...from(ga, pt.toWorld(gi, k.ox + k.hx * 0.6, k.oz + k.hz * 0.6), { y: gi.baseY + 0.3 }), pitch: 2 });

    const quay = (id, t, back, ahead, off) => { const q = c.quays.find((w) => w.id === id), i = Math.floor(t * (q.line.length - 1)), a = q.line[i], b = q.line[Math.min(i + 1, q.line.length - 1)], L = Math.hypot(b.x - a.x, b.z - a.z), u = { x: (b.x - a.x) / L, z: (b.z - a.z) / L }, n = q.landLeft ? { x: u.z, z: -u.x } : { x: -u.z, z: u.x }, f = (t * (q.line.length - 1)) % 1, m = { x: a.x + u.x * L * f, z: a.z + u.z * L * f }; const p = { x: m.x + n.x * back, z: m.z + n.z * back }; return from(p, { x: m.x + u.x * ahead - n.x * off, z: m.z + u.z * ahead - n.z * off }, { y: Math.max(q.top, ground(p.x, p.z)) }); };
    add('north-harbour', 'the north harbour quay', 7.5, quay('north_harbour_west', 0.3, 3, 26, 9));

    // Where the crest path meets a breach: the way through on one hand, the wall being pulled down on the other.
    const br = P.wall.breaches[1], cr = P.nodes.filter((n) => pt.flat(n, br) > 6 && pt.flat(n, br) < 60 && c.districtAt(n.x, n.z) === 'rampart').sort((a, b) => Math.abs(pt.flat(a, br) - 16) - Math.abs(pt.flat(b, br) - 16))[0] ?? beside(br, 12, 20);
    add('rampart-breach', 'the rampart at a breach', 16, { ...from(cr, br), pitch: -4 });

    add('karum', 'the kārum quay with its boats', 8, quay('karum', 0.35, 1.5, 40, 6));

    const tf = c.landmark('threshing_floor'), trees = P.anchors.filter((a) => a.kind === 'tree' && a.what === 'date_palm');
    const grove = trees.filter((t) => c.districtAt(t.x, t.z) === 'fields' && pt.flat(t, tf) > 60 && pt.flat(t, tf) < 220)[0] ?? trees[0];
    add('fields', 'the fields and groves', 16.5, from(beside(tf, 14, 24, (p) => -pt.flat(p, grove) / 500) ?? tf, tf));

    const hut = P.buildings.filter((b) => b.kind === 'reed_hut' && c.districtAt(b.x, b.z) === 'marsh'), h0 = hut.map((b) => ({ b, d: Math.min(...hut.filter((q) => q !== b).map((q) => pt.flat(q, b))) })).sort((a, b) => a.d - b.d)[0]?.b ?? c.landmark('marsh');
    const mv = beside(h0, 12, 18, (p) => (c.waterAt(p.x + (h0.x - p.x) * 0.5, p.z + (h0.z - p.z) * 0.5) ? 0.5 : 0)); add('marsh', 'the marsh', 17, from(mv, h0));

    const doors = P.anchors.filter((a) => a.kind === 'stand' && a.what === 'doorway'), n = lane(2, 4, (q) => walled(q.p, q.s.u) / 3 + doors.filter((a) => pt.flat(a, q.p) < 24 && (a.x - q.p.x) * q.s.u.x + (a.z - q.p.z) * q.s.u.z > 2).length);
    add('lane-night', 'a lane at night by lamp and moon', 21.5, from(n.p, n.s.b), 14);
    return out;
  };
  /** Stand him in a view and let the place settle round him. */
  pt.stage = (v) => { pt.letGo(); g.heat.clear(); __ur.time(v.hour, v.day); __ur.tp(v.x, v.y + 0.15, v.z, v.yaw, v.pitch); __ur.step(200); g.player.yaw = v.yaw / DEG; g.player.pitch = v.pitch / DEG; __ur.step(100); };
}
