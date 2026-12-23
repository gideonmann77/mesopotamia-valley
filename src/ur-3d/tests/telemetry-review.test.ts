import { describe, expect, it } from 'vitest';
// @ts-ignore: a plain JavaScript tool
import { format, mapSvg, parse, review } from '../tools/review-play.mjs';

/** A made-up session: a theft, a chase, a job done and one let go, a stumble, a corner to be stuck in, a rest. */
function session() {
  let n = 0; const out: object[] = [], at = (t: number, k: string, d: object = {}) => out.push({ n: n++, t, k, ...d });
  const e = (t: number, name: string, d: object = {}) => at(t, 'e', { e: name, p: [0, 0, 0], d });
  at(0.1, 'start', { v: 1, sid: 'fixture-1', at: '2026-12-23T20:00:00Z', ua: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0 Safari/537.36', screen: [1440, 900], win: [1440, 789], dpr: 2, build: 'abc' });
  at(4, 'boot', { gpu: 'Test GPU', quality: 'high', seed: 1740, names: { karum: 'The kārum', river: 'The river' }, map: { extent: 1500, districts: [['karum', [0, 0, 200, 0, 200, 200]]], water: [], wall: [0, 0, 9, 9], landmarks: [['The <great> quay', 50, 50]] } });
  at(6, 'ready'); at(6.2, 'first-frame');
  for (let i = 0; i < 120; i++) {
    const t = 7 + i, still = i >= 60 && i < 90;
    at(t, 's', { h: 7, d: 1, p: [still ? 60 : i, 0, 0], yaw: 0, m: i < 100 ? 'foot' : 'swimming', v: 1, heat: i > 20 && i < 31 ? 2 : 0, hp: i < 40 ? 100 : 70, st: 1, dt: 1, fps: i === 50 ? 8 : 60, ms: i === 50 ? 450 : 17, slow: 0, steps: 60, calls: 300, tris: 5e5, sim: 1, dist: i < 100 ? 'karum' : 'river', see: 'Quay', ppl: 9, pause: i === 119 ? 1 : undefined });
    if (i === 10) e(t, 'job-started', { job: 'a', title: 'The copper' });
    if (i === 20) { e(t, 'crime', { kind: 'theft', what: 'a jar' }); e(t, 'crime', { kind: 'assault', by: 'a porter' }); e(t, 'crime-witnessed', { kind: 'theft', witness: 'a porter' }); e(t, 'heat-changed', { level: 2, previous: 0 }); }
    if (i === 55) { e(t, 'job-completed', { job: 'a', title: 'The copper' }); e(t, 'job-started', { job: 'b', title: 'The race' }); }
    if (i === 58) e(t, 'job-failed', { job: 'b', title: 'The race', reason: 'You let it go.' });
    if (i === 95 || i === 97) at(t, 'stuck', { p: [95, 0, 1], yaw: 90, m: 'foot', dist: 'karum' });
  }
  at(60, 'tier', { from: 'high', to: 'medium', by: 'governor' });
  at(61, 'err', { m: 'TypeError: x', from: 'error', c: 1 }); at(62, 'err', { m: 'TypeError: x', from: 'error', c: 10 });
  at(120, 'in', { keys: { forward: 5 }, mouse: 900, prompts: { 'Take jar': [3, 4, 1, 0], 'Talk to Ea-nāṣir': [6, 12, 0, 0] }, miss: 2 });
  at(126.5, 'panel', { open: 'journal', was: '', for: 100 }); at(127, 'end', { why: 'left the page' });
  return out.map((r) => JSON.stringify(r)).join('\n') + '\n';
}

describe('review-play', () => {
  const text = session(), { records, bad } = parse(text + '{"broken\n' + text.split('\n')[3] + '\n'), r = review(records);
  it('reads what is whole, once', () => { expect(bad).toBe(1); expect(records).toHaveLength(text.trim().split('\n').length); });
  it('tells how it ran', () => {
    expect(r.fps).toMatchObject({ median: 60, min: 8, hitches: 1 }); expect(r.played).toBe(119); expect(r.fps.speed).toBeCloseTo(1); expect(r.firstFrame).toBe(6.2);
    expect(r.worst[0]).toMatchObject({ ms: 450, place: 'The kārum', facing: 'north', see: 'Quay' }); expect(r.tiers).toHaveLength(1); expect(r.errors).toMatchObject([{ message: 'TypeError: x', count: 10 }]);
  });
  it('tells what he did', () => {
    expect(r.went.districts.map((d: any) => [d.name, d.seconds])).toEqual([['The kārum', 100], ['The river', 19]]);
    expect(r.law).toMatchObject({ crimes: { theft: 1 }, witnessed: 1, maxHeat: 2, hotSeconds: 10 });
    expect(r.jobs.map((j: any) => [j.title, j.state, j.seconds])).toEqual([['The copper', 'done', 45], ['The race', 'abandoned', 3]]);
    expect(r.prompts.ignored).toMatchObject([{ text: 'Talk to Ea-nāṣir', shown: 6 }]); expect(r.prompts.pressedOnNothing).toBe(2);
    expect(r.stuck).toMatchObject([{ times: 2, place: 'The kārum' }]); expect(r.hurt).toMatchObject([{ what: 'lost 30 health in a second (foot)' }]);
    expect(r.idle).toMatchObject([{ t: 67, seconds: 29 }]);
  });
  it('tells how it ended', () => {
    expect(r.end).toMatchObject({ how: 'the page was closed or reloaded', place: 'The river', paused: 'journal' });
    expect(review(records.slice(0, -1)).end.how).toMatch('just stops'); expect(review(records.slice(0, -1), { age: 3 }).end.how).toBe('still running');
  });
  it('prints it, and draws it', () => {
    const t = format(r); for (const s of ['Chrome 140 on Mac OS X', 'Test GPU', 'CRIME theft: a jar', 'JOB DONE: The copper', 'THE LAST MINUTE', 'high to medium (governor)']) expect(t).toContain(s);
    expect(t).not.toMatch(/undefined|NaN|\[object/); expect(mapSvg(records)).toContain('The &#60;great&#62; quay');
  });
  it('a session that never got going is still a report', () => {
    const t = format(review(parse('{"n":0,"t":0.1,"k":"start","ua":""}\n{"n":1,"t":2,"k":"err","m":"no WebGL","c":1}\n').records)); expect(t).toContain('no WebGL'); expect(t).toContain('never got into play'); expect(t).not.toMatch(/undefined|NaN/);
  });
});
