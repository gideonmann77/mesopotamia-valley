import * as THREE from 'three';
import type { Game, NpcId, Vec3 } from '../core/api';
import { clamp, ease, Every, type Part } from './util';

const PRICE = 24, OUT = 4.4;
type State = 'none' | 'gather' | 'cast' | 'haul';
/** What a cast brings up: `late` is seconds between the rise and the letting go. Pure. */
export function catchOf(late: number, rich: number, rand: () => number): number {
  if (late < 0 || late > 0.95) return rand() < 0.12 ? 1 : 0;
  return late < 0.5 ? 2 + Math.floor(rand() * (1.4 + rich)) : 1;
}

/** The cast net, from a bank or a boat: gather it, wait for the fish to rise, and let go. */
export class CastNet implements Part {
  private game!: Game;
  owned = false; state: State = 'none';
  private t = 0; private rise = 0; private risen = -9; private at: Vec3 = { x: 0, y: 0, z: 0 }; private water: Vec3 | null = null; private slow = new Every(0.25);
  private seller: NpcId | null = null; private key: 'use' | 'strike' = 'use'; private mesh: THREE.LineSegments | null = null; private got = 0; private hinted = false; private rises = 0;

  init(game: Game) {
    this.game = game;
    game.save.register('pursuits.net', () => ({ owned: this.owned }), (d) => { this.owned = !!d?.owned; this.stop(); });
    game.interact.add({
      id: 'net:buy', radius: 2.4, hold: 0.5, priority: 0.3,
      position: () => { const p = this.seller === null ? null : game.npcs.get(this.seller)?.position; return p ? { x: p.x, y: p.y + 1.2, z: p.z } : { x: 0, y: -1000, z: 0 }; },
      prompt: () => (this.seller !== null && !this.owned ? `Buy his old cast net — ${PRICE} grains` : null),
      onUse: () => { if (!game.wallet.pay(PRICE, 'a cast net')) { game.ui.toast('You have not the silver', 'bad'); return; } this.owned = true; if (this.seller !== null) game.npcs.say(this.seller, 'Wait till they rise. Then let go. Then pull. My grandfather said no more than that in his life.'); },
    });
    game.interact.add({
      id: 'net:cast', radius: 3, priority: -0.7,
      position: () => { const p = game.player.position, f = game.player.forward(); return { x: p.x + f.x, y: p.y + 0.6, z: p.z + f.z }; },
      prompt: () => (this.state === 'none' && this.water && this.owned && !game.props.held ? 'Hold to gather the net; let go when they rise' : null),
      onUse: () => { if (this.water) this.gather('use'); },
    });
  }

  private gather(key: 'use' | 'strike') { this.key = key; this.state = 'gather'; this.t = 0; this.rises = 0; this.at = { ...this.water! }; this.risen = -9; this.rise = 0.9 + this.game.rand() * 1.8; this.game.audio.play('cloth'); }

  fixed(dt: number) {
    const g = this.game, p = g.player;
    if (this.state === 'none') {
      if (this.slow.due(dt)) this.lookRound();
      if (this.water && this.owned && p.mode === 'boating' && !g.props.held) {
        if (!this.hinted) { this.hinted = true; g.ui.toast('The net: hold the strike, let go when the fish rise', 'info'); }
        if (g.input.pressed('strike')) this.gather('strike');
      }
      return;
    }
    this.t += dt;
    if (this.state === 'gather') {
      if (this.t - this.risen > 1.1 && this.t > this.rise) {
        // The water dimples: now.
        this.risen = this.t; this.rise = this.t + 1.6 + g.rand() * 1.8;
        if (++this.rises > 4) { g.ui.toast('They have gone down', 'info'); this.stop(); return; }
        g.look.burst('splash', this.at, { count: 9, spread: 0.7 }); g.audio.play('splash', { at: this.at, volume: 0.55, pitch: 1.5 });
      }
      if (!g.input.down(this.key)) {
        if (this.t < 0.25) { this.stop(); return; }
        const w = g.city.waterAt(this.at.x, this.at.z), h = g.clock.hour, rich = (w?.kind === 'marsh' || w?.kind === 'pool' ? 1.4 : w?.kind === 'harbour' ? 1 : 0.6) + (h < 7.5 || h > 17 ? 0.8 : 0);
        this.got = catchOf(this.t - this.risen, rich, g.rand); this.state = 'cast'; this.t = 0; g.audio.play('throw', { volume: 0.8, pitch: 0.7 }); this.show(true);
      } else if (p.mode !== 'foot' && p.mode !== 'boating') this.stop();
    } else if (this.state === 'cast' && this.t > 0.55) {
      this.state = 'haul'; this.t = 0; g.look.burst('splash', this.at, { count: 26, spread: 1.3 }); g.audio.play('splash', { at: this.at }); g.animals.startle(this.at, 9);
    } else if (this.state === 'haul' && this.t > 1.3) {
      if (this.got) { g.wallet.give('item.grilled_fish', this.got); g.ui.toast(this.got > 2 ? `${this.got} fish, and one that got away` : this.got > 1 ? 'Two fish' : 'One fish, and ashamed of itself', 'good'); g.codex.discover('codex.fish'); g.look.burst('splash', this.at, { count: 12 }); }
      else g.ui.toast('Weed, and somebody\'s sandal', 'info');
      this.stop();
    }
  }
  private stop() { this.state = 'none'; this.show(false); }

  private lookRound() {
    const g = this.game, p = g.player, me = p.position, f = p.forward(), l = Math.hypot(f.x, f.z) || 1;
    this.water = null;
    if (this.owned && (p.mode === 'boating' || (p.mode === 'foot' && p.grounded))) {
      const far = OUT + 1.5 * clamp(me.y + 0.8, 0, 3.2), x = me.x + f.x / l * far, z = me.z + f.z / l * far, w = g.city.waterAt(x, z);
      if (w && w.level - g.city.heightAt(x, z) > 0.35 && me.y - w.level < 3.2 && f.y > -0.95) this.water = { x, y: w.level + 0.02, z };
    }
    this.seller = this.owned ? null : g.npcs.near(me, 2.6, (n) => n.role === 'fisher' && n.state !== 'down' && n.state !== 'fleeing')[0]?.id ?? null;
  }

  frame() {
    const m = this.mesh; if (!m?.visible) return;
    const g = this.game, e = g.camera.position, k = this.state === 'cast' ? ease(this.t / 0.55) : 1 - ease(clamp(this.t / 1.3, 0, 1)) * 0.85;
    m.position.set(e.x + (this.at.x - e.x) * k, (e.y - 0.4) + (this.at.y - e.y + 0.4) * k + (this.state === 'cast' ? Math.sin(k * Math.PI) * 0.9 : 0), e.z + (this.at.z - e.z) * k);
    const s = this.state === 'cast' ? 0.25 + 1.35 * k : 0.35 + 1.25 * k; m.scale.set(s, this.state === 'cast' ? 1 : 0.4, s); m.rotation.y += 0.05;
  }
  private show(on: boolean) {
    if (on && !this.mesh) {
      const p: number[] = [], R = 7, N = 18, q = (r: number, a: number) => [Math.cos(a) * r / R, (1 - r / R) * 0.28, Math.sin(a) * r / R];
      for (let r = 1; r <= R; r++) for (let i = 0; i < N; i++) { const a = (i + (r % 2) / 2) * Math.PI * 2 / N; for (const o of [0.5, -0.5]) p.push(...q(r, a), ...q(r - 1, a + o * Math.PI * 2 / N)); if (r === R) p.push(...q(r, a), ...q(r, a + Math.PI * 2 / N)); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      this.mesh = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0xc9b68c, transparent: true, opacity: 0.85 })); this.mesh.frustumCulled = false; this.game.scene.add(this.mesh);
    }
    if (this.mesh) this.mesh.visible = on;
  }
}
