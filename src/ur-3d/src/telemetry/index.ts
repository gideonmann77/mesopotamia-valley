import type { System } from '../core/api';
import { Recorder, type Wires } from './recorder';
import { TelemetrySystem } from './system';

export const order = 130;

/** On in play; off with `?log=0`; off for tools (`?tool=1`) unless they ask with `?log=1`. */
export function wanted(search: string): boolean {
  const q = new URLSearchParams(search), log = q.get('log');
  return log !== '0' && (!q.has('tool') || log === '1');
}

/** Sorts by time, and fits the server's rule for file names. `crypto.randomUUID` is missing on plain http. */
export function sessionId(at: Date, random: Uint8Array): string {
  const p = at.toISOString();
  return `${p.slice(0, 10).replace(/-/g, '')}-${p.slice(11, 19).replace(/:/g, '')}-${[...random].map((b) => b.toString(16).padStart(2, '0')).join('')}`;
}

const wires: Wires = {
  now: () => performance.now(), epoch: () => Date.now(),
  // `fetch`, because a beacon does not say whether anybody was there. The beacon is for the closing page.
  post: async (url, body) => (await fetch(url, { method: 'POST', body, headers: { 'content-type': 'text/plain' }, keepalive: true })).ok,
  beacon: (url, body) => {
    try { if (navigator.sendBeacon?.(url, new Blob([body], { type: 'text/plain' }))) return true; } catch { /* next */ }
    try { void fetch(url, { method: 'POST', body, headers: { 'content-type': 'text/plain' }, keepalive: true }).catch(() => {}); return body.length < 60_000; } catch { return false; }
  },
  store: {
    get: (k) => localStorage.getItem(k), set: (k, v) => localStorage.setItem(k, v), remove: (k) => localStorage.removeItem(k),
    keys: () => Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i)!),
  },
};

export function createSystems(): System[] {
  if (typeof window === 'undefined' || !wanted(location.search)) return [];
  const now = new Date(), rec = new Recorder(sessionId(now, crypto.getRandomValues(new Uint8Array(3))), wires), system = new TelemetrySystem(rec);
  rec.add('start', {
    v: 1, sid: rec.id, at: now.toISOString(), ua: navigator.userAgent, screen: [screen.width, screen.height], win: [innerWidth, innerHeight], dpr: devicePixelRatio,
    cores: navigator.hardwareConcurrency, query: location.search.slice(0, 200),
    // Set by `npm run play:build`; any other build is known by the date of its page.
    build: import.meta.env.VITE_BUILD_ID ?? `${import.meta.env.MODE} ${document.lastModified}`,
  }, true);
  system.listen();
  (window as unknown as { __urLog: unknown }).__urLog = {
    id: rec.id, download: () => system.download(), text: () => rec.text(),
    /** The last 20 minutes kept in this browser when no server listened, earlier sessions included. */
    saved: () => rec.savedText(), downloadSaved: () => system.download(true),
  };
  return [system];
}
