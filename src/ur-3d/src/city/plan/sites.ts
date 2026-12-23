import { sin as msin, cos as mcos, atan2 as matan2 } from './maths';
import type { Building, BuildingKind, DistrictId, WaterBody } from '../../core/api';
import type { Rng } from '../../core/rng';
import { inside, p, rectOverlap, type P, type Rect } from './geom';
import { acrossWall, GRID_ROT, NORTH_WATER_GATE, uvRect, uv, WALL, WEST_WATER_GATE } from './data';

/** Everything that is not a city house: monuments, gates, field huts, reed houses. */
export interface Site {
  r: Rect; kind: BuildingKind; district: DistrictId; name?: string; place?: string; height: number; storeys?: 1 | 2;
  court?: Building['court']; access: Building['access']; ruined?: boolean;
  /** Doors as local (side, offset, width). */
  doors?: { side: 'u+' | 'u-' | 'v+' | 'v-'; off?: number; width: number }[];
  /** Fixed floor level; else the ground at the door. */
  baseY?: number;
}

/** Bible §2. In the monuments' own grid u runs along bearing 145°, v along 55°; local z is -v. */
export function monuments(): Site[] {
  const M = (u: number, v: number, lu: number, lv: number, s: Omit<Site, 'r' | 'district' | 'access'> & Partial<Site>): Site =>
    ({ r: uvRect(u, v, lu, lv), district: 'precinct', access: 'sacred', ...s });
  return [
    M(0, 0, 62.5, 43, { kind: 'ziggurat', name: 'Etemenniguru, the ziggurat of Nanna', height: 19.6, baseY: 10, doors: [{ side: 'v-', width: 3 }] }),
    M(-22.2, 118.1, 100, 72, { kind: 'temple', name: 'The Great Court of Nanna', place: 'place.nanna_great_court', height: 6, court: { ox: 0, oz: 0, hx: 33, hz: 22 },
      doors: [{ side: 'v+', off: 26, width: 3.2 }, { side: 'u+', width: 3.2 }] }),
    M(69.6, 109.9, 57, 57, { kind: 'storehouse', name: 'The Ganunmah', place: 'place.ganunmah', height: 7, court: { ox: 0, oz: 0, hx: 9, hz: 9 }, doors: [{ side: 'u-', width: 2.4 }] }),
    M(109.2, 60.2, 18, 20, { kind: 'temple', name: 'The Dublamah', place: 'place.dublamah', height: 7.5, court: { ox: 0, oz: -4, hx: 4.5, hz: 4 }, access: 'public', doors: [{ side: 'v-', width: 3.2 }] }),
    M(132.8, -16.1, 79, 76.5, { kind: 'temple', name: 'The Gipar', place: 'place.ningal_temple', height: 5.5, court: { ox: 19, oz: 0, hx: 11, hz: 9 },
      doors: [{ side: 'v-', off: 20, width: 2.6 }, { side: 'v-', off: -20, width: 1.8 }] }),
    M(203.5, 88.2, 59, 59, { kind: 'ruin', name: 'The Ehursag', height: 4.5, ruined: true, access: 'public', court: { ox: 6, oz: -4, hx: 12, hz: 10 }, doors: [{ side: 'u-', width: 3 }] }),
    M(277, 171, 38, 26, { kind: 'ruin', name: 'The Mausolea of the Old Kings', height: 4, ruined: true, access: 'public', court: { ox: 0, oz: 0, hx: 7, hz: 5 }, doors: [{ side: 'u-', width: 2 }] }),
    M(148, 46, 28, 20, { kind: 'temple', name: 'Temple of Inanna', place: 'place.inanna_temple', height: 5.2, court: { ox: 0, oz: 0, hx: 5, hz: 4 }, doors: [{ side: 'v+', width: 1.8 }] }),
    M(154, 101, 22, 22, { kind: 'temple', name: 'Temple of Ningublaga', place: 'place.ningublaga_temple', height: 5.2, court: { ox: 0, oz: 0, hx: 4.5, hz: 4.5 }, doors: [{ side: 'u+', width: 1.8 }] }),
    M(60, -16, 24, 18, { kind: 'bakery', name: "The Kitchens and the Great Oven", height: 4.4, baseY: 10, court: { ox: 3, oz: 0, hx: 5, hz: 5 }, doors: [{ side: 'u+', width: 2 }] }),
    M(4, 66.6, 12, 7, { kind: 'gatehouse', name: 'The Gate of Nanna', height: 7, baseY: 10, access: 'public', doors: [{ side: 'v-', width: 4 }, { side: 'v+', width: 4 }] }),
    M(130, -72, 44, 22, { kind: 'wall_segment', name: 'The Burial Ground of the En-priestesses', place: 'place.en_cemetery', height: 2.6, court: { ox: 0, oz: 0, hx: 21, hz: 10 }, doors: [{ side: 'u-', width: 1.4 }] }),
    // On the south-east rampart (Rim-Sîn I): outside the monuments' cluster but on their grid.
    { r: { x: 532, z: 488, hx: 20, hz: 16, rot: GRID_ROT }, kind: 'temple', district: 'rampart', name: 'Temple of Enki', place: 'place.enki_temple', baseY: 4.6, height: 6, access: 'sacred',
      court: { ox: 3, oz: 0, hx: 6, hz: 5 }, doors: [{ side: 'u-', width: 2 }] },
  ];
}

/** Gate towers stand in pairs along the wall, either side of the way through. */
export function gates(): Site[] {
  const pair = (at: P, gap: number, along: number, thick: number, height: number, out = 0): Rect[] => {
    const [a, q, b] = acrossWall(at, 1), nx = (b!.x - a!.x) / 2, nz = (b!.z - a!.z) / 2, tx = -nz, tz = nx, rot = -matan2(tz, tx);
    void height;
    return [-1, 1].map((s) => ({ x: q!.x + tx * s * (gap / 2 + along / 2) - nx * out, z: q!.z + tz * s * (gap / 2 + along / 2) - nz * out, hx: along / 2, hz: thick / 2, rot }));
  };
  const out: Site[] = [];
  const add = (rs: Rect[], names: string[], places: (string | undefined)[], height: number, baseY: number) => rs.forEach((r, i) => out.push({
    r, kind: 'gatehouse', district: 'rampart', name: names[i % names.length]!, height, baseY, access: 'public', ...(places[i] ? { place: places[i]! } : {}),
  }));
  const east = pair(p(579, 150), 4.8, 9, 9, 10).sort((a, b) => a.z - b.z);
  add(east, ['The Tower Post', 'The Great Gate'], ['place.gate_tower_post', undefined], 10, 2.2);
  out[0]!.doors = [{ side: 'u+', width: 1.2 }];
  add(pair(NORTH_WATER_GATE, 17, 6, 8, 11), ['The North Water Gate'], [], 11, 1);
  add(pair(WEST_WATER_GATE, 17, 6, 8, 11), ['The West Water Gate'], [], 11, 1);
  add(pair(p(300, 748.7), 4.8, 7.5, 16, 9), ['The South Bridge House'], [], 9, 2.2);
  return out;
}

/** Farms, field huts and reed-house villages. */
export function countrySites(water: readonly WaterBody[], r: Rng, blocked: (x: Rect) => boolean): Site[] {
  const out: Site[] = [];
  const free = (x: Rect) => !blocked(x) && !out.some((o) => rectOverlap(o.r, { ...x, hx: x.hx + 1.2, hz: x.hz + 1.2 }) > 0)
    && !water.some((w) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].some(([a, b]) => inside(w.outline, x.x + a! * (x.hx + 3), x.z + b! * (x.hz + 3))));
  const put = (at: P, hx: number, hz: number, rot: number, s: Omit<Site, 'r' | 'access' | 'height'> & Partial<Site>) => {
    for (let k = 0; k < 40; k++) {
      const x: Rect = { x: at.x + (k ? r.range(-1, 1) * (2 + k * 0.6) : 0), z: at.z + (k ? r.range(-1, 1) * (2 + k * 0.6) : 0), hx, hz, rot };
      if (free(x)) { out.push({ r: x, height: 3.2, access: 'private', doors: [{ side: 'v+', width: 1 }], ...s }); return; }
    }
  };
  const court = { ox: 1, oz: 0, hx: 3, hz: 2.6 };
  put(p(748, 396), 9.5, 8.5, 0.12, { kind: 'big_house', district: 'fields', place: 'place.villa_of_balmunamhe', name: 'House of Balmunamhe', court, height: 3.6 });
  put(p(757, 444), 9, 8, 0.2, { kind: 'big_house', district: 'fields', place: 'place.shut_villa', name: 'The Shut House', court, height: 3.6 });
  put(p(862, 632), 3.2, 2.4, 0.3, { kind: 'reed_hut', district: 'fields', place: 'place.fishermans_hut', name: "Ubar-Ninazu's Hut", height: 2.6 });
  put(p(974, 566), 9, 7, -0.4, { kind: 'hut', district: 'fields', place: 'place.sheepfold', name: 'The Fold', court: { ox: 0, oz: 0, hx: 7, hz: 4 }, height: 2.2 });
  const hamlet = (c: P, n: number, spread: number, district: string, kind: 'hut' | 'reed_hut', name: string) => {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + r.range(-0.3, 0.3), d = spread * r.range(0.45, 1);
      const reed = kind === 'reed_hut';
      put(p(c.x + mcos(a) * d, c.z + msin(a) * d), reed ? r.range(3, 5.5) : r.range(2.6, 4), reed ? r.range(1.8, 2.6) : r.range(2.4, 3.4), r.range(-0.5, 0.5) + (reed ? 0.4 : 0), { kind, district, name, height: reed ? 2.8 : 2.8 });
    }
  };
  hamlet(p(1030, 212), 14, 34, 'fields', 'hut', 'A field hand\'s hut');
  hamlet(p(690, 470), 8, 24, 'fields', 'hut', 'A gardener\'s hut');
  hamlet(p(668, -440), 8, 26, 'fields', 'hut', 'A brick-maker\'s hut');
  hamlet(p(1090, 540), 9, 28, 'fields', 'hut', 'A field hand\'s hut');
  hamlet(p(470, -640), 7, 26, 'fields', 'hut', 'A field hand\'s hut');
  hamlet(p(792, 118), 7, 17, 'karum', 'reed_hut', 'An Uruk family\'s hut');
  hamlet(p(-680, 730), 11, 38, 'marsh', 'reed_hut', 'A reed house');
  hamlet(p(-1020, 890), 9, 32, 'marsh', 'reed_hut', 'A reed house');
  hamlet(p(-420, 1060), 10, 36, 'marsh', 'reed_hut', 'A reed house');
  return out;
}
export { uv, WALL };
