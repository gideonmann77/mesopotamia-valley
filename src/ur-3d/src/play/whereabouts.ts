import type { CityPlan, Game, System } from '../core/api';

/** Looks at where the player is this often (seconds). */
const EVERY = 0.25;
/** A new answer must hold for so many looks before it is announced, so walking along an edge does not chatter. */
const DISTRICT_LOOKS = 3;
const PLACE_LOOKS = 2;
/** How near counts as being at a place that is no building: a square, a gate, a landing. */
const OPEN_RADIUS = 12;
/** So near, such a place wins over the building it lies in (a court with a name of its own). */
const INNER_RADIUS = 6;

/** Tells the rest of the game which district and which named place the player is in. */
export class Whereabouts implements System {
  readonly name = 'whereabouts';
  private game!: Game;
  private clock = 0;
  private district: string | null = null;
  private place: string | null = null;
  private next = { district: null as string | null, districtLooks: 0, place: null as string | null, placeLooks: 0 };
  private openOf: CityPlan | null = null;
  private open: { place: string; x: number; z: number }[] = [];

  init(game: Game) { this.game = game; }

  fixedUpdate(dt: number) {
    this.clock += dt;
    if (this.clock < EVERY) return;
    this.clock -= EVERY;
    const { x, y, z } = this.game.player.position;

    const d = this.game.city.districtAt(x, z);
    if (d !== this.next.district) { this.next.district = d; this.next.districtLooks = 0; }
    if (++this.next.districtLooks >= DISTRICT_LOOKS && d && d !== this.district) {
      const previous = this.district;
      this.district = d;
      this.game.events.emit('district-entered', { district: d, previous });
    }

    const p = this.placeAt(x, y, z);
    if (p !== this.next.place) { this.next.place = p; this.next.placeLooks = 0; }
    if (++this.next.placeLooks >= PLACE_LOOKS && p !== this.place) {
      const left = this.place;
      this.place = p;
      if (left) this.game.events.emit('place-left', { place: left });
      if (p) this.game.events.emit('place-entered', { place: p });
    }
  }

  private placeAt(x: number, y: number, z: number): string | null {
    const { city } = this.game;
    if (this.openOf !== city.plan) this.findOpenPlaces(city.plan);
    let near: string | null = null, best = OPEN_RADIUS;
    for (const o of this.open) {
      const dist = Math.hypot(o.x - x, o.z - z);
      if (dist < best) { best = dist; near = o.place; }
    }
    const i = city.buildingAt(x, z);
    const b = i >= 0 ? city.plan.buildings[i] : undefined;
    if (b?.place && !(near && best < INNER_RADIUS)) {
      // On the roof of a house he is over it, not in it. The ziggurat has no inside.
      if (b.kind === 'ziggurat' || y < b.baseY + b.height - 0.4) return b.place;
      return null;
    }
    return near;
  }

  /** Named places that are no building's: known by their landmark or their anchors. */
  private findOpenPlaces(plan: CityPlan) {
    this.openOf = plan;
    const built = new Set(plan.buildings.map((b) => b.place));
    this.open = [];
    for (const l of [...plan.landmarks, ...plan.anchors]) {
      if (l.place && !built.has(l.place)) this.open.push({ place: l.place, x: l.x, z: l.z });
    }
  }
}
