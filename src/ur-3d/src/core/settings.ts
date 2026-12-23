import type { Settings } from './api';

const KEY = 'streets-of-ur:settings';

export const QUALITY: Record<Settings['quality'], Partial<Settings>> = {
  low: { resolution: 0.6, shadows: false, post: false, crowd: 40 },
  medium: { resolution: 0.85, shadows: true, post: true, crowd: 80 },
  high: { resolution: 1, shadows: true, post: true, crowd: 140 },
};

export function defaultSettings(): Settings {
  return {
    quality: 'medium', resolution: 0.85, shadows: true, post: true, crowd: 80,
    fov: 78, sensitivity: 1, invertY: false, volume: 0.8, headBob: true,
  };
}

export function loadSettings(): Settings {
  const s = defaultSettings();
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (raw) Object.assign(s, JSON.parse(raw));
  } catch { /* ignore */ }
  // URL overrides for tools: ?quality=low
  try {
    const q = new URLSearchParams(globalThis.location?.search ?? '').get('quality');
    if (q === 'low' || q === 'medium' || q === 'high') Object.assign(s, { quality: q }, QUALITY[q]);
  } catch { /* ignore */ }
  return s;
}

export function storeSettings(s: Settings) {
  try { globalThis.localStorage?.setItem(KEY, JSON.stringify(s)); } catch { /* ignore */ }
}
