import type { Game, JobInfo, JobsApi, JobState, NpcId, System, Vec3 } from '../core/api';
import type { Exit, JobDef, Step } from './types';
import { inView, Leavers, place, Run, Speech } from './run';
import { door, flat, yawTo } from './where';
import { Guide } from './guide';

/** What every other job waits for; let go, skipped, or absent from an old save, it counts as done. */
const OPENING = 'opening';
const NAME = 'Nūr-Sîn';
const CALL = 10, LEFT = 18;

class Info implements JobInfo {
  objective?: string;
  state: JobState = 'hidden';
  constructor(readonly def: JobDef) {}
  get id() { return this.def.id; }
  get title() { return this.def.title; }
  get giver() { return this.def.giver; }
  get source() { return this.def.source; }
  get blurb() { return this.def.blurb; }
}

/** Someone with work to give: the real person where his day has him, or one called to his door. */
interface Offer { def: JobDef; npc: NpcId; standIn: boolean; called: boolean; ordered: boolean; speech: Speech }

interface Saved { done: Record<string, number>; failed: Record<string, number>; opened: boolean; active?: { id: string; step: string; vars: Record<string, any> } | null }

export interface JobsOptions {
  defs: JobDef[];
  /** Small street work, drawn afresh each day. */
  errands?: (g: Game, day: number) => JobDef[];
  /** The job a new game begins with. */
  opening?: string | null;
}

/** Offers, runs and remembers jobs (docs/v2/play.md §7). */
export class JobsSystem implements System, JobsApi {
  readonly name = 'jobs';
  run: Run | null = null;
  private game!: Game;
  private infos = new Map<string, Info>();
  private list: Info[] = [];
  private offers = new Map<string, Offer>();
  private done: Record<string, number> = {};
  private failed: Record<string, number> = {};
  private opened = false;
  private point: Saved['active'] = null;
  private resume: Saved['active'] = null;
  private leavers!: Leavers; private guide!: Guide;
  private t = 0;
  private errandDay = -1;
  private rest = 0;

  constructor(private opts: JobsOptions) { for (const d of opts.defs) this.enlist(d); }
  private enlist(d: JobDef) { const i = new Info(d); this.infos.set(d.id, i); this.list.push(i); }

  init(game: Game) {
    this.game = game; game.jobs = this;
    this.leavers = new Leavers(game);
    this.guide = new Guide(game, () => [...this.offers.values()].map((o) => ({ def: o.def, at: () => game.npcs.get(o.npc)?.position ?? this.spotFor(o.def) })));
    game.ui.leads?.('jobs', () => (this.run ? [] : this.guide.leads()));
    game.save.register('jobs', () => this.toSave(), (d) => this.fromSave(d));
    if (!this.opts.opening) this.done[OPENING] = 0;
    game.events.on('game-loaded', () => { this.opened = true; if (this.resume?.id !== OPENING && this.run?.def.id !== OPENING) this.done[OPENING] ??= 0; });
    game.events.on('player-arrested', () => { if (this.run) this.lose('The judges have had you.'); });
    game.events.on('player-down', () => { const s = this.step(); if (!s) return; if (s.outs['down']) this.go('down'); else this.lose('You were put down in the dust.'); });
    game.events.on('slept', () => { this.rest = 1; });
  }

  // ── JobsApi ──
  get all(): readonly JobInfo[] { return this.list; }
  get active(): JobInfo | null { return this.run ? this.infos.get(this.run.def.id)! : null; }
  def(id: string) { return this.infos.get(id)?.def ?? null; }

  start(id: string): boolean {
    const i = this.infos.get(id);
    if (!i || this.run) return false;
    this.begin(i, null);
    return true;
  }
  abandon() { if (this.run) this.finish('failed', 'You let it go.', 0, true); }
  complete(id: string) {
    const i = this.infos.get(id);
    if (!i) return;
    if (this.run?.def.id === id) { this.finish('done', '', i.def.pay ?? 0); return; }
    this.done[id] = this.game.clock.day; delete this.failed[id]; this.refresh();
    this.game.events.emit('job-completed', { job: id });
  }

  // ── running ──
  private step(): Step | null { return this.run ? this.run.def.steps[this.run.step] ?? null : null; }

  private begin(i: Info, from: Saved['active']) {
    for (const o of [...this.offers.values()]) this.withdraw(o);
    const run = (this.run = new Run(this.game, i.def, this.leavers));
    if (from) run.vars = structuredClone(from.vars);
    delete this.failed[i.id];
    i.state = 'active';
    this.guide.reset(); if (this.game.ui.heading?.kind === 'giver') this.game.ui.waypoint?.(null);
    this.point = null;
    this.game.events.emit('job-started', { job: i.id });
    this.enter(from && i.def.steps[from.step] ? from.step : i.def.first);
  }

  private enter(id: string) {
    const run = this.run!, s = run.def.steps[id];
    if (!s) { console.error(`[jobs] ${run.def.id}: no step "${id}"`); this.lose('Nothing came of it.'); return; }
    run.step = id;
    if (s.checkpoint || !this.point) this.point = { id: run.def.id, step: id, vars: structuredClone(run.vars) };
    this.guard(() => s.enter?.(run));
    if (this.run !== run || run.step !== id) return;
    this.guard(() => { if (s.marker !== undefined) run.mark('goal', s.marker); this.tell(s); });
    if (this.run !== run || run.step !== id) return;
    this.game.events.emit('job-step', { job: run.def.id, step: id });
  }

  private tell(s: Step) {
    const run = this.run!, i = this.infos.get(run.def.id)!, text = (typeof s.objective === 'function' ? s.objective(run) : s.objective) ?? undefined;
    if (text === i.objective) return;
    i.objective = text;
    this.game.ui.objective(text ?? null);
  }

  /** Take a named exit of the current step. */
  private go(out: string) {
    const run = this.run!, s = this.step()!, exit: Exit | undefined = s.outs[out];
    this.guard(() => s.leave?.(run));
    if (this.run !== run) return;
    run.endStep();
    const by = run.def.regard?.[out];
    if (by) run.regard(run.def.giver, by);
    if (exit === undefined) { console.error(`[jobs] ${run.def.id}/${run.step}: no exit "${out}"`); this.lose('Nothing came of it.'); } else if (typeof exit === 'string') this.enter(exit);
    else if ('fail' in exit) this.lose(exit.fail);
    else this.finish('done', exit.done, exit.pay ?? run.def.pay ?? 0);
  }

  private lose(reason: string) {
    const run = this.run;
    if (!run) return;
    if (run.def.retry === 'now' && this.point && (run.vars.tries = (run.vars.tries ?? 0) + 1) < 6) {
      const tries = run.vars.tries, p = this.point, i = this.infos.get(run.def.id)!;
      run.end(); this.run = null;
      this.game.ui.toast(reason, 'bad');
      i.objective = undefined;
      this.begin(i, { ...p, vars: { ...p.vars, tries } });
      return;
    }
    this.finish('failed', reason, 0);
  }

  private finish(how: 'done' | 'failed', text: string, pay: number, quiet = false) {
    const run = this.run!, i = this.infos.get(run.def.id)!, g = this.game, day = g.clock.day;
    run.end();
    this.run = null; this.point = null;
    i.objective = undefined;
    this.rest = 4; if (i.id === OPENING) this.guide.reset(true);
    if (how === 'done') {
      this.done[i.id] = day; delete this.failed[i.id]; i.state = 'done';
      if (!run.def.regard?.['done']) run.regard(run.def.giver, 10); else run.regard(run.def.giver, run.def.regard['done']);
      if (pay) g.wallet.add(pay, run.def.title);
      g.ui.banner(i.title, [text, pay ? g.wallet.format(pay) : ''].filter(Boolean).join('  ·  '), 5);
      g.events.emit('job-completed', { job: i.id });
    } else {
      if (i.id === OPENING) this.done[i.id] = day; else this.failed[i.id] = day;
      i.state = 'failed';
      if (!quiet) g.ui.banner(i.title, `${text}  ·  Ask again tomorrow`, 5);
      g.events.emit('job-failed', { job: i.id, reason: text });
    }
  }

  private guard(f: () => void) {
    try { f(); } catch (e) { console.error(`[jobs] ${this.run?.def.id}/${this.run?.step}`, e); if (this.run) this.finish('failed', 'Nothing came of it.', 0); }
  }

  // ── offering ──
  available(d: JobDef): boolean {
    const g = this.game, c = g.clock, [from, to] = d.hours ?? [6, 20];
    if (d.id === this.opts.opening || this.run) return false;
    if (d.id in this.done && !(d.repeat && this.done[d.id]! < c.day)) return false;
    if (d.id in this.failed && this.failed[d.id]! >= c.day) return false;
    if ((d.after ?? 0) > Math.max(this.jobsDone(), c.day - 1) || d.needs?.some((n) => !(n in this.done))) return false;
    if (from <= to ? c.hour < from || c.hour >= to : c.hour < from && c.hour >= to) return false;
    return d.when ? d.when(g) : true;
  }

  private jobsDone() { let n = 0; for (const id in this.done) if (this.infos.get(id)?.def.kind !== 'errand' && id !== OPENING) n++; return n; }

  private refresh() {
    const givers = new Set<string>();
    for (const i of this.list) {
      const d = i.def, open = this.available(d) && !givers.has(d.giver), o = this.offers.get(d.id);
      if (open) givers.add(d.giver);
      if (this.run?.def === d) continue;
      i.state = open ? 'available' : d.id in this.done && !d.repeat ? 'done' : d.id in this.failed && this.failed[d.id]! >= this.game.clock.day ? 'failed' : 'hidden';
      if (open && !o) this.make(d); else if (!open && o) this.withdraw(o);
    }
    for (const o of this.offers.values()) this.tend(o);
  }

  private spotFor(d: JobDef): Vec3 {
    const p = this.game.content.person(d.giver), where = d.where ?? p?.work ?? p?.home;
    return door(this.game, where && this.game.city.place(where) ? where : 'place.family_house', d.where ? 1 : 2);
  }

  private make(d: JobDef) {
    const g = this.game, real = g.npcs.byPerson(d.giver);
    let id = real?.id, standIn = false;
    if (id === undefined) {
      const p = g.content.person(d.giver);
      const n = g.npcs.spawn({ person: d.giver, name: p?.name, role: p?.role ?? 'townsperson', position: this.spotFor(d), pinned: true, scripted: true });
      if (!n) return; // no people in this city: the job can still be started by hand
      id = n.id; standIn = true;
    }
    const who = id, o: Offer = { def: d, npc: who, standIn, called: false, ordered: false, speech: new Speech((_, text) => g.npcs.say(who, text)) };
    this.offers.set(d.id, o);
    let last = this.spotFor(d);
    const at = () => { const n = g.npcs.get(who); if (n) last = n.position; return last; };
    g.ui.addMarker({ id: `giver:${d.id}`, kind: 'giver', label: g.content.person(d.giver)?.name, position: () => { const p = at(); return { x: p.x, y: p.y + 2.2, z: p.z }; } });
    g.interact.add({
      id: `job:take:${d.id}`, radius: 2.8, hold: 0.6, priority: 8, position: () => { const p = at(); return { x: p.x, y: p.y + 1.3, z: p.z }; },
      prompt: () => (this.run ? null : `Take the job: ${d.title}`), onUse: () => { this.start(d.id); },
    });
    g.events.emit('job-offered', { job: d.id });
  }
  private withdraw(o: Offer) {
    const g = this.game;
    this.offers.delete(o.def.id);
    g.ui.removeMarker(`giver:${o.def.id}`); g.interact.remove(`job:take:${o.def.id}`);
    if (o.standIn) this.leavers.add(o.npc); else if (o.ordered) g.npcs.order(o.npc, { kind: 'default' });
  }
  /** Twice a second: is he where he can be found; is the player near enough to call to? */
  private tend(o: Offer) {
    const g = this.game, n = g.npcs.get(o.npc), me = g.player.position;
    if (!n) { this.withdraw(o); return; }
    const d = flat(n.position, me);
    if (!o.standIn && n.indoors) {
      const at = this.spotFor(o.def);
      if (d > 30 || !inView(g, at)) place(n, at);
      g.npcs.order(n.id, { kind: 'stay', at }); o.ordered = true;
      return;
    }
    const busy = g.heat.level > 1 || n.state === 'down' || n.state === 'fleeing' || n.state === 'fighting';
    if (d < CALL && Math.abs(n.position.y - me.y) < 7 && !busy) {
      if (!o.called) {
        o.called = true; n.met = true;
        g.npcs.say(n.id, `${NAME}!`, { shout: d > 5 });
        o.speech.add([['', ''], ...o.def.brief.map((b): [string, string] => ['', b])]);
      }
      g.npcs.order(n.id, { kind: 'stay', face: yawTo(n.position, me) }); o.ordered = true;
    } else if (d > LEFT) {
      o.speech.clear();
      if (o.ordered && !o.standIn && !(g.city.buildingAt(n.position.x, n.position.z) >= 0)) { o.ordered = false; g.npcs.order(n.id, { kind: 'default' }); }
    }
  }

  // ── the step ──
  fixedUpdate(dt: number) {
    const g = this.game;
    this.t++;
    this.leavers.step(dt);
    if (this.resume) { const r = this.resume, i = this.infos.get(r.id); this.resume = null; if (i && !this.run) this.begin(i, r); }
    if (!this.opened && this.opts.opening) { this.opened = true; if (!(this.opts.opening in this.done)) this.start(this.opts.opening); }
    if (this.run) {
      const run = this.run, s = this.step();
      if (!s) { this.lose('Nothing came of it.'); return; }
      let out: string | null | undefined | void = null;
      this.guard(() => { run.fixedUpdate(dt); out = s.tick(run, dt); });
      if (this.run !== run) return;
      if (!out && run.t > (run.limit ?? s.timeout)) out = 'late';
      if (out) this.go(out); else if (this.t % 10 === 0) this.tell(s);
      return;
    }
    if (this.rest > 0) { this.rest -= dt; return; }
    for (const o of this.offers.values()) o.speech.step(dt);
    this.guide.step(dt);
    if (this.t % 30) return;
    if (this.opts.errands && this.errandDay !== g.clock.day) this.newErrands();
    this.refresh();
  }

  private newErrands() {
    this.errandDay = this.game.clock.day;
    for (const i of this.list.filter((q) => q.def.kind === 'errand' && !(q.id in this.done) && !this.opts.defs.includes(q.def))) {
      const o = this.offers.get(i.id); if (o) this.withdraw(o);
      this.infos.delete(i.id); this.list.splice(this.list.indexOf(i), 1);
    }
    for (const d of this.opts.errands!(this.game, this.errandDay)) if (!this.infos.has(d.id)) this.enlist(d);
  }

  // ── tools ──
  /** Leave the current step by its first exit, or the one named. */
  skip(out?: string) { const s = this.step(); if (s) this.go(out ?? Object.keys(s.outs)[0]!); }
  /** One step of a scripted player making for that exit. */
  autoplay(out?: string) { const s = this.step(); if (s && this.run) { this.run.auto = true; s.auto(this.run, out ?? Object.keys(s.outs)[0]!); } }

  // ── saving ──
  private toSave(): Saved { return { done: { ...this.done }, failed: { ...this.failed }, opened: this.opened, active: this.run && this.point ? structuredClone(this.point) : null }; }
  private fromSave(d: Saved | null) {
    if (this.run) { this.run.end(); const i = this.infos.get(this.run.def.id)!; i.objective = undefined; i.state = 'hidden'; this.run = null; }
    for (const o of [...this.offers.values()]) this.withdraw(o);
    this.done = d ? { ...d.done } : { [OPENING]: 0 }; this.failed = { ...d?.failed }; this.opened = true;
    this.errandDay = -1;
    if (this.opts.errands) this.newErrands();
    this.resume = d?.active ?? null;
    this.guide.reset(true);
    this.rest = 1;
  }
}
