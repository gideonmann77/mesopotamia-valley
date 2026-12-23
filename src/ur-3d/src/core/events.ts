import type { EventBus, GameEvents } from './api';

/** A small typed event bus. Handlers run synchronously in subscription order. */
export function createEventBus(): EventBus {
  const map = new Map<string, Set<(e: any) => void>>();
  return {
    on(type, fn) {
      let set = map.get(type);
      if (!set) map.set(type, (set = new Set()));
      set.add(fn as (e: any) => void);
      return () => { set!.delete(fn as (e: any) => void); };
    },
    emit<K extends keyof GameEvents>(type: K, e: GameEvents[K]) {
      const set = map.get(type);
      if (!set) return;
      for (const fn of [...set]) {
        try { fn(e); } catch (err) { console.error(`[events] handler for "${type}" threw`, err); }
      }
    },
  };
}
