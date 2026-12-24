import { describe, expect, it } from 'vitest';
import people from '../src/content/data/people.json';
import { TALK, type TalkSet } from '../src/prose/data/talk';

const words = (s: string) => s.trim().split(/\s+/).length;
const P = people as unknown as { id: string; role: string; district?: string }[];
const named = Object.entries(TALK.byPerson), roles = Object.entries(TALK.byRole), quarters = Object.entries(TALK.byDistrict);
const every: [string, TalkSet][] = [...named, ...roles.flatMap(([k, l]) => l.map((s) => [k, s] as [string, TalkSet])), ...quarters.flatMap(([k, l]) => l.map((s) => [k, s] as [string, TalkSet]))];

describe('what people answer', () => {
  it('gives every named person a greeting for each regard and two topics', () => {
    expect(P.map((p) => p.id).filter((id) => !TALK.byPerson[id])).toEqual([]);
    expect(named.map(([id]) => id).filter((id) => !P.some((p) => p.id === id))).toEqual([]);
    for (const [id, s] of named) {
      for (const g of ['warm', 'neutral', 'cold', 'hostile'] as const) expect(s.greet[g].length, `${id} ${g}`).toBeGreaterThan(0);
      expect(s.topics.filter((t) => !t.after).length, id).toBeGreaterThanOrEqual(2);
      expect(Math.min(s.work.length, s.thief.length, s.bye.length), id).toBeGreaterThan(0);
    }
  });
  it('covers every role that walks the streets and every quarter', () => {
    for (const r of new Set(P.map((p) => p.role))) expect(TALK.byRole[r], r).toBeTruthy();
    for (const d of new Set(P.map((p) => p.district).filter(Boolean))) expect(TALK.byDistrict[d!], d).toBeTruthy();
    expect([...roles, ...quarters].flatMap(([, l]) => l).reduce((n, s) => n + s.topics.length, 0)).toBeGreaterThanOrEqual(150);
  });
  it('keeps each caption short, each topic id single, and no answer twice', () => {
    const said = new Map<string, string>();
    for (const [id, s] of every) {
      expect(new Set(s.topics.map((t) => t.id)).size, id).toBe(s.topics.length);
      for (const t of s.topics) {
        expect(t.ask.length, t.ask).toBeLessThanOrEqual(48);
        expect(said.get(t.say.join(' ')), `${id} ${t.id}`).toBeUndefined();
        said.set(t.say.join(' '), id);
        for (const line of t.say) { expect(words(line), line).toBeLessThanOrEqual(30); expect(line).not.toMatch(/^[~!]|\|/); }
      }
      for (const line of [...Object.values(s.greet).flat(), ...s.work, ...s.thief, ...s.bye]) expect(words(line), line).toBeLessThanOrEqual(30);
    }
  });
  it('does not tell him that his mother is dead before the opening has', () => {
    for (const [id, s] of every) for (const t of s.topics) if (!t.after) expect(t.say.join(' '), id).not.toMatch(/washed my mother|(your|his) mother (is|has|had|was) (dead|died|buried)|buried your mother/i);
  });
});
