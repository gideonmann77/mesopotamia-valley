import { byPlayer } from './heat-util';
import { Layer, type Building, type CityPlan, type CodexApi, type CodexEntry, type Game, type Npc, type NpcId, type System } from '../core/api';

/** What one act teaches beyond its first lesson comes to mind later, one at a time. */
const GAP = 60;
/** How often it looks round for things to see (2 Hz). */
const EVERY = 0.5;
/** Seeing is looking at the thing itself, this near, for this long. */
const SEE_RADIUS = 12;
const SEE_SECONDS = 2;
/** He looks at what is this near the middle of his view (radians), or at what is bigger than that. */
const GAZE = 0.21;
const MEET_RADIUS = 6;
/** Faster than this he goes past; he does not stop to listen. */
const LISTENING = 1.5;
/** Silver and goods changing hands within this time are one bargain. */
const BARGAIN = 1;
/** Hours after which the next talk he has brings up something everybody knows. */
const MUSING_HOURS = [12, 18];

/** Notes on the game itself: nothing in the street teaches them. They stand in the journal's About section from the start. */
export const isAbout = (e: CodexEntry) => e.topic === 'record' || e.id === 'codex.prices_averages';

/**
 * What the player has found out (docs/v2/play.md §9). A find means that he did something, was
 * told it, read it, or stopped to look at it; being near is not enough. How each entry is found is in the data
 * (`trigger`, see src/content/README.md); this turns what happens in the world into finds.
 */
export class Codex implements System, CodexApi {
  readonly name = 'codex';
  readonly met = new Set<string>();
  readonly found: CodexEntry[] = [];
  readonly about: CodexEntry[] = [];
  /** Things found that are no lessons (`addEntry`). */
  readonly kept: CodexEntry[] = [];
  keptOf = 0;
  private game!: Game;
  private entries = new Map<string, CodexEntry>();
  private have = new Set<string>();
  /** Learned in one act with something else, and still to come to mind. */
  private waiting: string[] = [];
  /** `${kind} ${ref}` → entries; 'do' and 'start' are both occasions. */
  private byTrigger = new Map<string, string[]>();
  /** What must be stood near, and for how long he has. */
  private sights: { id: string; kind: 'see' | 'overhear'; ref: string; dwell: number }[] = [];
  private spots = new Map<string, { x: number; y: number; z: number; r: number }[]>();
  /** What belongs to a place this city lacks: told by the people of its district. */
  private lore = new Map<string, string[]>();
  /** Something everybody knows is due at the next talk. */
  private musing = false; private toldAt = -GAP;
  private checkedPlan: CityPlan | null = null;
  private now = 0;
  private quietUntil = 0;
  private look = 0;
  private last = { spend: -99, earn: -99, gain: -99, lose: -99 };

  get total() { return this.entries.size; }
  has(id: string) { return this.have.has(id) || this.kept.some((e) => e.id === id) || this.about.some((e) => e.id === id); }
  entry(id: string) { return this.entries.get(id) ?? this.kept.find((e) => e.id === id) ?? this.about.find((e) => e.id === id) ?? null; }
  addEntry(e: CodexEntry) { if (!this.entry(e.id)) this.kept.push({ ...e }); }

  init(game: Game) {
    this.game = game;
    game.codex = this;
    for (const e of game.content.codex) {
      if (isAbout(e)) { this.about.push(e); continue; }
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
    this.game.events.emit('discovered', { id });
  }

  fixedUpdate(dt: number) {
    this.now += dt;
    if (this.waiting.length && this.now >= this.quietUntil) { this.quietUntil = this.now + GAP; this.discover(this.waiting.shift()!); }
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
      if (MUSING_HOURS.includes(e.hour)) this.musing = true;
    });
  }

  private heard(id: NpcId) {
    const n = this.game.npcs.get(id), g = this.game;
    if (!n || this.distance(n.position) > MEET_RADIUS) return;
    if (n.person) this.met.add(n.person);
    const v = g.player.velocity, stands = Math.hypot(v.x, v.z) < LISTENING;
    // Said to his face, or listened to; a word caught in passing teaches nothing.
    const told = this.talkingTo() === id || (stands && this.looksAt(n.position.x, n.position.y + 1.5, n.position.z, 0.3));
    if (told && n.person) this.fire('meet', n.person);
    if (told || stands) this.overheard(n);
    if (this.talkingTo() !== id || this.now - this.toldAt < GAP) return;
    this.toldAt = this.now;
    this.occasion('spoken');
    const here = g.city.districtAt(g.player.position.x, g.player.position.z);
    const news = (here ? this.lore.get(here) : undefined)?.find((e) => this.isNew(e)) ?? (this.musing ? this.byTrigger.get('do passing')?.find((e) => this.isNew(e)) : undefined);
    if (!news) return;
    if (!(here && this.lore.get(here)?.includes(news))) this.musing = false;
    this.discover(news);
  }
  private talkingTo(): NpcId | null { return (this.game.system?.('talk') as { state?: { with: NpcId | null } } | null)?.state?.with ?? null; }
  private overheard(n: Npc) {
    for (const s of this.sights) {
      if (s.kind !== 'overhear' || !this.isNew(s.id)) continue;
      if (s.ref.startsWith('person.') ? n.person === s.ref : s.ref.startsWith('role:') ? n.role === s.ref.slice(5) : this.isNear(s.ref)) { this.learn([s.id]); return; }
    }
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
  private fire(kind: string, ref: string) { this.learn((this.byTrigger.get(`${kind} ${ref}`) ?? []).filter((id) => this.isNew(id))); }
  /** The first at once, for it belongs to this moment; the rest in their own time. */
  private learn(ids: string[]) {
    const [first, ...rest] = ids;
    if (!first) return;
    this.waiting.push(...rest);
    if (rest.length) this.quietUntil = Math.max(this.quietUntil, this.now + GAP);
    this.discover(first);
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
    const eye = this.eye(), near = this.game.npcs.near(this.game.player.position, SEE_RADIUS, (n) => n.state !== 'sleeping');
    for (const s of this.sights) {
      if (s.kind !== 'see' || !this.isNew(s.id)) continue;
      const person = s.ref.startsWith('person.'), role = s.ref.startsWith('role:');
      const seen = person || role
        ? near.some((n) => (person ? n.person === s.ref : n.role === s.ref.slice(5)) && this.looksAt(n.position.x, n.position.y + 1.2, n.position.z, 0.3))
        : this.spotsOf(s.ref).some((q) => Math.hypot(q.x - eye.x, q.z - eye.z) - q.r <= SEE_RADIUS && this.looksAt(q.x, q.y + 0.9, q.z, q.r));
      s.dwell = seen ? s.dwell + EVERY : 0;
      if (s.dwell >= SEE_SECONDS) this.learn([s.id]);
    }
  }

  private eye() { return this.game.player.eye ?? this.game.player.position; }
  /** Is this what he looks at, with nothing in between? `r`: how big it is. */
  private looksAt(x: number, y: number, z: number, r: number): boolean {
    const { player, physics } = this.game, e = this.eye(), dx = x - e.x, dy = y - e.y, dz = z - e.z, flat = Math.hypot(dx, dz);
    if (flat < Math.max(r, 0.3)) return true;
    const f = player.forward(), l = Math.hypot(f.x, f.z) || 1, off = Math.acos(Math.min(1, Math.max(-1, (dx * f.x + dz * f.z) / (flat * l))));
    if (off > Math.max(GAZE, Math.atan2(r * 0.7, flat))) return false;
    const clear = Math.hypot(dx, dy, dz) - r - 1;
    return clear < 0.2 || !physics?.raycast(e, { x: dx, y: dy, z: dz }, clear, Layer.World);
  }

  private isNear(ref: string): boolean {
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
      for (const a of city.plan.anchors) if (a.kind === kind) spots.push({ x: a.x, y: a.y, z: a.z, r: 0 });
    } else {
      const size = (b: Building) => Math.min(b.hx, b.hz);
      const at = city.place(ref);
      if (at) spots.push({ x: at.building.x, y: at.building.baseY, z: at.building.z, r: size(at.building) });
      for (const b of city.plan.buildings) if (b.place === ref && b !== at?.building) spots.push({ x: b.x, y: b.baseY, z: b.z, r: size(b) });
      for (const l of [...city.plan.landmarks, ...city.plan.anchors]) if (l.place === ref) spots.push({ x: l.x, y: city.heightAt(l.x, l.z), z: l.z, r: 0 });
    }
    this.spots.set(ref, spots);
    return spots;
  }

  /** What belongs to a place this city does not have is told by people of the place's district instead, or anywhere. */
  private checkPlaces(plan: CityPlan) {
    this.checkedPlan = plan;
    this.spots.clear(); this.lore.clear();
    for (const e of this.entries.values()) {
      const { kind, ref } = e.trigger ?? {};
      if (!ref?.startsWith('place.') || this.spotsOf(ref).length) continue;
      const home = this.game.content.place?.(ref)?.district;
      if (!home) continue;
      const old = this.byTrigger.get(`${kind} ${ref}`);
      if (old) old.splice(old.indexOf(e.id), 1);
      if (plan.districts.some((d) => d.id === home)) { const l = this.lore.get(home); if (l) l.push(e.id); else this.lore.set(home, [e.id]); }
      else this.index('do', 'passing', e.id);
    }
  }

  private distance(p: { x: number; y: number; z: number }) {
    const q = this.game.player.position;
    return Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z);
  }
}
