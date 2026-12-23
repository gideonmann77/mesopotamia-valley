import { sin as msin, cos as mcos, atan2 as matan2 } from './maths';
import type { Anchor, Building, CityPlan } from '../../core/api';
import { hash32, rng } from '../../core/rng';
import { dist, Hash, inside, len, lerp, projT, rectSegDist, segDist, toLocal, toWorld, type P } from './geom';
import { BREACHES, QUAY_FACES, WALL, WATER_LEVEL } from './data';
import type { Block, Square } from './blocks';
import { SPOTS } from './places';
import { fieldAt, type Terrain } from './terrain';

/** Where things and people go (docs/v2/city.md §8). `rot` is the direction faced, as Door.facing. */
export function placeAnchors(plan: CityPlan, ground: Terrain, squares: Square[], land: readonly Block[]): Anchor[] {
  const out: Anchor[] = [];
  const count: Record<string, number> = {};
  const { buildings, nodes, edges, water } = plan;
  const bh = new Hash(16), eh = new Hash(16), ah = new Hash(8);
  buildings.forEach((b, i) => bh.addRect(i, b));
  edges.forEach((e, i) => eh.addSeg(i, nodes[e.a]!, nodes[e.b]!, 4));
  const districtAt = (x: number, z: number) => plan.districts.find((d) => inside(d.outline, x, z))?.id ?? 'fields';
  const r3 = (v: number) => Math.round(v * 100) / 100;
  const add = (kind: Anchor['kind'], q: P, rot: number, what?: string, more: Partial<Anchor> = {}): Anchor => {
    const n = (count[kind] = (count[kind] ?? 0) + 1);
    const a: Anchor = { id: `${kind}.${n}`, kind, x: r3(q.x), y: r3(ground.height(q.x, q.z)), z: r3(q.z), rot: r3(rot), district: more.district ?? districtAt(q.x, q.z), ...(what ? { what } : {}), ...more };
    out.push(a); ah.add(out.length - 1, q.x, q.z, q.x, q.z);
    return a;
  };
  const inBuilding = (q: P, pad: number) => {
    let hit = false;
    bh.query(q.x - pad, q.z - pad, q.x + pad, q.z + pad, (i) => { if (!hit && rectSegDist(buildings[i]!, q, q) < pad) hit = true; });
    return hit;
  };
  const standsIn = (x: number, z: number) => { for (const i of bh.at(x, z)) { const b = buildings[i]!, l = toLocal(b, x, z); if (Math.abs(l.x) < b.hx && Math.abs(l.z) < b.hz) return true; } return false; };
  const taken = (q: P, gap: number) => {
    let hit = false;
    ah.query(q.x - gap, q.z - gap, q.x + gap, q.z + gap, (i) => { if (len(out[i]!.x - q.x, out[i]!.z - q.z) < gap) hit = true; });
    return hit;
  };
  const onWay = (q: P, pad: number) => {
    for (const i of eh.at(q.x, q.z)) { const e = edges[i]!; if (segDist(nodes[e.a]!, nodes[e.b]!, q.x, q.z) < e.width / 2 + pad) return true; }
    return false;
  };
  /** Whether a lane is still wide enough to pass a bench set at `q`. */
  const passes = (q: P) => { for (const i of eh.at(q.x, q.z)) { const e = edges[i]!, d = segDist(nodes[e.a]!, nodes[e.b]!, q.x, q.z); if (d < e.width / 2 + 0.7 && e.width / 2 + d < 1.85) return false; } return true; };
  const wet = (q: P, pad: number) => ground.waterDist(q.x, q.z) < pad;
  const rot = (dx: number, dz: number) => matan2(-dz, dx);
  const free = (q: P, pad: number, gap: number) => !inBuilding(q, pad) && !wet(q, 1.5) && !taken(q, gap);

  /**
   * A mooring on the brink nearest `q` going towards (nx, nz), and the berth beyond it: afloat all
   * along the hull. A cargo boat that finds no depth gives way to a smaller one.
   */
  const HULL: Record<string, [number, number, number]> = { cargo_boat: [5.2, 1.5, 1.5], reed_boat: [2.6, 0.65, 0.6], coracle: [0.95, 0.95, 0.6] };
  const under = (x: number, z: number) => WATER_LEVEL - ground.height(x, z);
  const moorAt = (q: P, nx: number, nz: number, what: string, more: Partial<Anchor> = {}, gap = 4): Anchor | null => {
    let edge = -4;
    if (under(q.x + nx * edge, q.z + nz * edge) > 0.05) return null; // no bank behind it
    while (edge < 7 && under(q.x + nx * edge, q.z + nz * edge) <= 0.05) edge += 0.25;
    if (edge >= 7) return null;
    const at = { x: q.x + nx * edge, z: q.z + nz * edge };
    if (taken(at, gap)) return null;
    for (const kind of what === 'cargo_boat' ? ['cargo_boat', 'reed_boat'] : [what]) {
      const [half, beam, need] = HULL[kind]!;
      for (let d = edge + beam + 0.4; d < edge + 7.5; d += 0.25) {
        const x = r3(q.x + nx * d), z = r3(q.z + nz * d), depth = under(x, z);
        if (depth < need) continue;
        let ok = true;
        for (const l of [-1, -0.5, 0.5, 1]) for (const b of [-1, 1]) if (under(x - nz * l * half + nx * b * beam, z + nx * l * half + nz * b * beam) < 0.3) ok = false;
        if (ok) return add('mooring', at, rot(-nz, nx), kind, { y: WATER_LEVEL, berth: { x, z, depth: r3(depth) }, ...more });
      }
    }
    return null;
  };
  const start = plan.start, L0 = len(start.x, start.z);
  /** Nothing tall is planted between the home roof and the ziggurat. */
  const inView = (q: P) => { const d = ((start.x - q.x) * start.x + (start.z - q.z) * start.z) / L0; return d > -2 && d < 45 && Math.abs((q.x - start.x) * start.z - (q.z - start.z) * start.x) / L0 < 3.5 + d * 0.09; };

  // ── places of version 1 that are ground rather than a house ──
  for (const s of SPOTS) {
    let q = s.at;
    if (s.id === 'place.little_square' && squares[1]) q = squares[1].c;
    if (s.id === 'place.lane_of_booths') q = { x: squares[0]!.c.x - squares[0]!.r * 0.7, z: squares[0]!.c.z - squares[0]!.r * 0.35 };
    if (s.kind === 'mooring') { moorAt(s.at, -1, 0, s.what!, { place: s.id, district: s.district }); continue; }
    for (let k = 1; k < 30 && inBuilding(q, 0.6) && s.district !== 'precinct'; k++) q = { x: s.at.x + mcos(k * 2.4) * k * 0.5, z: s.at.z + msin(k * 2.4) * k * 0.5 };
    add(s.kind, q, 0, s.what, { place: s.id, district: s.district });
  }

  const R = rng(hash32(plan.seed, 'anchors'));
  // ── markets ──
  const GOODS: Record<string, string[]> = {
    'The Great Way': ['pottery', 'cloth', 'dates', 'onions', 'mats', 'copper', 'oil', 'wool', 'bread', 'sandals'],
    'Harbour Way': ['fish', 'mats', 'bread', 'pottery', 'dates'], 'Quay of Ur': ['fish', 'dates', 'reeds', 'pottery', 'oil', 'barley'],
    'Harbour Quay': ['fish', 'fish', 'reeds', 'onions'], 'Paternoster Row': ['bread', 'cloth', 'beads', 'oil'], 'Street of Amurrum': ['wool', 'onions', 'pottery'],
    'Date Street': ['dates', 'barley', 'onions', 'mats'], 'South Way': ['bread', 'onions'], 'Kiln Street': ['pottery', 'pottery', 'bricks'], "Quay Lane": ['cloth', 'dates', 'oil'],
  };
  for (const e of edges) {
    const goods = e.name ? GOODS[e.name] : undefined;
    if (!goods || e.kind === 'bridge' || e.kind === 'gate') continue;
    const a = nodes[e.a]!, b = nodes[e.b]!, L = dist(a, b), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
    const step = e.name === 'The Great Way' ? 6.5 : 11;
    for (let d = 4, k = R.int(0, 1); d < L - 4; d += step * R.range(0.8, 1.3), k++) {
      const s = k & 1 ? 1 : -1, off = Math.max(1.2, e.width / 2 - 0.9), q = { x: a.x + ux * d - uz * s * off, z: a.z + uz * d + ux * s * off };
      if (inside(plan.districts[0]!.outline, q.x, q.z) || !free(q, 0.9, 3.4)) continue;
      add('stall', q, rot(uz * s, -ux * s), R.pick(goods));
    }
  }
  // ── open places ──
  // No two alike in a quarter: a well, a tree with benches under it, traders' mats, or a bare corner where men play.
  const KINDS = ['well', 'shade', 'well', 'market', 'well', 'corner'] as const, turn: Record<string, number> = {};
  squares.forEach((s, i) => {
    const d = districtAt(s.c.x, s.c.z), n = (turn[d] = (turn[d] ?? 0) + 1), kind = i === 0 ? 'market' : i === 1 ? 'well' : KINDS[(n + (d.length & 3)) % KINDS.length]!;
    const on = (a: number, k: number): P => ({ x: s.c.x + mcos(a) * s.r * k, z: s.c.z + msin(a) * s.r * k }), a0 = R.range(0, 6.28);
    if (i === 0) add('shrine', s.c, 0, 'pedestal');
    if (kind === 'well') {
      // Where the lanes leave the most room for the trough.
      let w = s.c, far = -1;
      for (let k = 0; k < 13; k++) { const q = k ? on(k * 0.523, 0.5) : s.c; let d = 9; for (const j of eh.at(q.x, q.z)) { const e = edges[j]!; d = Math.min(d, segDist(nodes[e.a]!, nodes[e.b]!, q.x, q.z) - e.width / 2); } if (d > far) { far = d; w = q; } }
      if (!taken(w, 1)) add('well', w, 0, 'trough', { radius: 0.9 });
      for (const k of [1.9, 3.4]) { const q = on(k, 0.75); if (free(q, 0.6, 1.4)) add('stand', q, k + Math.PI, 'idle'); }
      const h = on(2.6, 0.85); if (free(h, 0.5, 1.4)) add('hitch', h, 2.6, 'donkey');
    }
    if (kind === 'shade' || kind === 'well' && R.chance(0.4)) {
      const t = on(2.55, kind === 'shade' ? 0.35 : 0.75);
      if (free(t, 0.8, 1.5) && !onWay(t, 0.4) && !inView(t)) add('tree', t, 0, R.pick(['fig', 'tamarisk', 'palm']));
      if (kind === 'shade') for (const k of [-0.9, 0.9, 2.2]) { const q = { x: t.x + mcos(a0 + k * 1.9) * 1.7, z: t.z + msin(a0 + k * 1.9) * 1.7 }; if (free(q, 0.5, 1.2) && !onWay(q, 0.7)) add('seat', q, -(a0 + k * 1.9), 'bench'); }
    }
    if (kind === 'market') for (let k = 0; k < 6; k++) { const a = a0 + k * 1.05, q = on(a, 0.78); if (free(q, 0.7, 2)) add(k === 5 ? 'stand' : 'stall', q, -a + Math.PI, k === 5 ? 'idle' : R.pick(['bread', 'onions', 'dates', 'pottery', 'beads', 'fish', 'cloth'])); }
    if (kind === 'corner' || kind === 'shade') {
      const g = on(0.79, 0.6); if (free(g, 0.6, 1.4)) add('game_board', g, R.range(-3, 3), 'twenty_squares');
      const q = on(4.2, 0.8); if (free(q, 0.6, 1.4)) add('stand', q, -4.2 + Math.PI, 'idle');
      if (kind === 'corner') { const p = on(5.3, 0.85); if (free(p, 0.6, 1.4)) add('prop_cluster', p, 0, R.pick(['firewood', 'bricks', 'jars'])); }
    }
  });

  // ── by the houses ──
  const blocks = new Map<number, Building[]>();
  for (const b of buildings) if (b.block !== undefined) { const l = blocks.get(b.block); if (l) l.push(b); else blocks.set(b.block, [b]); }
  /** A point on the door wall, `side` metres along from the door and `out` from the face. */
  const byDoor = (b: Building, along: number, outw: number): P => {
    const d = b.doors[0]!, c = mcos(d.facing), s = -msin(d.facing);
    return { x: d.x + c * outw - s * along, z: d.z + s * outw + c * along };
  };
  /** How far the wall runs from the door in each direction. */
  const reach = (b: Building, sign: number): number => {
    const q = byDoor(b, 0, 0); let k = 0;
    while (k < 12) { const t = byDoor(b, sign * (k + 0.5), -0.3); if (rectSegDist(b, t, t) > 0.01) break; k += 0.5; }
    void q; return k;
  };
  const wallSpot = (b: Building, outw: number, pad: number): P | null => {
    for (const s of [1, -1]) {
      const w = reach(b, s);
      if (w < 1.7) continue;
      const q = byDoor(b, s * Math.min(w - 0.5, 1.7 + (w - 1.7) * 0.6), outw);
      if (!taken(q, 1.1) && !wet(q, 1)) { let hit = false; bh.query(q.x, q.z, q.x, q.z, (i) => { if (buildings[i] !== b && rectSegDist(buildings[i]!, q, q) < pad) hit = true; }); if (!hit) return q; }
    }
    return null;
  };
  for (const list of blocks.values()) {
    // At least one easy way up for every block (city.md §6).
    const low = [...list].filter((b) => b.storeys === 1).sort((a, b) => a.baseY + a.height - b.baseY - b.height || a.id - b.id);
    let need = 1 + (list.length > 7 ? 1 : 0) + (list.length > 13 ? 1 : 0);
    const pool = [...low.slice(0, 1), ...low.slice(1).sort((a, b) => a.seed - b.seed), ...list.filter((b) => b.storeys === 2)];
    const put: Anchor[] = [];
    const tryUp = (b: Building, q: P | null) => {
      if (!q || need <= 0 || put.some((p) => len(p.x - q.x, p.z - q.z) < 12)) return;
      put.push(add('ladder', q, b.doors[0]!.facing, ['ladder', 'ladder', 'stair', 'stack', 'annex', 'palm'][b.seed % 6]!, { building: b.id })); need--;
    };
    for (const b of pool) if (need > 0) tryUp(b, wallSpot(b, 0.35, 0.3));
    if (!put.length && pool[0]) add('ladder', byDoor(pool[0], 0.95, 0.35), pool[0].doors[0]!.facing, 'ladder', { building: pool[0].id });
  }
  const CLUSTER: Record<string, string[]> = {
    old_quarter: ['jars', 'jars', 'rubbish', 'bricks', 'baskets', 'firewood'], east_quarter: ['jars', 'sacks', 'rubbish', 'baskets', 'dung'], clergy_quarter: ['jars', 'baskets', 'bricks'],
    north_quarter: ['nets', 'reeds', 'reeds', 'fish_rack', 'rubbish', 'jars'], west_quarter: ['potter', 'potter', 'rubbish', 'reeds', 'firewood', 'bricks'], south_quarter: ['jars', 'bricks', 'baskets', 'sacks'],
    rampart: ['bricks', 'bricks', 'baskets', 'dung'], karum: ['sacks', 'jars', 'jars', 'bitumen', 'timber', 'baskets'], fields: ['hay', 'plough', 'baskets', 'reeds'], marsh: ['nets', 'reeds', 'fish_rack'],
  };
  for (const b of buildings) {
    if (!b.doors.length || b.kind === 'gatehouse' || b.kind === 'wall_segment') continue;
    const r = rng(b.seed ^ 0x51ed), d = b.doors[0]!;
    if (b.kind === 'house' || b.kind === 'big_house' || b.kind === 'shop' || b.kind === 'workshop' || b.kind === 'tavern' || b.kind === 'hut' || b.kind === 'reed_hut') {
      const roll = r();
      if (roll < 0.17 || b.kind === 'workshop') { const q = wallSpot(b, 0.75, 0.5); if (q) add('prop_cluster', q, d.facing, b.kind === 'workshop' && b.district === 'west_quarter' ? 'potter' : r.pick(CLUSTER[b.district] ?? ['jars']), { building: b.id }); }
      else if (roll < 0.23) { const q = wallSpot(b, 0.5, 0.4); if (q && passes(q)) add('seat', q, d.facing, 'bench', { building: b.id }); }
      else if (roll < 0.27) { const q = wallSpot(b, 0.8, 0.6); if (q && !onWay(q, -0.9)) add('oven', q, d.facing, 'street', { building: b.id }); }
      if (r.chance(0.12)) { const q = byDoor(b, 0.95, 0.6); if (!taken(q, 0.8)) add('stand', q, d.facing, 'doorway', { building: b.id }); }
    }
    if (b.kind === 'tavern' || b.kind === 'big_house' && b.size === 'commercial' || b.place === 'place.donkey_yard' || b.kind === 'barracks' || (b.kind === 'shop' && r.chance(0.3))) {
      for (const s of [2.2, -2.2, 3.8]) { const q = byDoor(b, s, 1); if (free(q, 0.5, 1.4)) add('hitch', q, d.facing, 'donkey', { building: b.id }); }
    }
    if (b.kind === 'tavern') { const q = byDoor(b, -1.6, 0.8); if (free(q, 0.4, 1)) add('game_board', q, d.facing, 'twenty_squares', { building: b.id }); }
    if (b.kind === 'chapel') add('shrine', byDoor(b, 0.95, 0.5), d.facing, 'guardian', { building: b.id });
    if (b.kind === 'bakery' && b.district !== 'precinct') { const q = wallSpot(b, 0.9, 0.5); if (q) add('oven', q, d.facing, 'bakery', { building: b.id }); }
    if (b.kind === 'temple' || b.kind === 'barracks' || b.kind === 'storehouse' || b.kind === 'ziggurat') for (const s of [1, -1]) add('gate_post', byDoor(b, s * (d.width / 2 + 0.7), 0.9), d.facing, b.kind === 'barracks' ? 'soldier' : 'doorkeeper', { building: b.id });
    // The life of the court. Temples and the great houses of the precinct are furnished by their builders.
    if (b.court && b.access !== 'sacred' && b.kind !== 'temple' && b.district !== 'precinct' && (b.enterable || b.kind === 'house' || b.kind === 'big_house') && b.kind !== 'ruin' && b.kind !== 'chapel') {
      const c = b.court, corner = (sx: number, sz: number, m: number) => toWorld(b, c.ox + sx * (c.hx - m), c.oz + sz * (c.hz - m)), k = b.seed % 4, sx = k & 1 ? 1 : -1, sz = k & 2 ? 1 : -1;
      const y = { y: b.baseY, building: b.id };
      if (b.id === plan.home || r.chance(0.86)) add('oven', corner(sx, sz, 0.6), b.rot, 'court', y);
      if (r.chance(0.42)) add('prop_cluster', corner(-sx, sz, 0.6), b.rot, r.pick(['jars', 'loom', 'bedding', 'baskets', 'quern']), y);
      const yard = corner(-sx, -sz, 0.8);
      if (c.hx > 2 && r.chance(b.district === 'karum' ? 0.12 : 0.27) && !inView(yard)) add('tree', yard, 0, r.pick(['fig', 'pomegranate', 'pomegranate']), y);
      if (b.enterable) { add('work', corner(sx, -sz, 0.9), b.rot, 'court', y); add('bed', toWorld(b, c.ox - sx * (c.hx + 1.1), c.oz), b.rot, 'mat', y); }
    }
    if (b.enterable && !b.court && b.kind === 'reed_hut') add('bed', b, b.rot, 'mat', { y: b.baseY, building: b.id });
  }
  yards();
  const home = buildings[plan.home]!;
  add('bed', plan.start, plan.start.yaw, 'home_roof', { y: plan.start.y, building: home.id, place: home.place! });

  /** The odd corners the houses left: a tree in the larger, then heaps of brick, wood, dung and rubbish. */
  function yards() {
    const r = rng(hash32(plan.seed, 'yards'));
    const HEAPS = ['rubbish', 'rubbish', 'firewood', 'bricks', 'jars', 'reeds', 'dung', 'baskets'];
    for (const b of land) {
      if (b.face.v.length < 3) continue;
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const q of b.face.v) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); }
      // How far each spot of the block is from a wall and from the edge of a way, on a coarse raster.
      const G = 1.4, nx = Math.max(0, Math.ceil((x1 - x0 - 0.7) / G)), nz = Math.max(0, Math.ceil((z1 - z0 - 0.7) / G));
      if (!nx || !nz) continue;
      const room = new Float32Array(nx * nz).fill(2.2), open: { q: P; d: number }[] = [], seen = new Set<number>();
      const over = (ax: number, az: number, bx: number, bz: number, fn: (i: number, x: number, z: number) => void) => {
        for (let iz = Math.max(0, Math.ceil((az - z0 - 0.7) / G)); iz < nz && z0 + 0.7 + iz * G <= bz; iz++) for (let ix = Math.max(0, Math.ceil((ax - x0 - 0.7) / G)); ix < nx && x0 + 0.7 + ix * G <= bx; ix++) fn(iz * nx + ix, x0 + 0.7 + ix * G, z0 + 0.7 + iz * G);
      };
      bh.query(x0 - 2.2, z0 - 2.2, x1 + 2.2, z1 + 2.2, (k) => {
        if (seen.has(k)) return; seen.add(k);
        const o = buildings[k]!, c = mcos(o.rot), n = msin(o.rot), ex = o.hx * Math.abs(c) + o.hz * Math.abs(n) + 2.2, ez = o.hx * Math.abs(n) + o.hz * Math.abs(c) + 2.2;
        over(o.x - ex, o.z - ez, o.x + ex, o.z + ez, (i, x, z) => {
          const dx = x - o.x, dz = z - o.z, u = Math.max(0, Math.abs(dx * c - dz * n) - o.hx), v = Math.max(0, Math.abs(dx * n + dz * c) - o.hz), d = Math.sqrt(u * u + v * v);
          if (d < room[i]!) room[i] = d;
        });
      });
      for (let i = 0; i < room.length; i++) {
        const d = room[i]!; if (d < 0.8) continue;
        const q = { x: x0 + 0.7 + (i % nx) * G, z: z0 + 0.7 + Math.floor(i / nx) * G };
        if (inside(b.face.v, q.x, q.z) && !onWay(q, 0.7) && !wet(q, 3)) open.push({ q, d });
      }
      open.sort((p, q) => q.d - p.d || p.q.x - q.q.x || p.q.z - q.q.z);
      let n = 0;
      for (const { q, d } of open) {
        if (n >= 3) break;
        if (taken(q, d > 1.8 ? 4.6 : 3.4)) continue;
        n++;
        if (d > 1.7 && r.chance(0.2) && districtAt(q.x, q.z) !== 'karum' && !inView(q)) add('tree', q, r.range(-3, 3), r.pick(['fig', 'tamarisk', 'pomegranate', 'date_palm']));
        else add('prop_cluster', q, r.range(-3, 3), r.pick(HEAPS));
      }
    }
  }

  // ── gates, breaches, wall ──
  for (const [x, z] of [[562, 153.5], [562, 158.5], [597, 146.5], [597, 153.5]] as const) add('gate_post', { x, z }, rot(1, 0), 'watch');
  for (const g of plan.wall.gates) if (g.id !== 'great_gate') { const t = 3 + g.width / 2; add('gate_post', { x: g.x + mcos(g.rot) * t, z: g.z - msin(g.rot) * t }, g.rot, 'watch'); }
  for (const b of BREACHES) {
    for (let k = 0; k < 6; k++) { const q = { x: b.x + R.range(-15, 15), z: b.z + R.range(-15, 15) }; if (free(q, 1, 3) && !onWay(q, 0.5)) add(k < 3 ? 'work' : 'prop_cluster', q, R.range(-3, 3), k < 3 ? 'demolition' : R.pick(['bricks', 'baskets'])); }
    add('fire', { x: b.x + 6, z: b.z + 7 }, 0, 'camp');
  }
  WALL.forEach((a, i) => { const b = WALL[(i + 1) % WALL.length]!; if (i % 3 === 0) { const q = { x: (a.x + b.x) / 2 - (b.z - a.z) / dist(a, b) * 4, z: (a.z + b.z) / 2 + (b.x - a.x) / dist(a, b) * 4 }; if (!wet(q, 2)) add('fire', q, 0, 'rampart'); } });

  // ── water's edge ──
  const moor = (line: P[], what: string[], step: number, ok: (q: P) => boolean, more: Partial<Anchor> = {}) => {
    for (let i = 1, acc = step * 0.4; i < line.length; i++) {
      const a = line[i - 1]!, b = line[i]!, L = dist(a, b), nx = (b.z - a.z) / L, nz = -(b.x - a.x) / L;
      for (; acc < L; acc += step * R.range(0.8, 1.35)) {
        const t = acc / L, q = { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) };
        if (!ok(q)) continue;
        const s = under(q.x + nx * 4, q.z + nz * 4) > under(q.x - nx * 4, q.z - nz * 4) ? 1 : -1;
        moorAt(q, nx * s, nz * s, R.pick(what), more);
      }
      acc -= L;
    }
  };
  const ring = (id: string) => { const o = water.find((w) => w.id === id)!.outline; return [...o, o[0]!]; };
  const anywhere = () => true, north = { district: 'north_quarter' };
  // The working quays first: a cargo boat's length to a berth.
  moor(QUAY_FACES[0]!.line, ['cargo_boat', 'cargo_boat', 'reed_boat'], 14, (q) => Math.abs(q.z - 150) > 9, { district: 'karum' });
  moor(QUAY_FACES[1]!.line, ['cargo_boat', 'reed_boat', 'cargo_boat', 'coracle'], 15, (q) => Math.abs(q.x - 191) > 12, north);
  moor(ring('north_harbour'), ['reed_boat', 'coracle'], 22, (q) => q.z > -400, north);
  moor(ring('west_harbour'), ['reed_boat', 'coracle'], 22, (q) => q.x > -45, { district: 'clergy_quarter' });
  moor(ring('canal'), ['coracle', 'reed_boat'], 70, (q) => q.z > -230 && q.z < 570);
  moor(ring('river'), ['reed_boat', 'cargo_boat', 'coracle'], 110, (q) => q.x > -300 && q.x < 700 && q.z > -350);
  for (const id of ['marsh_lagoon', 'marsh_channel', 'marsh_channel_south', 'reed_pool']) moor(ring(id), ['reed_boat', 'coracle'], 150, anywhere);
  // The ferry places: where the reed causeways come down to the river, and over against them.
  for (const [x, z, nx, nz] of [[-364, 588, 1, 0], [-304, 795, 0.6, -0.8], [-238, 560, -1, 0], [-140, 690, -0.6, 0.8]] as const) {
    for (let k = 0; k < 40; k++) if (under(x + nx * k, z + nz * k) > 0.05) { for (const o of [0, 5, -5]) moorAt({ x: x + nx * k - nz * o, z: z + nz * k + nx * o }, nx, nz, 'reed_boat', { district: 'river' }, 3); break; }
  }

  // ── trees ──
  // The country has dice of its own: a change in the town does not replant it.
  const C = rng(hash32(plan.seed, 'country'));
  const tree = (q: P, what: string, radius?: number) => add('tree', q, C.range(-3, 3), what, radius ? { radius } : {});
  const treeOk = (q: P, pad = 1) => !wet(q, 3) && !onWay(q, 1) && !inBuilding(q, 2 + pad) && !taken(q, 3.2);
  const grove = (x0: number, z0: number, x1: number, z1: number, step: number, inArea: (x: number, z: number) => boolean, thin: number, under: string[]) => {
    for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) {
      const q = { x: x + C.range(-1.6, 1.6), z: z + C.range(-1.6, 1.6) };
      if (!inArea(q.x, q.z) || ground.noise(q.x / 55 + 9, q.z / 55 + 31) < thin || !treeOk(q)) continue;
      tree(q, C.chance(0.86) ? 'date_palm' : C.pick(under));
    }
  };
  const wallD = (x: number, z: number) => { let d = Infinity; WALL.forEach((a, i) => { const b = WALL[(i + 1) % WALL.length]!, t = projT(a, b, x, z); d = Math.min(d, len(lerp(a.x, b.x, t) - x, lerp(a.z, b.z, t) - z)); }); return d; };
  const outside = (x: number, z: number) => !inside(WALL, x, z);
  const kar = plan.districts.find((d) => d.id === 'karum')!.outline;
  // Along the moat, with the kārum's orchard and Nanna's grove south of it.
  grove(180, -560, 760, 820, 8, (x, z) => { if (!outside(x, z) || inside(kar, x, z)) return false; if (ground.noise(x / 55 + 9, z / 55 + 31) < 0.42) return false; const d = wallD(x, z); return d > 66 && d < (z > 280 && z < 460 ? 130 : 112); }, 0.42, ['pomegranate', 'fig', 'tamarisk']);
  grove(772, 160, 830, 296, 7, () => true, 0, ['pomegranate', 'fig']);
  // Between the wall and the river.
  grove(-300, -330, 420, 850, 9, (x, z) => { if ((x >= -60 && z <= 420) || ground.noise(x / 55 + 9, z / 55 + 31) < 0.47 || !outside(x, z)) return false; const d = wallD(x, z); return x < 400 && d > 28 && d < 190 && ground.waterDist(x, z) > 5; }, 0.47, ['tamarisk', 'poplar', 'poplar']);
  // The river's east bank to the north, and the south bank's nearer groves.
  grove(-290, -1200, -150, -380, 11, () => true, 0.5, ['tamarisk', 'poplar']);
  for (let k = 0; k < 420; k++) {
    // Loose trees on the plain, thickest along the ditches.
    const q = { x: C.range(-200, 1480), z: C.range(-1480, 800) };
    if (inside(WALL, q.x, q.z) || inside(kar, q.x, q.z) || !treeOk(q)) continue;
    const f = fieldAt(q.x, q.z);
    if (f.ditch < 9 || f.crop === 'fallow' || C.chance(0.1)) tree(q, C.pick(['tamarisk', 'tamarisk', 'poplar', 'date_palm']));
  }
  // ── the country ──
  for (const n of nodes) if (n.district === 'fields' && C.chance(0.35)) {
    const q = { x: n.x + C.range(-9, 9), z: n.z + C.range(-9, 9) };
    if (free(q, 1, 4) && !onWay(q, 0.5)) add(C.chance(0.6) ? 'work' : 'prop_cluster', q, C.range(-3, 3), C.pick(['plough', 'hoe', 'hay', 'reeds']));
  }
  for (let k = 0; k < 40; k++) { const q = { x: C.range(660, 1250), z: C.range(-420, 700) }, f = fieldAt(q.x, q.z); if (!inside(kar, q.x, q.z) && f.ditch < 7 && treeOk(q)) add('work', q, f.rot, 'shaduf'); }
  for (const s of [{ x: 690, z: -470 }, { x: 720, z: -500 }, { x: 745, z: -455 }]) if (!onWay(s, 3)) add('oven', s, 0, 'brick_kiln', { radius: 3 });
  return out;
}
