import type { Building, CityApi, Vec3 } from '../core/api';
import { hash32 } from '../core/rng';
import { climbable, roofSpot } from './finds-place';
import { rng } from '../core/rng';
import { flat, world } from './util';

/** A high place worth the climb. `y` is about where his feet are when he is up. */
export interface View extends Vec3 { id: string; name: string; district: string; reach: number; codex?: string }

const QUARTER: [string, string, string][] = [
  ['old_quarter', 'Roofs of the old quarter', 'codex.streets'], ['clergy_quarter', 'Roofs of the priests\' quarter', 'codex.prebends'], ['south_quarter', 'Roofs of the new quarter', 'codex.southern_quarter'],
  ['north_quarter', 'Roofs of the harbour quarter', 'codex.transport_costs'], ['east_quarter', 'Roofs of the gate quarter', 'codex.roofs'], ['west_quarter', 'Roofs of the west bank', 'codex.houses'],
];

export function placeViews(city: CityApi): View[] {
  const plan = city.plan, out: View[] = [], r = rng(hash32('views', plan.seed));
  const add = (id: string, name: string, p: Vec3, reach: number, codex?: string, district?: string) => out.push({ id, name, x: p.x, y: p.y, z: p.z, reach, district: district ?? city.districtAt(p.x, p.z) ?? 'rampart', ...(codex ? { codex } : {}) });
  const on = (b: Building, up = b.height) => ({ x: b.x, y: b.baseY + up, z: b.z });
  const zig = plan.buildings.find((b) => b.kind === 'ziggurat');
  if (zig) add('ziggurat', 'The top of the Etemenniguru', on(zig), 11, 'codex.ziggurat_top', 'precinct');
  const gates = plan.buildings.filter((b) => b.kind === 'gatehouse');
  const gate = (id: string, title: string, match: RegExp, codex?: string, up = 0) => { const b = gates.find((q) => match.test(q.name ?? '')); if (b) add(id, title, up ? { x: b.x, y: city.topAt(b.x, b.z) + up, z: b.z } : on(b, Math.max(5, b.height - 1)), 5.5, codex, 'rampart'); };
  gate('great_gate', 'The Tower Post over the great gate', /Tower Post/, 'codex.reconquest', 0.1);
  gate('north_gate', 'Over the north water gate', /North Water/, 'codex.wall_and_rampart');
  gate('west_gate', 'Over the west water gate', /West Water/, 'codex.river_course');
  gate('south_bridge', 'The fallen house at the south bridge', /South Bridge/, 'codex.wall_demolition');
  const enki = plan.buildings.find((b) => b.place === 'place.enki_temple');
  if (enki) { const p = world(enki, enki.hx * 0.5, enki.hz * 0.5); add('enki', 'The roof of Enki', { ...p, y: enki.baseY + enki.height }, 14, 'codex.enki_temple'); }
  const kiln = [...city.anchors('oven')].filter((a) => a.what === 'brick_kiln').sort((a, b) => b.x - a.x)[0];
  if (kiln) add('kiln', 'The top of the kiln', { x: kiln.x, y: city.heightAt(kiln.x, kiln.z) + 2.8, z: kiln.z }, 3.5, 'codex.seasons', 'fields');
  for (const [d, name, codex] of QUARTER) {
    const mid = plan.districts.filter((q) => q.id === d).flatMap((q) => q.outline), c = { x: mid.reduce((s, p) => s + p.x, 0) / (mid.length || 1), z: mid.reduce((s, p) => s + p.z, 0) / (mid.length || 1) };
    const tall = plan.buildings.filter((b) => b.district === d && b.size && b.storeys === 2 && !b.ruined && b.id !== plan.home && climbable(city, b))
      .sort((a, b) => (b.baseY + b.height) * 8 - flat(b, c) * 0.05 - ((a.baseY + a.height) * 8 - flat(a, c) * 0.05));
    for (const b of tall) { const p = roofSpot(city, b, r); if (p) { add(d, name, p, 4.5, codex, d); break; } }
  }
  // A palm in the groves beyond the moat.
  const grove = city.anchors('tree').filter((a) => (a.what === 'date_palm' || a.what === 'palm') && (a.district === 'karum' || a.district === 'fields') && !city.waterAt(a.x, a.z)).sort((a, b) => hash32('view', a.id) - hash32('view', b.id));
  const great = plan.wall.gates.find((g) => g.id === 'great_gate') ?? { x: 0, z: 0 };
  const palm = grove.find((a) => flat(a, great) < 260) ?? grove[0];
  if (palm) add('grove', 'The crown of a palm in the grove', { x: palm.x, y: city.heightAt(palm.x, palm.z) + 5, z: palm.z }, 1.6, 'codex.food', 'fields');
  return out;
}
