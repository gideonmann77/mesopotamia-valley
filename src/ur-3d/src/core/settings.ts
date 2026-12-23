import type { Settings } from './api';

const KEY = 'streets-of-ur:settings';

type Tier = Settings['quality'];
/** What each tier stands for. Applied by the pause menu, so it says `auto: false`: he chose. */
export const QUALITY: Record<Tier, Partial<Settings>> = {
  low: { resolution: 0.75, shadows: false, post: false, crowd: 40, auto: false },
  medium: { resolution: 0.9, shadows: true, post: false, crowd: 80, auto: false },
  high: { resolution: 1, shadows: true, post: true, crowd: 140, auto: false },
};
/** A dense screen is drawn at no more than this many pixels to a CSS pixel. */
export const DPR_CAP: Record<Tier, number> = { low: 1, medium: 1.5, high: 2 };
/** For renderer.setPixelRatio. `scale` is the governor's (src/render/governor.ts). */
export function pixelRatio(s: Pick<Settings, 'quality' | 'resolution'>, dpr: number, scale = 1): number {
  return Math.min(dpr || 1, DPR_CAP[s.quality]) * s.resolution * scale;
}

export function defaultSettings(): Settings {
  return {
    quality: 'medium', resolution: 0.9, shadows: true, post: false, crowd: 80,
    fov: 78, sensitivity: 1, invertY: false, volume: 0.8, headBob: true, auto: true,
  };
}

/** Settings from what was stored and the page's address (`?quality=low`, for tools and for the loading screen's link). */
export function readSettings(stored: string | null, search: string): Settings {
  const s = defaultSettings();
  try {
    if (stored) {
      const d = JSON.parse(stored) as Partial<Settings>, table = QUALITY[d.quality ?? 'medium'];
      // The menu stores everything whatever was changed. `auto` still true, and the tier's own values untouched:
      // nobody chose them. Without `auto` it was stored by a build that did not measure the machine.
      const own = d.auto === undefined ? false : d.auto === false || (['resolution', 'shadows', 'post', 'crowd'] as const).some((k) => d[k] !== undefined && d[k] !== table?.[k]);
      Object.assign(s, d, { auto: !own });
      if (!own) Object.assign(s, QUALITY[s.quality] ?? QUALITY.medium, { auto: true });
    }
  } catch { /* ignore */ }
  try {
    const q = new URLSearchParams(search).get('quality');
    if (q === 'low' || q === 'medium' || q === 'high') Object.assign(s, { quality: q }, QUALITY[q]);
  } catch { /* ignore */ }
  return s;
}

export function loadSettings(): Settings {
  let stored: string | null = null;
  try { stored = globalThis.localStorage?.getItem(KEY) ?? null; } catch { /* ignore */ }
  return readSettings(stored, globalThis.location?.search ?? '');
}

export function storeSettings(s: Settings) {
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
