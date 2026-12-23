import type { Building, CityApi, CityPlan } from '../core/api';
import { canalMouth, greatGate, postern, southBridge, waterGate, GREAT, POSTERN, type Doors } from './gates';
import { maker } from './precinct';
import type { Shape } from './shape';
import { layRuns, pieces, wallPiece } from './wall';
import { bridge, canalBank, quay, quayLegs } from './water';
import { paving, terrace } from './ways';
import { ziggurat } from './ziggurat';

/** Everything this module builds, as recipes: no engine needed, so tests can build it too. */
export interface Item { make: (lite: boolean) => Shape; reach: number; building?: number; far: boolean; doors?: () => Doors | null }
export interface Survey { items: Item[]; taken: Set<number>; closed: Building[] }

/** From the middle of a gate to the far side of its towers, where the wall goes on. */
export function gateHalf(g: CityPlan['wall']['gates'][number]): number {
  return g.id === 'great_gate' ? GREAT.half + GREAT.tower : g.id.endsWith('postern') ? POSTERN.half + POSTERN.thick + 0.5 : g.id === 'canal_mouth' ? 8.4 : g.id === 'south_bridge' ? 9.9 : g.width / 2 + 6;
}

export function survey(city: CityApi): Survey {
  const { plan } = city, H = (x: number, z: number) => city.heightAt(x, z), items: Item[] = [], taken = new Set<number>(), closed: Building[] = [];
  const put = (make: Item['make'], reach: number, building?: number) => { const i: Item = { make, reach, far: true, ...(building === undefined ? {} : { building }) }; items.push(i); return i; };
  for (const b of plan.buildings) {
    if (b.kind === 'ziggurat') { put((l) => ziggurat(b, l), 300, b.id); put((l) => terrace(b, l), 190); } else { const m = maker(b); if (!m) continue; put((l) => m.make(b, l), m.reach, b.id); }
    taken.add(b.id); if (b.access === 'sacred') closed.push(b);
  }
  // The wall runs up to its gates without a chink.
  const runs = (city.wallRuns ?? []).map((r) => {
    const L = Math.hypot(r.b.x - r.a.x, r.b.z - r.a.z), ux = (r.b.x - r.a.x) / L, uz = (r.b.z - r.a.z) / L;
    const ext = (p: { x: number; z: number }) => { for (const g of plan.wall.gates) { const d = Math.abs((p.x - g.x) * ux + (p.z - g.z) * uz), side = Math.hypot(p.x - g.x, p.z - g.z); if (side < gateHalf(g) + 4) return Math.max(-1, d - gateHalf(g) + 0.04); } return 0; }, a = ext(r.a), b = ext(r.b);
    return { ...r, a: { x: r.a.x - ux * a, z: r.a.z - uz * a }, b: { x: r.b.x + ux * b, z: r.b.z + uz * b } };
  });
  layRuns(runs, plan.wall.breaches).forEach((r, k) => { for (const [a, b] of pieces(r)) put((l) => wallPiece(r, k, a, b, H, l), 150); });
  const towers = plan.buildings.filter((b) => b.kind === 'gatehouse' && b.district === 'rampart');
  for (const g of plan.wall.gates) {
    const mine = towers.filter((b) => Math.hypot(b.x - g.x, b.z - g.z) < 16), first = mine[0]; for (const b of mine) taken.add(b.id);
    if (g.id === 'great_gate' || g.id.endsWith('postern')) {
      let doors: Doors | null = null; const build = g.id === 'great_gate' ? greatGate : postern;
      put((l) => { const q = build(g, H, l); doors ??= q.doors; return q.shape; }, g.id === 'great_gate' ? 260 : 130).doors = () => doors;
    } else if (g.id === 'canal_mouth') put((l) => canalMouth(g, H, l), 150);
    else if (first) put((l) => (g.id === 'south_bridge' ? southBridge : waterGate)(g, first, H, l), 170);
  }
  for (const b of city.bridges ?? []) put((l) => bridge(b, H, l), b.water === 'moat' ? 200 : 110);
  for (const q of city.quays ?? []) {
    const legs = quayLegs(q, H), turn = (i: number) => { const a = legs[i], b = legs[i + 1]; return !!a && !!b && Math.abs(Math.sin(a.frame.rot - b.frame.rot)) > 0.5; };
    legs.forEach((leg, i) => put((l) => quay(`quay ${q.id} ${i}`, leg, q.landLeft ? turn(i) : turn(i - 1), q.landLeft ? turn(i - 1) : turn(i), l), 140));
  }
  const canal = plan.water.find((q) => q.id === 'canal'); if (canal) for (let z = -50; z < 190; z += 80) put((l) => canalBank(canal, z, z + 80, l), 120);
  const way = put(() => paving(plan, H, (e, m) => (e.kind === 'processional' || e.kind === 'stair') && city.districtAt(m.x, m.z) === 'precinct'), 260); way.far = false;
  return { items, taken, closed };
}

/** The plan furnishes every court as if it were a house's: bring what it put in a temple's walls out onto its floor. */
export function settle(plan: CityPlan, taken: ReadonlySet<number>) {
  for (const a of plan.anchors) {
    const b = a.building === undefined ? undefined : plan.buildings[a.building]; if (!b?.court || !taken.has(b.id) || a.kind === 'gate_post') continue;
    const k = b.court, c = Math.cos(b.rot), s = Math.sin(b.rot), dx = a.x - b.x, dz = a.z - b.z, x = dx * c - dz * s, z = dx * s + dz * c; if (a.kind !== 'bed' && a.kind !== 'work') { if (b.place === 'place.nanna_great_court' && Math.abs(x) > 30.5) a.y = b.baseY + 0.93; continue; }
    const X = k.ox + Math.max(1.4 - k.hx, Math.min(k.hx - 1.4, x - k.ox)), Z = k.oz + Math.max(2.6 - k.hz, Math.min(k.hz - 2.6, z - k.oz)); a.x = b.x + X * c + Z * s; a.z = b.z - X * s + Z * c; if (b.place === 'place.nanna_great_court') a.y = b.baseY + 0.93;
  }
}
