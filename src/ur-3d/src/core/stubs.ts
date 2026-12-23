import * as THREE from 'three';
import type { Game } from './api';

/**
 * Null implementations so the game boots with any subset of modules in place. Each real
 * system overwrites its slot on Game in its constructor or init. A stub answers every
 * method with a no-op and every unknown property with undefined, except the overrides.
 */
function nullApi<T extends object>(_name: string, overrides: any = {}): T {
  const noop = () => undefined;
  return new Proxy(overrides as T, {
    get(target, prop: string | symbol) {
      if (prop in target) return (target as any)[prop];
      if (typeof prop === 'symbol' || prop === 'then') return undefined;
      return noop;
    },
    has() { return true; },
  });
}

export function installStubs(game: Game) {
  game.interact = nullApi<any>('interact', { current: null });
  game.props = nullApi<any>('props', { held: null, near: () => [], get: () => null });
  game.npcs = nullApi<any>('npcs', { all: [], near: () => [], pursuers: () => [], get: () => null, byPerson: () => null, canSee: () => false });
  game.animals = nullApi<any>('animals', { all: [], near: () => [], mount: () => false });
  game.boats = nullApi<any>('boats', { all: [], near: () => [], board: () => false, leave: () => null });
  game.heat = nullApi<any>('heat', { level: 0, cooling: 0, seen: false, record: [], bribe: () => false });
  game.wallet = nullApi<any>('wallet', {
    grains: 0, items: new Map(), pay: () => false, take: () => false, has: () => false,
    format: (g: number) => `${g} grains`,
  });
  game.jobs = nullApi<any>('jobs', { all: [], active: null, start: () => false });
  game.codex = nullApi<any>('codex', { found: [], total: 0, has: () => false, entry: () => null });
  game.ui = nullApi<any>('ui', { modal: false, fade: async (_s: number, during?: () => void | Promise<void>) => { await during?.(); } });
  const fallback = new Map<string, THREE.Material>();
  const tones: Record<string, number> = { plaster: 0xc9ac7c, mudbrick: 0xb08d5e, bakedbrick: 0xa5673f, dust: 0xb69a6b, water: 0x4f7f86, wood: 0x6b4a2b, reed: 0xb5a25a, palm_leaf: 0x5d7a3a, foliage: 0x5d7a3a, field_green: 0x7d9648, bitumen: 0x1c1a18, shadow_door: 0x0e0b08, plaster_white: 0xe8dfc8, roof: 0xb89c70, pottery: 0xb5683e };
  game.look = nullApi<any>('look', {
    material: (name: string) => {
      let m = fallback.get(name);
      if (!m) fallback.set(name, (m = new THREE.MeshLambertMaterial({ color: tones[name] ?? 0xb0a080, vertexColors: true })));
      return m;
    },
    sunDir: new THREE.Vector3(-0.5, 0.8, 0.3).normalize(), haze: new THREE.Color(0xd9c9a8),
    addLamp: () => ({ remove() {}, setPosition() {} }),
  });
  game.audio = nullApi<any>('audio');
  game.content = nullApi<any>('content', { people: [], goods: [], codex: [], person: () => null, good: () => null });
}
