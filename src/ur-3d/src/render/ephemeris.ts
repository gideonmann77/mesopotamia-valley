/**
 * Where the sun, moon and stars stand over Ur (docs/v2/city.md §9; bible §8). Pure functions.
 * World axes: +x east, +y up, +z south. Angles in radians unless a name says otherwise.
 */
export const LATITUDE = (30.96 * Math.PI) / 180;
/** Obliquity of the ecliptic about 1740 BCE. */
export const OBLIQUITY = (23.9 * Math.PI) / 180;
export const SYNODIC = 29.53;
const RAD = Math.PI / 180, TAU = Math.PI * 2;

export interface V3 { x: number; y: number; z: number }
export interface Body { dir: V3; altitude: number; /** right ascension, for sidereal time */ ra: number }

/** The sun's ecliptic longitude (degrees) at the start of a calendar day. Month VIII opens about 20 October. */
export function dayAngle(month: number, dayOfMonth: number): number {
  return 206.2 + (month - 8) * 30 + (dayOfMonth - 1);
}

/** Minutes by which the true sun runs ahead of a mean clock. */
function equationOfTime(lonDeg: number): number {
  const n = lonDeg * RAD; // the spring equinox is day 81, where the usual formula has its zero
  return 9.87 * Math.sin(2 * n) - 7.53 * Math.cos(n) - 1.5 * Math.sin(n);
}

function eclipticToEquatorial(lon: number): { ra: number; dec: number } {
  const s = Math.sin(lon);
  return { ra: Math.atan2(s * Math.cos(OBLIQUITY), Math.cos(lon)), dec: Math.asin(s * Math.sin(OBLIQUITY)) };
}

/** Local hour angle and declination → direction in the world. */
function horizontal(H: number, dec: number): V3 {
  const sf = Math.sin(LATITUDE), cf = Math.cos(LATITUDE), sd = Math.sin(dec), cd = Math.cos(dec), ch = Math.cos(H);
  return { x: -cd * Math.sin(H), y: sf * sd + cf * cd * ch, z: -(cf * sd - sf * cd * ch) };
}

function sunHourAngle(lonDeg: number, hour: number): number {
  return ((hour - 12 + equationOfTime(lonDeg) / 60) / 24) * TAU;
}

export function sunPosition(day: number, hour: number): Body {
  const lonDeg = day + hour / 24, { ra, dec } = eclipticToEquatorial(lonDeg * RAD);
  const dir = horizontal(sunHourAngle(lonDeg, hour), dec);
  return { dir, altitude: Math.asin(dir.y), ra };
}

/** `age` is days since conjunction. The moon is kept on the ecliptic (its real 5° tilt is ignored). */
export function moonPosition(day: number, hour: number, age: number): Body {
  const lonDeg = day + hour / 24, sun = eclipticToEquatorial(lonDeg * RAD);
  const { ra, dec } = eclipticToEquatorial(lonDeg * RAD + (age / SYNODIC) * TAU);
  const dir = horizontal(sunHourAngle(lonDeg, hour) + sun.ra - ra, dec);
  return { dir, altitude: Math.asin(dir.y), ra };
}

/** Lit fraction of the moon's disc, 0 new … 1 full. */
export function moonIllumination(age: number): number { return (1 - Math.cos((age / SYNODIC) * TAU)) / 2; }

export function skyState(day: number, hour: number, age: number) {
  const sun = sunPosition(day, hour), moon = moonPosition(day, hour, age);
  return { sun, moon, lit: moonIllumination(age), lst: sunHourAngle(day + hour / 24, hour) + sun.ra };
}

/** A star's equatorial unit vector (x to the equinox, z to the pole) → the world, at local sidereal time `lst`. */
export function equatorialToWorld(v: V3, lst: number): V3 {
  const c = Math.cos(lst), s = Math.sin(lst), sf = Math.sin(LATITUDE), cf = Math.cos(LATITUDE);
  const cdch = v.x * c + v.y * s, cdsh = v.x * s - v.y * c;
  return { x: -cdsh, y: sf * v.z + cf * cdch, z: -(cf * v.z - sf * cdch) };
}

/** J2000 right ascension and declination (degrees) → equatorial unit vector of 1740 BCE. */
export function precess(raDeg: number, decDeg: number): V3 {
  const a = raDeg * RAD, d = decDeg * RAD, e0 = 23.44 * RAD;
  const x = Math.cos(d) * Math.cos(a), y = Math.cos(d) * Math.sin(a), z = Math.sin(d);
  const ey = y * Math.cos(e0) + z * Math.sin(e0), ez = -y * Math.sin(e0) + z * Math.cos(e0);
  const p = -52.1 * RAD, px = x * Math.cos(p) - ey * Math.sin(p), py = x * Math.sin(p) + ey * Math.cos(p);
  return { x: px, y: py * Math.cos(OBLIQUITY) - ez * Math.sin(OBLIQUITY), z: py * Math.sin(OBLIQUITY) + ez * Math.cos(OBLIQUITY) };
}
