import { describe, expect, it } from 'vitest';
import { NAMES, RECIPES, SURFACES, render, renderSpeech } from '../src/audio/recipes';
import { peak, rms, spectrum, toDb } from '../src/audio/dsp';

const m = (name: string, take = 0) => {
  const { data, sr } = render(name, take)!;
  return { data, sr, dur: data.length / sr, peak: toDb(peak(data)), rms: toDb(rms(data)), ...spectrum(data, sr) };
};

describe('vocabulary', () => {
  it('has every promised name', () => {
    const promised = ['pot_break', 'jar_smash', 'thud', 'punch', 'whoosh', 'grab', 'drop', 'coins', 'splash', 'splash_big', 'door', 'wood_creak', 'ladder', 'cloth',
      'whistle', 'donkey_bray', 'sheep', 'goat', 'dog_bark', 'goose', 'wings', 'drum', 'horn', 'ui_tick', 'ui_open', 'ui_close', 'discover', 'job_start', 'job_done',
      'job_fail', 'heat_up', 'arrest', 'land', 'roll', 'slide', 'climb', 'swim_stroke', 'eat', 'drink', 'oar', 'pole', ...SURFACES.map((s) => 'footstep_' + s)];
    expect(promised.filter((n) => !RECIPES[n])).toEqual([]);
  });
  it('answers unknown names, and names of Object members, with null', () => {
    expect(render('no_such')).toBeNull();
    expect(render('constructor')).toBeNull();
  });
});

describe.each(NAMES)('%s', (name) => {
  it('is audible, finite, unclipped, at its level and closed at the ends', () => {
    const q = RECIPES[name]!;
    for (let take = 0; take < Math.min(q.variants, 2); take++) {
      const s = m(name, take);
      expect(s.data.every(Number.isFinite)).toBe(true);
      expect(s.peak).toBeLessThan(-3);
      expect(q.loop ? s.rms : s.peak).toBeCloseTo(q.db, 0);
      expect(s.rms).toBeGreaterThan(-50);
      if (!q.loop) { expect(Math.abs(s.data[0]!)).toBeLessThan(0.01); expect(Math.abs(s.data.at(-1)!)).toBeLessThan(0.01); }
    }
  }, 20000);
});

describe('character', () => {
  it('a pot breaks short and bright, a thud is low, a jar is lower and longer than a pot', () => {
    const pot = m('pot_break'), thud = m('thud'), jar = m('jar_smash');
    expect(pot.dur).toBeLessThan(0.7); expect(pot.centroid).toBeGreaterThan(2500);
    expect(thud.band(30, 300)).toBeGreaterThan(0.8);
    expect(jar.dur).toBeGreaterThan(pot.dur); expect(jar.centroid).toBeLessThan(pot.centroid);
  });
  it('baked brick rings brighter than dust; mud is duller than either', () => {
    expect(m('footstep_bakedbrick').centroid).toBeGreaterThan(m('footstep_dust').centroid);
    expect(m('footstep_mud').centroid).toBeLessThan(m('footstep_dust').centroid);
  });
  it('speech has its energy where speech has it, and rises with sex, age and shouting', () => {
    const f = (sex: 'm' | 'f', age: 'adult' | 'child', shout = false) => { const { data, sr } = renderSpeech({ sex, age, shout, syl: 6, take: 0 }); return { ...spectrum(data, sr), dur: data.length / sr }; };
    const man = f('m', 'adult'), child = f('f', 'child');
    expect(man.band(300, 3000)).toBeGreaterThan(0.4);
    expect(child.band(300, 3000)).toBeGreaterThan(0.4);
    expect(man.band(80, 200)).toBeGreaterThan(child.band(80, 200));
    expect(f('m', 'adult', true).band(500, 3000)).toBeGreaterThan(man.band(500, 3000));
    expect(man.dur).toBeGreaterThan(0.6); expect(man.dur).toBeLessThan(2.2);
  });
  it('strings and pipe are in tune within 8 cents', () => {
    for (const [n, f] of [['lyre_low', 110], ['lyre_mid', 220], ['lyre_high', 440], ['pipe', 330]] as const) {
      const { data, sr } = render(n)!, from = Math.round(sr * 0.4), W = 12000, p = sr / f;
      const ac = (lag: number) => { let s = 0; for (let i = 0; i < W; i++) s += data[from + i]! * data[from + i + lag]!; return s; };
      // Look eight periods out, so one sample of lag is a small fraction of a cent-scale error.
      let best = 0, at = 0;
      for (let lag = Math.floor(p * 8 * 0.97); lag <= Math.ceil(p * 8 * 1.03); lag++) { const v = ac(lag); if (v > best) { best = v; at = lag; } }
      const a = ac(at - 1), b = ac(at), c = ac(at + 1), lag = at + (a - c) / (2 * (a - 2 * b + c));
      expect(Math.abs(1200 * Math.log2(((sr * 8) / lag) / f)), n).toBeLessThan(8);
    }
  });
  it('loops join without a click', () => {
    for (const n of NAMES.filter((x) => RECIPES[x]!.loop)) {
      const { data } = render(n)!; let step = 0;
      for (let i = 1; i < data.length; i++) step = Math.max(step, Math.abs(data[i]! - data[i - 1]!));
      expect(Math.abs(data[0]! - data.at(-1)!), n).toBeLessThanOrEqual(step);
    }
  }, 30000);
});
