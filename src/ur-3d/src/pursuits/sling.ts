import * as THREE from 'three';
import { Layer, type Animal, type Game, type NpcId, type NpcOrder, type PropKind, type Vec3 } from '../core/api';
import { at, join, paint } from './models';
import { fly, loose, SLING, strikes, pass, type Bullet } from './sling-rules';
import { clamp, Every, flat, type Part } from './util';

const FRAGILE = new Set<PropKind>(['jar', 'pot', 'bowl', 'storage_jar', 'tablet', 'beer_jug', 'lamp', 'basket', 'chicken_cage']);
const BIRDS = new Set(['duck', 'goose', 'pigeon']);
const PRICE = 12, SHOT = 6, BIRD_PRICE: Record<string, number> = { duck: 9, goose: 16, pigeon: 3 };
/** Half-size of the things he can hit, by kind; the rest 0.2. */
const BULK: Partial<Record<PropKind, number>> = { storage_jar: 0.42, basket: 0.28, crate: 0.35, chicken_cage: 0.35, bowl: 0.14, tablet: 0.12, lamp: 0.12 };

interface Shot { b: Bullet; mesh: THREE.Mesh; on: boolean }
interface Fallen { kind: string; mesh: THREE.Object3D; at: Vec3; left: number }
export type HitWhat = { what: 'prop'; id: number } | { what: 'person'; id: NpcId; head: boolean } | { what: 'animal'; id: number } | { what: 'ground' };

/**
 * The sling (a herdsman's and a soldier's weapon): G with empty hands takes it up or puts it away;
 * hold the strike to whirl it, let go to loose. Bullets are clay, made at any muddy bank.
 */
export class Sling implements Part {
  private game!: Game;
  owned = false; better = false; ready = false;
  /** Lent for a game: goes back when it ends. */
  lent = false;
  bullets = 0;
  birds: Record<string, number> = {};
  /** Seconds the strike has been held; the whirl begins after the first 0.08. */
  private held = 0; private whirl = 0; private cool = 0;
  private shots: Shot[] = [];
  private fallen: Fallen[] = [];
  private stunned: { id: NpcId; until: number; back: NpcOrder }[] = [];
  private view = new THREE.Group(); private cord!: THREE.Group; private spin = 0; private shown = 0;
  private now = 0; private slow = new Every(0.3);
  private bank = false; private seller: NpcId | null = null; private birdBuyer: NpcId | null = null;
  /** Told of every bullet that lands (the boys at the wall count them). */
  onHit: ((h: HitWhat, at: Vec3) => void) | null = null;

  init(game: Game) {
    this.game = game;
    this.build();
    game.save.register('pursuits.sling', () => ({ owned: this.owned, better: this.better, bullets: this.bullets, birds: this.birds }), (d) => {
      this.owned = !!d?.owned; this.better = !!d?.better; this.bullets = d?.bullets ?? 0; this.birds = { ...(d?.birds ?? {}) }; this.ready = this.lent = false;
    });
    game.interact.add({
      id: 'sling:buy', radius: 2.4, hold: 0.5, priority: 0.3, position: () => this.over(this.seller),
      prompt: () => (this.seller === null ? null : !this.owned ? `Buy his sling and ${SLING.pouch} bullets — ${PRICE} grains` : this.bullets < 6 ? `Buy sling bullets — ${SHOT} grains` : null),
      onUse: () => {
        const cost = this.owned ? SHOT : PRICE;
        if (!game.wallet.pay(cost, this.owned ? 'sling bullets' : 'a sling')) { game.ui.toast('You have not the silver', 'bad'); return; }
        this.bullets = SLING.pouch;
        if (!this.owned) { this.owned = true; this.take(true); if (this.seller !== null) game.npcs.say(this.seller, 'Round your head till it sings, then let go. Mind my sheep.'); }
      },
    });
    game.interact.add({
      id: 'sling:mud', radius: 3, hold: 1.4, priority: -0.6,
      position: () => { const p = game.player.position, f = game.player.forward(); return { x: p.x + f.x * 0.8, y: p.y + 0.5, z: p.z + f.z * 0.8 }; },
      prompt: () => (this.bank && this.owned && this.bullets < SLING.pouch - 4 && !game.props.held ? 'Roll sling bullets out of the mud' : null),
      onUse: () => { this.bullets = Math.min(SLING.pouch, this.bullets + 8); game.audio.play('footstep_mud', { volume: 0.8 }); game.ui.toast(`${this.bullets} bullets in the pouch`, 'info'); },
    });
    game.interact.add({
      id: 'sling:bird', radius: 1.9, priority: 0.6, position: () => this.fallen[0]?.at ?? { x: 0, y: -1000, z: 0 },
      prompt: () => (this.fallen[0] ? `Take the ${this.fallen[0].kind}` : null),
      onUse: () => { const f = this.fallen.shift(); if (!f) return; game.scene.remove(f.mesh); this.birds[f.kind] = (this.birds[f.kind] ?? 0) + 1; game.audio.play('grab'); game.ui.toast(`A ${f.kind}. A cook would give silver for it`, 'info'); },
    });
    game.interact.add({
      id: 'sling:sell', radius: 2.4, hold: 0.5, priority: 0.2, position: () => this.over(this.birdBuyer),
      prompt: () => { const w = this.worth(); return this.birdBuyer !== null && w ? `Sell ${this.bagged()} — ${w} grains` : null; },
      onUse: () => { const w = this.worth(); if (!w) return; this.birds = {}; game.wallet.add(w, 'for wildfowl'); },
    });
  }

  private over(id: NpcId | null): Vec3 { const p = id === null ? null : this.game.npcs.get(id)?.position; return p ? { x: p.x, y: p.y + 1.2, z: p.z } : { x: 0, y: -1000, z: 0 }; }
  private worth() { return Object.entries(this.birds).reduce((s, [k, n]) => s + (BIRD_PRICE[k] ?? 3) * n, 0); }
  private bagged() { const n = Object.values(this.birds).reduce((a, b) => a + b, 0), k = Object.keys(this.birds).find((q) => this.birds[q]!); return n === 1 ? `the ${k}` : `${n} birds`; }

  /** Take it up or put it away. */
  take(up: boolean) {
    if (up === this.ready || (up && !this.owned && !this.lent)) return;
    this.ready = up; this.whirl = this.held = 0;
    this.game.audio.play('cloth', { volume: 0.5 });
    if (up) this.game.ui.toast(this.bullets ? `Sling: hold to whirl, let go to loose  ·  ${this.bullets} bullets` : 'The pouch is empty: there is clay at any bank', 'info');
  }
  improve() { this.owned = this.better = true; this.bullets = SLING.pouch; }
  lend(on: boolean, shots = 0) { this.lent = on; if (on) { this.bullets = Math.max(this.bullets, shots); this.take(true); } else if (!this.owned) { this.take(false); this.bullets = 0; } }

  fixed(dt: number) {
    const g = this.game, p = g.player, input = g.input;
    this.now += dt; this.cool -= dt;
    if (this.slow.due(dt)) this.lookRound();
    const free = p.mode === 'foot' && !g.props.held;
    if (free && input.pressed('drop') && (this.owned || this.lent)) this.take(!this.ready);
    p.armed = this.ready && free; // the strike key is the sling's: no cuff with it
    if (this.ready && free && this.cool <= 0) {
      if (input.down('strike')) {
        this.held += dt;
        // A tap is not yet a whirl.
        if (this.held > 0.08) {
          if (this.bullets <= 0) { if (this.whirl === 0) { g.ui.toast('The pouch is empty: there is clay at any bank', 'bad'); this.whirl = 1e-3; } }
          else { const was = Math.floor(this.spin / 6.283); this.whirl += dt; this.spin += dt * (9 + 13 * clamp(this.whirl / SLING.full, 0, 1)); if (Math.floor(this.spin / 6.283) !== was) g.audio.play('swing', { volume: 0.16 + 0.2 * clamp(this.whirl, 0, 1), pitch: 0.8 + 0.4 * clamp(this.whirl, 0, 1) }); }
        }
      } else if (this.held > 0) { if (this.whirl >= SLING.least && this.bullets > 0) this.cast(); this.held = this.whirl = 0; }
    } else this.held = this.whirl = 0;
    for (const s of this.shots) if (s.on) this.advance(s, dt);
    for (let i = this.stunned.length - 1; i >= 0; i--) if (this.now >= this.stunned[i]!.until) { const s = this.stunned.splice(i, 1)[0]!, n = g.npcs.get(s.id); if (n && n.state !== 'down') g.npcs.order(s.id, s.back); }
    for (let i = this.fallen.length - 1; i >= 0; i--) { const f = this.fallen[i]!; f.left -= dt; if (f.left <= 0) { g.scene.remove(f.mesh); this.fallen.splice(i, 1); } }
  }

  /** Who near him sells slings or buys fowl, and whether there is clay to hand. */
  private lookRound() {
    const g = this.game, me = g.player.position;
    const near = g.npcs.near(me, 2.6, (n) => n.state !== 'down' && n.state !== 'fleeing' && n.state !== 'fighting' && n.state !== 'chasing');
    this.seller = this.owned && this.bullets >= 6 ? null : near.find((n) => n.role === 'herder')?.id ?? null;
    this.birdBuyer = this.worth() ? near.find((n) => n.role === 'alewife' || n.role === 'vendor')?.id ?? null : null;
    this.bank = false;
    if (this.owned && this.bullets < SLING.pouch - 4 && g.player.mode === 'foot' && g.player.grounded) {
      const f = g.player.forward();
      this.bank = g.city.surfaceAt(me.x, me.z) === 'mud' || [0.8, 2].some((d) => { const x = me.x + f.x * d, z = me.z + f.z * d, w = g.city.waterAt(x, z); return !!w && me.y - w.level < 1.6; });
    }
  }

  private cast() {
    const g = this.game, p = g.player, e = p.eye, f = p.forward(), v = Math.hypot(p.velocity.x, p.velocity.z);
    let s = this.shots.find((q) => !q.on);
    if (!s) { if (this.shots.length > 7) return; const mesh = new THREE.Mesh(this.bulletGeo, g.look.material('pottery')); mesh.visible = false; g.scene.add(mesh); s = { b: null!, mesh, on: false }; this.shots.push(s); }
    s.b = loose({ x: e.x + f.x * 0.35, y: e.y + 0.05, z: e.z + f.z * 0.35 }, f, this.whirl, v, this.better, g.rand); s.on = true; s.mesh.visible = true;
    s.mesh.position.set(s.b.p.x, s.b.p.y, s.b.p.z);
    this.bullets--; this.cool = 0.25;
    g.audio.play('throw', { volume: 0.8, pitch: 1.5 });
  }

  private end(s: Shot) { s.on = false; s.mesh.visible = false; }
  private advance(s: Shot, dt: number) {
    const g = this.game, a = fly(s.b, dt), b = s.b.p, d = { x: b.x - a.x, y: b.y - a.y, z: b.z - a.z }, l = Math.hypot(d.x, d.y, d.z) || 1;
    s.mesh.position.set(b.x, b.y, b.z);
    const wall = g.physics.raycast(a, { x: d.x / l, y: d.y / l, z: d.z / l }, l, Layer.World | Layer.Prop);
    let best = wall ? wall.distance / l : 2, hit: HitWhat | null = wall ? { what: 'ground' } : null;
    const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, z: (a.z + b.z) / 2 };
    for (const p of g.props.near(mid, 1.2)) { if (p.broken || p.held) continue; const q = pass(a, b, p.position); if (q.d < (BULK[p.kind] ?? 0.2) + 0.03 && q.t <= best + 0.4) { best = Math.min(best, q.t); hit = { what: 'prop', id: p.id }; break; } }
    for (const n of g.npcs.near({ x: mid.x, y: mid.y - 0.9, z: mid.z }, 2)) { if (n.state === 'down' || n.looks?.age === 'child') continue; const q = strikes(a, b, n.position, n.looks?.height ?? 1.68); if (q && q.t < best) { best = q.t; hit = { what: 'person', id: n.id, head: q.head }; } }
    for (const n of g.animals.near(mid, 2.2)) { const small = BIRDS.has(n.kind) || n.kind === 'cat', q = pass(a, b, { x: n.position.x, y: n.position.y + (small ? 0.18 : 0.6), z: n.position.z }); if (q.d < (small ? 0.34 : 0.5) && q.t < best) { best = q.t; hit = { what: 'animal', id: n.id }; } }
    const w = !hit && g.city.waterAt(b.x, b.z);
    if (w && b.y < w.level) { g.look.burst('splash', { x: b.x, y: w.level, z: b.z }, { count: 10 }); g.audio.play('splash', { at: b, volume: 0.5 }); g.animals.startle(b, 7); this.end(s); return; }
    if (!hit) { if (s.b.t > SLING.life) this.end(s); return; }
    this.end(s);
    const k = Math.min(1, best), at = { x: a.x + d.x * k, y: a.y + d.y * k, z: a.z + d.z * k }, dir = { x: d.x / l, y: 0, z: d.z / l };
    this.land(hit, at, dir);
    this.onHit?.(hit, at);
  }

  private land(h: HitWhat, at: Vec3, dir: Vec3) {
    const g = this.game;
    if (h.what === 'prop') {
      const p = g.props.get(h.id);
      if (p && FRAGILE.has(p.kind)) {
        const crime = p.owner !== null ? { kind: 'damage' as const, at: { ...at }, value: p.value, victim: p.owner, what: p.name ?? p.kind } : null;
        g.props.smash(h.id, { x: dir.x * 5, y: 1.5, z: dir.z * 5 });
        // The props module lays the blame only on breakages near his hand.
        if (crime && flat(at, g.player.position) >= 3) g.events.emit('crime', crime);
      } else for (const b of g.physics.dynamicsNear(at, 0.6)) { const v = b.linvel(); b.setLinvel({ x: v.x + dir.x * 2.5, y: v.y + 1, z: v.z + dir.z * 2.5 }); }
    } else if (h.what === 'person') {
      const back = g.npcs.orderOf?.(h.id);
      g.audio.play('punch', { at }); g.npcs.strike(h.id, h.head ? 34 : 16, dir);
      const n = g.npcs.get(h.id);
      if (h.head && n && n.state !== 'down') {
        // Struck on the head: he sees stars for three breaths, whatever he was about.
        g.look.burst('sparks', { x: at.x, y: at.y + 0.1, z: at.z }, { count: 8 });
        if (back && !this.stunned.some((q) => q.id === h.id)) { this.stunned.push({ id: h.id, until: this.now + SLING.stun, back }); g.npcs.order(h.id, { kind: 'stay', anim: 'cower' }); }
      }
    } else if (h.what === 'animal') this.fell(g.animals.all.find((q) => q.id === h.id) ?? null, at, dir);
    else { g.look.burst('dust', at, { count: 6 }); g.audio.play('thud', { at, volume: 0.4, pitch: 1.5 }); }
    g.animals.startle(at, h.what === 'animal' ? 14 : 8);
    g.events.emit('noise', { at: { ...at }, radius: h.what === 'prop' ? 14 : 7, kind: 'thud' });
  }

  private fell(a: Animal | null, at: Vec3, dir: Vec3) {
    const g = this.game;
    if (!a) return;
    if (BIRDS.has(a.kind) && g.animals.remove) {
      const p = { ...a.position }, owner = a.owner;
      g.look.burst('feathers', at, { count: 16 }); g.audio.play('wings', { at });
      g.animals.remove(a.id);
      const water = g.city.waterAt(p.x, p.z), y = water ? water.level + 0.02 : g.city.heightAt(p.x, p.z) + 0.03;
      const mesh = this.bird(a.kind); mesh.position.set(p.x, y, p.z); mesh.rotation.y = Math.atan2(dir.x, dir.z); g.scene.add(mesh);
      this.fallen.push({ kind: a.kind, mesh, at: { x: p.x, y: y + 0.2, z: p.z }, left: 90 });
      if (owner !== null && owner !== undefined) g.events.emit('crime', { kind: 'theft', at: { ...p }, value: BIRD_PRICE[a.kind] ?? 3, victim: owner, what: `a ${a.kind}` });
      return;
    }
    g.audio.play(a.kind === 'dog' ? 'dog_bark' : a.kind === 'donkey' ? 'donkey_bray' : a.kind === 'goat' ? 'goat' : 'sheep', { at });
  }
  private bird(kind: string): THREE.Mesh {
    const k = kind === 'goose' ? 1.6 : kind === 'pigeon' ? 0.7 : 1, dark = kind === 'duck' ? 0x23503c : 0xcfc6b4;
    const geo = join(paint(new THREE.SphereGeometry(0.1, 12, 8).scale(1, 0.7, 1.7), kind === 'duck' ? 0x7d6a52 : 0xcfc6b4), paint(at(new THREE.CylinderGeometry(0.022, 0.028, 0.16, 8), 0, 0, 0, Math.PI / 2).translate(0.03, -0.03, -0.22), dark), paint(new THREE.SphereGeometry(0.035, 8, 6).translate(0.04, -0.035, -0.31), dark), paint(new THREE.SphereGeometry(0.1, 8, 6).scale(1.8, 0.1, 0.8).translate(0.12, -0.02, 0.02), 0x6a5a48));
    const m = new THREE.Mesh(geo, this.game.look.material('wool')); m.scale.setScalar(k); this.game.look.shadows(m, true, true); return m;
  }

  // ── what he sees of it ──

  private bulletGeo!: THREE.BufferGeometry;
  private build() {
    const g = this.game, wool = g.look.material('rope');
    this.bulletGeo = join(paint(new THREE.SphereGeometry(0.03, 8, 6).scale(1, 1, 1.7), 0xa8603c));
    this.cord = new THREE.Group();
    // Two cords from the fist to the pouch, 0.62 m, hanging along -y.
    const cords = join(paint(at(new THREE.CylinderGeometry(0.0028, 0.0028, 0.6, 5), -0.014, -0.3, 0, 0, 0, 0.045), 0xcdb68a), paint(at(new THREE.CylinderGeometry(0.0028, 0.0028, 0.6, 5), 0.014, -0.3, 0, 0, 0, -0.045), 0xcdb68a),
      paint(new THREE.SphereGeometry(0.04, 10, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).scale(1, 0.7, 0.7).translate(0, -0.6, 0), 0x8a5a36), paint(new THREE.SphereGeometry(0.024, 8, 6).scale(1.3, 1, 1).translate(0, -0.6, 0), 0xa8603c));
    const m = new THREE.Mesh(cords, wool); m.frustumCulled = false; this.cord.add(m);
    this.view.add(this.cord); this.view.visible = false; this.view.name = 'sling';
    g.camera.add(this.view);
  }

  frame(dt: number) {
    const g = this.game, want = this.ready && g.player.mode === 'foot' && !g.player.thirdPerson && !g.props.held ? 1 : 0;
    this.shown += clamp(want - this.shown, -dt * 5, dt * 5);
    this.view.visible = this.shown > 0.01;
    if (!this.view.visible) return;
    const w = clamp(this.whirl / 0.2, 0, 1), t = performance.now() / 1000, sway = Math.sin(t * 1.4) * 0.04 + clamp(Math.hypot(g.player.velocity.x, g.player.velocity.z) / 7, 0, 1) * Math.sin(t * 7) * 0.12;
    // Ready, it is stretched from the right fist to the pouch in the left; whirled, it wheels over his head, well before the eyes.
    this.view.position.set(0.24 + 0.1 * w, -0.35 - (1 - this.shown) * 0.4 + 0.72 * w, -0.52 - 0.36 * w);
    if (w > 0) this.cord.rotation.set(Math.PI / 2 - 0.12, 0, this.spin, 'XYZ'); else this.cord.rotation.set(sway, 0, -Math.PI / 2 + 0.06 + sway * 0.5, 'XYZ');
    this.cord.scale.setScalar(0.8);
  }
}
