import type { CalendarData, Vec3 } from '../core/api';

export interface NewsItem { key: string; text: string; at?: Vec3; label?: string }
export interface NewsSources {
  /** His own affairs. */
  own: readonly string[];
  /** What is going on now, near enough to go and see, and what the player has lately done. */
  street: readonly NewsItem[];
  /** Weather, feasts, common talk. */
  common: readonly string[];
}
/** The next thing worth telling that the player has not heard yet; marks it heard. */
export function pickNews(s: NewsSources, heard: Set<string>): NewsItem | null {
  for (const n of [...s.street, ...s.own.map(plain), ...s.common.map(plain)]) if (!heard.has(n.key)) { heard.add(n.key); return n; }
  return null;
}
const plain = (text: string): NewsItem => ({ key: text, text });

/** The things that happen in the street (src/happenings), as somebody would tell of them. The way there is added. */
const TOLD: Record<string, [string, string]> = {
  neighbours_quarrel: ['Two neighbours are at each other over a wall. Everyone is watching.', 'A quarrel'],
  debtor_dunned: ['They are calling in a debt, out loud, at the man\'s own door.', 'A debt called in'],
  shakedown: ['Soldiers are "buying" at a stall. The kind of buying without silver.', 'Soldiers at a stall'],
  burglar: ['Somebody has made a hole in somebody\'s wall!', 'A hole in a wall'],
  funeral: ['They are carrying out a dead man. You will hear them.', 'A burial'],
  wedding: ['A bride is on her way to her new house, with drums.', 'A wedding'],
  prisoner_march: ['They are taking a prisoner to the judges.', 'A prisoner'],
  offering_bearers: ['The bread for the god is going by.', 'Bread for the god'],
  beer_porters: ['Beer is going by on a pole. Two men, one jar, no hands free.', 'Beer on a pole'],
  oil_slick: ['A man has dropped a jar of oil on the stones. People are going down like reeds.', 'Oil on the stones'],
  diviner: ['A diviner is reading a liver in the open street.', 'A liver is read'],
  oven_fire: ['Fire! An oven has caught! They want water and hands!', 'Fire'],
  wrestlers: ['The boys are wrestling for a bet, by the belt.', 'Wrestlers'],
  lament_singer: ['There is a singer in the street, one of the old laments. Bring a cloth for your eyes.', 'A singer'],
  drifting_boat: ['There is a boat on the water with nobody in it.', 'An empty boat'],
  cutpurse: ['A purse has been cut, just now! Did you see him run?', 'A cutpurse'],
  bolting_donkey: ['A donkey has got loose and is running through everyone.', 'A runaway donkey'],
  loose_goose: ['A goose is out, and three grown men cannot catch it.', 'An escaped goose'],
  truant: ['The schoolmaster is chasing a boy again.', 'A boy who runs from school'],
  lost_child: ['A child is crying in the street and nobody knows whose.', 'A lost child'],
  boat_of_light: ['Nanna\'s boat of light is out tonight!', 'The boat of light'],
};
export const happeningTold = (id: string): [string, string] | null => TOLD[id] ?? (id.startsWith('rite.') ? ['The god is being carried out. Everyone has gone to look.', 'The procession'] : null);

/** What the month and the sky give people to talk about. */
export function common(cal: CalendarData | undefined, month: number, dayOfMonth: number, sky: { mud: boolean }): string[] {
  const out: string[] = [], m = cal?.months.find((q) => q.number === month);
  if (sky.mud) out.push('It rained in the night. The lanes are soup. Keep to the walls.');
  if (!m) return out;
  const f = m.festivals.filter((q) => q.day >= dayOfMonth && q.day - dayOfMonth <= 6).sort((a, b) => a.day - b.day)[0];
  if (f) { const d = f.day - dayOfMonth, name = f.name.replace(/^The /, 'the '); out.push(d === 0 ? `Today is ${name}. Have you brought something?` : d === 1 ? `Tomorrow is ${name}.` : `In ${['', '', 'two', 'three', 'four', 'five', 'six'][d]} days it is ${name}.`); }
  out.push(`${m.work.split(/[;:]/)[0]!.trim()}: that is what the whole country is at, this month.`);
  if (m.weather.flood) out.push('The river is up. Watch the banks.'); else if (m.weather.hot) out.push('This heat! The dogs have stopped barking at strangers.'); else if (m.weather.cold) out.push('Cold nights now. Whoever has a brazier has friends.');
  return out;
}
/** What he did, as it comes back to him from people who do not know, or do, that it was he. */
export const DEED: Record<string, string> = {
  theft: 'Somebody helped himself at a stall and ran for it. A man about your height.',
  damage: 'Some oaf broke a stall\'s jars. Broken from end to end. You would think a bull had been through.',
  assault: 'A man was struck down in the open street. They say it was one of the boat people.',
  shove: 'They are pushing people about in the lanes now. No manners since the war.',
  animal_theft: 'A donkey has been ridden off! In daylight! The owner is walking up and down saying its name.',
  boat_theft: 'Somebody took a boat that was not his. How far does he think the water goes?',
  sacrilege: 'Somebody has been where only priests may go. The god has not answered yet. That is what worries them.',
  trespass: 'There was a man on the roofs. Everyone is counting their bedding.',
};
