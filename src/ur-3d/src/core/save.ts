import type { EventBus, SaveApi } from './api';

const KEY = 'streets-of-ur:save:v1';

/** One save slot in localStorage. Each system registers the part of the state it owns. */
export function createSave(events: EventBus): SaveApi {
  const parts = new Map<string, { save: () => unknown; load: (d: any) => void }>();
  return {
    register(key, save, load) { parts.set(key, { save, load }); },
    saveNow() {
      const out: Record<string, unknown> = {};
      for (const [k, p] of parts) {
        try { out[k] = p.save(); } catch (e) { console.error(`[save] ${k}`, e); }
      }
      try { localStorage.setItem(KEY, JSON.stringify(out)); events.emit('game-saved', {}); }
      catch (e) { console.error('[save] could not write', e); }
    },
    hasSave() { try { return !!localStorage.getItem(KEY); } catch { return false; } },
    loadNow() {
      let data: Record<string, unknown>;
      try {
        const raw = localStorage.getItem(KEY);
        if (!raw) return false;
        data = JSON.parse(raw);
      } catch { return false; }
      for (const [k, p] of parts) {
        if (k in data) { try { p.load(data[k]); } catch (e) { console.error(`[load] ${k}`, e); } }
      }
      events.emit('game-loaded', {});
      return true;
    },
    clear() { try { localStorage.removeItem(KEY); } catch { /* ignore */ } },
  };
}
