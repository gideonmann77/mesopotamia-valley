import { LINES } from './generic';
import type { Mood } from './types';

/** What matters about the player and the hour when he opens his mouth. */
export interface OpeningContext {
  heat: number;
  /** -100..100. */
  regard: number;
  /** A man of the ward or the garrison. */
  watch: boolean;
  /** He was robbed by the player, or saw it done. */
  wronged: boolean;
  /** They have spoken today. */
  spoken: boolean;
  night: boolean;
  /** The player stands in his house, or on its roof. */
  trespass: 'house' | 'roof' | null;
  /** The player sits on his beast ('his'), or on that of somebody he knows (the name). */
  beast: 'his' | (string & {}) | null;
  /** Whose unpaid goods the player holds. */
  goods: string | null;
  /** 0..1, to pick among lines. */
  roll: number;
}
export interface Opening {
  kind: 'talk' | 'refuse' | 'trespass';
  mood: Mood;
  /** Said for this occasion; without it he greets as he does (`from`: which of his lists). */
  line?: string;
  from: 'greet' | 'thief' | 'line';
  /** He cries out for the ward. */
  call: boolean;
}

/** How somebody takes being spoken to: the gravest matter first. */
export function opening(c: OpeningContext): Opening {
  const pick = (l: readonly string[]) => l[Math.min(l.length - 1, Math.floor(c.roll * l.length))]!;
  const say = (kind: Opening['kind'], mood: Mood, l: readonly string[], call = false, o?: string): Opening => ({ kind, mood, line: pick(l).replaceAll('{o}', o ?? ''), from: 'line', call });
  if (c.heat >= 2) {
    if (c.regard >= 40) return say('refuse', 'warm', LINES.wantedWarm);
    return c.regard <= -20 || c.watch ? say('refuse', 'hostile', LINES.callWatch, true) : say('refuse', 'cold', LINES.wanted);
  }
  if (c.beast === 'his') return say('refuse', 'hostile', LINES.myBeast, true);
  if (c.regard <= -50) return { kind: 'refuse', mood: 'hostile', from: 'greet', call: false };
  if (c.trespass) return say('trespass', 'cold', c.trespass === 'roof' ? LINES.roof : LINES.trespass);
  if (c.wronged) return { kind: 'talk', mood: 'cold', from: 'thief', call: false };
  if (c.heat >= 1 && c.watch) return say('talk', 'cold', LINES.suspect);
  if (c.regard <= -20) return { kind: 'talk', mood: 'cold', from: 'greet', call: false };
  const mood: Mood = c.regard >= 30 ? 'warm' : 'neutral';
  if (c.beast) return say('talk', mood, LINES.hisBeast, false, c.beast);
  if (c.goods) return say('talk', mood, LINES.hisGoods, false, c.goods);
  if (c.night && mood !== 'warm') return say('talk', mood, c.watch ? LINES.nightWatch : LINES.night);
  if (c.spoken) return say('talk', mood, mood === 'warm' ? LINES.againWarm : LINES.again);
  return { kind: 'talk', mood, from: 'greet', call: false };
}
