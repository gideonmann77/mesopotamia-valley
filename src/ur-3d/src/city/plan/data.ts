import { sin as msin, cos as mcos } from './maths';
import { len as mlen } from './geom';
import type { StreetEdge, WaterBody } from '../../core/api';
import { cross, curve, inside, offsetLine, p, pts, ribbon, type P, type Rect } from './geom';

/**
 * The fixed facts of the plan: bible §1.1 as given, and the hand-laid main ways, waters
 * and quarters that everything else is grown around (docs/v2/city.md §1–5).
 */

export const EXTENT = 1500;
export const WATER_LEVEL = -0.8;

/** Bearing 145°: the monuments' grid. Local x (u) runs south-east, local -z (v) north-east. */
export const GRID_ROT = -(145 - 90) * Math.PI / 180;
const CU = mcos(GRID_ROT), SU = msin(GRID_ROT);
/** From the precinct's own grid to the map: u along bearing 145°, v along bearing 55°. */
export const uv = (u: number, v: number): P => ({ x: u * CU - v * SU, z: -u * SU - v * CU });
export const toUV = (x: number, z: number): { u: number; v: number } => ({ u: x * CU - z * SU, v: -x * SU - z * CU });
export const uvRect = (u: number, v: number, lu: number, lv: number): Rect => ({ ...uv(u, v), hx: lu / 2, hz: lv / 2, rot: GRID_ROT });

export const WALL: P[] = pts([[155, -449], [241, -432], [294, -306], [399, -191], [507, -57], [542, -11], [574, 82], [583, 218],
  [585, 333], [560, 476], [528, 606], [456, 706], [363, 768], [255, 735], [155, 677], [69, 591], [-3, 491], [-63, 416], [-82, 333],
  [-189, 67], [-225, -23], [-224, -69], [-208, -100], [-100, -210], [-102, -251], [-72, -274], [-44, -270]]);
export const RAMPART_HALF = 14, CREST_HALF = 5, CREST = 8, WALL_THICK = 3.5;

export const BREACHES = pts([[450, -125], [585, 300], [495, 650], [110, 633], [-135, 200]]);
export const BREACH_WIDTH = 14;

export const POLYS = {
  AH: pts([[350, 285], [385, 260], [430, 262], [455, 310], [440, 385], [395, 392], [352, 350]]),
  EM: pts([[52, 262], [88, 240], [122, 275], [112, 312], [62, 300]]),
  south: pts([[290, 520], [420, 470], [500, 500], [475, 620], [380, 700], [270, 680], [170, 600]]),
};
export const PRECINCT: P[] = [uv(-82, -48), uv(-82, 164), uv(40, 164), uv(106, 146), uv(186, 146), uv(250, 187), uv(319, 187),
  uv(319, 131), uv(240, 124), uv(240, 50), uv(180, 30), uv(180, -88), uv(88, -88), uv(88, -48)];

// ── water ──

/** The bible's harbour, its wall side drawn in clear of the 28 m rampart. */
export const NORTH_HARBOUR = pts([[152, -410], [218, -406], [262, -290], [265, -275], [162, -237], [52, -281], [34, -301], [72, -340]]);
export const WEST_HARBOUR = pts([[-11, 237], [37, 313], [-40, 382], [-53, 347], [-71, 285]]);
export const CANAL = pts([[190, -252], [265, -150], [318, -50], [350, 60], [352, 160], [328, 270], [300, 380], [235, 490], [130, 560], [69, 591]]);
export const RIVER_LINE = curve(pts([[-365, -1560], [-335, -1100], [-372, -650], [-355, -250], [-358, 50], [-352, 330], [-310, 560],
  [-205, 745], [-30, 862], [200, 912], [480, 920], [780, 902], [1080, 935], [1560, 990]]), 45);
/** Where the harbour inlets pass through the wall (bible points moved onto the wall line). */
export const NORTH_WATER_GATE = p(53, -357.5), WEST_WATER_GATE = p(-77, 355);
/** Cuttings through the bank for the gates on foot: half width of the level way. */
export const PASSAGES = [{ x: 579, z: 150, half: 3.2 }, { x: 24, z: -331.2, half: 2 }, { x: -66, z: 402, half: 2 }, { x: 300, z: 748.7, half: 3.2 }];
/** Where the banks are built quays (queries.ts `quayLines` draws the same faces). `land` = 1 where the land is on the left of the line on the map. */
const cutZ = (l: P[], z0: number, z1: number): P[] => {
  const at = (z: number) => { for (let i = 0; i + 1 < l.length; i++) { const a = l[i]!, b = l[i + 1]!; if ((a.z - z) * (b.z - z) <= 0 && a.z !== b.z) return p(a.x + ((b.x - a.x) * (z - a.z)) / (b.z - a.z), z); } return l[0]!; };
  return [at(z0), ...l.filter((q) => q.z > z0 && q.z < z1), at(z1)];
};
export const KARUM_QUAY = cutZ(offsetLine(WALL, 57, true).slice(5, 9), 88, 278);
export const QUAY_FACES: { line: P[]; land: 1 | -1; depth: number; out: number }[] = [
  { line: KARUM_QUAY, land: 1, depth: 2.6, out: 8 },
  { line: [NORTH_HARBOUR[5]!, NORTH_HARBOUR[4]!, NORTH_HARBOUR[3]!], land: -1, depth: 2.5, out: 14 },
  { line: [WEST_HARBOUR[0]!, WEST_HARBOUR[1]!, WEST_HARBOUR[2]!], land: 1, depth: 2.1, out: 10 },
];
/** Channels kept open for boats through the silt: half width of the full depth. */
export const DREDGED: { line: P[]; half: number; depth: number }[] = [
  { line: [p(210, -276), p(110, -285), p(84, -318), p(78, -330), NORTH_WATER_GATE, p(30, -383), p(12, -396)], half: 5, depth: 2.4 },
  { line: [p(6, 296), p(-20, 330), p(-46, 352), WEST_WATER_GATE, p(-150, 372), p(-310, 392)], half: 5, depth: 2.3 },
  { line: [p(-6, 256), p(22, 311), p(-28, 366)], half: 6, depth: 2.1 },
  { line: [p(192, -266), ...curve(CANAL, 20), p(40, 625), p(20, 660)], half: 0.4, depth: 2 },
  { line: curve(pts([[-330, 640], [-450, 720], [-600, 840], [-800, 930], [-1000, 1010], [-1250, 1030]]), 40), half: 3, depth: 1.5 },
  { line: curve(pts([[-760, 950], [-700, 1120], [-520, 1210], [-300, 1180], [-130, 1050], [-60, 880]]), 40), half: 3, depth: 1.5 },
];
const MOAT_LINE = [p(-330, -345), p(-160, -330), ...offsetLine(WALL, 45, true).slice(25), ...offsetLine(WALL, 45, true).slice(0, 13), p(372, 880)];

export function waterBodies(): WaterBody[] {
  const w = (id: string, kind: WaterBody['kind'], outline: P[], depth: number, flow?: P): WaterBody =>
    ({ id, kind, outline, level: WATER_LEVEL, depth, ...(flow ? { flow } : {}) });
  const blob = (cx: number, cz: number, rx: number, rz: number, k: number) => Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2, r = 1 + 0.16 * msin(a * 3 + k) + 0.1 * msin(a * 5 + k * 2);
    return p(cx + mcos(a) * rx * r, cz + msin(a) * rz * r);
  });
  return [
    w('north_harbour', 'harbour', NORTH_HARBOUR, 2.6),
    w('west_harbour', 'harbour', WEST_HARBOUR, 2.4),
    w('canal', 'canal', ribbon(curve(CANAL, 20), 4), 1.9, p(-0.05, 0.12)),
    w('north_inlet', 'canal', ribbon([p(78, -330), NORTH_WATER_GATE, p(30, -383)], 7.5), 2.6),
    w('west_inlet', 'canal', ribbon([p(-46, 352), WEST_WATER_GATE, p(-150, 372), p(-310, 392)], 7.5), 2.4),
    w('canal_mouth', 'canal', ribbon([p(76, 587), p(69, 591), p(30, 640), p(-40, 770), p(-70, 830)], 5.5), 2.2, p(-0.1, 0.15)),
    w('moat', 'canal', ribbon(MOAT_LINE, 12), 2.8, p(0.05, 0.15)),
    w('river', 'river', ribbon(RIVER_LINE, (i) => 65 + 5 * msin(i * 0.7)), 5, p(0.25, 0.55)),
    w('marsh_lagoon', 'marsh', blob(-760, 900, 210, 120, 1), 1.6),
    w('marsh_channel', 'marsh', ribbon(curve(pts([[-330, 640], [-450, 720], [-600, 840], [-800, 930], [-1000, 1010], [-1250, 1030]]), 40), 11), 1.7),
    w('marsh_channel_south', 'marsh', ribbon(curve(pts([[-760, 950], [-700, 1120], [-520, 1210], [-300, 1180], [-130, 1050], [-60, 880]]), 40), 10), 1.7),
    w('marsh_pool_west', 'marsh', blob(-1190, 1060, 150, 95, 2.4), 1.4),
    w('marsh_pool_south', 'marsh', blob(-540, 1230, 120, 80, 3.7), 1.4),
    w('marsh_pool_north', 'marsh', blob(-930, 690, 110, 60, 5.1), 1.3),
    w('marsh_pool_east', 'marsh', blob(-250, 1180, 85, 60, 0.6), 1.3),
    // The reed beds and pool where Ubar-Ninazu fishes, on the fields' side.
    w('reed_pool', 'pool', blob(880, 690, 62, 38, 1.9), 1.4),
    w('sluice_basin', 'pool', blob(905, 330, 13, 9, 0.4), 1.2),
  ];
}

// ── main ways ──

export type EdgeKind = StreetEdge['kind'];
export interface Way {
  line: P[]; width: number; kind: EdgeKind; name?: string; closed?: boolean;
  /** Over water: lay a bridge (default) or leave the water uncrossed. */
  water?: 'bridge' | 'gap';
  /** A way in open country: its loose ends stay and it is cleared where it runs through the walled city or the kārum. */
  country?: boolean;
  /** Its loose ends are kept (a way that stops somewhere on purpose). */
  loose?: boolean;
}

const onRiverSide = (i: number) => i >= 18 && i <= 25;
/** The lane at the foot of the rampart. Wide and open on the river side (bible §1.4). */
export const RING: P[] = (() => {
  const r = offsetLine(WALL, (i) => (onRiverSide(i) ? -20.5 : -16.5), true);
  // Round the temple of Enki, which stands on the bank.
  const k = r.findIndex((q) => q.z > 440 && q.x > 500);
  r.splice(k, 1, p(556, 425), p(532, 446), p(497, 476), p(523, 524), p(526, 545));
  // Its corner by the canal's mouth stands back from the water, so that the bridge there is one straight deck.
  r[r.findIndex((q) => mlen(q.x - 81.6, q.z - 580.3) < 3)] = p(78.6, 576.1);
  return r;
})();
/** The towpaths keep the canal's own bends. */
const canalSide = (d: number) => offsetLine([p(182, -270), ...curve(CANAL, 20), p(52, 600)], d);
/** Streets inside the wall end at the lane along its foot; only gates and breaches go on through the bank. */
function toRing(w: Way): Way {
  if (w.kind === 'path' || w.kind === 'gate' || w.closed || w.country || w.line === RING || /^(Under the Wall|The River Strip|The Great Way)$/.test(w.name ?? '') || w.line.every((q) => q.x > 620)) return w;
  const line = [...w.line];
  for (const end of [0, 1]) {
    if (end) line.reverse();
    while (line.length > 1 && !inside(RING, line[0]!.x, line[0]!.z)) {
      let t = -1;
      RING.forEach((a, i) => { const c = cross(line[0]!, line[1]!, a, RING[(i + 1) % RING.length]!); if (c && c.t > t) t = c.t; });
      if (t < 0) { line.shift(); continue; }
      line[0] = p(line[0]!.x + (line[1]!.x - line[0]!.x) * t, line[0]!.z + (line[1]!.z - line[0]!.z) * t);
      break;
    }
    if (end) line.reverse();
  }
  return line.length > 1 ? { ...w, line } : w;
}

export function mainWays(): Way[] {
  const W = (name: string | undefined, kind: EdgeKind, width: number, line: number[][] | P[], more: Partial<Way> = {}): Way =>
    ({ name, kind, width, line: Array.isArray(line[0]) ? pts(line as number[][]) : (line as P[]), ...more });
  const ringRiver = [...RING.slice(RING.length - 9, RING.length - 1)];
  const k0 = RING.length - 9;
  return ([
    // The foot of the wall.
    W('Under the Wall', 'street', 4, [...RING.slice(RING.length - 2), ...RING.slice(0, k0 + 1)]),
    W('The River Strip', 'street', 11, ringRiver),
    // Broad ways.
    W('The Great Way', 'processional', 7, [[762, 156], [700, 152], [640, 150], [600, 150], [579, 150], [556, 151.5], [470, 190], [390, 205], [330, 85], [250, 30], [180, 30], ...[uv(111, 76)].map((q) => [q.x, q.z])]),
    W('Harbour Way', 'processional', 5.5, [[161, -233], [146, -190], [128, -152], [118, -100]]),
    W('South Way', 'street', 5.5, [[170, 152], [205, 215], [228, 300], [246, 372], [249, 422], [286, 500], [318, 570], [338, 650], [352, 760]]),
    // Round the precinct and through it.
    W('Precinct Wall Lane', 'street', 5, PRECINCT, { closed: true }),
    W("Nanna's Way", 'processional', 8, [uv(-86, 77), uv(123, 77)]),
    W("Storehouse Passage", 'processional', 8, [uv(34.5, 75), uv(34.5, 168)]),
    W("Terrace Lane", 'processional', 5, [uv(89.7, -52), uv(89.7, 79)]),
    W("Ningal's Way", 'processional', 7, [uv(87, 27), uv(184, 27)]),
    W("Oath Way", 'processional', 5, [uv(170.5, 25), uv(170.5, 150)]),
    W("The Old Kings' Lane", 'street', 5, [uv(245, 120), uv(245, 188)]),
    W("Terrace Stair", 'stair', 5, [uv(88, 60), uv(76, 60)], { loose: true }),
    W("The Terrace", 'processional', 6, [uv(76, 60), uv(40, 60), uv(4, 59)], { loose: true }),
    W("Nanna's Stair", 'stair', 4, [uv(4, 59), uv(4, 79)], { loose: true }),
    W("The Terrace", 'processional', 6, [uv(76, 60), uv(79, 0), uv(76, -31), uv(-45, -31), uv(-50, 45), uv(4, 59)], { loose: true }),
    // The intramural canal's towpaths.
    W('Canal Bank', 'quay', 3, canalSide(7.8)),
    W('Canal Bank', 'quay', 3, canalSide(-7.8)),
    // The harbours' quays.
    W('Harbour Quay', 'quay', 6, [[-12, -292], [44, -272], [162, -228], [260, -264], [292, -302]]),
    W('West Harbour Quay', 'quay', 5, [[-98, 258], [-60, 255], [-14, 228], [47, 313], [-30, 396], [-62, 400]]),
    // Between quarters.
    W('Potters Street', 'street', 4.2, [[-30, -56], [-62, -92], [-100, -118], [-146, -156]]),
    W('Barley Street', 'street', 4.2, [[160, -42], [235, -62], [304, -58], [331, -50], [400, -40], [462, -66]]),
    W('Mat-weavers Street', 'street', 3.8, [[200, -30], [212, -110], [192, -190], [173, -244]]),
    W('Boatmen Street', 'street', 4, [[90, -150], [40, -200], [0, -240], [-46, -256]]),
    W('Street of Ningal', 'street', 4.2, [[205, 215], [262, 246], [311, 262], [346, 254], [430, 240], [500, 246], [580, 246]]),
    W('Street of Amurrum', 'street', 4.5, [[470, 190], [482, 245], [492, 330], [478, 440], [452, 474], [440, 560], [430, 640], [418, 740]]),
    W('Reed Gate Street', 'street', 4, [[303, 397], [340, 418], [410, 432], [478, 440], [560, 442]]),
    W('Quiet Street', 'street', 3.6, [[-42, 188], [8, 212], [60, 226], [128, 236], [205, 215]]),
    W('Gay Street', 'street', 3.4, [[45, 312], [92, 328], [160, 335], [236, 330]]),
    W('Water Street', 'street', 4, [[-1, 416], [60, 408], [150, 418], [256, 430]]),
    W('Low Street', 'street', 4, [[92, 328], [104, 412], [118, 480], [126, 566]]),
    W('Kiln Street', 'street', 4, [[-52, 2], [-110, 45], [-180, 56]]),
    W('Fig Street', 'street', 3.8, [[8, 88], [-60, 130], [-85, 180], [-114, 214]]),
    W('Smoke Street', 'street', 3.6, [[-110, 45], [-90, 110], [-60, 130], [-40, 190], [-14, 228]]),
    W('Heron Street', 'street', 3.8, [[-20, -76], [-34, -130], [-52, -190], [-84, -236]]),
    W('Shut Gate Street', 'street', 3.8, [[-84, -34], [-130, -20], [-206, -24]]),
    W('Date Street', 'street', 4.2, [[390, 205], [410, 120], [400, 40], [400, -40], [380, -120], [356, -210], [342, -250]]),
    W('Barracks Street', 'street', 4.5, [[512, 60], [518, 110], [520, 172], [512, 246], [520, 262]]),
    W('Wall Street of the Gate', 'street', 4, [[400, 40], [450, 52], [512, 60], [560, 62]]),
    W('New Street', 'street', 5.5, [[262, 470], [340, 474], [452, 474], [510, 478]]),
    W("Rim-Sin's Street", 'street', 5.5, [[150, 548], [230, 562], [318, 570], [440, 560], [525, 556]]),
    W('Long Street', 'street', 5.5, [[160, 640], [240, 650], [338, 650], [430, 640], [512, 640]]),
    // The old quarter's own lanes meet at the Five Ways (Carfax).
    W('Paternoster Row', 'lane', 3, [[430, 360], [412, 338], [398, 312], [394, 280], [386, 244]]),
    W('Church Lane', 'lane', 2.8, [[430, 360], [424, 332], [432, 300], [444, 270], [446, 236]]),
    W('Old Street', 'lane', 2.8, [[398, 312], [372, 322], [346, 312], [312, 318]]),
    W('Broad Street', 'lane', 3.2, [[430, 360], [404, 374], [366, 368], [334, 374], [292, 370]]),
    W('Store Street', 'lane', 2.8, [[430, 360], [444, 392], [436, 414], [430, 440]]),
    W('Straight Street', 'lane', 3, [[430, 360], [462, 352], [495, 352]]),
    // On, over and under the wall.
    W('The Rampart Crest', 'path', 3, offsetLine(WALL, -3.5, true), { closed: true, water: 'gap', loose: true }),
    W('Towpath', 'path', 3, offsetLine(WALL, 24, true), { closed: true, water: 'gap' }),
    ...BREACHES.map((b) => breachWay(b)),
    W('North Postern', 'gate', 2.5, acrossWall(p(24, -331), 26)),
    W('West Postern', 'gate', 2.5, acrossWall(p(-66, 402), 26)),
    W('South Bridge', 'gate', 4, acrossWall(p(300, 748.7), 27)),
    // The kārum.
    W('Quay of Ur', 'quay', 7, [[642.2, 85], [642.5, 150], [643, 281]]),
    W('Quay Lane', 'lane', 4, [[704, 78], [702, 150], [704, 292]]),
    W('Orchard Lane', 'lane', 4, [[762, 78], [762, 156], [764, 292]]),
    W('North Quay Street', 'lane', 4, [[640, 84], [704, 86], [766, 86]]),
    W('Bulrush Lane', 'lane', 4, [[641, 214], [703, 212], [766, 216]]),
    W('South Quay Street', 'lane', 4, [[641, 280], [704, 282], [766, 280]]),
    // The country.
    W('Bank Path', 'path', 3, [...offsetLine(WALL, 63, true).slice(25), ...offsetLine(WALL, 63, true).slice(0, 6), p(642.2, 85)], { country: true, water: 'gap' }),
    W('Bank Path', 'path', 3, [p(643, 281), ...offsetLine(WALL, 63, true).slice(8, 12), p(420, 826)], { country: true, water: 'gap' }),
    W('The Eridu Road', 'path', 5, [[762, 156], [1000, 172], [1240, 160], [1500, 200]], { country: true }),
    W('The Larsa Road', 'path', 5, [[312, -290], [420, -600], [510, -1000], [560, -1500]], { country: true, water: 'gap' }),
    W('Field Path', 'path', 3, [[704, 281.5], [716, 420], [790, 590], [930, 640], [1060, 520], [1000, 172]], { country: true }),
    W('Field Path', 'path', 3, [[790, 590], [740, 740], [700, 815]], { country: true }),
    W('Field Path', 'path', 3, [[420, -600], [640, -420], [830, -180], [1000, 172]], { country: true }),
    W('Field Path', 'path', 3, [[510, -1000], [900, -820], [1180, -340], [1240, 160]], { country: true }),
    W('Field Path', 'path', 3, [[1060, 520], [1300, 560], [1500, 700]], { country: true }),
    // Footways of reed and mud through the marsh, across the river from the city.
    W('Reed Causeway', 'path', 1.8, [[-374, 588], [-430, 640], [-580, 668], [-690, 728], [-800, 748], [-880, 772], [-960, 806], [-1020, 884]], { country: true }),
    W('Reed Causeway', 'path', 1.8, [[-430, 640], [-375, 722], [-310, 792], [-330, 900], [-420, 1050]], { country: true }),
    W('Kiln Path', 'path', 4, [[640, -420], [760, -560], [900, -820]], { country: true }),
    W('River Path', 'path', 3, [[5, -350], [-120, -520], [-240, -760], [-215, -1100], [-245, -1500]], { country: true, water: 'gap' }),
    W('River Path', 'path', 3, [[-120, -520], [140, -640], [420, -600]], { country: true }),
  ] as Way[]).map(toRing);
}
/** A short straight way across the wall at the point nearest `at`, `half` metres to either side. */
export function acrossWall(at: P, half: number): P[] {
  let best = Infinity, out: P[] = [];
  WALL.forEach((a, i) => {
    const b = WALL[(i + 1) % WALL.length]!, l = mlen(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / l, uz = (b.z - a.z) / l;
    const t = Math.max(0, Math.min(l, (at.x - a.x) * ux + (at.z - a.z) * uz)), q = p(a.x + ux * t, a.z + uz * t);
    const d = mlen(q.x - at.x, q.z - at.z);
    if (d < best) { best = d; out = [p(q.x - uz * half, q.z + ux * half), q, p(q.x + uz * half, q.z - ux * half)]; }
  });
  return out;
}
const breachWay = (b: P): Way => ({ name: 'A breach in the wall', kind: 'path', width: 4, line: acrossWall(b, 26) });
