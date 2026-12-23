import { describe, expect, it } from 'vitest';
import { classify, judge, startTier } from '../src/render/tier';
import { DPR_CAP, pixelRatio, QUALITY, readSettings } from '../src/core/settings';

const ANGLE = (s: string) => `ANGLE (${s})`;
describe('what the graphics card says of itself', () => {
  it.each([
    [ANGLE('Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver'), 'software'],
    [ANGLE('Microsoft, Microsoft Basic Render Driver Direct3D11 vs_5_0 ps_5_0, D3D11'), 'software'],
    [ANGLE('Intel, Intel(R) HD Graphics 4000 Direct3D11 vs_5_0 ps_5_0, D3D11'), 'weak'],
    [ANGLE('Intel, Intel(R) UHD Graphics 620 (0x00003EA0) Direct3D11 vs_5_0 ps_5_0, D3D11'), 'integrated'],
    [ANGLE('Intel, Intel(R) Iris(R) Xe Graphics (0x00009A49) Direct3D11 vs_5_0 ps_5_0, D3D11'), 'integrated'],
    [ANGLE('Intel, Intel(R) Arc(TM) A770 Graphics Direct3D11'), 'discrete'],
    [ANGLE('Apple, ANGLE Metal Renderer: Apple M2, Unspecified Version'), 'integrated'],
    [ANGLE('AMD, AMD Radeon(TM) Graphics (0x00001638) Direct3D11 vs_5_0 ps_5_0, D3D11'), 'integrated'],
    [ANGLE('AMD, AMD Radeon RX 6700 XT Direct3D11 vs_5_0 ps_5_0, D3D11'), 'discrete'],
    [ANGLE('NVIDIA, NVIDIA GeForce RTX 3060 Laptop GPU Direct3D11 vs_5_0 ps_5_0, D3D11'), 'discrete'],
    ['Mozilla', 'unknown'], ['', 'unknown'],
  ])('%s → %s', (gpu, kind) => { expect(classify(gpu)).toBe(kind); });
});

describe('the tier play starts on', () => {
  const m = (gpu: string, dpr = 1) => ({ gpu, dpr });
  it('is never high before anything was measured', () => {
    for (const g of ['NVIDIA GeForce RTX 4090', 'Apple M3 Max', 'Intel(R) UHD Graphics', 'Mozilla', 'SwiftShader']) expect(startTier(m(g), null).tier).not.toBe('high');
  });
  it('is low for software and very old cards, medium for the rest', () => {
    expect(startTier(m('SwiftShader'), null).tier).toBe('low'); expect(startTier(m('Intel(R) HD Graphics 3000'), null).tier).toBe('low'); expect(startTier(m('Apple M1'), null).tier).toBe('medium');
  });
  it('starts at three quarters of the resolution on a dense screen', () => { expect(startTier(m('Apple M1', 2), null).scale).toBe(0.75); expect(startTier(m('Apple M1', 1), null).scale).toBe(1); });
  it('takes what was found here before, if it is the same card', () => {
    const saved = { gpu: 'NVIDIA GeForce RTX 3060', tier: 'high' as const, scale: 0.9 };
    expect(startTier(m('NVIDIA GeForce RTX 3060'), saved)).toMatchObject({ tier: 'high', scale: 0.9, known: true });
    expect(startTier(m('Apple M1'), saved)).toMatchObject({ tier: 'medium', known: false });
  });
});

describe('judging by real frames', () => {
  it('goes to high only when medium costs next to nothing, and never on an integrated card', () => {
    expect(judge(2, 'medium', 1, 'discrete').tier).toBe('high'); expect(judge(9, 'medium', 1, 'discrete').tier).toBe('medium'); expect(judge(2, 'medium', 1, 'integrated').tier).toBe('medium');
  });
  it('fits the resolution to the frame, and goes to low when no resolution would', () => {
    expect(judge(8, 'medium', 0.75, 'integrated').scale).toBeGreaterThan(0.75); expect(judge(20, 'medium', 1, 'integrated')).toMatchObject({ tier: 'medium' }); expect(judge(20, 'medium', 1, 'integrated').scale).toBeLessThan(0.85);
    expect(judge(60, 'medium', 1, 'discrete').tier).toBe('low'); expect(judge(500, 'low', 1, 'software')).toMatchObject({ tier: 'low', scale: 0.6 });
  });
});

describe('settings', () => {
  it('caps the density of the screen by tier', () => {
    const s = readSettings(null, ''); for (const q of ['low', 'medium', 'high'] as const) expect(pixelRatio({ ...s, quality: q, resolution: 1 }, 3)).toBe(DPR_CAP[q]);
    expect(pixelRatio({ ...s, quality: 'medium', resolution: 1 }, 1, 0.6)).toBeCloseTo(0.6);
  });
  it('leaves the tier to the machine until he chooses, and then leaves it to him', () => {
    expect(readSettings(null, '').auto).toBe(true);
    // Saved by an older build, or with only the mouse speed changed: nobody chose a tier.
    expect(readSettings('{"quality":"medium","resolution":0.85,"shadows":true,"post":true,"crowd":80,"sensitivity":2}', '')).toMatchObject({ auto: true, sensitivity: 2, post: false });
    expect(readSettings(JSON.stringify({ ...readSettings(null, ''), quality: 'high', ...QUALITY.high }), '')).toMatchObject({ auto: false, quality: 'high' });
    // A detail he set by hand is a choice too.
    expect(readSettings(JSON.stringify({ ...readSettings(null, ''), shadows: false }), '')).toMatchObject({ auto: false, shadows: false });
    expect(readSettings(null, '?quality=low')).toMatchObject({ auto: false, quality: 'low' });
  });
});
