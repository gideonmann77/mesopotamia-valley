import * as THREE from 'three';
import type { Anchor, Building, Game, System } from '../core/api';
import type { Doors } from './gates';
import type { Shape } from './shape';
import { settle, survey } from './survey';
import { Works } from './works';
import { ZIG } from './ziggurat';
import { gateHalls } from './zones';

export const order = 24;
export function createSystems(): System[] { return [new Monuments()]; }

const FAR = { low: 0.6, medium: 0.85, high: 1 } as const;
interface Gate { doors: Doors; open: THREE.Object3D; shut: THREE.Object3D; solids: number[] | null }

/** Everything large and singular: ziggurat, precinct, temples, the wall, gates, bridges and quays (README.md). */
class Monuments implements System {
  readonly name = 'monuments';
  private works!: Works;
  private game!: Game;
  private gates: Gate[] = [];
  private tick = 0; private made = 0;

  init(game: Game) {
    this.game = game;
    const t0 = performance.now(), w = (this.works = new Works(game)), { city } = game, s = survey(city);
    settle(city.plan, s.taken);
    for (const i of s.items) {
      const near = i.make(false); w.add({ near, ...(i.far ? { far: i.make(true) } : {}), reach: i.reach }, i.building); this.marks(near, i.building);
      const d = i.doors?.(); if (d) this.hang(d);
    }
    const zig = city.plan.buildings.find((b) => b.kind === 'ziggurat'); if (zig) this.guardStairs(zig);
    city.releaseWorks?.('wall'); city.releaseWorks?.('bridges');
    city.releasePlaceholders?.((b) => s.taken.has(b.id));
    city.zoneAt = gateHalls(s.closed);
    w.seal(); w.update(game.camera.position.x, game.camera.position.z, 1, true);
    let near = 0; for (const p of w.placed) p.mesh.traverse((o) => { const g = (o as THREE.Mesh).geometry; if (g?.index) near += g.index.count / 3; });
    console.info(`[monuments] ${(performance.now() - t0).toFixed(0)} ms, ${w.placed.length} works, ${w.colliders} colliders, ${this.made} anchors, ${(near / 1000).toFixed(0)}k triangles near, ${(w.farTriangles / 1000).toFixed(1)}k far`);
  }

  /** Lights, smoke and places for people that the masonry carries. */
  private marks(s: Shape, building?: number) {
    const { look, city } = this.game;
    for (const m of s.marks) {
      if (m.kind === 'lamp') look.addLamp(m, {});
      else if (m.kind === 'torch') look.addLamp(m, { radius: 7, intensity: 2, flicker: true });
      else if (m.kind === 'smoke') look.addSmoke?.(m, { size: m.size ?? 1, rise: 1 + (m.size ?? 1) * 0.35, density: (m.size ?? 1) > 2 ? 1 : 0.6 });
      else {
        const b = building === undefined ? undefined : city.plan.buildings[building], r = Math.atan2(Math.sin(m.rot ?? 0), Math.cos(m.rot ?? 0));
        this.anchor({ id: `monument.${++this.made}`, kind: m.kind, x: m.x, y: m.y, z: m.z, rot: r, district: city.districtAt(m.x, m.z) ?? 'precinct', ...(m.what ? { what: m.what } : {}), ...(m.radius ? { radius: m.radius } : {}), ...(building === undefined ? {} : { building }), ...(b?.place ? { place: b.place } : {}) });
      }
    }
  }
  private anchor(a: Anchor) {
    const { city } = this.game;
    // A guard the plan already posted at this door gives way to the one posted to fit the real door.
    if (a.kind === 'gate_post') { const old = city.plan.anchors.find((q) => q.kind === 'gate_post' && !q.id.startsWith('monument') && Math.hypot(q.x - a.x, q.z - a.z) < 5); if (old) { old.x = a.x; old.y = a.y; old.z = a.z; old.rot = a.rot; old.id = `monument.${old.id}`; return; } }
    // The plan's list, and the lists by kind and district that the city keeps of it.
    const lists = new Set([city.plan.anchors, city.anchors(a.kind), city.anchors(a.kind, a.district), city.anchors(undefined, a.district)]);
    for (const l of lists) if (!l.includes(a)) l.push(a);
  }
  /** The plan posts the ziggurat's two keepers at its face; they belong at the foot of the stair. */
  private guardStairs(z: Building) {
    const c = Math.cos(z.rot), s = Math.sin(z.rot), posts = this.game.city.plan.anchors.filter((a) => a.kind === 'gate_post' && Math.hypot(a.x - z.x, a.z - z.z) < 32);
    posts.slice(0, 2).forEach((a, i) => { const x = i ? 3.4 : -3.4, q = ZIG.central.from - 1.6; a.x = z.x + x * c + q * s; a.z = z.z - x * s + q * c; a.y = ZIG.terrace; a.rot = z.rot + Math.PI / 2; a.id = `monument.${a.id}`; });
  }

  private hang(d: Doors) {
    const mesh = (s: Shape) => { const g = this.works.loose(s); this.works.group.add(g); return g; }, open = mesh(d.open), shut = mesh(d.shut);
    shut.visible = false; this.works.solids(d.open); this.gates.push({ doors: d, open, shut, solids: null });
  }
  /** Twice a second: shut the gates when the watch bars them, open them when it is over. */
  fixedUpdate() {
    if (++this.tick % 30) return;
    const bar = !!this.game.heat.gatesBarred, p = this.game.player.position;
    for (const g of this.gates) {
      if (bar === (g.solids !== null)) continue;
      // Never on a man standing in the way.
      if (bar) { if (Math.hypot(p.x - g.doors.x, p.z - g.doors.z) < 5.5) continue; g.solids = this.works.solids(g.doors.shut); } else { for (const h of g.solids!) this.game.physics.removeStatic(h); g.solids = null; }
      g.open.visible = !bar; g.shut.visible = bar;
    }
  }
  update() { const c = this.game.camera.position; this.works.update(c.x, c.z, FAR[this.game.settings.quality as keyof typeof FAR] ?? 1); }
}
