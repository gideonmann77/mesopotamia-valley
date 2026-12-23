import { sin as msin, cos as mcos, atan2 as matan2 } from './maths';
import type { Anchor, Building, BuildingKind, CityPlan, Landmark, StreetEdge, StreetNode } from '../../core/api';
import { hash32, rng, type Rng } from '../../core/rng';
import { len, area, centroid, curve, dist, Hash, inside, lerp, offsetLine, projT, rectOverlap, rectSegDist, toWorld, type P, type Rect } from './geom';
import { BREACHES, BREACH_WIDTH, CANAL, CREST, EXTENT, mainWays, NORTH_WATER_GATE, RAMPART_HALF, RING, uv, WALL, waterBodies, WEST_WATER_GATE } from './data';
import { layWays, type Face } from './network';
import { bigRect, closeUp, cutFace, doorOn, exactRect, infill, isClear, packBlock, STYLES, type Block, type Lot, type Packer, type Side, type Square, type Style } from './blocks';
import { districts, KARUM, KARUM_CORE, quarterAt } from './districts';
import { BIG_PLACES, EXACT_PLACES, HOUSE_PLACES, SPOTS, type HousePlace } from './places';
import { countrySites, gates, monuments, type Site } from './sites';
import { rampartRows } from './rampart';
import { Terrain, type Pad } from './terrain';
import { placeAnchors } from './anchors';

/**
 * The whole city from one seed (docs/v2/city.md). Pure: no three.js, no DOM.
 *
 * Order: water and ground → main ways → faces → blocks → houses → named places →
 * monuments, gates and country → anchors. The ground is kept with the plan for the
 * queries and the mesh (`terrainOf`).
 */
const TERRAIN = new WeakMap<CityPlan, Terrain>();
export function terrainOf(plan: CityPlan): Terrain {
  let t = TERRAIN.get(plan);
  if (!t) { t = new Terrain(plan.seed, plan.water); t.shape(pads(plan.buildings.filter((b) => b.block === undefined && b.district !== 'fields' && b.district !== 'marsh')), plan.nodes, plan.edges); TERRAIN.set(plan, t); }
  return t;
}

/** Give a plan read from a baked file the ground that was baked with it. */
export const adoptTerrain = (plan: CityPlan, t: Terrain) => { TERRAIN.set(plan, t); };

/** The monuments' level ground. Gate towers stand in the bank as it is; what is on the ziggurat's terrace is level already. */
const pads = (l: readonly Pick<Building, 'x' | 'z' | 'hx' | 'hz' | 'rot' | 'baseY' | 'kind' | 'place' | 'doors'>[]): Pad[] =>
  l.filter((b) => b.kind !== 'gatehouse' && b.kind !== 'ziggurat' && b.baseY !== 10).map((b) => ({ x: b.x, z: b.z, hx: b.hx, hz: b.hz, rot: b.rot, baseY: b.baseY, doors: b.doors, place: b.place === 'place.enki_temple', blend: b.place === 'place.enki_temple' ? 9 : 5 }));

const STYLE_OF: Record<string, string> = {
  old_quarter: 'dense', clergy_quarter: 'good', east_quarter: 'dense', rampart: 'dense',
  north_quarter: 'poor', west_quarter: 'poor', south_quarter: 'villa', karum: 'quay',
};
const r2 = (v: number) => Math.round(v * 1000) / 1000;

export function generatePlan(seed: number): CityPlan {
  const water = waterBodies();
  const terrain = new Terrain(seed, water);
  const sites: Site[] = [...monuments(), ...gates()];
  const { net, faces } = layWays(mainWays(), water, offsetLine(WALL, 20, true), KARUM_CORE, sites.filter((s) => s.district === 'rampart').map((s) => s.r));
  // Through the gate the great way narrows to the passage.
  for (const e of net.edges) {
    const a = net.nodes[e.a]!, b = net.nodes[e.b]!;
    if (e.name === 'The Great Way' && Math.abs((a.x + b.x) / 2 - 579) < 14 && e.kind !== 'bridge') { e.kind = 'gate'; e.width = 4; }
  }

  // ── land ──
  const land: { face: Face; quarter: string }[] = [];
  const wetPoints = [...curve(CANAL, 10).slice(1, -1), ...water.filter((w) => w.kind === 'harbour').map((w) => centroid(w.outline))];
  for (const f of faces) {
    const c = innerPoint(f);
    if (wetPoints.some((q) => inside(f.v, q.x, q.z))) continue;
    if (inside(KARUM, c.x, c.z) && c.x > 640) { land.push({ face: f, quarter: 'karum' }); continue; }
    if (!inside(RING, c.x, c.z)) continue;
    land.push({ face: f, quarter: quarterAt(c.x, c.z) });
  }
  const blocks: Block[] = [];
  land.forEach(({ face, quarter }, i) => {
    if (quarter === 'precinct') return;
    const out: Face[] = [];
    cutFace(net, face, STYLES[STYLE_OF[quarter]!]!, rng(hash32(seed, 'cut', i)), out);
    for (const f of out) blocks.push({ face: f, id: blocks.length, district: quarter, c: centroid(f.v), area: area(f.v) });
  });

  // ── open places ──
  const streets: Packer['streets'] = [];
  const hash = new Hash(16);
  const addStreet = (a: P, b: P, hw: number) => { streets.push({ a, b, hw }); hash.addSeg(streets.length - 1, a, b, hw); };
  for (const e of net.finish()) addStreet(net.nodes[e.a]!, net.nodes[e.b]!, e.width / 2);
  const squares = openPlaces(net.finish(), net.nodes, seed);
  const pk: Packer = { net, squares, keep: [], streets, hash };
  for (const s of sites) pk.keep.push(s.r);

  let bh: Hash | null = null; // the houses, once they stand

  // ── houses ──
  const buildings: Building[] = [];
  const add = (b: Omit<Building, 'id'>): Building => { const q = { id: buildings.length, ...b }; buildings.push(q); return q; };
  const R0 = rng(hash32(seed, 'houses'));
  for (const s of EXACT_PLACES) {
    const got = exactRect(pk, blocks.filter((b) => b.district === s.district), s.at, s.w, s.d, R0);
    if (!got) continue;
    const { x, b, door } = got, { ox, oz, hx, hz } = s.court;
    pk.keep.push(x);
    add({ x: r2(x.x), z: r2(x.z), hx: x.hx, hz: x.hz, rot: Math.round(x.rot * 1e5) / 1e5, kind: s.kind, district: s.district, baseY: 0, height: s.storeys === 2 ? 6.5 : 3.5, storeys: s.storeys, court: { ox, oz, hx, hz }, doors: [{ ...door, open: true }],
      place: s.id, name: s.name, seed: hash32(seed, s.id), access: s.access, size: 'large', enterable: true, block: b.id, stair: { ox: x.hx - 1.1, oz: x.hz - 1.3 } });
  }
  const taken = new Set<number>();
  for (const s of BIG_PLACES) {
    const near = blocks.filter((b) => b.district === s.district && !taken.has(b.id) && b.area > s.w * s.d * 0.75)
      .sort((a, b) => dist(a.c, s.at) - dist(b.c, s.at)).slice(0, 5);
    let best: { x: Rect; score: number; b: Block } | null = null;
    near.forEach((b, i) => { const x = bigRect(pk, b.face, s.w, s.d); if (x) { const score = (4 * x.hx * x.hz) / (s.w * s.d) - i * 0.12; if (!best || score > best.score) best = { x, score, b }; } });
    if (!best) continue;
    const { x, b } = best as { x: Rect; b: Block };
    pk.keep.push(x);
    // A lane of its own to the street when the plot stands back from it.
    const door = (['v+', 'v-', 'u+', 'u-'] as Side[]).map((sd) => doorOn(pk, x, sd, R0, s.kind === 'temple' ? 1.8 : 2.2, 16)).find((d) => d !== null && spur(d));
    if (!door) { pk.keep.pop(); continue; }
    taken.add(b.id); door.open = true;
    const k = Math.min(x.hx, x.hz) * 0.42;
    add({ ...x, kind: s.kind, district: s.district, baseY: 0, height: s.kind === 'temple' ? 5 : 4, storeys: 1, court: { ox: 0, oz: 0, hx: k * 1.3, hz: k }, doors: [door],
      place: s.id, name: s.name, seed: hash32(seed, s.id), access: s.access, size: 'commercial', enterable: true, block: b.id, stair: { ox: x.hx - 1.2, oz: x.hz - 1.6 } });
  }
  const lots: Lot[] = [];
  for (const b of blocks) packBlock(pk, b, STYLES[STYLE_OF[b.district]!]! as Style, rng(hash32(seed, 'pack', b.id)), lots);
  infill(pk, blocks, lots, rng(hash32(seed, 'infill')));
  closeUp(pk, blocks, lots);
  rampartRows(pk, blocks, lots, rng(hash32(seed, 'bank')));

  // ── the ground is fitted to the streets and the monuments; then the houses know their floors ──
  const finalNet = net.finish();
  for (const s of sites) if (s.baseY === undefined) {
    // At its door, or half way down to its lowest corner where the ground falls away under it.
    const y = ground(siteDoor(s, s.doors![0]!)), low = Math.min(...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([i, j]) => ground(toWorld(s.r, i! * s.r.hx, j! * s.r.hz))));
    s.baseY = y - low > 1 ? r2((y + low) / 2) : y;
  }
  terrain.shape(pads(sites.map((s) => ({ ...s.r, kind: s.kind, place: s.place, baseY: s.baseY!, doors: (s.doors ?? []).map((d) => siteDoor(s, d)) }))), net.nodes, finalNet);
  for (const b of buildings) b.baseY = ground(b.doors[0]!);
  const districtOfBlock = (id: number) => blocks[id]!.district;
  for (const l of lots) add(house(l, districtOfBlock(l.block), hash32(seed, 'house', buildings.length), ground(l.door)));

  // Where the land falls away behind a house its floor goes down with it, by more steps from the street.
  for (const b of buildings) {
    let low = 0;
    for (let i = -2; i <= 2; i++) for (const g of [1, -1]) for (const [ox, oz] of [[(i / 2) * b.hx, g * (b.hz + 0.3)], [g * (b.hx + 0.3), (i / 2) * b.hz]] as const) low = Math.min(low, ground(toWorld(b, ox, oz)) - b.baseY);
    const n = Math.min(6 - (b.stepsDown ?? 0), Math.ceil((-1.4 - low) / 0.2));
    if (n > 0) { b.stepsDown = (b.stepsDown ?? 0) + n; b.baseY = r2(b.baseY - n * 0.2); }
  }

  nameHouses(buildings, seed, streets, hash);

  // ── monuments, gates, country ──
  bh = new Hash(24);
  buildings.forEach((b, i) => bh!.addRect(i, b));
  const place = (s: Site) => {
    let doors = (s.doors ?? []).map((d) => siteDoor(s, d));
    if ((s.kind === 'hut' || s.kind === 'reed_hut' || s.kind === 'big_house')) {
      // The door goes on whichever side a path can reach.
      const d = (['v+', 'v-', 'u+', 'u-'] as Side[]).map((side) => siteDoor(s, { side, width: 1 })).find(spur);
      if (!d) return;
      doors = [d];
    }
    add({ ...s.r, kind: s.kind, district: s.district, baseY: s.baseY ?? ground(doors[0] ?? s.r), height: s.height, storeys: s.storeys ?? 1, ...(s.court ? { court: s.court } : {}), doors,
      ...(s.place ? { place: s.place } : {}), ...(s.name ? { name: s.name } : {}), ...(s.ruined ? { ruined: true } : {}), seed: hash32(seed, 'site', buildings.length), access: s.access, enterable: s.kind !== 'gatehouse' });
  };
  sites.forEach(place);
  const country = countrySites(water, rng(hash32(seed, 'country')), (x) => {
    let bad = false;
    const R = len(x.hx, x.hz) + 4;
    hash.query(x.x - R, x.z - R, x.x + R, x.z + R, (i) => { const g = streets[i]!; if (rectSegDist(x, g.a, g.b) < g.hw + 1) bad = true; });
    bh!.query(x.x - R, x.z - R, x.x + R, x.z + R, (i) => { if (rectOverlap(buildings[i]!, x) > -0.5) bad = true; });
    return bad;
  });
  for (const s of country) pk.keep.push(s.r);
  country.forEach(place);

  /** A path from a door to the nearest way it can reach in a straight line, when it does not open on one. */
  function spur(door: { x: number; z: number; facing: number }): boolean {
    const start = { x: door.x + mcos(door.facing) * 1, z: door.z - msin(door.facing) * 1 };
    const near: { d: number; e: number; q: P }[] = [];
    net.edges.forEach((e, i) => {
      if (e.dead || e.kind === 'bridge') return;
      const a = net.nodes[e.a]!, b = net.nodes[e.b]!, t = projT(a, b, start.x, start.z), q = { x: lerp(a.x, b.x, t), z: lerp(a.z, b.z, t) }, d = dist(q, start);
      if (d < 160) near.push({ d, e: i, q });
    });
    near.sort((a, b) => a.d - b.d);
    for (const { e, q } of near.slice(0, 24)) {
      if (pk.keep.some((k) => rectSegDist(k, start, q) < 0.85)) continue;
      let shut = false;
      bh?.query(Math.min(start.x, q.x) - 1, Math.min(start.z, q.z) - 1, Math.max(start.x, q.x) + 1, Math.max(start.z, q.z) + 1, (i) => { if (rectSegDist(buildings[i]!, start, q) < 0.85) shut = true; });
      if (shut) continue;
      if (dist(q, door) < 3.4) return true;
      const n = net.join(e, q), m = net.node(start, 0.01);
      if (n !== m) { net.edge(m, n, 1.6, 'path'); addStreet(net.nodes[m]!, net.nodes[n]!, 0.8); }
      return true;
    }
    return false;
  }
  function siteDoor(s: Site, d: NonNullable<Site['doors']>[number]) {
    const onV = d.side[0] === 'v', sg = d.side[1] === '+' ? 1 : -1, o = d.off ?? 0;
    const q = onV ? toWorld(s.r, o, sg * s.r.hz) : toWorld(s.r, sg * s.r.hx, o), f = onV ? s.r.rot - (sg * Math.PI) / 2 : s.r.rot + (sg > 0 ? 0 : Math.PI);
    return { x: q.x, z: q.z, facing: matan2(msin(f), mcos(f)), width: d.width, open: true };
  }
  function ground(q: P) { return r2(terrain.height(q.x, q.z)); }

  // ── the graph ──
  const used = new Map<number, number>(), nodes: StreetNode[] = [], edges: StreetEdge[] = [];
  const outline = districts(net, land);
  const districtAt = (x: number, z: number) => outline.find((d) => inside(d.outline, x, z))?.id ?? 'fields';
  const node = (i: number) => {
    let k = used.get(i);
    if (k === undefined) {
      const q = net.nodes[i]!;
      k = nodes.length; used.set(i, k);
      nodes.push({ id: k, x: r2(q.x), z: r2(q.z), y: 0, district: districtAt(q.x, q.z) });
    }
    return k;
  };
  for (const e of largestPart(net.finish())) edges.push({ a: node(e.a), b: node(e.b), width: e.width, kind: e.kind, ...(e.name ? { name: e.name } : {}) });

  for (const n of nodes) n.y = r2(terrain.height(n.x, n.z));

  const home = buildings.findIndex((b) => b.place === 'place.family_house');
  const plan: CityPlan = {
    seed, trueNorth: 0, extent: EXTENT, districts: outline, buildings, nodes, edges, landmarks: landmarks(buildings), water, anchors: [],
    wall: {
      line: WALL.map((q) => ({ ...q })), height: CREST, thickness: RAMPART_HALF * 2,
      gates: [
        { id: 'great_gate', name: 'The Great Gate', x: 579, z: 150, rot: wallRot(579, 150), width: 4 },
        { id: 'north_water_gate', name: 'The North Water Gate', x: NORTH_WATER_GATE.x, z: NORTH_WATER_GATE.z, rot: wallRot(NORTH_WATER_GATE.x, NORTH_WATER_GATE.z), width: 17 },
        { id: 'west_water_gate', name: 'The West Water Gate', x: WEST_WATER_GATE.x, z: WEST_WATER_GATE.z, rot: wallRot(WEST_WATER_GATE.x, WEST_WATER_GATE.z), width: 17 },
        { id: 'south_bridge', name: 'The South Bridge', x: 300, z: 748.7, rot: wallRot(300, 748.7), width: 4 },
        { id: 'canal_mouth', name: 'The Canal Mouth', x: 69, z: 591, rot: wallRot(69, 591), width: 13 },
        { id: 'north_postern', name: 'The North Postern', x: 24, z: -331.5, rot: wallRot(24, -331.5), width: 2.5 },
        { id: 'west_postern', name: 'The West Postern', x: -66, z: 402, rot: wallRot(-66, 402), width: 2.5 },
      ],
      breaches: BREACHES.map((b) => ({ ...b, width: BREACH_WIDTH })),
    },
    start: { x: 0, y: 0, z: 0, yaw: 0 }, home,
  };
  const hb = buildings[home]!, spot = lookout(hb, buildings).q;
  // No upper storey or room on another roof stands between the home roof and the ziggurat.
  const eye = hb.baseY + hb.height + 1.62, D = len(spot.x, spot.z);
  for (const b of buildings) {
    if ((!b.loft && b.storeys === 1) || b.kind === 'big_house' && b.place || b.block === undefined) continue;
    const dx = spot.x - b.x, dz = spot.z - b.z, d = (dx * spot.x + dz * spot.z) / D;
    if (d < 1 || d > D - 80 || Math.abs(dx * spot.z - dz * spot.x) / D > len(b.hx, b.hz) + 2 + d * 0.06) continue;
    if (b.loft && (b.baseY + b.height + b.loft.height + 0.3 - eye) / d > 0.008) delete b.loft;
    if (b.storeys === 2 && (b.baseY + b.height + 0.75 - eye) / d > 0.008) { b.storeys = 1; b.height = r2(3.2 + (b.seed % 7) * 0.08); }
  }
  plan.start = { x: r2(spot.x), y: r2(hb.baseY + hb.height), z: r2(spot.z), yaw: matan2(spot.x, spot.z) };
  TERRAIN.set(plan, terrain);
  plan.anchors.push(...placeAnchors(plan, terrain, squares, blocks));
  return plan;
}

/** Open spots on a roof: clear of the court, the loft and the parapet. */
function roofSpots(b: Building, loft = b.loft, step = 1): P[] {
  const out: P[] = [];
  for (let i = -4; i <= 4; i += step) for (let j = -4; j <= 4; j += step) {
    const ox = (i / 4) * (b.hx - 1.3), oz = (j / 4) * (b.hz - 1.3), c = b.court, l = loft, s = b.stair;
    const gap = Math.min(c ? Math.max(Math.abs(ox - c.ox) - c.hx, Math.abs(oz - c.oz) - c.hz) : 9, l ? Math.max(Math.abs(ox - l.ox) - l.hx, Math.abs(oz - l.oz) - l.hz) : 9, s ? len(ox - s.ox, oz - s.oz) - 0.6 : 9);
    if (gap >= 0.7) out.push(toWorld(b, ox, oz));
  }
  return out;
}
/** The spot with the lowest skyline before the ziggurat, and how far that skyline rises (a slope). */
function lookout(b: Building, bs: readonly Building[], step = 1): { q: P; rise: number } {
  const eye = b.baseY + b.height + 1.62, D = len(b.x, b.z), ux = -b.x / D, uz = -b.z / D;
  const near = bs.filter((o) => { if (o === b) return false; const d = (o.x - b.x) * ux + (o.z - b.z) * uz; return d > -4 && d < D - 70 && Math.abs((o.x - b.x) * uz - (o.z - b.z) * ux) < len(o.hx, o.hz) + 9 + d * 0.09; });
  let best = { q: b as P, rise: Infinity }, bs0 = Infinity;
  for (const q of roofSpots(b, b.loft, step)) {
    let rise = -1; const L = len(q.x, q.z);
    for (const a of [-0.07, -0.035, 0, 0.035, 0.07]) {
      const c = mcos(a), n = msin(a), dx = (-q.x * c + q.z * n) / L, dz = (-q.x * n - q.z * c) / L, end = { x: q.x + dx * (L - 60), z: q.z + dz * (L - 60) };
      for (const o of near) {
        const parts: [Rect, number][] = [[o, o.baseY + o.height + 0.75]];
        if (o.loft) parts.push([{ ...toWorld(o, o.loft.ox, o.loft.oz), hx: o.loft.hx, hz: o.loft.hz, rot: o.rot }, o.baseY + o.height + o.loft.height + 0.3]);
        for (const [x, top] of parts) if (top > eye + rise * 60 && rectSegDist(x, q, end) === 0) rise = Math.max(rise, (top - eye) / Math.max(0.5, rectSegDist(x, q, q)));
      }
    }
    const s = rise * 12 + L * 0.004;
    if (s < bs0) { bs0 = s; best = { q, rise }; }
  }
  return best;
}

function innerPoint(f: Face): P {
  const c = centroid(f.v);
  if (inside(f.v, c.x, c.z)) return c;
  let best = f.v[0]!, L = 0;
  f.v.forEach((a, i) => {
    const b = f.v[(i + 1) % f.v.length]!, l = dist(a, b);
    for (const k of [5, 3, 1.5]) {
      const q = { x: (a.x + b.x) / 2 - ((b.z - a.z) / l) * k, z: (a.z + b.z) / 2 + ((b.x - a.x) / l) * k };
      if (l > L && inside(f.v, q.x, q.z)) { L = l; best = q; }
    }
  });
  return best;
}
function wallRot(x: number, z: number): number {
  let d = Infinity, r = 0;
  WALL.forEach((a, i) => {
    const b = WALL[(i + 1) % WALL.length]!, t = projT(a, b, x, z), e = len(lerp(a.x, b.x, t) - x, lerp(a.z, b.z, t) - z);
    if (e < d) { d = e; r = -matan2(b.z - a.z, b.x - a.x); }
  });
  return r;
}

/** The ways that hang together with the great way; stray ends of path are let go. */
function largestPart<T extends { a: number; b: number; name?: string }>(edges: T[]): T[] {
  const up = new Map<number, number>(), find = (i: number): number => { let r = i; while (up.has(r) && up.get(r) !== r) r = up.get(r)!; up.set(i, r); return r; };
  for (const e of edges) { const a = find(e.a), b = find(e.b); if (a !== b) up.set(a, b); }
  const size = new Map<number, number>();
  for (const e of edges) { const r = find(e.a); size.set(r, (size.get(r) ?? 0) + 1); }
  const main = [...size].sort((a, b) => b[1] - a[1])[0]![0];
  // The marsh across the river has footways of its own; a boat goes between.
  const own = new Set(edges.filter((e) => e.name === 'Reed Causeway').map((e) => find(e.a)));
  return edges.filter((e) => { const r = find(e.a); return r === main || own.has(r); });
}

/** Three or four widenings per quarter where lanes meet: a well, a tree, traders. */
function openPlaces(edges: { a: number; b: number; kind: StreetEdge['kind'] }[], nodes: P[], seed: number): Square[] {
  const deg = new Map<number, number>();
  for (const e of edges) if (e.kind === 'lane' || e.kind === 'street') for (const n of [e.a, e.b]) deg.set(n, (deg.get(n) ?? 0) + 1);
  const r = rng(hash32(seed, 'squares'));
  const out: Square[] = [{ c: { x: 430, z: 360 }, r: 6.5 }];
  const count: Record<string, number> = { old_quarter: 1 };
  // The priests' quarter's Little Square first, then by lot.
  const list = [...deg].filter(([, d]) => d >= 3).map(([n]) => nodes[n]!);
  const little = list.filter((q) => quarterAt(q.x, q.z) === 'clergy_quarter').sort((a, b) => dist(a, { x: 98, z: 268 }) - dist(b, { x: 98, z: 268 }))[0];
  if (little) { out.push({ c: little, r: 5.5 }); count.clergy_quarter = 1; }
  for (let k = 0; k < 900 && list.length; k++) {
    const q = r.pick(list), d = quarterAt(q.x, q.z);
    if (d === 'precinct' || d === 'south_quarter' || !inside(RING, q.x, q.z) || (count[d] ?? 0) >= (d === 'rampart' ? 1 : 5)) continue;
    if (out.some((s) => dist(s.c, q) < 62)) continue;
    out.push({ c: q, r: r.range(4.2, 6.2) }); count[d] = (count[d] ?? 0) + 1;
  }
  return out;
}

/** One plot made a house: storeys, court, loft, stair, wear (docs/v2/city.md §6). */
function house(l: Lot, district: string, seed: number, street: number): Omit<Building, 'id'> {
  const r = rng(seed), { hx, hz, rot, x, z } = l.r;
  const cls = l.cls;
  if (l.shed) return { kind: 'hut', district, x: r2(x), z: r2(z), hx: r2(hx), hz: r2(hz), rot: Math.round(rot * 1e5) / 1e5, baseY: street, height: r2(r.range(2.5, 2.8)), storeys: 1, doors: [{ ...l.door, open: r.chance(0.4) }], seed, access: 'private', name: 'A store shed', block: l.block };
  const roll = r(), storeys: 1 | 2 = roll < (cls === 'large' ? 0.2 : cls === 'court' ? 0.1 : 0.05) ? 2 : 1;
  const ruined = r.chance(1 / 40);
  const stepsDown = r.chance(0.31) ? r.int(1, 5) : 0;
  const b: Omit<Building, 'id'> = {
    kind: ruined ? 'ruin' : cls === 'large' ? 'big_house' : 'house', district, x: r2(x), z: r2(z), hx: r2(hx), hz: r2(hz), rot: Math.round(rot * 1e5) / 1e5,
    baseY: r2(street - stepsDown * 0.2), height: r2((storeys === 2 ? 6.5 : 3.4) + r.range(-0.18, 0.22)), storeys,
    doors: [{ ...l.door, open: ruined || r.chance(0.12) }], seed, access: ruined ? 'public' : 'private', size: cls, block: l.block,
  };
  if (l.low) { b.storeys = 1; b.height = r2(3.4 + r.range(-0.15, 0.2)); }
  if (ruined) b.ruined = true;
  if (stepsDown) b.stepsDown = stepsDown;
  const wall = 2.3; // least depth of a room and its wall beside the court
  if (cls !== 'linear' || (hx > 3.4 && hz > 3.4 && r.chance(0.5))) {
    const cx = Math.min(cls === 'large' ? 3.2 : 2.4, hx - wall), cz = Math.min(cls === 'large' ? 2.8 : 2.3, hz - wall);
    if (cx > 0.85 && cz > 0.85) {
      const sx = r2(cx * r.range(0.85, 1)), sz = r2(cz * r.range(0.85, 1));
      b.court = { ox: r2(r.range(-1, 1) * Math.max(0, hx - wall - sx) * 0.6), oz: r2(r.range(-1, 1) * Math.max(0, hz - wall - sz) * 0.6), hx: sx, hz: sz };
    }
  }
  if (r.chance(cls === 'linear' ? 0.5 : 0.75)) {
    // In a corner away from the court.
    const sx = r.chance(0.5) ? 1 : -1, sz = r.chance(0.5) ? 1 : -1;
    b.stair = { ox: r2(sx * (hx - 1.1)), oz: r2(sz * (hz - 1.3)) };
  }
  if (!ruined && !l.low && storeys === 1 && r.chance(0.36)) {
    const lx = Math.min(1.9, hx - 0.9), lz = Math.min(1.5, hz - 0.9);
    for (const [sx, sz] of r.chance(0.5) ? [[1, 1], [-1, -1], [1, -1], [-1, 1]] : [[-1, 1], [1, -1], [-1, -1], [1, 1]]) {
      const ox = sx! * (hx - lx - 0.05), oz = sz! * (hz - lz - 0.05), c = b.court, s = b.stair;
      if (c && Math.abs(ox - c.ox) < lx + c.hx + 0.1 && Math.abs(oz - c.oz) < lz + c.hz + 0.1) continue;
      if (s && Math.abs(ox - s.ox) < lx + 0.8 && Math.abs(oz - s.oz) < lz + 0.8) continue;
      b.loft = { ox: r2(ox), oz: r2(oz), hx: r2(lx), hz: r2(lz), height: 2.2 };
      break;
    }
  }
  return b;
}

/** Give the named places their houses, then chapels, shops and workshops, then open ~150 more. */
function nameHouses(bs: Building[], seed: number, streets: Packer['streets'], hash: Hash) {
  const free = (b: Building) => !b.place && (b.kind === 'house' || b.kind === 'big_house');
  const set = (b: Building, kind: BuildingKind, access: Building['access'], name?: string, place?: string) => {
    b.kind = kind; b.access = access; if (name) b.name = name; if (place) b.place = place;
    delete b.ruined; b.enterable = true; b.doors[0]!.open = true;
  };
  const claim = (h: HousePlace) => {
    let best: Building | null = null, bs0 = Infinity;
    const [lo, hi] = h.size ?? [60, 400];
    // The nearest first for home, whose view is long to look at.
    const off = (b: Building) => len(b.x - h.at.x, b.z - h.at.z);
    for (const b of h.id === 'place.family_house' ? bs.filter((q) => q.district === h.district).sort((p, q) => off(p) - off(q)) : bs) {
      if (!free(b) || b.district !== h.district) continue;
      const A = 4 * b.hx * b.hz, miss = A < lo ? lo - A : A > hi ? A - hi : 0;
      let s = len(b.x - h.at.x, b.z - h.at.z) + miss * 0.9;
      // Home: a court, one storey, and nothing much between its roof and the ziggurat.
      if (h.id === 'place.family_house') { if (!b.court || b.storeys === 2 || s >= bs0) continue; s += Math.max(0, lookout(b, bs, 2).rise) * 400; }
      if (s < bs0) { bs0 = s; best = b; }
    }
    if (!best) return;
    set(best, h.kind, h.access, h.name, h.id);
    if (h.kind === 'shop' || h.kind === 'tavern' || h.kind === 'workshop') { best.doors[0]!.width = 1.4; best.size = 'commercial'; }
    if (h.id === 'place.family_house') { delete best.loft; best.stair ??= { ox: best.hx - 1.1, oz: best.hz - 1.3 }; }
  };
  HOUSE_PLACES.forEach(claim);
  const r = rng(hash32(seed, 'trades'));
  const wide = (b: Building) => {
    const d = b.doors[0]!; let w = 0;
    hash.query(d.x - 6, d.z - 6, d.x + 6, d.z + 6, (i) => { const g = streets[i]!, t = projT(g.a, g.b, d.x, d.z); if (len(lerp(g.a.x, g.b.x, t) - d.x, lerp(g.a.z, g.b.z, t) - d.z) < 5.7) w = Math.max(w, g.hw * 2); });
    return w;
  };
  const list = bs.filter((b) => free(b) && !b.ruined);
  const shuffled = shuffle(list, r);
  const chapels: Building[] = bs.filter((b) => b.kind === 'chapel');
  for (const b of shuffled) {
    const A = 4 * b.hx * b.hz;
    if (chapels.length < 52 && A > 60 && A < 125 && b.storeys === 1 && b.district !== 'karum' && b.district !== 'rampart' && chapels.every((c) => len(c.x - b.x, c.z - b.z) > 78)) {
      set(b, 'chapel', 'sacred', 'A neighbourhood chapel'); delete b.loft; if (b.stepsDown) { b.baseY = r2(b.baseY + b.stepsDown * 0.2); delete b.stepsDown; } chapels.push(b);
    }
  }
  const spaced = (kind: BuildingKind, n: number, gap: number, ok: (b: Building) => boolean, name: string) => {
    const got: Building[] = bs.filter((b) => b.kind === kind);
    for (const b of shuffled) {
      if (n <= 0) break;
      if (!free(b) || !ok(b) || got.some((c) => len(c.x - b.x, c.z - b.z) < gap)) continue;
      set(b, kind, 'public', name); b.size = 'commercial'; b.doors[0]!.width = 1.4; got.push(b); n--;
    }
  };
  const A = (b: Building) => 4 * b.hx * b.hz;
  spaced('tavern', 5, 170, (b) => A(b) > 80 && wide(b) >= 3, 'A tavern');
  spaced('bakery', 14, 110, (b) => A(b) < 150, 'A bakehouse');
  spaced('workshop', 12, 18, (b) => b.district === 'west_quarter', "A potter's workshop");
  spaced('workshop', 16, 60, (b) => A(b) < 160, 'A workshop');
  spaced('shop', 34, 12, (b) => wide(b) >= 5 && b.district !== 'south_quarter' && A(b) < 150, 'A shop');
  let more = 150;
  for (const b of shuffled) if (more > 0 && free(b) && b.court && !b.enterable) { b.enterable = true; more--; }
  for (const b of bs) if (b.ruined) b.enterable = true;
}
function shuffle<T>(a: T[], r: Rng): T[] {
  const o = [...a];
  for (let i = o.length - 1; i > 0; i--) { const j = r.int(0, i); [o[i], o[j]] = [o[j]!, o[i]!]; }
  return o;
}

function landmarks(bs: Building[]): Landmark[] {
  const L = (id: string, name: string, x: number, z: number, y: number, known: boolean, mark: Landmark['mark'], place?: string): Landmark => ({ id, name, x: r2(x), z: r2(z), y: r2(y), known, mark, ...(place ? { place } : {}) });
  const by = (place: string) => bs.find((b) => b.place === place)!;
  const at = (id: string, place: string, known: boolean, mark: Landmark['mark']) => { const b = by(place); return L(id, b.name!, b.x, b.z, b.baseY, known, mark, place); };
  const court = uv(-22, 118);
  return [
    L('ziggurat', 'The ziggurat', 0, 0, 10, true, 'attested', 'place.ziggurat_terrace'),
    at('home', 'place.family_house', true, 'invented'),
    L('great_gate', 'The great gate', 579, 150, 2.2, true, 'attested', 'place.great_gate'),
    L('court_of_nanna', 'The Court of Nanna', court.x, court.z, 8, false, 'attested', 'place.nanna_great_court'),
    at('ganunmah', 'place.ganunmah', false, 'attested'), at('dublamah', 'place.dublamah', false, 'attested'), at('gipar', 'place.ningal_temple', false, 'attested'),
    at('enki_temple', 'place.enki_temple', false, 'attested'), at('hendursag', 'place.hendursag_chapel', false, 'attested'), at('ea_nasir', 'place.house_of_ea_nasir', false, 'attested'),
    at('abisum', 'place.house_of_abisum', false, 'attested'), at('school', 'place.school_house', false, 'attested'),
    L('five_ways', 'The Five Ways', 430, 360, 7, false, 'attested', 'place.ninshubur_chapel'),
    L('karum', 'The kārum', 645, 180, 1.2, true, 'attested', 'place.boat_landing'),
    L('north_harbour', 'The north harbour', 160, -320, 0, false, 'attested'), L('west_harbour', 'The west harbour', -20, 310, 0, false, 'attested'),
    L('marsh', 'The marsh', -680, 730, 0.5, false, 'attested'), L('threshing_floor', 'The threshing floor', 820, 300, 0.5, false, 'inferred', 'place.threshing_floor'),
  ];
}

export type { Anchor };
export { isClear, SPOTS };
