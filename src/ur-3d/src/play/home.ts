import * as THREE from 'three';
import { Layer, type Game, type System, type Vec3 } from '../core/api';
import type { HeatSystem } from './heat';

const AUTOSAVE_SECONDS = 300;

/** The family house: sleep, the chest, and when the game saves itself (docs/v2/play.md §6 "Home", §8). */
export class HomeSystem implements System {
  readonly name = 'home';
  private game!: Game;
  private chest = new Map<string, number>();
  private sinceSave = 0;
  private due = false;
  private asleep = false;
  private beds: Vec3[] = [];
  private placed = false;

  constructor(private heat: HeatSystem) {}

  init(game: Game) {
    this.game = game;
    const c = game.city, home = c.plan.home, start = c.plan.start;
    game.save.register('home', () => ({ chest: [...this.chest] }), (d) => { this.chest = new Map(d?.chest ?? []); });
    game.events.on('day-started', () => { this.due = true; });
    game.events.on('game-saved', () => { this.sinceSave = 0; this.due = false; });

    const beds: Vec3[] = [{ x: start.x, y: start.y, z: start.z }];
    for (const a of c.anchors('bed')) if (a.building === home) beds.push({ x: a.x, y: a.y, z: a.z });
    beds.forEach((at, i) => game.interact.add({
      id: `home:sleep:${i}`, position: { x: at.x, y: at.y + 0.3, z: at.z }, radius: 2.2, hold: 1,
      // Only for one who looks down at his mat: it lies where he wakes, and is no thing to be told of first.
      size: 0.9, aim: 16,
      prompt: () => (this.asleep || this.early() ? null : this.heat.level > 0 ? 'No sleep while they are looking for you' : 'Sleep until dawn'),
      onUse: () => this.sleep(),
    }));

    this.beds = beds;
  }

  /** The first minute of the first morning: he has only just got up. */
  private early() { return this.game.jobs.active?.id === 'opening' && this.upFor < 60; }
  private upFor = 0;

  /** Beside the bed, where there is floor to stand it on. */
  private chestSpot(beds: Vec3[]): Vec3 | null {
    const g = this.game, home = g.city.plan.home;
    for (const bed of [...beds].reverse()) {
      for (const r of [1.5, 2, 2.6]) for (let k = 0; k < 8; k++) {
        const a = (k / 8) * Math.PI * 2, x = bed.x + Math.cos(a) * r, z = bed.z + Math.sin(a) * r;
        if (g.city.buildingAt(x, z) !== home) continue;
        const floor = g.physics.raycast({ x, y: bed.y + 1.2, z }, { x: 0, y: -1, z: 0 }, 1.6, Layer.World);
        if (!floor || Math.abs(floor.point.y - bed.y) > 0.25) continue;
        const p = { x, y: floor.point.y, z };
        if (!g.physics.capsuleBlocked({ x, y: p.y + 0.05, z }, 0.45, 1.0, Layer.World)) return p;
      }
    }
    return null;
  }

  private placeChest(at: Vec3) {
    const g = this.game;
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.45, 0.45), g.look.material('wood'));
    // Shared materials multiply by vertex colour: white leaves them as they are.
    box.geometry.setAttribute('color', new THREE.Float32BufferAttribute(new Array(box.geometry.attributes.position!.count * 3).fill(1), 3));
    box.position.set(at.x, at.y + 0.225, at.z);
    g.scene.add(box);
    g.look.shadows(box, true, true);
    g.physics.addStaticBox(box.position, { x: 0.425, y: 0.225, z: 0.225 }, 0, { layer: Layer.World, surface: 'wood', part: 'chest' });
    g.interact.add({
      id: 'home:chest', position: { x: at.x, y: at.y + 0.6, z: at.z }, radius: 2,
      priority: 1, size: 0.35, // the bed is under his feet: looking at the chest must mean the chest
      prompt: () => (g.wallet.items.size ? 'Put your goods in the chest' : this.chest.size ? 'Take your goods from the chest' : null),
      onUse: () => (g.wallet.items.size ? this.store() : this.fetch()),
    });
  }

  private store() {
    const w = this.game.wallet;
    for (const [id, qty] of [...w.items]) if (qty > 0 && w.take(id, qty)) this.chest.set(id, (this.chest.get(id) ?? 0) + qty);
    this.game.ui.toast('Your goods are in the chest', 'good');
  }
  private fetch() {
    for (const [id, qty] of this.chest) this.game.wallet.give(id, qty);
    this.chest.clear();
  }

  private sleep() {
    const g = this.game;
    if (this.asleep || this.heat.level > 0) return;
    this.asleep = true;
    g.player.setMode('sleeping');
    let done = false;
    const wake = () => {
      if (done) return;
      done = true;
      this.heat.clear();
      g.clock.skipTo(5.5);
      g.player.health = 100;
      g.player.setMode('foot');
      this.asleep = false;
      g.events.emit('slept', { day: g.clock.day });
      g.save.saveNow();
    };
    void g.ui.fade(1.6, wake).then(wake, wake);
  }

  fixedUpdate(dt: number) {
    if (this.game.jobs.active?.id === 'opening') this.upFor += dt;
    // The house's floors exist only while he is near, so the chest waits for him to come home.
    if (!this.placed && this.game.tick % 60 === 1) {
      const p = this.game.player.position, b = this.beds[0]!;
      const at = Math.hypot(p.x - b.x, p.z - b.z) < 40 ? this.chestSpot(this.beds) : null;
      if (at) { this.placed = true; this.placeChest(at); }
    }
    this.sinceSave += dt;
    if (!this.due && this.sinceSave < AUTOSAVE_SECONDS) return;
    // Not in the middle of a chase, a judgment or a fall: a save should be a place to start again from.
    const m = this.game.player.mode;
    if (this.asleep || this.heat.level > 0 || this.heat.frozen || m === 'seized' || m === 'down' || m === 'sleeping' || m === 'cutscene') return;
    this.sinceSave = 0; this.due = false;
    this.game.save.saveNow();
  }
}
