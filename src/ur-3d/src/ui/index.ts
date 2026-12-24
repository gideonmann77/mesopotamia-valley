import './style.css';
import type { Action, Game, Lead, Marker, System, UiApi } from '../core/api';
import { todoList } from './todo';
import { Spaced, FogGrid, leadAt, dateLine, groupCrimes, moonName, phaseOf, prettyId, quantity, silverToast, type DayPhase } from './logic';
import { clayTile, h, moonSvg } from './dom';
import { Hud, type BannerSpec } from './hud';
import { MapPanel } from './map';
import { Journal, type Met } from './journal';
import { Menu } from './menu';

export const order = 50;
export function createSystems(): System[] { return [new UiSystem()]; }

type Panel = 'title' | 'pause' | 'map' | 'journal';
const SEE = 60;                       // metres around the player that go onto the map
/** How near a happening must begin to be told of; how near the things to do are marked by themselves. */
const NEWS = 120;
const AUTO: Partial<Record<Lead['kind'], number>> = { happening: NEWS, tavern: 140, game: 90, race: 160 };
/** At most one "Learned" in this many seconds. */
const LESSON_GAP = 45;
const PANEL_KEYS: Action[] = ['pause', 'map', 'journal'];
const PHASE_WORD: Record<DayPhase, string> = { dawn: 'Dawn', noon: 'Noon', dusk: 'Dusk', night: 'Night' };

/** Everything on the screen that is not the world (docs/v2/play.md §10). Sets `game.ui`. */
class UiSystem implements System, UiApi {
  readonly name = 'ui';
  private game!: Game;
  private root!: HTMLElement;
  private hud!: Hud; private map!: MapPanel; private journal!: Journal; private menu!: Menu;
  private black = h('div', 'fade');
  private panel: Panel | null = null;
  private tool = false;
  private started = false;
  private fog!: FogGrid;
  private met = new Map<string, Met>();
  /** Codex entries he has not opened yet, and when the last one was told. */
  private unread = new Set<string>(); private lessons = new Spaced(LESSON_GAP);
  private visited = new Set<string>();
  /** Simulated seconds, and seconds that also run while paused. */
  private simT = 0; private t = 0;
  private queue: Action[] = [];
  private wasDown = new Set<Action>();
  private autos: Marker[] = []; private autoAt = -1;
  private all: Marker[] = [];
  private phase: DayPhase | null = null;
  private quietUntil = 0;
  private wasLocked = false; private unlockedFor = 0;
  private painting = false;

  get modal() { return this.panel !== null; }

  init(game: Game) {
    this.game = game;
    const q = new URLSearchParams(location.search);
    this.tool = q.has('tool');
    this.root = document.getElementById('ui')!;
    this.fog = new FogGrid(game.city.plan.extent);
    this.root.append(this.black);
    this.hud = new Hud(game);
    this.root.prepend(this.hud.el);
    this.root.append(this.hud.over);
    this.map = new MapPanel(game, () => this.fog, () => this.all, this.visited, () => this.todo(() => this.map.list()));
    this.journal = new Journal(game, this.met, this.unread, () => this.close(), () => this.todo(() => this.journal.show()));
    this.menu = new Menu(game, { resume: () => this.close(), begin: (c) => this.begin(c) });
    game.ui = this;
    this.phase = phaseOf(game.clock.hour);

    game.save.register('ui', () => ({ fog: this.fog.save(), met: [...this.met], visited: [...this.visited], hinted: this.hinted, unread: [...this.unread] }), (d) => {
      this.unread.clear(); for (const v of d?.unread ?? []) this.unread.add(v);
      this.hinted = !!d?.hinted; this.going = null; this.freeFor = 0;
      this.fog.load(d?.fog);
      this.met.clear(); for (const [k, v] of d?.met ?? []) this.met.set(k, v);
      this.visited.clear(); for (const v of d?.visited ?? []) this.visited.add(v);
      this.phase = phaseOf(game.clock.hour);
    });
    this.listen();
    if (!this.tool || q.has('ui_title')) this.open('title'); else this.started = true;
    const ui = this;
    if (q.has('ui_demo')) void import('./demo').then((m) => m.startDemo(game, this.hud, { open: (p) => this.open(p), close: () => this.close(true), get fog() { return ui.fog; }, refog: () => { this.fog = new FogGrid(game.city.plan.extent); }, map: this.map, journal: this.journal, menu: this.menu, visited: this.visited, meet: (id, name, words) => this.meet(id, name, words) }, !this.tool));
  }

  private listen() {
    const { events } = this.game, g = this.game;
    events.on('silver-changed', (e) => { if (e.delta) this.toast(silverToast(e.delta, e.why, (n) => g.wallet.format(n)), e.delta > 0 ? 'good' : 'info'); });
    events.on('item-changed', (e) => {
      if (!e.delta) return;
      const good = g.content.good(e.item);
      this.toast(`${e.delta < 0 ? '−' : '+'} ${quantity(Math.abs(e.delta), good?.unit)} · ${good?.name ?? prettyId(e.item)}`, 'info');
    });
    events.on('discovered', (e) => {
      if (e.id.startsWith('person.')) this.meet(e.id, prettyId(e.id), '');
      const c = g.codex.entry(e.id);
      if (!c) return;
      this.unread.add(e.id);
      // One lesson at a time on the screen; the others wait in the journal under their dot.
      if (this.lessons.due(this.simT)) this.hud.toast(c.title, 'codex', this.t, c.mark);
    });
    events.on('npc-spoke', (e) => {
      const n = g.npcs.get(e.npc);
      if (!n?.person) return;
      const p = g.player.position;
      if (Math.hypot(n.position.x - p.x, n.position.z - p.z) < 14) this.meet(n.person, n.name, e.text);
    });
    events.on('district-entered', (e) => this.visited.add(e.district));
    events.on('map-revealed', (e) => { this.fog.reveal(e.x, e.z, e.radius); });
    events.on('happening', (e) => {
      if (e.phase !== 'began') return;
      const p = g.player.position, dx = e.at.x - p.x, dz = e.at.z - p.z, d = Math.hypot(dx, dz);
      if (d > NEWS || g.jobs.active) return;
      this.autoAt = -1;
      this.hud.ping(() => this.liveAt() ?? e.at, this.t);
      // From that side, but near enough to be heard whatever the distance.
      const k = Math.min(1, 7 / (d || 1));
      g.audio.play('lyre_high', { at: { x: p.x + dx * k, y: p.y + 1.6, z: p.z + dz * k }, volume: 0.8 });
    });
    events.on('day-started', () => this.dayBanner());
    events.on('player-arrested', (e) => {
      const f = (n: number) => g.wallet.format(n), j = e.judgment;
      const lines = j?.lines?.map((l) => ({ text: l.text, right: l.grains ? f(l.grains) : '' }))
        ?? groupCrimes(e.crimes).map((c) => ({ text: c.text + (c.count > 1 ? (c.count === 2 ? ', twice' : `, ${c.count} times`) : ''), right: c.value ? `worth ${f(c.value)}` : '' }));
      const shown = lines.length > 7 ? [...lines.slice(0, 6), { text: `and ${lines.length - 6} other matters` }] : lines;
      const foot = [`To pay: ${f(e.fines)}`, j?.taken ? `taken: ${j.taken}` : '', j?.days ? `${j.days} ${j.days === 1 ? 'day' : 'days'} of labour` : '', j?.beaten ? 'and a public beating' : ''].filter(Boolean).join(' · ');
      this.pushBanner({ title: 'The judges have sat', sub: 'at the Dublamah', lines: shown, foot, seconds: 7 + shown.length * 0.6, tone: 'bad' });
    });
    document.addEventListener('pointerlockchange', () => {
      const locked = g.input.locked;
      if (this.wasLocked && !locked && !this.modal && !this.tool && this.started) this.open('pause');
      this.wasLocked = locked;
    });
    // Sliders, Space on a button: the page's own, not the game's.
    this.root.addEventListener('keydown', (e) => {
      const on = e.target as HTMLElement;
      if ((e.code === 'Space' && on.tagName === 'BUTTON') || (on.tagName === 'INPUT' && (e.code === 'Space' || e.code.startsWith('Arrow')))) e.stopPropagation();
    });
    // While paused no fixed step sees the key edges, and a quick tap can fall between two frames: take the keys as they come.
    const keys: Record<string, Action> = { Escape: 'pause', KeyP: 'pause', KeyM: 'map', Tab: 'journal', KeyJ: 'journal' };
    window.addEventListener('keydown', (e) => {
      const a = keys[e.code];
      if (a && !e.repeat && g.paused && !this.wasDown.has(a)) { this.wasDown.add(a); this.queue.push(a); }
    });
    window.addEventListener('keydown', (e) => { if (this.panel === 'map' && e.code === 'KeyC') this.map.centre(); });
  }

  // ───────────── UiApi ─────────────

  subtitle(speaker: string, text: string, seconds?: number) { this.hud.subtitle(speaker, text, seconds, this.simT); }
  overhead(npc: number, speaker: string, text: string, seconds?: number) { this.hud.overhead(npc, speaker, text, seconds, this.simT); }
  toast(text: string, kind: 'info' | 'good' | 'bad' | 'codex' = 'info') { this.hud.toast(text, kind, this.t); }
  banner(title: string, sub?: string, seconds = 4.5) { this.pushBanner({ title, sub, seconds }); }
  objective(text: string | null) { this.hud.objective(text); }
  addMarker(m: Marker) { this.hud.markers.set(m.id, m); }
  removeMarker(id: string) { this.hud.markers.delete(id); }

  private sources = new Map<string, () => Lead[]>();
  private going: Lead | null = null; private hinted = false; private freeFor = 0;
  get heading() { return this.going; }
  leads(source: string, list: () => Lead[]) { this.sources.set(source, list); }
  waypoint(l: Lead | null) { this.going = l && leadAt(l) ? l : null; }
  private allLeads(): Lead[] { return [...this.sources.values()].flatMap((f) => f()); }
  private liveAt() { const l = this.allLeads().find((q) => q.kind === 'happening'); return l ? leadAt(l) : null; }
  private todo(again: () => void) {
    const g = this.game, name = new Map(g.city.plan.districts.map((d) => [d.id, d.name]));
    const where = (l: Lead) => { const p = l.kind === 'today' ? null : leadAt(l), d = p && g.city.districtAt(p.x, p.z); return (d && name.get(d)) || ''; };
    return todoList(this.allLeads(), g.player.position, this.going, where, (l) => { this.waypoint(l); this.refreshMarkers(); again(); });
  }

  private fading: Promise<void> | null = null; private isBlack = false;
  async fade(seconds: number, during?: () => void | Promise<void>): Promise<void> {
    if (this.isBlack) { await during?.(); return; }       // asked for from inside another fade
    while (this.fading) await this.fading;
    const run = async () => {
      const half = Math.max(0.05, seconds / 2);
      this.black.style.transitionDuration = `${half}s`;
      this.black.classList.add('on');
      await sleep(half);
      // On a slow machine the transition may not have drawn yet: nobody may see what happens in the dark.
      this.black.style.transitionProperty = 'none';
      await Promise.race([new Promise((r) => requestAnimationFrame(r)), sleep(0.1)]);
      this.isBlack = true;
      try { await during?.(); } finally {
        this.isBlack = false;
        void this.black.offsetWidth; this.black.style.transitionProperty = '';
        this.black.classList.remove('on');
      }
      await sleep(half);
    };
    const p = run();
    const settled = p.catch(() => { /* the caller hears of it */ }).then(() => { if (this.fading === settled) this.fading = null; });
    this.fading = settled;
    return p;
  }

  private pushBanner(b: BannerSpec) { this.hud.banner(b); }
  private dayBanner() {
    const c = this.game.clock;
    this.quietUntil = this.t + 3;
    this.pushBanner({ title: `Day ${c.day}`, sub: dateLine(c.month, c.dayOfMonth), seconds: 3.6 });
  }
  private meet(id: string, name: string, words: string) {
    const m = this.met.get(id);
    if (m) { if (words) m.words = words; } else this.met.set(id, { name, words, day: this.game.clock.day });
  }

  // ───────────── panels ─────────────

  private open(p: Panel) {
    if (this.panel === p) return;
    this.shut();
    this.panel = p;
    const el = p === 'title' ? this.menu.title : p === 'pause' ? this.menu.pause : p === 'map' ? this.map.el : this.journal.el;
    if (p === 'title') this.menu.buildTitle();
    if (p === 'pause') this.menu.openPause();
    if (p === 'map') { this.reveal(); this.findAutos(true); this.refreshMarkers(); this.map.open(); }
    if (p === 'journal') {
      if (!this.root.style.getPropertyValue('--clay')) this.root.style.setProperty('--clay', `url(${clayTile().toDataURL()})`);
      this.journal.show();
    }
    this.root.append(el);
    this.root.classList.add('modal'); this.root.dataset.panel = p;
    this.setPaused(true);
    this.game.input.exitLock();
  }
  private shut() {
    if (!this.panel) return;
    for (const el of [this.menu.title, this.menu.pause, this.map.el, this.journal.el]) el.remove();
    this.panel = null;
    this.root.classList.remove('modal'); delete this.root.dataset.panel;
  }
  private close(keepFree = false) {
    if (!this.panel || (this.panel === 'title' && !this.started)) return;
    this.shut();
    this.setPaused(false);
    this.unlockedFor = 0;
    if (!this.tool && !keepFree) this.game.input.requestLock();
  }
  private setPaused(v: boolean) {
    if (this.game.paused === v) return;
    this.game.paused = v;
    this.game.events.emit('paused', { paused: v });
  }
  private begin(continued: boolean) {
    if (this.started) return;
    this.started = true;
    if (continued) this.game.save.loadNow();
    const el = this.menu.title.cloneNode(true) as HTMLElement; // leaves slowly while play starts under it
    this.close();
    this.root.append(el); void el.offsetWidth; el.classList.add('leaving'); setTimeout(() => el.remove(), 1200);
    this.dayBanner();
  }

  private act(a: Action) {
    if (this.panel === 'title') return;
    if (a === 'pause') {
      if (!this.panel) this.open('pause');
      else if (this.panel !== 'pause' || !this.menu.back()) this.close();
    } else if ((a === 'map' || a === 'journal') && this.panel !== 'pause') {
      if (this.panel === a) this.close(); else this.open(a);
    }
  }

  /** Arrows, stick and pad buttons move through a panel's buttons. */
  private navigate() {
    const inp = this.game.input, now = new Set<Action>();
    if (inp.move.y > 0.5) now.add('forward'); if (inp.move.y < -0.5) now.add('back');
    if (inp.move.x < -0.5) now.add('left'); if (inp.move.x > 0.5) now.add('right');
    for (const a of ['jump', 'use'] as Action[]) if (inp.down(a)) now.add(a);
    const hit = (a: Action) => now.has(a) && !this.navDown.has(a);
    const by = hit('back') ? 1 : hit('forward') ? -1 : 0, side = hit('right') ? 1 : hit('left') ? -1 : 0;
    if (this.panel === 'journal' && side) this.journal.turn(side);
    if (by && this.panel !== 'map') {
      const list = [...this.root.querySelectorAll<HTMLElement>('.panel button, .panel input')], i = list.indexOf(document.activeElement as HTMLElement);
      list[i < 0 ? 0 : (i + by + list.length) % list.length]?.focus();
    }
    if (hit('jump') || hit('use')) { const f = document.activeElement; if (f instanceof HTMLButtonElement && this.root.contains(f)) f.click(); else if (this.panel === 'title') this.root.querySelector<HTMLElement>('.title .main')?.click(); }
    this.navDown = now;
  }
  private navDown = new Set<Action>();

  // ───────────── time ─────────────

  fixedUpdate(dt: number) {
    this.simT += dt; this.t += dt;
    for (const a of PANEL_KEYS) if (this.game.input.pressed(a)) this.queue.push(a);
    if (this.game.tick % 15 === 0) {
      this.reveal();
      const w = this.going && leadAt(this.going), p = this.game.player.position;
      if (this.going && (!w || Math.hypot(w.x - p.x, w.z - p.z) < 5)) this.going = null; // there, or it is gone
    }
    // The first time he is his own master.
    if (!this.hinted && this.started) {
      this.freeFor = this.game.jobs.active ? 0 : this.freeFor + dt;
      if (this.freeFor > 2) { this.hinted = true; this.hud.tip([h('kbd', '', 'M'), 'map', h('kbd', '', 'Tab'), 'things to do'], this.t); }
    }
  }

  private reveal() {
    const p = this.game.player.position;
    this.fog.reveal(p.x, p.z, SEE);
    const d = this.game.city.districtAt(p.x, p.z);
    if (d) this.visited.add(d);
  }

  update(dt: number) {
    const g = this.game, was = this.panel;
    // The same for a pad's buttons and the tools' virtual keys.
    if (g.paused) { this.t += dt; for (const a of PANEL_KEYS) if (g.input.down(a) && !this.wasDown.has(a)) this.queue.push(a); }
    for (const a of PANEL_KEYS) if (g.input.down(a)) this.wasDown.add(a); else this.wasDown.delete(a);
    if (this.queue.length) { const a = this.queue[0]!; this.queue.length = 0; this.act(a); }

    if (this.panel && this.panel === was) this.navigate();
    if (this.panel === 'map') this.map.update(dt);
    const playing = !this.panel;
    this.hud.update(this.simT, this.t, dt, playing);
    this.whispers();
    // Playing with the pointer free (the browser refused the lock): say how to go on.
    this.unlockedFor = playing && this.started && !this.tool && !g.input.locked && matchMedia('(pointer: fine)').matches ? this.unlockedFor + dt : 0;
    this.hud.showLockHint(this.unlockedFor > 0.7);
    if (this.t - this.autoAt > 1 || this.t < this.autoAt) { this.autoAt = this.t; this.findAutos(); }
    // The camera moves after this system: draw what hangs on it once the frame is done.
    if (!this.painting) { this.painting = true; queueMicrotask(this.paint); }
  }

  private paint = () => {
    this.painting = false;
    if (this.panel) return;
    this.refreshMarkers();
    this.hud.paint(this.t, this.all, true);
  };
  private refreshMarkers() {
    this.all.length = 0;
    for (const m of this.hud.markers.values()) this.all.push(m);
    const me = this.game.player.position, here = (m: Marker) => { const q = typeof m.position === 'function' ? m.position() : m.position; return Math.hypot(q.x - me.x, q.z - me.z) < 15; };
    // At the scene itself its mark would only hang in front of what is said there.
    for (const m of this.autos) if (!(m.kind === 'happening' && !this.panel && here(m))) if ((m.kind !== 'home' && m.kind !== 'donkey') || !this.all.some((x) => x.kind === m.kind)) this.all.push(m);
    const l = this.going;
    // The one he makes for is marked once, not twice.
    if (l) this.all = this.all.filter((m) => m.id !== l.id.replace('job:', 'giver:') && m.id !== `lead.${l.id}`);
    if (l) this.all.push({ id: 'ui.waypoint', kind: 'waypoint', label: l.title, position: () => { const p = leadAt(l) ?? this.game.player.position; return { x: p.x, y: p.y + 2.7, z: p.z }; } });
  }
  /** Home and the player's donkey are always on the compass, whoever does or does not mark them. */
  private findAutos(map = false) {
    this.autos.length = 0;
    const me = this.game.player.position;
    for (const l of this.allLeads()) {
      const p = leadAt(l), reach = AUTO[l.kind];
      if (!p || !reach || (this.game.jobs.active && l.kind !== 'happening') && !map) continue;
      if (map && l.kind !== 'happening' ? !this.fog.seen(p.x, p.z) : Math.hypot(p.x - me.x, p.z - me.z) > reach) continue;
      this.autos.push({ id: `lead.${l.id}`, kind: l.kind as Marker['kind'], label: l.title, position: () => { const q = leadAt(l) ?? p; return { x: q.x, y: q.y + 2.4, z: q.z }; } });
    }
    const plan = this.game.city.plan, b = plan.buildings[plan.home];
    if (b) this.autos.push({ id: 'ui.home', kind: 'home', label: 'Home', position: { x: b.x, y: b.baseY + b.height + 1.5, z: b.z } });
    const a = this.game.animals.all.find((x) => x.mine && !x.ridden);
    if (a) this.autos.push({ id: 'ui.donkey', kind: 'donkey', position: () => ({ x: a.position.x, y: a.position.y + 1.9, z: a.position.z }) });
  }

  private whispers() {
    const c = this.game.clock, ph = phaseOf(c.hour);
    if (ph === this.phase) return;
    this.phase = ph;
    if (!ph || this.t < this.quietUntil || this.tool && !this.started) return;
    const moon = ph === 'dusk' || ph === 'night';
    this.hud.whisper([PHASE_WORD[ph], dateLine(c.month, c.dayOfMonth), moon ? moonName(c.moonAge) : ''].filter(Boolean).join(' · '), this.t, moon ? moonSvg(c.moonAge) : undefined);
  }
}

function sleep(s: number) { return new Promise<void>((r) => setTimeout(r, s * 1000)); }
