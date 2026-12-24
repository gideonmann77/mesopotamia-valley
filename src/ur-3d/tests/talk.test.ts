import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { buildTalk, grams, hiddenGrams, spokenDates, talkJson, TALK_OUT } from '../tools/convert-talk';
import { OWN, tidyFile, voiceFor } from '../src/talk/source';
import { Conversation } from '../src/talk/converse';
import { opening, type OpeningContext } from '../src/talk/mood';
import { bearing, paces, wayWords } from '../src/talk/where';
import { pickNews } from '../src/talk/news';
import { calledBy, genericSet, WALKS } from '../src/talk/generic';
import { PRINCIPALS } from '../src/talk/principals';
import type { Speaker, TalkFile } from '../src/talk/types';
import type { PersonData } from '../src/core/api';
import { TALK } from '../src/prose/data/talk';

const people: PersonData[] = JSON.parse(readFileSync(TALK_OUT.replace('talk/data', 'content/data'), 'utf8'));
const speaker = (p: PersonData): Speaker => ({ key: p.id, person: p.id, name: p.name, role: p.role, sex: p.looks.sex ?? 'm', age: p.looks.age ?? 'adult', district: p.district, title: p.title, line: p.line });
const stranger: Speaker = { key: 'neighbour.7', person: null, name: 'Šēp-Sîn', role: 'porter', sex: 'm', age: 'adult', district: 'karum' };
const FILE: TalkFile = tidyFile({
  byPerson: { 'person.ilum_nasir': { greet: { warm: ['W!'], neutral: ['WN!'], cold: [], hostile: [] }, topics: [{ id: 'clay', ask: 'Where is your clay from?', say: ['From the bank.'], mark: 'invented' }] } },
  byRole: { porter: [{ greet: { warm: [], neutral: ['Writer’s porter.'], cold: ['Off.'], hostile: [] }, topics: [{ id: 'back', ask: 'How is your back?', say: ['Bent.'], mark: 'invented' }], work: ['Sacks.'], thief: ['Thief!'], bye: ['Go.'] }] },
  byDistrict: { karum: [{ topics: [{ id: 'quay', ask: 'What is new at the quay?', say: ['Mud.'], mark: 'invented' }] }] },
})!;

describe('version 1’s talk', () => {
  it('is what the converter makes today', () => { expect(readFileSync(TALK_OUT, 'utf8')).toBe(talkJson()); });
  it('gives nothing away that version 1 keeps hidden', () => {
    const hidden = hiddenGrams(), leaks: string[] = [];
    // Phrases that version 1 itself says aloud elsewhere, read one by one (tests/content.test.ts has the like).
    const lines = [...Object.values(buildTalk()).flatMap((p) => p.knows ?? []), ...Object.values(PRINCIPALS).flatMap((t) => t.flatMap((q) => q.say))];
    for (const l of lines) for (const g of grams(l)) if (hidden.has(g)) leaks.push(g);
    expect(leaks).toEqual([]);
  });
  it('speaks dates as people do', () => {
    expect(spokenDates('on days 1 and 15 of month III')).toBe('on the first and the fifteenth of the third month');
    expect(spokenDates('lowest in months IV–V')).toBe('lowest in the fourth and fifth months');
  });
});

describe('whose words he has', () => {
  it('everyone in the content has a greeting and at least three topics, with and without the writer', () => {
    for (const f of [null, FILE, tidyFile(TALK)]) for (const p of people) {
      const v = voiceFor(speaker(p), 1, f);
      expect(v.greet.neutral.length, p.id).toBeGreaterThan(0);
      expect(v.topics.length, p.id).toBeGreaterThanOrEqual(3);
      expect(v.topics.every((t) => t.ask && t.say.length && t.say.every((s) => s.trim() && !s.includes('undefined')))).toBe(true);
      expect(new Set(v.topics.map((t) => t.id)).size, p.id).toBe(v.topics.length);
      expect(v.bye.length && v.work.length && v.thief.length).toBeTruthy();
    }
  });
  it('all but the absent have talk of their own', () => {
    expect(people.filter((p) => !OWN[p.id] && !PRINCIPALS[p.id]).map((p) => p.id)).toEqual([]);
  });
  it('his own come first, then the writer’s, then the common ones', () => {
    const p = speaker(people.find((q) => q.id === 'person.ilum_nasir')!);
    const v = voiceFor(p, 1, FILE);
    expect(v.source).toBe('own');
    expect(v.greet.neutral[0]).toContain('A jar?');
    expect(v.topics[0]!.say[0]).toContain('My daughter is of an age');
    const ids = v.topics.map((t) => t.id.replace(/^w\./, ''));
    expect(ids).toContain('clay');
    expect(ids.findIndex((i) => i.startsWith('know'))).toBeLessThan(ids.indexOf('clay'));
  });
  it('a stranger gets the writer’s set for his work, or the built-in one', () => {
    const v = voiceFor(stranger, 1, FILE);
    expect(v.source).toBe('writer');
    expect(v.greet.neutral[0]).toBe('Writer’s porter.');
    expect(v.greet.warm.length).toBeGreaterThan(0);
    expect(v.topics.map((t) => t.id)).toEqual(expect.arrayContaining(['who', 'trade', 'w.back', 'w.quay']));
    expect(voiceFor(stranger, 1, null).source).toBe('generic');
    // Said in captions, one answer.
    expect(voiceFor(stranger, 1, tidyFile({ byRole: { porter: [{ topics: [{ id: 'z', ask: 'Z?', say: ['One.', 'Two.'] }] }] } })).topics.find((t) => t.id === 'w.z')!.say).toEqual(['One. // Two.']);
  });
  it('his life moves on with the days', () => {
    const p = speaker(people.find((q) => q.id === 'person.ilum_nasir')!);
    expect(voiceFor(p, 130, null).greet.neutral[0]).toContain('Wet reeds');
  });
  it('a crooked file from the writer does no harm', () => {
    expect(tidyFile(undefined)).toBeNull();
    const f = tidyFile({ byRole: { porter: [{ topics: [{ id: 'x' }, { id: 'y', ask: 'Y?', say: 'Yes.' }] }, null] } } as any);
    expect(voiceFor(stranger, 1, f).topics.find((t) => t.id === 'w.y')!.say).toEqual(['Yes.']);
    expect(voiceFor(stranger, 1, f).topics.some((t) => t.id === 'w.x')).toBe(false);
  });
  it('finds the stranger by his stall, his trade, his age', () => {
    const f = tidyFile(TALK)!, has = (s: Partial<Speaker>) => { const v = voiceFor({ ...stranger, ...s }, 1, f); return Object.entries(f.byRole!).filter(([, l]) => l.some((q) => q.topics?.length && q.topics.every((t) => v.topics.some((x) => x.ask === t.ask)))).map(([k]) => k); };
    expect(has({ title: 'a potter', role: 'vendor' })).toContain('potter'); expect(has({ role: 'townsperson', age: 'old' })).toContain('elder');
    expect(has({ role: 'soldier' })).toContain('soldier'); expect(has({ age: 'child' })).toContain('child');
  });
  it('does not speak of his mother’s death before he knows of it', () => {
    const p = speaker(people.find((q) => q.id === 'person.amat_ninsun')!), asks = (over: boolean) => voiceFor(p, 1, tidyFile(TALK), [], () => over).topics.filter((t) => t.after);
    expect(asks(true).length).toBeGreaterThan(0); expect(asks(false)).toEqual([]);
  });
  it('has a set for every walk of life', () => {
    expect(WALKS.length).toBeGreaterThanOrEqual(15);
    expect(genericSet({ ...stranger, title: 'the potter' }).topics[1]!.say[0]).toContain('Clay');
    expect(calledBy('the potter')).toBe('a potter'); expect(calledBy('the onion-seller')).toBe('an onion-seller'); expect(calledBy('who reads dreams')).toBeNull();
  });
});

describe('how he is met', () => {
  const base: OpeningContext = { heat: 0, regard: 0, watch: false, wronged: false, spoken: false, night: false, trespass: null, beast: null, goods: null, roll: 0 };
  const at = (o: Partial<OpeningContext>) => opening({ ...base, ...o });
  it('by what he thinks of him', () => {
    expect(at({})).toMatchObject({ kind: 'talk', mood: 'neutral' });
    expect(at({ regard: 40 })).toMatchObject({ kind: 'talk', mood: 'warm' });
    expect(at({ regard: -30 })).toMatchObject({ kind: 'talk', mood: 'cold' });
    expect(at({ regard: -60 })).toMatchObject({ kind: 'refuse', mood: 'hostile' });
  });
  it('nobody knows a hunted man, and an enemy calls the watch', () => {
    expect(at({ heat: 2 })).toMatchObject({ kind: 'refuse', call: false });
    expect(at({ heat: 3, regard: -40 })).toMatchObject({ kind: 'refuse', call: true });
    expect(at({ heat: 2, regard: 50 }).line).toMatch(/roofs/);
    expect(at({ heat: 1, watch: true })).toMatchObject({ kind: 'talk', mood: 'cold' });
  });
  it('a thief, a trespasser and a rider of other men’s donkeys hear about it', () => {
    expect(at({ wronged: true })).toMatchObject({ kind: 'talk', mood: 'cold', from: 'thief' });
    expect(at({ trespass: 'house' })).toMatchObject({ kind: 'trespass' });
    expect(at({ trespass: 'roof' }).line).toMatch(/roof|DOWN/);
    expect(at({ beast: 'his' })).toMatchObject({ kind: 'refuse', call: true });
    expect(at({ beast: 'Etellija' }).line).toContain('Etellija');
    expect(at({ goods: 'Baya' }).line).toContain('Baya');
  });
  it('remembers today, and is wary at night', () => {
    expect(at({ spoken: true }).line).toMatch(/again|Back|forgot/i);
    expect(at({ night: true }).line).toMatch(/light|hour|roofs/);
  });
});

describe('a conversation', () => {
  const conv = (o: Partial<ConstructorParameters<typeof Conversation>[0]> = {}) => new Conversation({ topics: voiceFor(stranger, 1, null).topics, mood: 'neutral', kind: 'talk', places: ['home', 'market', 'quay', 'tavern', 'temple', 'gate'].map((id) => ({ id, text: id })), told: {}, ...o });
  it('offers two to four things to say, the way always among them', () => {
    const c = conv();
    expect(c.options().map((o) => o.id)).toEqual(['who', 'news', 'work', 'where']);
    for (let i = 0; i < 12; i++) { const o = c.options(); expect(o.length).toBeGreaterThanOrEqual(2); expect(o.length).toBeLessThanOrEqual(4); c.choose(0); }
  });
  it('does not offer what was asked while there is something new, then comes round again', () => {
    const c = conv(), seen: string[] = [];
    for (let i = 0; i < 6; i++) seen.push(c.choose(0)!);
    expect(new Set(seen).size).toBe(6);
    expect(seen).toEqual(expect.arrayContaining(['who', 'news', 'work', 'trade', 'load', 'quay']));
    expect(c.options().length).toBe(4);
  });
  it('asks which place', () => {
    const c = conv(), w = c.options().findIndex((o) => o.id === 'where');
    expect(c.choose(w)).toBeNull();
    expect(c.options()).toHaveLength(4);
    expect(c.choose(3)).toBeNull(); // elsewhere
    expect(c.options().map((o) => o.id)).toEqual(['where:tavern', 'where:temple', 'where:gate', 'back']);
    expect(c.choose(1)).toBe('where:temple');
    expect(c.options().some((o) => o.id === 'where')).toBe(true);
  });
  it('puts his own work first, to be taken or left', () => {
    const c = conv({ job: { id: 'job.x', title: 'Oil for the ovens' } });
    expect(c.options()[0]!.id).toBe('job'); expect(c.options().some((o) => o.id === 'work')).toBe(false);
    expect(c.choose(0)).toBe('job');
    expect(c.options().map((o) => o.id)).toEqual(['job:yes', 'job:no']);
    expect(c.choose(1)).toBe('job:no');
    expect(c.options()[0]!.id).not.toBe('job:yes');
  });
  it('a trespasser and an unwelcome man have less to say', () => {
    expect(conv({ kind: 'trespass' }).options().map((o) => o.id)).toEqual(['lost']);
    expect(conv({ mood: 'cold' }).options().map((o) => o.id)).toEqual(['who', 'sorry', 'where']);
  });
  it('ends when he walks off, runs, or falls silent; and at once when something breaks in', () => {
    const near = { dist: 2, sprinting: false, broken: null };
    const c = conv(); expect(c.tick(1, near)).toBeNull(); expect(c.tick(0.02, { ...near, dist: 4.1 })).toBe('walked'); expect(c.ended).toBe('walked'); expect(c.options()).toEqual([]); expect(c.choose(0)).toBeNull();
    expect(conv().tick(0.02, { ...near, sprinting: true })).toBe('ran');
    expect(conv().tick(0.02, { ...near, broken: 'grabbed' })).toBe('broken');
    const d = conv(); let out = null; for (let i = 0; i < 100 && !out; i++) out = d.tick(1, near); expect(out).toBe('idle');
    const e = conv(); e.end('esc'); expect(e.tick(1, near)).toBeNull(); expect(e.ended).toBe('esc');
  });
  it('the next line of a topic is a new one', () => {
    const c = conv({ told: { who: 1 } }), who = voiceFor(stranger, 1, null).topics[0]!;
    expect(c.line(who)).toBe(who.say[1]); expect(c.line(who)).toBe(who.say[0]);
  });
});

describe('the way there and the news', () => {
  it('in the words of the street', () => {
    expect(bearing({ x: 0, z: 0 }, { x: 10, z: -10 })).toBe('north-east'); expect(bearing({ x: 0, z: 0 }, { x: -5, z: 0 })).toBe('west');
    expect(paces(75)).toBe('a hundred paces'); expect(paces(310)).toMatch(/four hundred paces/); expect(paces(12)).toMatch(/step/);
    expect(wayWords('The Reed Boat', { x: 0, z: 0 }, { x: 0, z: 150 }, 0)).toMatch(/south.*two hundred paces/i);
  });
  it('what goes on in the street comes first, and nothing twice', () => {
    const n = { own: ['Mine.'], street: [{ key: 'h1', text: 'A quarrel.', at: { x: 1, y: 0, z: 1 } }], common: ['Barley is dear.'] }, heard = new Set<string>();
    expect(pickNews(n, heard)!.text).toBe('A quarrel.'); expect(pickNews(n, heard)!.text).toBe('Mine.'); expect(pickNews(n, heard)!.text).toBe('Barley is dear.');
    expect(pickNews(n, heard)).toBeNull();
  });
});
