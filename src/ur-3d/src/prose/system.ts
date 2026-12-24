import type { Building, CrimeKind, Game, Npc, NpcId, System } from '../core/api';
import { storeSettings } from '../core/settings';
import { hash32, rng } from '../core/rng';
import { Book, KEPT } from './book';
import { READINGS, TYPE_CODEX } from './data/readings';
import { OVERHEARD } from './data/overheard';
import { placeReadings } from './place';
import { readingTime, Stage, type Level, type Moment } from './queue';
import { Things } from './things';
import { flat, hourName, moonName, sights, watchAt, waterSight, WHY, type Deed, type Sight } from './triggers';
import type { Overheard, Piece, Reading } from './types';
import { KEY, ProseView } from './view';

const TICK = 0.25, HUSH = 8, STILL = 20, KIND_GAP = 90, TALK_FAR = 12;
const RICH = 1800, POOR = 6;
const CRIME: Partial<Record<CrimeKind, Deed>> = { theft: 'theft', trespass: 'trespass', sacrilege: 'sacrilege' };

/** The writing over the city: watches what he does and where he stands, and offers a line when there is quiet for it. */
export class Prose implements System {
  readonly name = 'prose';
  readonly stage = new Stage();
  book!: Book;
  things: Things | null = null;
  private g!: Game;
  private view: ProseView | null = null;
  private sights: Sight[] = [];
  private streets: { ax: number; az: number; bx: number; bz: number; w: number; trigger: string }[] = [];
  private t = 0; private due = 0; private slow = 0; private hush = 0;
  private url: Level | null = null;
  private still = { x: 0, z: 0, since: 0, said: -999 };
  private gaze = { key: '', since: 0 };
  private readingAt: { id: string; since: number } | null = null;
  private lastKind = -999; private talkAt = 25; private peak = 0; private hurtAt = -999; private weather: { rain: boolean; mud: boolean } = { rain: false, mud: false };
  private roofs = new Set<number>(); private aboard = 0; private wet = -999; private slept = -1;
  private reply: { id: NpcId; text: string; at: number } | null = null;
  private off: (() => void)[] = [];

  init(game: Game) {
    this.g = game;
    const rand = rng(hash32('prose', game.city.plan.seed)); // its own dice: the city's do not change because of it
    this.book = new Book(rand, (job) => game.jobs.all?.some((j) => j.id === job && j.state === 'done') ?? false);
    this.sights = sights(game.city);
    for (const e of game.city.plan.edges) {
      if (!e.name || !this.book.has('place', `street:${e.name}`)) continue;
      const a = game.city.plan.nodes[e.a]!, b = game.city.plan.nodes[e.b]!;
      this.streets.push({ ax: a.x, az: a.z, bx: b.x, bz: b.z, w: e.width / 2 + 0.6, trigger: `street:${e.name}` });
    }
    game.save.register('prose', () => this.book.save(), (d) => { this.book.load(d); this.stage.reset(); this.view?.hide(); });
    this.listen();
    if (typeof document === 'undefined') return;
    const q = new URLSearchParams(location.search).get('prose');
    if (q === 'off' || q === 'light' || q === 'full') this.url = q;
    this.view = new ProseView(this.book, () => this.level, (l) => this.setLevel(l));
    this.things = new Things(game, placeReadings(game.city, READINGS), (r) => this.readIt(r), () => this.stage.current?.piece.id);
    addEventListener('keydown', this.onKey, true);
    addEventListener('wheel', (e) => { if (this.view?.open) this.view.move(e.deltaY); }, { passive: true });
    // Esc frees the pointer, and the pause panel comes up in our place.
    document.addEventListener('pointerlockchange', () => { if (!document.pointerLockElement && this.view?.open) this.close(); });
  }

  get level(): Level { return this.url ?? this.g.settings.prose ?? 'full'; }
  private setLevel(l: Level) { this.url = null; this.g.settings.prose = l; storeSettings(this.g.settings); this.g.events.emit('settings-changed', {}); }

  private onKey = (e: KeyboardEvent) => {
    const v = this.view!;
    if (v.open) {
      if (e.code === KEY) this.close(); else if (!v.key(e.code)) return;
    } else if (e.code === KEY && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !this.g.ui.modal && !this.g.paused && this.level !== 'off') {
      this.stage.clear(this.t); v.hide(); v.toggle(true);
      this.g.paused = true; this.g.events.emit('paused', { paused: true });
    } else return;
    e.preventDefault(); e.stopImmediatePropagation();
  };
  private close() {
    this.view!.toggle(false);
    if (this.g.ui.modal) return; // another panel has taken over, and the pause with it
    this.g.input.consumeLook(); this.g.paused = false; this.g.events.emit('paused', { paused: false });
  }

  // ───────────── what happens ─────────────

  private listen() {
    const ev = this.g.events, q = <T>(f: (e: T) => void) => (e: T) => { if (this.level !== 'off') f(e); };
    const quiet = (s = HUSH) => { this.hush = Math.max(this.hush, this.t + s); };
    ev.on('district-entered', q((e) => { if (e.district) { this.card(`district:${e.district}`); this.think(`district:${e.district}`, 60); } }));
    ev.on('place-entered', q((e) => { this.card(`place:${e.place}`); this.think(`place:${e.place}`, 60); if (this.feastNow() && this.book.first('feast-seen')) this.did('festival'); }));
    ev.on('crime', q((e) => { const d = CRIME[e.kind]; if (d && (e.by ?? 'player') === 'player') this.did(d); }));
    ev.on('npc-shoved', q((e) => { if (e.by === 'player') this.did('shove'); }));
    ev.on('npc-struck', q((e) => { if (e.by === 'player') this.did('strike'); quiet(4); }));
    ev.on('prop-broken', q((e) => { const p = this.g.player.position; if (Math.hypot(e.at.x - p.x, e.at.z - p.z) < 3) this.did('break'); }));
    ev.on('animal-mounted', q(() => this.did('ride')));
    ev.on('boat-boarded', q(() => { this.did('boat'); this.aboard = this.t; }));
    ev.on('boat-left', q(() => { if (this.t - this.aboard > 45) this.page('event:boat'); }));
    ev.on('player-grabbed', q(() => { this.did('grabbed'); quiet(3); }));
    ev.on('player-loose', q(() => this.did('loose')));
    ev.on('player-arrested', q((e) => { this.did('arrest'); if (e.judgment?.beaten) this.did('beaten'); quiet(6); this.page('event:judged', 150); this.peak = 0; }));
    ev.on('player-down', q(() => { this.did('down'); this.peak = 0; }));
    ev.on('player-respawned', q(() => { quiet(5); this.page('event:down', 120); }));
    ev.on('heat-changed', q((e) => {
      if (e.level === 1 && !e.previous) this.think('heat:1', 12, true);
      if (e.level >= 3) this.book.deeds.add('chased');
      if (e.level) { this.peak = Math.max(this.peak, e.level); return; }
      if (this.peak >= 2) this.think(`heat:over${Math.min(5, this.peak)}`, 60, true);
      if (this.book.deeds.has('chased') && !this.book.deeds.has('chased-told')) { this.book.deeds.add('chased-told'); this.page('event:heat', 150); }
      this.peak = 0;
    }));
    ev.on('job-started', q(() => quiet(12)));
    ev.on('job-step', q(() => quiet()));
    ev.on('job-completed', q((e) => { quiet(7); this.page(`job:${e.job}`, 240); this.did('job_done'); }));
    ev.on('job-failed', q(() => { quiet(7); this.did('job_failed'); }));
    ev.on('silver-changed', q((e) => {
      const d = WHY[e.why] ?? (e.why.startsWith('sold ') ? 'sell' : null);
      if (d) this.did(d);
      if (e.why === 'staked on the squares') { const p = this.g.player.position; this.staked = { x: p.x, z: p.z }; } else if (e.why === 'won on the squares') this.staked = null;
      if (e.grains >= RICH) { this.did('rich'); if (this.book.first('silver-told')) this.page('event:rich', 200); }
      if (e.grains < POOR && e.delta < 0) this.did('poor');
      if (e.why === 'robbed') quiet(4);
    }));
    ev.on('map-revealed', q(() => { quiet(4); this.did('mapped'); }));
    ev.on('weather', (e) => { this.weather = e; });
    ev.on('happening', q((e) => { const p = this.g.player.position; if (Math.hypot(e.at.x - p.x, e.at.z - p.z) < 18) quiet(6); }));
    ev.on('night-fell', q(() => { if (!this.atHome() && this.book.first('night-out')) { this.did('night'); this.page('event:night', 120); } }));
    ev.on('slept', q((e) => { this.slept = e.day; quiet(4); this.did('sleep'); this.morning(e.day); }));
    ev.on('day-started', q((e) => { if (e.day > 1 && this.slept !== e.day && this.slept !== e.day - 1 && this.book.first('slept-out')) this.page('event:nightout', 300); }));
    ev.on('hour', q((e) => this.hour(e.hour, e.day)));
    ev.on('paused', () => { this.hush = Math.max(this.hush, this.t + 1); });
  }

  /** The page he wakes to: a feast's, or the day's, or one of the others. One a day. */
  private morning(day: number) {
    if (!this.book.first(`woke:${day}`)) return;
    const feast = this.feastNow();
    if (feast && this.page(`feast:${feast}`, 300)) return;
    const bands = KEPT.chapter.filter((p) => { const m = /^day:(\d+)-(\d+)$/.exec(p.trigger); return m && day >= +m[1]! && day <= +m[2]! && !this.book.used.has(p.id) && this.book.fits(p); });
    if (bands.length) this.offerPage(bands[0]!, 300); else this.page('wake', 300);
  }
  private feastNow(): string | null {
    const c = this.g.clock, m = this.g.content.calendar?.months.find((x) => x.number === c.month);
    const f = m?.festivals.filter((x) => x.day === c.dayOfMonth && this.book.has('chapter', `feast:${x.id}`)) ?? [];
    return (f.find((x) => !/moon/.test(x.id)) ?? f[0])?.id ?? null;
  }
  private hour(h: number, day: number) {
    const name = hourName(h), c = this.g.clock;
    // Fewer as he gets used to it: every hour of the first days, one in three after.
    if (name && (day <= 3 || this.g.tick % 3 === 0)) this.think(`hour:${name}`, 60, day > 3);
    if (h === 20 || h === 21) { const m = moonName(c.moonAge); if (m && this.book.first(`moon:${day}`)) this.think(`moon:${m}`, 60, true); }
    if (h === 9 && c.dayOfMonth >= 2 && this.book.first(`month:${c.month}`)) this.think(`month:${c.month}`, 60);
    if (h === 11 || h === 14) {
      const m = this.g.content.calendar?.months.find((x) => x.number === c.month)?.weather;
      this.think(this.weather.rain ? 'weather:rain' : this.weather.mud ? 'weather:mud' : m?.hot ? 'weather:heat' : m?.cold ? 'weather:cold' : 'weather:clear', 60);
    }
    // Dawn finds him in the street: the day still has its feast.
    if (h === 7) { const f = this.feastNow(); if (f && this.book.first(`feast:${day}`)) this.page(`feast:${f}`, 300); }
  }

  // ───────────── offers ─────────────

  private spend(p: Piece) { return () => { this.book.spend(p); }; }
  private think(trigger: string, patience: number, again = false) {
    const p = this.book.pick('thought', trigger, again);
    if (p) this.stage.offer({ piece: p, seconds: Math.min(8, readingTime(p.text)), patience, onShow: this.spend(p) }, this.t);
  }
  private did(d: Deed) { if (this.book.has('thought', `do:${d}`)) this.think(`do:${d}`, 45); }
  private card(trigger: string): boolean {
    if (this.level === 'light' && !/^(place|district|name):/.test(trigger)) return false;
    const p = this.book.pick('place', trigger);
    if (!p) return false;
    this.stage.offer({ piece: p, seconds: readingTime(p.text), patience: 14, onShow: this.spend(p) }, this.t);
    return true;
  }
  private page(trigger: string, patience = 120) { const p = this.book.pick('chapter', trigger); if (p) this.offerPage(p, patience); return !!p; }
  private offerPage(p: Piece, patience: number) { this.stage.offer({ piece: p, seconds: readingTime(p.text), patience, onShow: this.spend(p) }, this.t); }
  /** Reading is his own choice, so it goes before everything, and may be done twice. */
  private readIt(r: Reading) {
    this.stage.offer({ piece: r, seconds: readingTime(`${r.line ?? ''} ${r.text}`), patience: 2, onShow: () => {
      this.book.spend(r);
      const c = TYPE_CODEX[r.type]; if (c && this.book.first(`codex:${c}`)) this.g.codex.discover(c);
    } }, this.t);
  }

  // ───────────── four times a second ─────────────

  fixedUpdate(dt: number) {
    this.t += dt;
    if (this.t < this.due) return;
    this.due = this.t + TICK;
    const lv = this.level, before = this.stage.current;
    if (lv === 'off') { if (before || this.things) { this.stage.reset(); this.view?.hide(); this.things?.clear(); } return; }
    this.stage.level = lv;
    if (this.t >= this.slow) { this.slow = this.t + 1; this.things?.refresh(); this.around(); }
    this.watch();
    const m = this.moment(), now = this.stage.tick(this.t, m);
    if (now !== before) { if (now) this.view?.show(now.piece); else this.view?.hide(); }
    if (lv === 'full') this.street(m);
  }
  private moment(): Moment {
    const g = this.g, p = g.player, mode = p.mode;
    if (p.health < this.lastHealth) this.hurtAt = this.t;
    this.lastHealth = p.health;
    return {
      blocked: this.talking() || g.heat.level >= 2 || !!g.heat.struggle || !!g.ui.modal || mode === 'down' || mode === 'seized' || mode === 'sleeping' || mode === 'cutscene' || this.t - this.hurtAt < 5 || (g.npcs.pursuers?.().length ?? 0) > 0,
      hushed: this.t < this.hush || (this.view?.busy() ?? false),
      job: !!g.jobs.active, running: p.sprinting, x: p.position.x, z: p.position.z,
    };
  }
  private lastHealth = 100;
  /** Where he put silver on the squares and has not yet won it back. Leaving the board without it is losing. */
  private staked: { x: number; z: number } | null = null;
  /** In conversation (src/talk, if it is there): the glass belongs to the two of them. */
  private talking() { return (this.g.system?.<System & { state?: { with: unknown } }>('talk')?.state?.with ?? null) !== null; }
  private atHome() { return this.g.city.buildingAt(this.g.player.position.x, this.g.player.position.z) === this.g.city.plan.home; }

  /** Where he stands, what he looks at, and whether he has stopped to look at it. */
  private watch() {
    const g = this.g, p = g.player, at = p.position;
    if (p.mode === 'swimming') { this.did('swim'); this.wet = this.t; }
    // stillness
    const s = this.still;
    if (Math.hypot(at.x - s.x, at.z - s.z) > 1.2) { s.x = at.x; s.z = at.z; s.since = this.t; }
    else if (this.level === 'full' && this.t - s.since > STILL && this.t - s.said > 50 && this.stage.ready('thought', this.t) && !this.stage.waiting('thought')) { s.said = this.t; s.since = this.t; this.think(`idle:${this.idleSpot()}`, 6, true); }
    // something written, looked at for a second and a half
    const l = this.things?.looked()?.spot.reading ?? null;
    if (!l || this.stage.current?.piece.id === l.id) this.readingAt = l && this.readingAt?.id === l.id ? this.readingAt : null;
    else if (this.readingAt?.id !== l.id) this.readingAt = { id: l.id, since: this.t };
    else if (this.t - this.readingAt.since >= 1.5 && !this.book.found.has(l.id)) { this.readingAt.since = Infinity; this.readIt(l); }
    // a building, looked at for two
    const b = this.facing(), key = b ? this.cardFor(b) : '';
    if (key !== this.gaze.key) this.gaze = { key, since: this.t };
    else if (key && this.t - this.gaze.since >= 2) {
      this.gaze.since = Infinity;
      const kind = key.startsWith('kind:');
      if (!kind || this.t - this.lastKind > KIND_GAP) { if (this.card(key) && kind) this.lastKind = this.t; }
    }
  }
  /** The building in front of him, within a street's width or two. */
  private facing(): Building | null {
    const c = this.g.city, { eye } = this.g.player, f = this.g.player.forward(), here = c.buildingAt(eye.x, eye.z);
    if (Math.abs(f.y) > 0.75) return null;
    for (let d = 1; d <= 18; d += 1) {
      const i = c.buildingAt(eye.x + f.x * d, eye.z + f.z * d);
      if (i < 0 || i === here) continue;
      const b = c.plan.buildings[i]!, y = eye.y + f.y * d;
      if (y < b.baseY + b.height + 1.2 && y > b.baseY - 1) return b;
    }
    return null;
  }
  private cardFor(b: Building): string {
    const k = [b.place && `place:${b.place}`, b.name && `name:${b.name}`, `kind:${b.kind}@${b.district}`, `kind:${b.kind}`];
    // A named place has its own card or none: "a shop" would be a poor thing to say of Ea-nāṣir's.
    for (const x of b.place ? k.slice(0, 2) : k) if (x && this.book.pick('place', x)) return x;
    return '';
  }
  private idleSpot(): string {
    const g = this.g, at = g.player.position, up = at.y - g.city.heightAt(at.x, at.z), in_ = g.city.buildingAt(at.x, at.z);
    const near = (kinds: string[], r: number) => g.city.plan.anchors.some((a) => kinds.includes(a.kind) && Math.hypot(a.x - at.x, a.z - at.z) < r);
    if (this.t % 4 < 1) return 'any';
    if (up > 9) return 'heights';
    if (up > 2.2) return 'roof';
    if (in_ === g.city.plan.home) return 'home';
    if (in_ >= 0 && g.city.plan.buildings[in_]!.kind === 'tavern') return 'tavern';
    if (near(['shrine'], 6) || (in_ >= 0 && g.city.plan.buildings[in_]!.kind === 'chapel')) return 'shrine';
    if (g.clock.isNight()) return 'dark';
    if ([[4, 0], [-4, 0], [0, 4], [0, -4]].some(([x, z]) => g.city.waterAt(at.x + x!, at.z + z!))) return 'water';
    if (near(['stall'], 7)) return 'market';
    return g.city.districtAt(at.x, at.z) ?? 'any';
  }

  /** Once a second: the street, the water, the great sights, the roofs. */
  private around() {
    const g = this.g, p = g.player, at = p.position, c = g.city;
    if (this.stage.ready('place', this.t) && !this.stage.waiting('place') && this.level === 'full') {
      const s = this.streets.find((e) => near(at, e) < e.w && this.book.pick('place', e.trigger));
      if (!s || !this.card(s.trigger)) {
        const w = c.waterAt(at.x + p.forward().x * 8, at.z + p.forward().z * 8);
        if (!(w && this.card(`water:${w.id}`)) && !(c.plan.wall.breaches.some((b) => flat(b, at) < 16) && this.card('breach'))) { const t = c.plan.wall.gates.find((x) => flat(x, at) < 18); if (t) this.card(`gate:${t.id}`); }
      }
    }
    const up = at.y - c.heightAt(at.x, at.z), b = c.buildingAt(at.x, at.z);
    if (p.grounded && b >= 0 && up > 2.2) {
      this.did(b === c.plan.home ? 'roof' : 'roof_other');
      if (b !== c.plan.home) { this.roofs.add(b); if (this.roofs.size === 6) this.page('event:roofs', 90); }
    }
    if (this.staked && flat(at, this.staked) > 4) { this.staked = null; this.did('squares_lost'); }
    if (this.book.pick('thought', 'do:donkey_own') && g.animals?.all?.some((a) => a.mine)) this.did('donkey_own');
    if (this.stage.waiting('thought') || !this.stage.ready('thought', this.t)) return;
    const seen = this.sees();
    if (seen) this.think(`see:${seen}`, 20);
  }
  private sees(): string | null {
    const g = this.g, { eye } = g.player, f = g.player.forward();
    for (const s of this.sights) {
      const dx = s.x - eye.x, dy = s.y - eye.y, dz = s.z - eye.z, d = Math.hypot(dx, dy, dz);
      if (d > s.range || d < 4 || (dx * f.x + dy * f.y + dz * f.z) / d < 0.93 || !this.book.pick('thought', `see:${s.id}`)) continue;
      const hit = g.physics.raycast(eye, { x: dx / d, y: dy / d, z: dz / d }, Math.max(1, d - 8), 1);
      if (!hit) return s.id;
    }
    for (let d = 12; d <= 90; d += 13) {
      const x = eye.x + f.x * d, z = eye.z + f.z * d, w = g.city.waterAt(x, z), id = w && waterSight(w.id);
      if (!id || !this.book.pick('thought', `see:${id}`)) continue;
      const dy = w.level - eye.y, l = Math.hypot(f.x * d, dy, f.z * d);
      if (!g.physics.raycast(eye, { x: (f.x * d) / l, y: dy / l, z: (f.z * d) / l }, l - 2, 1)) return id;
    }
    return null;
  }

  // ───────────── the talk of the street ─────────────

  private street(m: Moment) {
    const g = this.g;
    if (this.reply && this.t >= this.reply.at) { const r = this.reply; this.reply = null; if (this.stage.current && this.onScreen(g.npcs.get(r.id))) g.npcs.say(r.id, r.text, { ambient: true, seconds: 3.2 }); }
    // Never at the bottom of the glass: without labels over their heads they keep their peace.
    if (this.t < this.talkAt || !g.ui.overhead || m.blocked || m.hushed || m.job || this.stage.waiting('overheard') || this.stage.waiting('aside')) return;
    this.talkAt = this.t + 4;
    const aside = this.stage.ready('aside', this.t) && this.standing();
    if (aside) {
      const who = this.speakers(8).find((n) => n.role !== 'slave' || aside !== 'thief'), p = who && this.book.pick('aside', `him:${aside}`, true);
      if (who && p) { this.speak(who, p); return; }
    }
    if (m.running || !this.stage.ready('overheard', this.t)) return;
    const pick = this.exchange();
    if (pick) this.speak(pick.a, pick.line, pick.b);
  }
  private speak(a: Npc, p: Piece, b?: Npc) {
    const reply = (p as Overheard).reply, first = 1.8 + p.text.length * 0.05;
    this.stage.offer({ piece: p, seconds: first + (reply ? 3.4 : 0.4), patience: 1, onShow: () => {
      this.book.spend(p);
      this.g.npcs.say(a.id, p.text, { ambient: true, seconds: first + 0.4 });
      if (reply && b) this.reply = { id: b.id, text: reply, at: this.t + first };
    } }, this.t);
  }
  /** In front of him, near, and in plain sight. */
  private onScreen(n: Npc | null, far = TALK_FAR): n is Npc {
    if (!n || !n.active || n.indoors) return false;
    const { eye } = this.g.player, f = this.g.player.forward(), dx = n.position.x - eye.x, dy = n.position.y + 1.5 - eye.y, dz = n.position.z - eye.z, d = Math.hypot(dx, dy, dz);
    if (d > far || (dx * f.x + dz * f.z) / (Math.hypot(dx, dz) || 1) < 0.8) return false;
    return !this.g.physics.raycast(eye, { x: dx / d, y: dy / d, z: dz / d }, Math.max(0.1, d - 0.5), 1);
  }
  private speakers(far = TALK_FAR): Npc[] {
    return this.g.npcs.near(this.g.player.position, far, (n) => !n.scripted && (n.state === 'idle' || n.state === 'talking' || n.state === 'working') && this.onScreen(n, far));
  }
  private exchange(): { a: Npc; b?: Npc; line: Overheard } | null {
    const folk = this.speakers(), here = this.g.city.districtAt(this.g.player.position.x, this.g.player.position.z) ?? '', w = watchAt(this.g.clock.hour), month = this.g.clock.month;
    const grown = folk.filter((n) => n.role !== 'child'), pairs: [Npc, Npc][] = [];
    for (const a of grown) for (const b of grown) if (a !== b && flat(a.position, b.position) < 3.5) pairs.push([a, b]);
    const fits = (o: Overheard, a: Npc, b?: Npc) => (!!o.reply === !!b) && (!o.where || o.where.includes(here)) && (!o.when || o.when.includes(w)) && (!o.months || o.months.includes(month))
      && (!o.who || (o.who.includes(a.role) && (!b || o.who.includes(b.role)))) && (!o.sex || (a.looks.sex === o.sex && (!b || b.looks.sex === o.sex)));
    const all: { a: Npc; b?: Npc; line: Overheard }[] = [];
    const add = (a: Npc, b?: Npc) => { for (const o of OVERHEARD) if (!this.book.used.has(o.id) && fits(o, a, b)) all.push({ a, b, line: o }); };
    const pair = pairs[Math.floor(this.g.rand() * pairs.length)], one = folk[Math.floor(this.g.rand() * folk.length)];
    if (pair) add(...pair); else if (one) add(one);
    if (!all.length) return null;
    // What belongs to this place and hour before what could be said anywhere.
    const own = all.filter((x) => x.line.where || x.line.when || x.line.who || x.line.months), from = own.length && this.g.rand() < 0.75 ? own : all;
    return from[Math.floor(this.g.rand() * from.length)]!;
  }
  /** What there is to remark on in him just now, or null. */
  private standing(): string | null {
    const g = this.g, p = g.player, at = p.position, up = at.y - g.city.heightAt(at.x, at.z), can: string[] = [];
    if (g.heat.level === 1) return 'heat';
    if (p.boat !== null) return 'boat';
    if (p.mount !== null) return 'ride';
    if (up > 2.2 && !this.atHome() && g.city.buildingAt(at.x, at.z) >= 0) return 'roof';
    if (p.sprinting) return 'running';
    if (this.t - this.wet < 25) can.push('wet');
    if (p.health < 45) can.push('hurt');
    if ((p.tipsy ?? 0) > 0.35) can.push('drunk');
    if (g.props?.held) can.push('carry');
    if (p.armed) can.push('armed');
    if (p.crouching) can.push('crouch');
    if (g.wallet.grains >= RICH) can.push('rich');
    if (g.clock.isNight()) can.push('night');
    if ((g.heat.record ?? []).some((c) => c.kind === 'theft')) can.push('thief');
    const n = this.speakers(8)[0];
    if (n && n.regard > 25) can.push('warm'); else if (n && n.regard < -20) can.push('cold');
    return can.length ? can[Math.floor(g.rand() * can.length)]! : null;
  }

  /** For tools and tests. */
  get state() {
    const c = this.stage.current;
    return { level: this.level, t: this.t, showing: c ? { kind: c.piece.kind, id: c.piece.id, text: c.piece.text, trigger: c.piece.trigger } : null, read: this.book.count('reading'), of: KEPT.reading.length, open: this.view?.open ?? false,
      spots: this.things?.lying.map((l) => ({ id: l.spot.reading.id, type: l.spot.reading.type, on: l.spot.on, x: l.spot.x, y: l.spot.y, z: l.spot.z, nx: l.spot.nx, nz: l.spot.nz, out: !!l.mesh, at: l.at && { x: l.at.x, y: l.at.y, z: l.at.z } })) ?? [] };
  }
}
const near = (p: { x: number; z: number }, e: { ax: number; az: number; bx: number; bz: number }) => {
  const dx = e.bx - e.ax, dz = e.bz - e.az, t = Math.max(0, Math.min(1, ((p.x - e.ax) * dx + (p.z - e.az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(p.x - e.ax - dx * t, p.z - e.az - dz * t);
};
