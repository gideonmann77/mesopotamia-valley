import { Layer, type AnimalsApi, type CrimeEvent, type Game, type Lead, type Npc, type NpcId, type NpcOrder, type System, type Vec3 } from '../core/api';
import { Conversation, type EndReason } from './converse';
import { calledBy, LINES, tradeCodex } from './generic';
import { opening, type OpeningContext } from './mood';
import { common, DEED, happeningTold, pickNews, type NewsItem } from './news';
import { ownNews, tidyFile, voiceFor } from './source';
import { bearing, paces, PLACES, wayWords } from './where';
import type { Choice, Speaker, TalkFile, Voice } from './types';

/** What the system draws on; the browser's is view.ts. */
export interface TalkScreen { show(choices: readonly Choice[], at: number, teach: boolean): void; setHint(text: string | null): void; dispose?(): void }
export interface TalkOptions {
  view: () => TalkScreen;
  /** The writer's file, fetched after the start. */
  file?: () => Promise<unknown>;
  keys?: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>;
}

const REACH = 3, SPOKEN_GAIN = 2, GAIN_CAP = 10, GRUDGE_DAYS = 20, LOOK_EVERY = 6, TEACH = 4, KNOWN_ID = 'npc:talk';
/** Points of heat when a watchman who was asked the way remembers the cry (level 2 begins at 25). */
const SUSPECT_POINTS = 15, SUSPECT_RISK = 0.4;
const BUSY = new Set(['fleeing', 'chasing', 'fighting', 'cowering', 'stunned', 'down', 'sleeping', 'searching']);
const PLAYER = 'Nūr-Sîn';
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
const yawTo = (a: Vec3, b: Vec3) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
const flat = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.z - b.z);
const lower = (s: string) => s[0]!.toLowerCase() + s.slice(1);
export const readingTime = (text: string) => Math.min(9, Math.max(1.8, 1.2 + text.length * 0.058));

/** One answer as the captions it is read in: at ` // `, and between sentences when it runs long. */
export function captions(text: string, most = 150): string[] {
  return text.split(' // ').flatMap((part) => {
    if (part.length <= most) return [part.trim()];
    const out: string[] = [];
    for (const s of part.match(/[^.!?]+[.!?]+["”']?\s*|[^.!?]+$/g) ?? [part]) {
      const last = out.at(-1);
      if (last !== undefined && last.length + s.length <= most) out[out.length - 1] = last + s; else out.push(s);
    }
    return out.map((s) => s.trim());
  }).filter(Boolean);
}

interface Talk { who: Npc; key: string; voice: Voice; speaker: Speaker; conv: Conversation; order: NpcOrder; faced: number; mine: boolean; broken: string | null; queue: string[]; next: number; quietAt: number; pointing: number; suspect: boolean; at: number; tick: number }
interface Saved { day: number; spoken: string[]; gain: number; wronged: Record<string, number>; told: Record<string, Record<string, number>>; talks: number }

/** Anybody within reach can be spoken to, while the city goes on round them. */
export class TalkSystem implements System {
  readonly name = 'talk';
  private game!: Game;
  private screen!: TalkScreen;
  private file: TalkFile | null = null;
  private target: Npc | null = null;
  private spot: Vec3 = { x: 0, y: -1000, z: 0 };
  private talk: Talk | null = null;
  private saved: Saved = { day: 0, spoken: [], gain: 0, wronged: {}, told: {}, talks: 0 };
  private keys: string[] = [];
  private offs: (() => void)[] = [];
  private steps = 0;
  private now = 0;
  private mud = false;
  private street = new Map<string, { at: Vec3 }>();
  private deed: { kind: string; at: number } | null = null;
  private heard = new Map<string, Set<string>>();

  constructor(private o: TalkOptions) {}

  init(game: Game) {
    this.game = game;
    this.screen = this.o.view();
    this.o.file?.().then((f) => { this.file = tidyFile(f); }).catch((e) => console.warn('[talk] the writer\'s lines were not loaded:', e));
    // The same id as the plain greeting of src/npc, which it takes the place of.
    game.interact.add({
      id: KNOWN_ID, radius: REACH, priority: 0, aim: 12, size: -0.08, // a hair behind anything else that is looked at: a jar, a sale, a job
      position: () => this.spot, prompt: () => this.prompt(), onUse: () => { if (this.talk) this.pick(this.talk.at); else if (this.target) this.open(this.target); },
    });
    const e = game.events, on = (off: () => void) => this.offs.push(off);
    on(e.on('crime', (c) => this.onCrime(c)));
    on(e.on('crime-witnessed', (c) => { if (byPlayer(c) && (c.kind === 'theft' || c.kind === 'animal_theft')) this.hold(c.witness); }));
    on(e.on('damage-paid', ({ owner }) => { const n = game.npcs.get(owner); if (n) delete this.saved.wronged[keyOf(n)]; }));
    for (const k of ['player-grabbed', 'player-seized', 'player-arrested', 'player-down', 'slept', 'game-loaded'] as const) on(e.on(k, () => this.breakOff(k)));
    on(e.on('job-started', () => { if (this.talk && !this.talk.mine) this.breakOff('job'); }));
    for (const k of ['npc-shoved', 'npc-struck'] as const) on(e.on(k, ({ npc }: { npc: NpcId }) => { if (this.talk?.who.id === npc) this.breakOff(k); }));
    on(e.on('paused', ({ paused }) => { if (paused) this.close('esc'); }));
    on(e.on('weather', (w) => { this.mud = w.mud; }));
    on(e.on('happening', (h) => { if (h.phase === 'began') this.street.set(h.id, { at: { ...h.at } }); else this.street.delete(h.id); }));
    on(e.on('day-started', () => this.heard.clear()));
    game.save.register('talk', () => this.toSave(), (d) => this.fromSave(d));
    this.listen();
  }

  dispose() { this.offs.forEach((f) => f()); this.offs = []; this.close('done'); this.screen?.dispose?.(); this.game?.interact.remove(KNOWN_ID); }

  // ───────────── keys ─────────────

  private listen() {
    const k = this.o.keys; if (!k) return;
    const down = (ev: Event) => {
      const { code, repeat } = ev as KeyboardEvent, n = /^(?:Digit|Numpad)([1-4])$/.exec(code)?.[1];
      if (!repeat && !this.game.paused && !this.game.ui.modal && (code === 'KeyT' || (n && this.talk))) this.keys.push(n ?? 'T');
    };
    const wheel = (ev: Event) => { if (this.talk && !this.game.paused && !this.game.ui.modal) this.keys.push((ev as WheelEvent).deltaY > 0 ? '+' : '-'); };
    k.addEventListener('keydown', down); k.addEventListener('wheel', wheel, { passive: true });
    this.offs.push(() => { k.removeEventListener('keydown', down); k.removeEventListener('wheel', wheel); });
  }
  private key(k: string) {
    const t = this.talk;
    if (k === 'T') { if (t) this.close('esc'); else if (this.target && this.clear(this.target)) this.open(this.target); return; }
    if (!t) return;
    const n = t.conv.options().length;
    if (k === '+' || k === '-') { if (n) { t.at = (t.at + (k === '+' ? 1 : n - 1)) % n; this.draw(); } } else this.pick(Number(k) - 1);
  }

  // ───────────── who ─────────────

  /** May he be spoken to at all just now? */
  private open_(n: Npc): boolean {
    const g = this.game, o = g.npcs.orderOf?.(n.id);
    if (n.indoors || BUSY.has(n.state) || (o && o.kind !== 'default' && 'target' in o && o.target === 'player' && o.kind !== 'follow')) return false;
    if (n.scripted && g.jobs.active) return false; // a part in the job under way
    return Math.abs(n.position.y - g.player.position.y) < 2;
  }
  private canTalk() { const p = this.game.player; return (p.mode === 'foot' || p.mode === 'riding') && !this.game.heat.struggle; }

  /** The person he looks at, if any, and where on the body his look falls. */
  private look() {
    const g = this.game, p = g.player, was = this.target;
    this.target = null; this.spot = { x: 0, y: -1000, z: 0 };
    if (!this.canTalk()) return;
    const f = p.forward(), eye = p.eye, fh = Math.hypot(f.x, f.z);
    if (fh < 0.15) return;
    let best = 0.3, dist = 0;
    for (const n of this.talk ? [this.talk.who] : g.npcs.near(p.position, REACH + 0.2, (q) => this.open_(q))) {
      const d = Math.max(0.3, flat(n.position, eye)), off = Math.abs(wrap(yawTo(eye, n.position) - Math.atan2(-f.x, -f.z))) - 0.15 / d - (n === was ? 0.04 : 0);
      if (off < best) { best = off; dist = d; this.target = n; }
    }
    const n = this.target;
    if (!n) return;
    const tall = n.looks.height ?? (n.looks.age === 'child' ? 1.2 : 1.65), y = eye.y + (f.y / fh) * dist;
    this.spot = { x: n.position.x, y: Math.min(n.position.y + tall, Math.max(n.position.y + 0.3, y)), z: n.position.z };
  }
  private clear(n: Npc) {
    const e = this.game.player.eye, d = { x: n.position.x - e.x, y: n.position.y + 1.2 - e.y, z: n.position.z - e.z }, l = Math.hypot(d.x, d.y, d.z);
    const hit = this.game.physics.raycast(e, d, l, Layer.World);
    return !hit || hit.distance > l - 0.5;
  }
  /** "Ea-nāṣir", or "a potter" before he has given his name. */
  private called(n: Npc) { return n.met ? n.name : (n.looks.age !== 'child' && calledBy(n.data?.title)) || lower(this.game.npcs.label?.(n.id) ?? 'somebody'); }
  private prompt(): string | null {
    if (this.talk) return this.talk.tick !== this.steps && this.talk.conv.options().length && !this.game.ui.modal ? 'Say it' : null;
    return this.target ? `Talk to ${this.called(this.target)}` : null;
  }

  // ───────────── a conversation ─────────────

  private speaker(n: Npc): Speaker {
    const goods = n.role === 'vendor' ? this.game.city.anchors('stall').find((a) => this.game.npcs.keeperOf?.(a.id) === n.id)?.what : undefined;
    return { goods, key: keyOf(n), person: n.person, name: n.name, role: n.role, sex: n.looks.sex, age: n.looks.age, district: n.district, title: n.data?.title, line: n.data?.line };
  }
  /** Work of his own that he will give. */
  private jobOf(n: Npc) { return n.person && !this.game.jobs.active ? this.game.jobs.all.find((j) => j.state === 'available' && j.giver === n.person) ?? null : null; }
  /** A trouble of his out of version 1 which is no job of ours today. */
  private leadOf(n: Npc) {
    const g = this.game;
    return n.person && !g.jobs.all.some((j) => j.giver === n.person && j.state !== 'hidden') ? g.content.jobs?.filter((j) => j.giver === n.person && j.fromDay <= g.clock.day && j.brief[0]).at(-1) ?? null : null;
  }

  private open(n: Npc) {
    const g = this.game, job = this.jobOf(n), order = g.npcs.orderOf?.(n.id), s = this.speaker(n);
    this.today();
    if (!job && (n.scripted || (order && order.kind !== 'default' && order.kind !== 'stay'))) { this.say(n, line(LINES.busy, g.rand())); return; }
    const said = (n.person && g.content.talk?.(n.person, g.clock.day)) || n.data;
    const over = (j: string) => { const i = g.jobs.all.find((q) => q.id === j); return !i || i.state === 'done'; };
    const voice = voiceFor(s, g.clock.day, this.file, said?.barks, over), how = opening(this.context(n, s.key));
    const told = n.person ? (this.saved.told[n.person] ??= {}) : {};
    const conv = new Conversation({ topics: voice.topics, mood: how.mood, kind: how.kind, told, job: job && { id: job.id, title: job.title }, lead: !!this.leadOf(n), places: PLACES.filter((p) => g.city.place(p.place)).map((p) => ({ id: p.id, text: p.text })) });
    const mine: NpcOrder = { kind: 'stay', face: yawTo(n.position, g.player.position), anim: 'talk' };
    this.talk = { who: n, key: s.key, voice, speaker: s, conv, order: mine, faced: this.now, mine: false, broken: null, queue: [], next: 0, quietAt: 0, pointing: 0, suspect: how.kind === 'talk' && g.heat.level >= 1 && (n.role === 'watch' || n.role === 'soldier'), at: 0, tick: this.steps };
    this.target = n;
    if (how.kind !== 'refuse') g.npcs.order(n.id, mine);
    this.answer(how.line ?? line(how.from === 'thief' ? voice.thief : voice.greet[how.mood], g.rand()), how.call);
    if (how.call) g.events.emit('noise', { at: { ...n.position }, radius: 25, kind: 'shout' });
    if (how.kind === 'refuse') { this.talk = null; return; }
    if (how.mood !== 'cold') this.befriend(n, s.key);
    if (!this.saved.spoken.includes(s.key)) this.saved.spoken.push(s.key);
    this.saved.talks++;
    this.draw();
  }

  private context(n: Npc, key: string): OpeningContext {
    const g = this.game, p = g.player.position, b = g.city.buildingAt(p.x, p.z), home = b >= 0 && b !== g.city.plan.home && !!g.npcs.residentsOf?.(b).some((q) => q.id === n.id);
    const roof = home && p.y > g.city.heightAt(p.x, p.z) + 2, house = home && !roof && g.city.plan.buildings[b]?.access === 'private';
    const beast = g.player.mount === null ? null : (g.animals as AnimalsApi).all.find((a) => a.id === g.player.mount), rider = beast && !beast.mine && beast.owner !== null ? beast.owner : null;
    const held = g.props.held?.owner ?? null, name = (id: NpcId | null) => { const o = id === null || id === n.id ? null : g.npcs.get(id); return o && o.district === n.district ? o.name : null; };
    const hour = g.clock.hour;
    return {
      heat: g.heat.level, regard: n.regard, watch: n.role === 'watch' || n.role === 'soldier', night: hour >= 20.5 || hour < 5,
      wronged: held === n.id || key in this.saved.wronged || g.heat.record.some((c) => c.victim === n.id && byPlayer(c) && c.kind !== 'trespass'),
      spoken: this.saved.spoken.includes(key), trespass: roof ? 'roof' : house ? 'house' : null, beast: rider === n.id ? 'his' : name(rider), goods: name(held), roll: g.rand(),
    };
  }
  /** A civil word goes some way, once a day each and not without end. */
  private befriend(n: Npc, key: string) {
    if (this.saved.spoken.includes(key) || n.role === 'watch' || n.role === 'soldier' || this.saved.gain >= GAIN_CAP) return;
    this.saved.gain += SPOKEN_GAIN; n.regard = Math.min(100, n.regard + SPOKEN_GAIN);
  }

  private pick(i: number) {
    const t = this.talk, g = this.game;
    if (!t) return;
    const n = t.who, id = t.conv.choose(i);
    t.at = 0;
    if (id === null) { this.draw(); return; }
    const roll = g.rand();
    if (t.suspect && (id.startsWith('where:') || t.conv.exchanges > 1)) {
      t.suspect = false;
      if (roll < SUSPECT_RISK) { this.answer(line(LINES.suspectHold, roll / SUSPECT_RISK), true); this.release(t); this.finish('broken'); g.heat.add(SUSPECT_POINTS, 'A watchman remembered the cry.'); return; }
    }
    if (id.startsWith('where:')) this.pointOut(t, id.slice(6));
    else if (id === 'news') this.tellNews(t);
    else if (id === 'work') this.tellWork(t);
    else if (id === 'job') { const j = this.jobOf(n), brief = (j?.source && g.content.job?.(j.source)?.brief.join(' ')) || j?.blurb; this.answer(brief || line(LINES.busy, roll)); }
    else if (id === 'job:yes') {
      const j = this.jobOf(n);
      this.answer(line(LINES.jobYes, roll)); this.release(t); t.mine = true;
      if (j) g.jobs.start(j.id);
      this.finish('done'); return;
    } else if (id === 'job:no') this.answer(line(LINES.jobNo, roll));
    else if (id === 'lead') {
      const l = this.leadOf(n), place = l?.places.map((p) => ({ p: g.city.place(p)?.anchor, name: g.content.place?.(p)?.name })).find((q) => q.p);
      this.answer(l ? `${l.brief[0]} // ${LINES.leadEnd}` : line(LINES.noNews, roll));
      if (l && place?.p) g.ui.waypoint?.({ id: `talk:${l.id}`, kind: 'giver', title: place.name ?? l.title, note: n.name, at: { ...place.p } });
    } else if (id === 'sorry') {
      const again = this.saved.spoken.includes(`sorry:${t.key}`);
      if (!again) { this.saved.spoken.push(`sorry:${t.key}`); n.regard = Math.min(100, n.regard + 3); }
      this.answer(line(again ? LINES.sorryAgain : LINES.sorry, roll));
    } else if (id === 'lost') { this.answer(line(LINES.lost.say, roll)); this.release(t); this.finish('done'); return; }
    else {
      const topic = t.conv.topic(id)!;
      this.answer(t.conv.line(topic));
      if (id === 'who') n.met = true;
      if (id === 'trade') { const c = tradeCodex(t.speaker); if (c && g.codex.entry(c)) g.codex.discover(c); }
    }
    this.draw();
  }

  private pointOut(t: Talk, id: string) {
    const g = this.game, p = PLACES.find((q) => q.id === id)!, at = g.city.place(p.place)?.anchor;
    if (!at) return;
    this.answer(wayWords(p.name, t.who.position, at, t.conv.exchanges));
    this.way({ id: `talk:${id}`, kind: 'giver', title: p.name, at: { ...at } }, t, at);
  }
  /** He points, and the compass has it. */
  private way(lead: Lead, t: Talk, at: Vec3) {
    this.game.ui.waypoint?.(lead);
    this.turn(t, yawTo(t.who.position, at), 'point'); t.pointing = this.now + 2.6;
  }
  private tellWork(t: Talk) {
    const g = this.game, me = t.who.position, now = g.jobs.active;
    if (now) { this.answer(`${line(LINES.myWork, g.rand())} ${now.objective ?? now.title}`); return; }
    const open = g.jobs.all.flatMap((j) => { const n = j.state === 'available' ? g.npcs.byPerson(j.giver) : null; return n ? [{ j, n, d: flat(n.position, me) }] : []; }).sort((a, b) => a.d - b.d)[0];
    if (!open) { this.answer(line(LINES.noWork, g.rand())); return; }
    const { j, n, d } = open;
    let last = { ...n.position };
    // The writer's line, if it is about this very man; anything else would send the player to a shut door.
    const first = n.name.split(/[ ,]/)[0]!, own = t.voice.work.filter((w) => w.includes(first));
    this.answer(`${own.length ? line(own, g.rand()) : `${line(t.voice.ofWork, g.rand())} // ${n.name} is asking for a man.`} ${d < 14 ? 'Just there, look.' : `${cap(paces(d))}, to the ${bearing(me, n.position)}.`}`);
    this.way({ id: `job:${j.id}`, kind: 'giver', title: n.name, note: j.title, at: () => (last = g.npcs.byPerson(j.giver)?.position ?? last) }, t, n.position);
  }
  private tellNews(t: Talk) {
    const g = this.game, me = t.who.position, c = g.clock, day = c.day, street: NewsItem[] = [];
    for (const [id, h] of this.street) {
      const told = happeningTold(id), d = flat(h.at, me);
      if (told && d < 260) street.push({ key: `${day}:${id}`, text: `${told[0]} ${d < 16 ? 'Just there!' : `${cap(paces(d))}, ${bearing(me, h.at)}.`}`, at: h.at, label: told[1] });
    }
    if (this.deed && this.now - this.deed.at > 60) { const text = DEED[this.deed.kind]; if (text) street.push({ key: `${day}:${text}`, text }); }
    const said = (t.who.person && g.content.talk?.(t.who.person, day)) || t.who.data;
    let heard = this.heard.get(t.key); if (!heard) this.heard.set(t.key, (heard = new Set()));
    const n = pickNews({ own: [...ownNews(t.who.person, day), ...(said?.gossip ?? [])], street, common: t.speaker.age === 'child' ? [] : common(g.content.calendar, c.month, c.dayOfMonth, { mud: this.mud }) }, heard);
    this.answer(n?.text ?? line(LINES.noNews, g.rand()));
    if (n?.at) this.way({ id: `talk:${n.key}`, kind: 'happening', title: n.label ?? 'There', at: n.at }, t, n.at);
  }

  // ───────────── speech ─────────────

  private say(n: Npc, text: string, shout = false) {
    const l = text.replaceAll('{n}', n.met || n.person ? PLAYER : 'stranger').replaceAll('{name}', n.name.split(/,| son of /)[0]!);
    const secs = readingTime(l) + 0.6;
    this.game.npcs.say(n.id, l, { shout, seconds: secs });
    return secs;
  }
  private answer(text: string, shout = false) {
    const t = this.talk!;
    // He tells his name before the line that has it, so that the bar shows it.
    if (text.includes('{name}')) t.who.met = true;
    const [head, ...rest] = captions(text);
    t.queue = rest; t.next = this.now + this.say(t.who, head!, shout) - 0.5; t.quietAt = t.next;
  }
  private turn(t: Talk, face: number, anim: string) {
    t.order = { kind: 'stay', face, anim }; t.faced = this.now;
    this.game.npcs.order(t.who.id, t.order);
  }
  private draw() { const c = this.talk?.conv; this.lit = this.game.interact.current?.id === KNOWN_ID; this.screen.show(c?.options() ?? NONE, this.lit ? this.talk?.at ?? 0 : -1, this.saved.talks <= TEACH); }
  /** One choice is lit while E would say it; with his eye on a jar, E is for the jar. */
  private lit = false;

  // ───────────── the end of it ─────────────

  private breakOff(why: string) { if (this.talk) this.talk.broken ??= why; }
  /** Back to his own day, unless somebody else has given him other orders. */
  private release(t: Talk) { if (this.game.npcs.orderOf?.(t.who.id) === t.order) this.game.npcs.order(t.who.id, { kind: 'default' }); }
  private finish(why: EndReason) { this.talk?.conv.end(why); this.talk = null; this.draw(); }
  private close(why: EndReason) {
    const t = this.talk;
    if (!t) return;
    if (why !== 'broken' && why !== 'done' && !BUSY.has(t.who.state)) this.say(t.who, why === 'ran' ? line(RAN, this.game.rand()) : line(t.voice.bye, this.game.rand()));
    this.release(t); this.finish(why);
  }

  fixedUpdate(dt: number) {
    this.now += dt; this.steps++;
    const g = this.game;
    if (this.steps % LOOK_EVERY === 0) {
      this.look();
      const c = g.interact.current;
      this.screen.setHint(!this.talk && this.target && c?.id !== KNOWN_ID && (c || g.player.mode === 'riding') && this.clear(this.target) ? `Talk to ${this.called(this.target)}` : null);
    }
    if (this.keys.length) { const ks = this.keys; this.keys = []; for (const k of ks) this.key(k); }
    const t = this.talk;
    if (!t) return;
    if (this.lit !== (g.interact.current?.id === KNOWN_ID)) this.draw();
    // What he says next goes on while the choices stand; his hands rest when he has done.
    const o = g.npcs.orderOf?.(t.who.id), ours = o === t.order;
    if (!g.npcs.get(t.who.id) || BUSY.has(t.who.state) || (!ours && o && o.kind !== 'stay' && o.kind !== 'default')) t.broken ??= 'order';
    if (!this.canTalk()) t.broken ??= 'mode';
    if (g.heat.level >= 2) t.broken ??= 'heat';
    const why = t.conv.tick(dt, { dist: flat(t.who.position, g.player.position), sprinting: g.player.sprinting, broken: t.broken });
    if (why) { this.close(why); return; }
    if (t.queue.length && this.now >= t.next) { const l = t.queue.shift()!; t.next = this.now + this.say(t.who, l) - 0.5; t.quietAt = t.next; }
    const face = yawTo(t.who.position, g.player.position), anim = this.now < t.quietAt ? 'talk' : 'idle';
    if (this.now < t.pointing || this.now - t.faced < 0.5 || (!ours && o?.kind === 'stay')) return;
    const was = t.order as { face?: number; anim?: string };
    if (!ours || was.anim !== anim || Math.abs(wrap(face - (was.face ?? 0))) > 0.2) this.turn(t, face, anim);
  }

  // ───────────── what is remembered ─────────────

  private onCrime(c: CrimeEvent) {
    if (!byPlayer(c)) return;
    this.deed = { kind: c.kind, at: this.now };
    if (c.victim !== undefined && c.kind !== 'trespass') this.hold(c.victim);
    if (c.kind !== 'trespass') this.breakOff('crime'); // of trespass they are speaking already
  }
  private hold(id: NpcId) { const n = this.game.npcs.get(id); if (n) this.saved.wronged[keyOf(n)] = this.game.clock.day; }
  private today() {
    const s = this.saved, day = this.game.clock.day;
    if (s.day === day) return;
    s.day = day; s.spoken = []; s.gain = 0;
    for (const [k, d] of Object.entries(s.wronged)) if (day - d > GRUDGE_DAYS) delete s.wronged[k];
  }
  private toSave(): Saved { return structuredClone(this.saved); }
  private fromSave(d: Partial<Saved> | null) {
    this.finish('broken');
    this.saved = { day: d?.day ?? 0, spoken: [...(d?.spoken ?? [])], gain: d?.gain ?? 0, wronged: { ...d?.wronged }, told: structuredClone(d?.told ?? {}), talks: d?.talks ?? 0 };
    this.street.clear(); this.heard.clear(); this.deed = null;
  }

  /** For tools: who is being spoken to, and what may be said. */
  get state() { const t = this.talk; return { with: t?.who.id ?? null, options: t?.conv.options() ?? [], target: this.target?.id ?? null, source: t?.voice.source ?? null, writer: !!this.file }; }
}

const NONE: readonly Choice[] = [];
const RAN = ['Hey! I was speaking!', 'Go, then! Run!', 'What did I say?'];
const line = (l: readonly string[], roll: number) => l[Math.min(l.length - 1, Math.floor(roll * l.length))] ?? '';
const cap = (s: string) => s[0]!.toUpperCase() + s.slice(1);
const byPlayer = (c: { by?: unknown }) => c.by === undefined || c.by === 'player';
const keyOf = (n: Npc) => n.person ?? n.data?.id ?? `${n.name}/${n.role}`;
