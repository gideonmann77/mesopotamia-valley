import type { Game } from '../core/api';
import { clamp, ease, Every, flat, wrap, yawTo, type Part } from './util';
import { placeViews, type View } from './viewpoints-place';

const LOOK = 11, SHOWN = 60, REVEAL = 280;

/** High places: come up, and the city turns round him and tells its names. Any step ends it. */
export class Viewpoints implements Part {
  private game!: Game;
  views: View[] = [];
  private seen = new Set<string>();
  private marks = new Set<string>();
  private slow = new Every(0.25);
  private stood = 0;
  private look: { v: View; t: number; from: number; told: Set<string>; near: { yaw: number; name: string; blurb: string; id: string }[] } | null = null;
  get looking() { return !!this.look; }

  init(game: Game) {
    this.game = game; this.views = placeViews(game.city);
    game.save.register('pursuits.views', () => [...this.seen], (d) => { this.seen = new Set(Array.isArray(d) ? d : []); this.look = null; });
  }

  /** Those not yet climbed. */
  get left(): readonly View[] { return this.views.filter((v) => !this.seen.has(v.id)); }

  fixed(dt: number) {
    const g = this.game, p = g.player.position;
    if (this.look) { this.turn(dt); return; }
    if (!this.slow.due(dt)) return;
    for (const v of this.views) {
      const d = flat(v, p), show = !this.seen.has(v.id) && d < SHOWN;
      if (show !== this.marks.has(v.id)) {
        if (show) { this.marks.add(v.id); g.ui.addMarker({ id: `view.${v.id}`, kind: 'view', label: 'A high place', position: { x: v.x, y: v.y + 1, z: v.z } }); }
        else { this.marks.delete(v.id); g.ui.removeMarker(`view.${v.id}`); }
      }
    }
    const here = this.views.find((v) => !this.seen.has(v.id) && flat(v, p) < v.reach && p.y > v.y - 0.8);
    const still = g.player.mode === 'ladder' || (g.player.mode === 'foot' && g.player.grounded);
    this.stood = here && still ? this.stood + 0.25 : 0;
    if (here && this.stood >= 0.5) this.reach(here);
  }

  reach(v: View) {
    const g = this.game, p = g.player.position;
    this.seen.add(v.id); this.stood = 0;
    if (this.marks.delete(v.id)) g.ui.removeMarker(`view.${v.id}`);
    g.events.emit('map-revealed', { x: v.x, z: v.z, radius: REVEAL });
    g.audio.play('balag', { volume: 0.7 });
    g.ui.banner(v.name, `High places ${this.seen.size}/${this.views.length}`, 2.6);
    if (v.codex) g.codex.discover(v.codex);
    if (g.heat.level > 0) return; // no time for the view
    const near = new Map<string, { yaw: number; name: string; blurb: string; id: string; d: number }>();
    for (const q of g.city.plan.districts) {
      if (!q.outline.length || q.id === g.city.districtAt(p.x, p.z)) continue;
      const c = { x: q.outline.reduce((s, o) => s + o.x, 0) / q.outline.length, z: q.outline.reduce((s, o) => s + o.z, 0) / q.outline.length }, d = flat(c, p), was = near.get(q.id);
      if (!was || d < was.d) near.set(q.id, { yaw: yawTo(p, c), name: q.name, blurb: q.blurb, id: q.id, d });
    }
    this.look = { v, t: 0, from: g.player.yaw, told: new Set(), near: [...near.values()].sort((a, b) => a.d - b.d).slice(0, 5) };
  }

  /** How far round, 0..1 of the circle. */
  private angle() { const l = this.look!; return ease(l.t / LOOK) * Math.PI * 2; }
  private turn(dt: number) {
    const g = this.game, l = this.look!, i = g.input;
    l.t += dt;
    const moved = Math.hypot(i.move.x, i.move.y) > 0.2 || i.pressed('jump') || i.pressed('use') || i.pressed('strike') || i.pressed('crouch');
    if (l.t > LOOK || (l.t > 0.4 && moved) || g.heat.seen || (g.player.mode !== 'foot' && g.player.mode !== 'ladder')) { this.look = null; return; }
    const a = l.from + this.angle();
    for (const q of l.near) if (!l.told.has(q.id) && l.t > 0.8 && Math.abs(wrap(q.yaw - a)) < 0.35) { l.told.add(q.id); g.ui.subtitle('', `${q.name}. ${q.blurb}`, 2.1); break; }
  }

  /** After the player has set the camera: turn it, a little higher than his eyes. */
  frame() {
    const l = this.look; if (!l) return;
    const c = this.game.camera, k = clamp(l.t / 1, 0, 1) * clamp((LOOK - l.t) / 1, 0, 1), up = ease(k);
    c.position.y += 0.7 * up;
    c.rotation.set(c.rotation.x * (1 - up) - 0.13 * up, this.game.player.yaw + this.angle(), 0, 'YXZ');
  }
}
