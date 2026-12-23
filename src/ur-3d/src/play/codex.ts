import { byPlayer } from './heat-util';
import type { Building, CityPlan, CodexApi, CodexEntry, Game, Npc, NpcId, System } from '../core/api';

/** Seconds between two finds, so a rich doorway does not pour out three at once. */
const GAP = 5;
/** How often it looks round for things to see (2 Hz). */
const EVERY = 0.5;
/** "Seeing" is staying this near for this long. */
const SEE_RADIUS = 12;
const SEE_SECONDS = 4;
const MEET_RADIUS = 6;
/** Silver and goods changing hands within this time are one bargain. */
const BARGAIN = 1;
/** Hours at which something he has always known comes to mind. */
const MUSING_HOURS = [12, 18];

/**
 * What the player has found out (docs/v2/play.md §9). How each entry is found is in the data
 * (`trigger`, see src/content/README.md); this turns what happens in the world into finds.
 */
export class Codex implements System, CodexApi {
  readonly name = 'codex';
  readonly met = new Set<string>();
  readonly found: CodexEntry[] = [];
  /** Things found that are no lessons (`addEntry`). */
  readonly kept: CodexEntry[] = [];
  keptOf = 0;
  private game!: Game;
  private entries = new Map<string, CodexEntry>();
  private have = new Set<string>();
  /** Found, but not told yet. */
  private waiting: string[] = [];
  /** `${kind} ${ref}` → entries; 'do' and 'start' are both occasions. */
  private byTrigger = new Map<string, string[]>();
  /** What must be stood near, and for how long he has. */
  private sights: { id: string; kind: 'see' | 'overhear'; ref: string; dwell: number }[] = [];
  private spots = new Map<string, { x: number; z: number; r: number }[]>();
  private checkedPlan: CityPlan | null = null;
  private now = 0;
  private quietUntil = 0;
  private look = 0;
  private last = { spend: -99, earn: -99, gain: -99, lose: -99 };

  get total() { return this.entries.size; }
  has(id: string) { return this.have.has(id) || this.kept.some((e) => e.id === id); }
  entry(id: string) { return this.entries.get(id) ?? this.kept.find((e) => e.id === id) ?? null; }
  addEntry(e: CodexEntry) { if (!this.entry(e.id)) this.kept.push({ ...e }); }

  init(game: Game) {
    this.game = game;
    game.codex = this;
    for (const e of game.content.codex) {
      this.entries.set(e.id, e);
      const t = e.trigger;
      if (!t?.ref) continue;
      if (t.kind === 'see' || t.kind === 'overhear') this.sights.push({ id: e.id, kind: t.kind, ref: t.ref, dwell: 0 });
      else this.index(t.kind === 'start' ? 'do' : t.kind, t.ref, e.id);
    }
    this.listen();
    game.save.register('codex',
      () => ({ found: [...this.have], met: [...this.met], waiting: this.waiting, kept: this.kept }),
      (d) => {
        if (!d) return;
        this.have = new Set((d.found as string[]).filter((id) => this.entries.has(id)));
        this.found.splice(0, this.found.length, ...[...this.have].map((id) => this.entries.get(id)!));
        this.kept.splice(0, this.kept.length, ...(d.kept as CodexEntry[] ?? []));
        this.met.clear();
        for (const p of d.met ?? []) this.met.add(p);
        this.waiting = (d.waiting as string[] ?? []).filter((id) => this.entries.has(id) && !this.have.has(id));
      });
  }

  discover(id: string) {
    const e = this.entries.get(id);
    if (!e || this.have.has(id)) return;
    this.have.add(id);
    this.found.push(e);
    this.quietUntil = this.now + GAP;
    this.game.events.emit('discovered', { id });
  }

  fixedUpdate(dt: number) {
    this.now += dt;
    if (this.waiting.length && this.now >= this.quietUntil) this.discover(this.waiting.shift()!);
    this.look += dt;
    if (this.look < EVERY) return;
    this.look -= EVERY;
    if (this.checkedPlan !== this.game.city.plan) this.checkPlaces(this.game.city.plan);
    this.notice();
    this.lookRound();
  }

  // ───────────── what happens ─────────────

  private listen() {
    const on = this.game.events.on;
    on('place-entered', (e) => this.fire('enter_place', e.place));
    on('district-entered', (e) => this.fire('enter_district', e.district));
    on('npc-spoke', (e) => this.heard(e.npc));
    on('silver-changed', (e) => {
      if (e.delta < 0) { this.last.spend = this.now; this.occasion('pay'); } else this.last.earn = this.now;
      this.bargain();
    });
    on('item-changed', (e) => {
      if (e.delta > 0) this.last.gain = this.now; else this.last.lose = this.now;
      this.bargain();
    });
    on('crime', (e) => { if (byPlayer(e) && (e.kind === 'theft' || e.kind === 'trespass')) this.occasion(e.kind); });
    on('npc-struck', (e) => { if (e.by === 'player') this.occasion('strike'); });
    on('heat-changed', (e) => { if (e.level > 0) this.occasion('heat'); });
    on('player-arrested', () => this.occasion('arrest'));
    on('animal-mounted', () => this.occasion('ride'));
    on('boat-boarded', () => this.occasion('boat'));
    on('slept', () => this.occasion('sleep'));
    on('job-completed', () => this.occasion('job_done'));
    on('night-fell', () => this.occasion('night'));
    on('hour', (e) => {
      if (e.hour === 5 || e.hour === 6) this.occasion('dawn');
      if (MUSING_HOURS.includes(e.hour)) {
        const next = this.byTrigger.get('do passing')?.find((id) => this.isNew(id));
        if (next) this.waiting.push(next);
      }
    });
  }

  private heard(id: NpcId) {
    const n = this.game.npcs.get(id);
    if (!n || this.distance(n.position) > MEET_RADIUS) return;
    this.occasion('spoken');
    if (!n.person) return;
    this.met.add(n.person);
    this.fire('meet', n.person);
  }

  private bargain() {
    const { spend, earn, gain, lose } = this.last;
    if (Math.abs(spend - gain) <= BARGAIN && spend >= 0) this.occasion('purchase');
    if (Math.abs(earn - lose) <= BARGAIN && earn >= 0) this.occasion('sale');
  }

  private index(kind: string, ref: string, id: string) {
    const key = `${kind} ${ref}`;
    const list = this.byTrigger.get(key);
    if (list) list.push(id); else this.byTrigger.set(key, [id]);
  }

  private isNew(id: string) { return !this.have.has(id) && !this.waiting.includes(id); }
  private occasion(name: string) { this.fire('do', name); }
  private fire(kind: string, ref: string) {
    for (const id of this.byTrigger.get(`${kind} ${ref}`) ?? []) if (this.isNew(id)) this.waiting.push(id);
  }

  // ───────────── what is around him ─────────────

  /** Occasions that no event tells of. */
  private notice() {
    const { player, city } = this.game;
    if (player.mode === 'swimming') this.occasion('swim');
    const { x, y, z } = player.position;
    const i = city.buildingAt(x, z);
    const b = i >= 0 ? city.plan.buildings[i] : undefined;
    if (!b || !player.grounded) return;
    const roof = b.baseY + b.height;
    if (y > roof - 0.4 && b.kind !== 'ziggurat') {
      this.occasion('roof');
      if (i !== city.plan.home) this.occasion('roof_other');
    } else if (b.access === 'private' && y < roof - 1) this.occasion('enter_house');
  }

  private lookRound() {
    const near = this.game.npcs.near(this.game.player.position, SEE_RADIUS, (n) => n.state !== 'sleeping');
    const company = near.length > 0 || this.game.npcs.all.length === 0;
    for (const s of this.sights) {
      if (!this.isNew(s.id)) continue;
      const there = this.isNear(s.ref, near) && (s.kind === 'see' || company);
      s.dwell = there ? s.dwell + EVERY : 0;
      if (s.dwell >= SEE_SECONDS) this.waiting.push(s.id);
    }
  }

  private isNear(ref: string, near: readonly Npc[]): boolean {
    if (ref.startsWith('person.')) return near.some((n) => n.person === ref);
    if (ref.startsWith('role:')) return near.some((n) => n.role === ref.slice(5));
    const { x, z } = this.game.player.position;
    return this.spotsOf(ref).some((s) => Math.hypot(s.x - x, s.z - z) - s.r <= SEE_RADIUS);
  }

  /** Where a place, or every anchor of a kind, is. */
  private spotsOf(ref: string) {
    let spots = this.spots.get(ref);
    if (spots) return spots;
    const { city } = this.game;
    spots = [];
    if (ref.startsWith('anchor:')) {
      const kind = ref.slice(7);
      for (const a of city.plan.anchors) if (a.kind === kind) spots.push({ x: a.x, z: a.z, r: 0 });
    } else {
      const size = (b: Building) => Math.min(b.hx, b.hz);
      const at = city.place(ref);
      if (at) spots.push({ x: at.building.x, z: at.building.z, r: size(at.building) });
      for (const b of city.plan.buildings) if (b.place === ref && b !== at?.building) spots.push({ x: b.x, z: b.z, r: size(b) });
      for (const l of [...city.plan.landmarks, ...city.plan.anchors]) if (l.place === ref) spots.push({ x: l.x, z: l.z, r: 0 });
    }
    this.spots.set(ref, spots);
    return spots;
  }

  /** What belongs to a place this city does not have is found in the place's district instead, or comes to mind. */
  private checkPlaces(plan: CityPlan) {
    this.checkedPlan = plan;
    this.spots.clear();
    for (const e of this.entries.values()) {
      const { kind, ref } = e.trigger ?? {};
      if (!ref?.startsWith('place.') || this.spotsOf(ref).length) continue;
      const home = this.game.content.place?.(ref)?.district;
      if (!home) continue;
      const old = this.byTrigger.get(`${kind} ${ref}`);
      if (old) old.splice(old.indexOf(e.id), 1);
      if (plan.districts.some((d) => d.id === home)) this.index('enter_district', home, e.id);
      else this.index('do', 'passing', e.id);
    }
  }

  private distance(p: { x: number; y: number; z: number }) {
    const q = this.game.player.position;
    return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  }
}
