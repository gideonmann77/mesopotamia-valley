import { sin as msin, cos as mcos, atan2 as matan2 } from './maths';
import type { Anchor, Building, CityPlan } from '../../core/api';
import { hash32, rng } from '../../core/rng';
import { dist, Hash, inside, len, lerp, projT, rectSegDist, toWorld, type P } from './geom';
import { BREACHES, WALL } from './data';
import type { Packer, Square } from './blocks';
import { SPOTS } from './places';
import { fieldAt, type Terrain } from './terrain';

/** Where things and people go (docs/v2/city.md §8). `rot` is the direction faced, as Door.facing. */
export function placeAnchors(plan: CityPlan, ground: Terrain, squares: Square[], pk: Packer): Anchor[] {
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
  const taken = (q: P, gap: number) => {
    let hit = false;
    ah.query(q.x - gap, q.z - gap, q.x + gap, q.z + gap, (i) => { if (len(out[i]!.x - q.x, out[i]!.z - q.z) < gap) hit = true; });
    return hit;
  };
  const onWay = (q: P, pad: number) => {
    let hit = false;
    eh.query(q.x, q.z, q.x, q.z, (i) => { const e = edges[i]!; if (rectSegDist({ x: q.x, z: q.z, hx: 0, hz: 0, rot: 0 }, nodes[e.a]!, nodes[e.b]!) < e.width / 2 + pad) hit = true; });
    return hit;
  };
  const wet = (q: P, pad: number) => ground.waterDist(q.x, q.z) < pad;
  const rot = (dx: number, dz: number) => matan2(-dz, dx);
  const free = (q: P, pad: number, gap: number) => !inBuilding(q, pad) && !wet(q, 1.5) && !taken(q, gap);

  // ── places of version 1 that are ground rather than a house ──
  for (const s of SPOTS) {
    let q = s.at;
    if (s.id === 'place.little_square' && squares[1]) q = squares[1].c;
    if (s.id === 'place.lane_of_booths') q = squares[0]!.c;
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
  squares.forEach((s, i) => {
    const well = { x: s.c.x + s.r * 0.35, z: s.c.z - s.r * 0.35 };
    if (i > 0 && !taken(well, 1)) add('well', well, 0, 'trough', { radius: 0.9 });
    if (i === 0) add('shrine', s.c, 0, 'pedestal');
    const t = { x: s.c.x - s.r * 0.6, z: s.c.z + s.r * 0.4 };
    if (free(t, 0.8, 1.5)) add('tree', t, 0, R.pick(['fig', 'tamarisk', 'palm']));
    const g = { x: s.c.x + s.r * 0.5, z: s.c.z + s.r * 0.5 };
    if (free(g, 0.8, 1.5) && i % 2 === 0) add('game_board', g, R.range(-3, 3), 'twenty_squares');
    for (let k = 0; k < 4; k++) {
      const an = R.range(0, 6.28), q = { x: s.c.x + mcos(an) * s.r * 0.8, z: s.c.z + msin(an) * s.r * 0.8 };
      if (free(q, 0.7, 1.8)) add(k < 2 ? 'stand' : 'stall', q, an + Math.PI, k < 2 ? 'idle' : R.pick(['bread', 'onions', 'dates', 'pottery', 'beads']));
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
      else if (roll < 0.23) { const q = wallSpot(b, 0.5, 0.4); if (q) add('seat', q, d.facing, 'bench', { building: b.id }); }
      else if (roll < 0.27) { const q = wallSpot(b, 0.8, 0.6); if (q && !onWay(q, -0.9)) add('oven', q, d.facing, 'street', { building: b.id }); }
      if (r.chance(0.12)) { const q = byDoor(b, 0.95, 0.6); if (!taken(q, 0.8)) add('stand', q, d.facing, 'doorway', { building: b.id }); }
    }
    if (b.kind === 'tavern' || b.kind === 'big_house' && b.size === 'commercial' || b.place === 'place.donkey_yard' || b.kind === 'barracks' || (b.kind === 'shop' && r.chance(0.3))) {
      for (const s of [2.2, -2.2, 3.8]) { const q = byDoor(b, s, 1); if (free(q, 0.5, 1.4)) add('hitch', q, d.facing, 'donkey', { building: b.id }); }
    }
    if (b.kind === 'tavern') { const q = byDoor(b, -1.6, 0.8); if (free(q, 0.4, 1)) add('game_board', q, d.facing, 'twenty_squares', { building: b.id }); }
    if (b.kind === 'chapel') add('shrine', byDoor(b, 0.95, 0.5), d.facing, 'guardian', { building: b.id });
    if (b.kind === 'bakery') { const q = wallSpot(b, 0.9, 0.5); if (q) add('oven', q, d.facing, 'bakery', { building: b.id }); }
    if (b.kind === 'temple' || b.kind === 'barracks' || b.kind === 'storehouse' || b.kind === 'ziggurat') for (const s of [1, -1]) add('gate_post', byDoor(b, s * (d.width / 2 + 0.7), 0.9), d.facing, b.kind === 'barracks' ? 'soldier' : 'doorkeeper', { building: b.id });
    // The life of the court.
    if (b.court && (b.enterable || b.kind === 'house' || b.kind === 'big_house') && b.kind !== 'ruin' && b.kind !== 'chapel') {
      const c = b.court, corner = (sx: number, sz: number, m: number) => toWorld(b, c.ox + sx * (c.hx - m), c.oz + sz * (c.hz - m)), k = b.seed % 4, sx = k & 1 ? 1 : -1, sz = k & 2 ? 1 : -1;
      const y = { y: b.baseY, building: b.id };
      add('oven', corner(sx, sz, 0.6), b.rot, 'court', y);
      if (r.chance(0.5)) add('prop_cluster', corner(-sx, sz, 0.6), b.rot, r.pick(['jars', 'loom', 'bedding', 'baskets', 'quern']), y);
      if (c.hx > 2 && r.chance(0.3)) add('tree', corner(-sx, -sz, 0.8), 0, r.pick(['fig', 'pomegranate', 'pomegranate']), y);
      if (b.enterable) { add('work', corner(sx, -sz, 0.9), b.rot, 'court', y); add('bed', toWorld(b, c.ox - sx * (c.hx + 1.1), c.oz), b.rot, 'mat', y); }
    }
    if (b.enterable && !b.court && b.kind === 'reed_hut') add('bed', b, b.rot, 'mat', { y: b.baseY, building: b.id });
  }
  const home = buildings[plan.home]!;
  add('bed', plan.start, plan.start.yaw, 'home_roof', { y: plan.start.y, building: home.id, place: home.place! });

  // ── gates, breaches, wall ──
  for (const [x, z] of [[562, 153.5], [562, 158.5], [597, 146.5], [597, 153.5]] as const) add('gate_post', { x, z }, rot(1, 0), 'watch');
  for (const g of plan.wall.gates) if (g.id !== 'great_gate') { const t = 3 + g.width / 2; add('gate_post', { x: g.x + mcos(g.rot) * t, z: g.z - msin(g.rot) * t }, g.rot, 'watch'); }
  for (const b of BREACHES) {
    for (let k = 0; k < 6; k++) { const q = { x: b.x + R.range(-15, 15), z: b.z + R.range(-15, 15) }; if (free(q, 1, 3) && !onWay(q, 0.5)) add(k < 3 ? 'work' : 'prop_cluster', q, R.range(-3, 3), k < 3 ? 'demolition' : R.pick(['bricks', 'baskets'])); }
    add('fire', { x: b.x + 6, z: b.z + 7 }, 0, 'camp');
  }
  WALL.forEach((a, i) => { const b = WALL[(i + 1) % WALL.length]!; if (i % 3 === 0) { const q = { x: (a.x + b.x) / 2 - (b.z - a.z) / dist(a, b) * 4, z: (a.z + b.z) / 2 + (b.x - a.x) / dist(a, b) * 4 }; if (!wet(q, 2)) add('fire', q, 0, 'rampart'); } });

  // ── water's edge ──
  const moor = (line: P[], what: string[], step: number, ok: (q: P) => boolean) => {
    for (let i = 0, j = line.length - 1, acc = 0; i < line.length; j = i++) {
      const a = line[j]!, b = line[i]!, L = dist(a, b);
      for (; acc < L; acc += step * R.range(0.8, 1.4)) {
        const t = acc / L, q = { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) };
        if (ok(q) && !taken(q, 4)) add('mooring', q, rot(b.x - a.x, b.z - a.z), R.pick(what));
      }
      acc -= L;
    }
  };
  const body = (id: string) => water.find((w) => w.id === id)!.outline;
  moor(body('north_harbour'), ['reed_boat', 'coracle', 'reed_boat', 'cargo_boat'], 15, (q) => q.z > -330);
  moor(body('west_harbour'), ['reed_boat', 'coracle'], 24, (q) => q.x > -45);
  moor(body('canal'), ['coracle', 'reed_boat'], 75, (q) => q.z > -230 && q.z < 570);
  moor(body('moat'), ['cargo_boat', 'cargo_boat', 'reed_boat'], 17, (q) => q.x > 628 && q.z > 88 && q.z < 278);
  moor(body('river'), ['reed_boat', 'cargo_boat', 'coracle'], 130, (q) => q.x > -300 && q.x < 700 && q.z > -350 && ground.height(q.x, q.z) > -1.5);
  for (const id of ['marsh_lagoon', 'marsh_channel', 'marsh_channel_south', 'reed_pool']) moor(body(id), ['reed_boat', 'coracle'], 160, () => true);

  // ── trees ──
  const tree = (q: P, what: string, radius?: number) => add('tree', q, R.range(-3, 3), what, radius ? { radius } : {});
  const treeOk = (q: P, pad = 1) => !wet(q, 3) && !onWay(q, 1) && !inBuilding(q, 2 + pad) && !taken(q, 3.2);
  const grove = (x0: number, z0: number, x1: number, z1: number, step: number, inArea: (x: number, z: number) => boolean, thin: number, under: string[]) => {
    for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) {
      const q = { x: x + R.range(-1.6, 1.6), z: z + R.range(-1.6, 1.6) };
      if (!inArea(q.x, q.z) || ground.noise(q.x / 55 + 9, q.z / 55 + 31) < thin || !treeOk(q)) continue;
      tree(q, R.chance(0.86) ? 'date_palm' : R.pick(under));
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
    const q = { x: R.range(-200, 1480), z: R.range(-1480, 800) };
    if (inside(WALL, q.x, q.z) || inside(kar, q.x, q.z) || !treeOk(q)) continue;
    const f = fieldAt(q.x, q.z);
    if (f.ditch < 9 || f.crop === 'fallow' || R.chance(0.1)) tree(q, R.pick(['tamarisk', 'tamarisk', 'poplar', 'date_palm']));
  }
  // ── the country ──
  for (const n of nodes) if (n.district === 'fields' && R.chance(0.35)) {
    const q = { x: n.x + R.range(-9, 9), z: n.z + R.range(-9, 9) };
    if (free(q, 1, 4) && !onWay(q, 0.5)) add(R.chance(0.6) ? 'work' : 'prop_cluster', q, R.range(-3, 3), R.pick(['plough', 'hoe', 'hay', 'reeds']));
  }
  for (let k = 0; k < 40; k++) { const q = { x: R.range(660, 1250), z: R.range(-420, 700) }, f = fieldAt(q.x, q.z); if (!inside(kar, q.x, q.z) && f.ditch < 7 && treeOk(q)) add('work', q, f.rot, 'shaduf'); }
  for (const s of [{ x: 690, z: -470 }, { x: 720, z: -500 }, { x: 745, z: -455 }]) if (!onWay(s, 3)) add('oven', s, 0, 'brick_kiln', { radius: 3 });
  void pk;
  return out;
}
