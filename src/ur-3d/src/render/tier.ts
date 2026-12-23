import type { Settings } from '../core/api';
import { LEAST } from './governor';

/**
 * Which tier to play on, on a machine nobody has seen before. First by what the graphics card says of
 * itself, cautiously; then by real frames (`judge`), once; and what was found is kept for the next time.
 */
export type Tier = Settings['quality'];
export type Kind = 'software' | 'weak' | 'integrated' | 'discrete' | 'unknown';

export function classify(gpu: string): Kind {
  const g = gpu.replace(/\((r|tm)\)/gi, '');
  if (/swiftshader|llvmpipe|softpipe|software|basic render/i.test(g)) return 'software';
  if (/\bArc\b/.test(g)) return 'discrete';
  if (/Intel/i.test(g)) return /HD Graphics( [2-5]\d{3}| Family)?\b(?! [56]\d\d)|GMA/i.test(g) && !/UHD/i.test(g) ? 'weak' : 'integrated';
  if (/Mali|Adreno|PowerVR|Tegra/i.test(g)) return 'weak';
  if (/Apple/i.test(g)) return 'integrated';
  if (/GeForce|Quadro|NVIDIA|RTX|GTX/i.test(g)) return 'discrete';
  if (/Radeon|AMD/i.test(g)) return /\bRX\b|Radeon Pro|\bR9\b|FirePro|\bVII\b/i.test(g) ? 'discrete' : 'integrated';
  return 'unknown';
}

export interface Found { gpu: string; tier: Tier; scale: number }
export interface Start { tier: Tier; scale: number; kind: Kind; /** Measured on this card before: no need to do it again. */ known: boolean }

export function startTier(m: { gpu: string; dpr: number }, saved: Found | null): Start {
  const kind = classify(m.gpu);
  if (saved && saved.gpu === m.gpu && /^(low|medium|high)$/.test(saved.tier)) return { tier: saved.tier, scale: Math.min(1, Math.max(LEAST, saved.scale || 1)), kind, known: true };
  if (kind === 'software') return { tier: 'low', scale: LEAST, kind, known: false };
  return { tier: kind === 'weak' ? 'low' : 'medium', scale: m.dpr > 1.25 ? 0.75 : 1, kind, known: false };
}

/** Milliseconds of a 60 Hz frame that drawing may take; the rest is the simulation's and the browser's. */
const ROOM = 11;
/** About a third of a frame does not depend on how many pixels there are. */
const at = (ms: number, from: number, to: number) => ms * (0.35 + 0.65 * (to / from) ** 2);

/** `ms`: what one whole frame took to draw, finished, at this tier and scale. */
export function judge(ms: number, tier: Tier, scale: number, kind: Kind): { tier: Tier; scale: number } {
  if (tier === 'medium') {
    if (kind !== 'integrated' && kind !== 'weak' && kind !== 'software' && at(ms, scale, 1) <= 3.5) return { tier: 'high', scale: 1 };
    // Even at the least resolution under some forty frames a second: shadows and crowds must go.
    if (at(ms, scale, LEAST) > 20) return { tier: 'low', scale: 0.85 };
  }
  let best = LEAST;
  for (let s = 1; s > LEAST; s -= 0.05) if (at(ms, scale, s) <= ROOM) { best = s; break; }
  return { tier, scale: Math.round(best * 20) / 20 };
}

const KEY = 'streets-of-ur:machine';
export function recall(): Found | null { try { return JSON.parse(localStorage.getItem(KEY) ?? 'null'); } catch { return null; } }
export function remember(f: Found) { try { localStorage.setItem(KEY, JSON.stringify(f)); } catch { /* private window */ } }

export function gpuName(gl: WebGLRenderingContext | WebGL2RenderingContext): string {
  try { const x = gl.getExtension('WEBGL_debug_renderer_info'); return String(gl.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? ''); } catch { return ''; }
}
