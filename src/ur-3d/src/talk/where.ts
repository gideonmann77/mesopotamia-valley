import type { Vec2 } from '../core/api';

/** Six places anybody can point to. */
export const PLACES = [
  { id: 'home', place: 'place.family_house', text: 'My father’s house', name: 'Nanna-mansum\'s house' },
  { id: 'market', place: 'place.lane_of_booths', text: 'The Lane of the Booths', name: 'The booths' },
  { id: 'quay', place: 'place.boat_landing', text: 'The quay', name: 'The landing steps' },
  { id: 'tavern', place: 'place.tavern_reed_boat', text: 'The Reed Boat', name: 'The Reed Boat' },
  { id: 'temple', place: 'place.dublamah', text: 'The temple gate', name: 'The Dublamah' },
  { id: 'gate', place: 'place.great_gate', text: 'The Great Gate', name: 'The Great Gate' },
] as const;

const WORDS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** North is -Z, east is +X. */
export function bearing(a: Vec2, b: Vec2): string {
  const t = Math.atan2(b.x - a.x, -(b.z - a.z));
  return WORDS[((Math.round(t / (Math.PI / 4)) % 8) + 8) % 8]!;
}
const COUNT = ['', 'a hundred', 'two hundred', 'three hundred', 'four hundred', 'five hundred', 'six hundred', 'seven hundred', 'eight hundred', 'nine hundred', 'a thousand'];
/** A pace is about three quarters of a metre. */
export function paces(m: number): string {
  if (m < 18) return 'a few steps';
  const n = m / 0.75;
  if (n < 75) return 'fifty paces';
  const h = Math.round(n / 100);
  return `${COUNT[h] ?? 'more than a thousand'} paces`;
}
const FORMS = [(n: string, d: string, p: string) => `${n}? To the ${d}. ${cap(p)} from here.`, (n: string, d: string, p: string) => `${n}? That way, ${d}. Say ${p}.`, (n: string, d: string, p: string) => `Go ${d}, ${p}, and ask again if you must. ${n}, there. See where I point?`];
/** "The Reed Boat? To the south. Two hundred paces from here." */
export function wayWords(name: string, a: Vec2, b: Vec2, n: number): string {
  const m = Math.hypot(b.x - a.x, b.z - a.z);
  return m < 14 ? `${name}? You are standing at it.` : FORMS[n % FORMS.length]!(name, bearing(a, b), paces(m));
}
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
