import type { Anchor, BuildingKind, DistrictId } from '../../core/api';
import { p, type P } from './geom';
import { uv } from './data';

/**
 * Where version 1's places stand (docs/world/places.md), at the bible's positions where it
 * gives one, else in the district version 1 gives. Ids starting `place.` that version 1
 * does not have are new here and marked `new`.
 */
export interface HousePlace {
  id: string; name: string; at: P; district: DistrictId; kind: BuildingKind; access: 'public' | 'private' | 'sacred';
  /** Least and greatest footprint, m². */
  size?: [number, number]; isNew?: boolean;
}
const H = (id: string, name: string, x: number, z: number, district: string, kind: BuildingKind, access: HousePlace['access'], size?: [number, number], isNew = false): HousePlace =>
  ({ id: 'place.' + id, name, at: p(x, z), district, kind, access, ...(size ? { size } : {}), ...(isNew ? { isNew } : {}) });

/** Ordinary houses that become named ones: the nearest of a fitting size. Chosen in this order. */
export const HOUSE_PLACES: HousePlace[] = [
  H('family_house', "Your Father's House", 452, 340, 'old_quarter', 'house', 'private', [110, 175]),
  H('ninshubur_chapel', 'Chapel of Ninšubur at the Five Ways', 430, 360, 'old_quarter', 'chapel', 'sacred', [45, 130]),
  H('hendursag_chapel', 'Chapel of Hendursag', 420, 335, 'old_quarter', 'chapel', 'sacred', [45, 130]),
  H('cook_shop', 'The Cook-Shop', 410, 332, 'old_quarter', 'shop', 'public', [40, 110]),
  H('school_house', 'The House of Tablets', 385, 372, 'old_quarter', 'school', 'private', [90, 200]),
  H('house_of_ili_ippalsam', 'House of Ili-ippalsam', 446, 386, 'old_quarter', 'house', 'private', [80, 180]),
  H('coppersmith', "The Coppersmith's", 393, 288, 'old_quarter', 'workshop', 'public', [60, 160]),
  H('grain_merchant', "The Grain Merchant's", 437, 408, 'old_quarter', 'shop', 'public', [80, 200]),
  H('widows_house', 'House of Lamassāni', 474, 360, 'old_quarter', 'house', 'private', [40, 110]),
  H('tavern_five_ways', 'The Strainer', 462, 392, 'old_quarter', 'tavern', 'public', [80, 180], true),
  H('purification_priests_house', 'House of the Purifiers', 90, 280, 'clergy_quarter', 'house', 'private', [110, 220]),
  H('house_of_shamash_nasir', 'House of the Chief of Stores', 105, 262, 'clergy_quarter', 'house', 'private', [90, 220]),
  H('house_of_e_igidubi_isilim', 'House of E-igidubi-isilim', 76, 292, 'clergy_quarter', 'house', 'private', [80, 200]),
  H('diviners_house', 'House of the Diviner', 132, 262, 'clergy_quarter', 'house', 'private', [80, 200]),
  H('house_of_iddin_ningal', 'House of Iddin-Ningal', 62, 278, 'clergy_quarter', 'house', 'private', [80, 200]),
  H('house_of_ibbi_ilabrat', 'House of the Chief Mason', 114, 306, 'clergy_quarter', 'house', 'private', [80, 200]),
  H('gatekeepers_house', 'House of the Gatekeeper', 548, 172, 'rampart', 'house', 'private', [60, 200]),
  H('tavern_harbour', 'The Heron', 108, -214, 'north_quarter', 'tavern', 'public', [80, 200], true),
  H('tavern_gate', 'The Unladen Donkey', 500, 168, 'east_quarter', 'tavern', 'public', [80, 200], true),
  H('tavern_potters', 'The Cracked Jar', -90, 90, 'west_quarter', 'tavern', 'public', [60, 200], true),
];

/** Houses whose measured plan the bible gives: laid out first, at their true size, on the plot nearest their address. */
export interface ExactPlace extends HousePlace { w: number; d: number; storeys: 1 | 2; court: { ox: number; oz: number; hx: number; hz: number } }
const X = (h: HousePlace, w: number, d: number, storeys: 1 | 2, ox: number, oz: number, hx: number, hz: number): ExactPlace => ({ ...h, w, d, storeys, court: { ox, oz, hx, hz } });
export const EXACT_PLACES: ExactPlace[] = [
  // 1 Old Street: two long back rooms at one end, the court of 6.9 m beside them (bible §3.5).
  X(H('house_of_ea_nasir', 'House of Ea-nāṣir', 380, 310, 'old_quarter', 'house', 'private', undefined, true), 23.5, 10, 1, -0.9, 0, 3.45, 2.45),
  // Area 3: court 5 × 5 m, two staircases (§3.1).
  X(H('house_of_abisum', 'House of the General', 365, 280, 'old_quarter', 'big_house', 'private'), 17.5, 16.5, 2, 0, 0, 2.5, 2.5),
  // 11 Paternoster Row: nineteen rooms (§3.1).
  X(H('khan', 'The Khan', 410, 345, 'old_quarter', 'big_house', 'public', undefined, true), 21, 17, 1, 0, 0, 4, 3),
  // Area 5: 16 × 16 m, court 4.5 × 6.5 m (§3.3).
  X(H('house_of_sin_nada', 'House of Sîn-nādā', 401, 628, 'south_quarter', 'big_house', 'private', undefined, true), 16, 16, 2, 0, 0, 3.25, 2.25),
];

/** Large buildings given a block to themselves before the houses are packed. */
export interface BigPlace extends HousePlace { w: number; d: number }
const B = (h: HousePlace, w: number, d: number): BigPlace => ({ ...h, w, d });
export const BIG_PLACES: BigPlace[] = [
  B(H('barracks', "The Garrison's Barracks", 545, 215, 'rampart', 'barracks', 'private', undefined, true), 30, 22),
  B(H('ningishzida_temple', 'Temple of Ningišzida', 540, 95, 'rampart', 'temple', 'sacred'), 24, 17),
  B(H('masons_yard', "The Mason's Yard", 542, 128, 'rampart', 'workshop', 'public'), 20, 16),
  B(H('khan_great_way', 'The Gate Khan', 440, 182, 'east_quarter', 'big_house', 'public', undefined, true), 26, 22),
  B(H('khan_date_street', 'The Date Khan', 420, 90, 'east_quarter', 'big_house', 'public', undefined, true), 24, 20),
  B(H('temple_of_gula', 'Temple of Gula', 440, 0, 'east_quarter', 'temple', 'sacred', undefined, true), 24, 20),
  B(H('temple_of_ninlil', 'Temple of Ninlil', 370, 610, 'south_quarter', 'temple', 'sacred', undefined, true), 26, 20),
  B(H('harbour_storehouse', 'The Harbour Storehouse', 128, -205, 'north_quarter', 'storehouse', 'private', undefined, true), 26, 15),
  B(H('reed_store', 'The Reed Store', 232, -222, 'north_quarter', 'storehouse', 'private', undefined, true), 24, 14),
  B(H('potters_yard', "The Potters' Yard", -150, 60, 'west_quarter', 'workshop', 'public', undefined, true), 22, 16),
  B(H('merchants_assembly', 'The House of the Quay', 672, 118, 'karum', 'big_house', 'public'), 25, 21),
  B(H('toll_station', "The King's Toll", 664, 182, 'karum', 'storehouse', 'public'), 18, 13),
  B(H('quay_storehouse', 'The Storehouse of the Quay', 672, 247, 'karum', 'storehouse', 'private'), 27, 19),
  B(H('donkey_yard', 'The Donkey Yard', 735, 247, 'karum', 'workshop', 'public'), 25, 20),
  B(H('tavern_reed_boat', 'The Reed Boat', 728, 183, 'karum', 'tavern', 'public'), 17, 14),
  B(H('house_of_sin_remeni_rival', 'House of Sîn-rēmēni', 728, 116, 'karum', 'big_house', 'private'), 18, 15),
  B(H('house_of_sin_mustal', 'The Sealed House', 748, 183, 'karum', 'big_house', 'private'), 17, 15),
];

/** Places that are ground, water's edge or part of a monument rather than a house. */
export interface Spot { id: string; name: string; at: P; district: DistrictId; kind: Anchor['kind']; what?: string }
const S = (id: string, name: string, at: P, district: string, kind: Anchor['kind'], what?: string): Spot => ({ id: 'place.' + id, name, at, district, kind, ...(what ? { what } : {}) });
export const SPOTS: Spot[] = [
  S('boat_landing', 'The Landing Steps', p(641, 172), 'karum', 'mooring', 'cargo_boat'),
  S('fish_landing', 'The Fish Steps', p(641, 268), 'karum', 'mooring', 'reed_boat'),
  S('quay_market', 'The Quay Booths', p(647.5, 200), 'karum', 'stall', 'fish'),
  S('uruk_huts', 'The Uruk Huts', p(792, 118), 'karum', 'fire', 'camp'),
  S('great_gate', 'The Great Gate', p(579, 150), 'rampart', 'gate_post', 'great_gate'),
  S('south_tower_rubble', 'The Brick Heap', p(566, 176), 'rampart', 'prop_cluster', 'bricks'),
  S('gate_well', 'The Gate Well', p(554, 164), 'rampart', 'well'),
  S('lane_of_booths', 'The Lane of the Booths', p(396, 296), 'old_quarter', 'stall', 'cloth'),
  S('little_square', 'The Little Square', p(98, 268), 'clergy_quarter', 'well'),
  S('ziggurat_terrace', 'The Terrace of the Etemenniguru', uv(40, 56), 'precinct', 'stand', 'terrace'),
  S('gate_of_nanna', 'The Gate of Nanna', uv(4, 77), 'precinct', 'stand', 'elders'),
  S('gipar_court_c7', 'The Stela Court of the Gipar', uv(152, -16), 'precinct', 'shrine', 'stela'),
  S('temple_date_grove', 'The Grove of Nanna', p(676, 352), 'fields', 'work', 'grove'),
  S('threshing_floor', 'The Threshing Floor', p(820, 300), 'fields', 'work', 'threshing'),
  S('canal_sluice', 'The Sluice', p(905, 314), 'fields', 'work', 'sluice'),
  S('sesame_field', 'The Sesame Field', p(830, 470), 'fields', 'work', 'sesame'),
];
