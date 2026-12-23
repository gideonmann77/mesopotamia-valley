import type { CrimeKind, PenaltyData, PersonData } from '../core/api';
import type { Offence } from './heat-rules';

/**
 * The judges at the Dublamah, as a pure function (docs/v2/play.md §5 "Caught").
 * Fines for blows are version 1's (docs/engine §19.3), invented but scaled by class as the
 * laws scale them; the laws cited are in the city bible §9.
 */

export interface JudgmentLine { crime: string; law: string; /** Grains. */ due: number }

/** What the judges decided. Amounts in grains. */
export interface JudgmentData {
  /** One per crime. */
  lines: JudgmentLine[];
  total: number;
  /** Of the total: what goes to the wronged, and what is fine. */
  restitution: number;
  finesGrains: number;
  fromPurse: number;
  confiscated: { id: string; qty: number; value: number }[];
  /** Silver weighed back when goods taken were worth more than was owed. */
  change: number;
  unpaid: number;
  labourDays: number;
  lashes: number;
}

const SHEKEL = 180;
export const MAX_LABOUR = 30;
export const GRAINS_PER_DAY = 6;
/** LH 202: sixty strokes of the ox-whip, in public. */
export const LASHES = 60;

export interface Charge {
  offence: Offence;
  /** Value of the loss in grains. */
  value: number;
  victimClass: PersonData['class'];
  /** The one struck stands above him. */
  superior: boolean;
  /** The beast or boat was a temple's or the palace's. */
  institution?: boolean;
  what?: string;
}

export interface Purse {
  grains: number;
  /** What he carries, with the base price of one unit. */
  goods: { id: string; qty: number; price: number }[];
}

const BLOW: Record<PersonData['class'], number> = { awilum: 10 * SHEKEL, muskenum: 5 * SHEKEL, wardum: 2 * SHEKEL };

function lineFor(c: Charge): JudgmentLine & { restores: boolean } {
  const what = c.what, v = Math.max(0, c.value);
  const line = (crime: string, law: string, due: number, restores = false) =>
    ({ crime: what ? `${crime}: ${what}` : crime, law, due: Math.ceil(due), restores });
  switch (c.offence) {
    case 'theft': return line('Theft', 'Laws of Hammurabi 6–8: threefold', 3 * v, true);
    case 'temple_theft': return line('Theft from a god', 'Laws of Hammurabi 6: all his silver, and a month of labour', 0);
    case 'damage': return line('Breaking another’s goods', 'the loss made good', v, true);
    case 'shove': return line('Shoving', 'no law; a warning', 0);
    case 'strike': case 'strike_watch': {
      if (c.superior) return line('Striking his better', 'Laws of Hammurabi 202: sixty strokes of the ox-whip, and silver', BLOW[c.victimClass], true);
      const who = c.victimClass === 'awilum' ? 'a free man' : c.victimClass === 'muskenum' ? 'a commoner' : 'another man’s slave';
      return line(c.offence === 'strike_watch' ? 'Striking a man on duty' : `Striking ${who}`, 'Laws of Hammurabi 203–205: silver, by the victim’s rank', BLOW[c.victimClass], true);
    }
    case 'animal_theft': return line('Taking an animal', 'Laws of Hammurabi 8: many times over for a god’s or the palace’s', v * (c.institution ? 3 : 1), true);
    case 'boat_theft': return line('Taking a boat', 'Laws of Hammurabi 8: many times over for a god’s or the palace’s', v * (c.institution ? 3 : 1), true);
    case 'trespass': return line('Entering another’s house', 'the judges’ fine', 2 * SHEKEL);
    case 'sacrilege': return line('Entering where only the god’s people go', 'the judges’ fine', 10 * SHEKEL);
    case 'evading': return line('Running from the ward’s men', 'the judges’ fine', SHEKEL);
    case 'smuggling': return line('Passing the toll', 'the worth of the goods', v);
  }
}

const KIND: Record<Offence, CrimeKind> = {
  theft: 'theft', temple_theft: 'theft', damage: 'damage', shove: 'shove', strike: 'assault', strike_watch: 'assault',
  animal_theft: 'animal_theft', boat_theft: 'boat_theft', trespass: 'trespass', sacrilege: 'sacrilege',
  evading: 'evading', smuggling: 'smuggling',
};

/** The line of the content's tariff that fits a charge, if it has one. */
export function penaltyFor(c: Charge, tariff: readonly PenaltyData[]): PenaltyData | null {
  const temple = c.offence === 'temple_theft' || !!c.institution;
  const blow = KIND[c.offence] === 'assault';
  const rank = blow && c.superior ? 'superior' : c.victimClass;
  const fits = tariff.filter((p) => p.crimes.includes(KIND[c.offence])
    && (p.owner === 'temple' || p.basis === 'all_silver') === temple
    && (!p.victim || p.victim === rank));
  return fits.find((p) => p.victim) ?? fits[0] ?? null;
}

/** The tariff's amount in place of the built-in one. */
function charge(c: Charge, tariff: readonly PenaltyData[]) {
  const l = lineFor(c), p = penaltyFor(c, tariff);
  if (!p) return l;
  const due = p.basis === 'all_silver' ? 0
    : p.basis === 'value' ? Math.ceil(Math.max(0, c.value) * (p.multiple ?? 1)) : p.grains ?? l.due;
  return { ...l, due, law: p.ref ? `${p.ref}: ${p.law}` : p.law };
}

export function judge(charges: readonly Charge[], purse: Purse, tariff: readonly PenaltyData[] = []): JudgmentData {
  const full = charges.map((c) => charge(c, tariff));
  const restitution = full.reduce((s, l) => s + (l.restores ? l.due : 0), 0);
  const total = full.reduce((s, l) => s + l.due, 0);
  const temple = charges.some((c) => c.offence === 'temple_theft');
  const lashes = charges.some((c) => c.superior && (c.offence === 'strike' || c.offence === 'strike_watch')) ? LASHES : 0;

  const grains = Math.max(0, Math.floor(purse.grains));
  const fromPurse = temple ? grains : Math.min(grains, total);
  let left = Math.max(0, total - fromPurse);
  const confiscated: JudgmentData['confiscated'] = [];
  let change = 0;
  for (const g of [...purse.goods].filter((x) => x.price > 0 && x.qty > 0).sort((a, b) => b.price - a.price)) {
    if (left <= 0) break;
    const qty = Math.min(g.qty, Math.ceil(left / g.price));
    const value = Math.floor(qty * g.price);
    confiscated.push({ id: g.id, qty, value });
    if (value > left) change = value - left;
    left = Math.max(0, left - value);
  }
  const labourDays = Math.min(MAX_LABOUR, Math.ceil(left / GRAINS_PER_DAY) + (temple ? MAX_LABOUR : 0));
  return {
    lines: full.map(({ crime, law, due }) => ({ crime, law, due })),
    total, restitution, finesGrains: total - restitution,
    fromPurse, confiscated, change, unpaid: left, labourDays, lashes,
  };
}

/** Like charges under one line, for the banner. */
export function summarise(lines: readonly JudgmentLine[]): (JudgmentLine & { count: number })[] {
  const out = new Map<string, JudgmentLine & { count: number }>();
  for (const l of lines) {
    const crime = l.crime.split(':')[0]!;
    const k = crime + l.law, was = out.get(k);
    if (was) { was.count++; was.due += l.due; } else out.set(k, { ...l, count: 1 });
  }
  return [...out.values()].map((l) => (l.count > 1 ? { ...l, crime: `${l.crime.split(':')[0]} (${l.count} times)` } : l));
}
