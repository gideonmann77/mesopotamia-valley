import type { Vec3 } from '../core/api';
import type { Exit, Line, PropSpec, Rule, Step, Target } from './types';
import type { Run } from './run';
import { place } from './run';
import { along, flat, lengthOf, yawTo } from './where';

/** The few kinds of step every job is made of (docs/v2/play.md §7). */

export interface Common {
  objective?: Step['objective'];
  marker?: Target;
  checkpoint?: boolean;
  /** Said as the step begins. */
  say?: Line[] | ((c: Run) => Line[]);
  /** Codex entries met here. */
  codex?: string[];
  enter?: (c: Run) => void;
  leave?: (c: Run) => void;
  /** Every step while it lasts. */
  during?: (c: Run, dt: number) => void;
  /** Other things the player may do instead. */
  also?: Rule[];
  timeout?: number;
  late?: Exit;
}

const HOUR = 900;
const TOO_LATE: Exit = { fail: 'Too long. It was settled without you.' };

function make(o: Common, core: { outs: Record<string, Exit>; enter?: (c: Run) => void; tick: Step['tick']; leave?: (c: Run) => void; auto: Step['auto']; marker?: Target }): Step {
  const rules = o.also ?? [];
  return {
    objective: o.objective, marker: o.marker ?? core.marker, checkpoint: o.checkpoint, timeout: o.timeout ?? HOUR,
    outs: { ...core.outs, ...Object.fromEntries(rules.map((r) => [r.name, r.to])), late: o.late ?? TOO_LATE },
    enter(c) {
      o.enter?.(c); core.enter?.(c);
      c.lines(typeof o.say === 'function' ? o.say(c) : o.say);
      if (o.codex) c.discover(...o.codex);
    },
    tick(c, dt) {
      o.during?.(c, dt);
      for (const r of rules) if (r.when(c, dt)) return r.name;
      return core.tick(c, dt);
    },
    leave(c) { core.leave?.(c); o.leave?.(c); },
    auto(c, out) { const r = rules.find((q) => q.name === out); if (r) r.auto(c); else if (out !== 'late') core.auto(c, out); },
  };
}

// ── for a scripted player ──

/** Put the player beside something. */
export function beside(c: Run, t: Target, off = 1): void {
  const p = c.at(t);
  if (!p) return;
  const q = off ? { x: p.x + off, y: p.y, z: p.z } : p;
  c.game.player.teleport({ x: q.x, y: q.y + 0.05, z: q.z }, yawTo(q, p));
}

// ── going and doing ──

/** Get there. `within` seconds, or else the exit 'late'. */
export function goTo(o: Common & { to: Target; r?: number; dy?: number; next: Exit; within?: number }): Step {
  return make({ ...o, timeout: o.within ?? o.timeout }, {
    outs: { next: o.next }, marker: o.to,
    tick: (c) => (c.near(o.to, o.r ?? 4, o.dy) ? 'next' : null),
    auto: (c) => beside(c, o.to, 0.6),
  });
}

/** Hold or tap E on someone or something: give, ask, pay, take by the arm. */
export function press(o: Common & { on: Target; prompt: string; next: Exit; cost?: number; why?: string; hold?: number; radius?: number; then?: (c: Run) => void; needs?: (c: Run) => string | null }): Step {
  return make(o, {
    outs: { next: o.next }, marker: o.on,
    enter: (c) => offer(c, 'press', o),
    tick: (c) => (c.local['press'] ? 'next' : null),
    auto: (c) => { beside(c, o.on); if (o.cost && c.game.wallet.grains < o.cost) c.game.wallet.add(o.cost, 'found silver'); c.press('press'); },
  });
}
/** The same as one choice among others: sets `c.local[id]` when done. */
export function offer(c: Run, id: string, o: { on: Target; prompt: string; cost?: number; why?: string; hold?: number; radius?: number; then?: (c: Run) => void; needs?: (c: Run) => string | null }) {
  let last: Vec3 = { x: 0, y: -1000, z: 0 };
  c.use(id, {
    position: () => { const p = c.at(o.on); if (p) last = { x: p.x, y: p.y + 1.1, z: p.z }; return last; },
    radius: o.radius ?? 2.6, hold: o.hold ?? 0.4,
    prompt: () => (c.local[id] ? null : o.cost ? `${o.prompt} — ${c.game.wallet.format(o.cost)}` : o.prompt),
    onUse: () => {
      const no = o.needs?.(c);
      if (no) { c.toast(no, 'bad'); return; }
      if (o.cost && !c.game.wallet.pay(o.cost, o.why ?? 'weighed out')) { c.toast('Not enough silver', 'bad'); return; }
      c.local[id] = true; o.then?.(c);
    },
  });
}
export const chose = (name: string, id: string, on: Target, to: Exit): Rule => ({ name, when: (c) => !!c.local[id], to, auto: (c) => { beside(c, on); c.press(id); } });

/** Take a thing: into the bag, or (`carry`) into the hands. It is laid out only when he is near enough to see it. */
export function take(o: Common & { name: string; prop: (c: Run) => PropSpec; prompt?: string; carry?: boolean; next: Exit; broken?: Exit; then?: (c: Run) => void }): Step {
  const lay = (c: Run) => { if (!c.hadThing(o.name)) { const at = (c.local.at = o.prop(c)); if (flat(at.position, c.me) < 40) c.put(o.name, at); } };
  const got = (c: Run) => { if (!o.carry) c.lose(o.name); o.then?.(c); return 'next'; };
  return make(o, {
    outs: { next: o.next, broken: o.broken ?? { fail: 'It lies in pieces.' } },
    marker: (c) => c.at(o.name) ?? c.local.at?.position ?? null,
    enter: (c) => {
      lay(c);
      if (!o.carry) c.use('take', { position: () => c.at(o.name) ?? { x: 0, y: -1000, z: 0 }, radius: 2.4, prompt: () => (c.thing(o.name) ? o.prompt ?? 'Take it' : null), onUse: () => { c.local.got = true; } });
    },
    tick: (c) => {
      lay(c);
      if (c.local.got) return got(c);
      const p = c.thing(o.name);
      if (p?.held) return got(c);
      if (c.hadThing(o.name) && (!p || p.broken)) return 'broken';
      return null;
    },
    auto: (c, out) => {
      beside(c, (q) => q.at(o.name) ?? q.local.at?.position ?? null);
      const p = c.thing(o.name);
      if (!p) return;
      if (out === 'broken') c.game.props.smash(p.id); else if (o.carry) c.game.props.hold(p.id); else c.press('take');
    },
  });
}

/** Bring what is in the hands to a place whole; a donkey may carry it instead. */
export function carry(o: Common & { name: string; to: Target; r?: number; next: Exit; broken: Exit; /** Seconds allowed, worked out from the way there. */ within?: (c: Run) => number; fragile?: boolean; load?: string }): Step {
  const what = o.load ?? 'a jar of oil', loaded = (c: Run) => c.game.animals.all.find((a) => a.id === c.local.on) ?? null;
  return make({ ...o, objective: (c) => {
    const base = typeof o.objective === 'function' ? o.objective(c) : o.objective ?? '', p = c.thing(o.name);
    const left = Math.max(0, Math.ceil((c.limit ?? 0) - c.t));
    const clock = c.limit ? `  ·  ${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}` : '';
    return (p && !p.held ? 'Take it up again' : base) + clock;
  } }, {
    outs: { next: o.next, broken: o.broken },
    marker: (c) => { const p = c.thing(o.name); return p && !p.held ? p.position : c.at(o.to); },
    enter: (c) => {
      if (o.within) c.limit = o.within(c);
      c.local.health = c.game.player.health;
      const beast = () => c.game.animals.near(c.me, 2.6, 'donkey')[0] ?? null;
      c.use('load', {
        position: () => { const b = c.local.on ? loaded(c) : beast(); return b ? { x: b.position.x, y: b.position.y + 1, z: b.position.z } : { x: 0, y: -1000, z: 0 }; },
        radius: 2.8, hold: 0.6, priority: 9,
        prompt: () => (c.local.on ? (c.game.player.mount === null ? 'Lift it down' : null) : c.thing(o.name)?.held && c.game.animals.load && beast() ? 'Load it on the donkey' : null),
        onUse: () => {
          if (c.local.on) { c.game.animals.unload?.(c.local.on, what); c.local.on = null; const p = c.put(o.name, c.vars[`prop:${o.name}`]); if (p) c.game.props.hold(p.id); return; }
          const b = beast(), p = c.thing(o.name);
          if (!b || !p || !c.game.animals.load?.(b.id, what)) return;
          c.lose(o.name); c.local.on = b.id;
        },
      });
    },
    tick: (c) => {
      const h = c.game.player.health, p = c.thing(o.name), b = c.local.on ? loaded(c) : null;
      // A blow or a hard fall while it is in his arms.
      if (o.fragile !== false && p?.held && h < c.local.health - 4) { c.game.props.smash(p.id); return 'broken'; }
      c.local.health = h;
      if (c.local.on && !b) c.local.on = null;
      if (!c.local.on && (!p || p.broken)) return 'broken';
      const to = c.at(o.to), at = b ? b.position : p?.held ? c.me : p?.position;
      return to && at && flat(to, at) <= (o.r ?? 4) && c.near(o.to, (o.r ?? 4) + 4) ? 'next' : null;
    },
    leave: (c) => { if (c.local.on) { c.game.animals.unload?.(c.local.on, what); } },
    auto: (c, out) => {
      const p = c.thing(o.name);
      if (!p) return;
      if (out === 'broken') { c.game.props.smash(p.id); return; }
      if (!p.held) { beside(c, o.name); c.game.props.hold(p.id); } else beside(c, o.to, 0.5);
    },
  });
}

/** A thing the job hands straight into the player's arms, remembered for the donkey. */
export function intoHands(c: Run, name: string, def: PropSpec) {
  c.vars[`prop:${name}`] = { ...def, position: { ...c.me } };
  const p = c.put(name, { ...def, position: { ...c.me } });
  if (p) c.game.props.hold(p.id);
}

/** Things happen in front of him; he may walk about, but must stay to see it. */
export function scene(o: Common & { at?: Target; r?: number; next: Exit }): Step {
  return make({ ...o, timeout: o.timeout ?? 240 }, {
    outs: { next: o.next }, marker: o.at,
    tick: (c) => (!c.speech.busy && c.t > 0.5 && (!o.at || c.near(o.at, o.r ?? 14, 9)) ? 'next' : null),
    auto: (c) => { if (o.at) beside(c, o.at, 2); },
  });
}

/** Nothing but the choices in `also`. */
export function choose(o: Common & { also: Rule[] }): Step {
  return make(o, { outs: {}, tick: () => null, auto: () => {} });
}

/** Be there at an hour; or sit down and let the time go by. */
export function until(o: Common & { from: number; to: number; at: Target; prompt: string; next: Exit }): Step {
  const now = (c: Run) => { const h = c.game.clock.hour; return o.from <= o.to ? h >= o.from && h < o.to : h >= o.from || h < o.to; };
  return make({ timeout: 2400, ...o }, {
    outs: { next: o.next }, marker: o.at,
    enter: (c) => c.use('wait', {
      position: () => { const p = c.at(o.at) ?? c.me; return { x: p.x, y: p.y + 1, z: p.z }; }, radius: 4, hold: 0.8,
      prompt: () => (now(c) || c.local.asked || c.game.heat.level > 0 ? null : o.prompt),
      onUse: () => { c.local.asked = true; const go = () => { if (!now(c)) c.game.clock.skipTo((o.from + 0.05) % 24); }; void c.game.ui.fade(1.6, go); },
    }),
    tick: (c) => {
      // The fade may be refused or lost: after a few seconds the time has passed all the same.
      if (c.local.asked && !now(c) && (c.local.since = (c.local.since ?? 0) + 1) > 360) c.game.clock.skipTo((o.from + 0.05) % 24);
      return now(c) && c.near(o.at, 8, 9) ? 'next' : null;
    },
    auto: (c) => { beside(c, o.at, 0.8); if (!now(c)) c.press('wait'); },
  });
}

// ── after someone ──

/** Seen by him for `secs` together (it fades when he looks away). */
export function watched(c: Run, who: string, secs: number, dt: number, key = `eye:${who}`): boolean {
  const n = c.actor(who);
  const sees = !!n && !c.isDown(who) && (n.position.x - c.me.x) ** 2 + (n.position.z - c.me.z) ** 2 < 35 * 35 && c.game.npcs.canSee(n.id, c.me, c.game.player.visibility ?? 1);
  const v = (c.local[key] = Math.max(0, (c.local[key] ?? 0) + (sees ? dt : -dt * 0.5)));
  return v >= secs;
}

/**
 * Run a man down before he gets where he is going. He goes at `speed`, sprints in bursts when
 * close and waits for nobody. Caught by E at arm's length, a shove, a blow, or by running into him.
 */
export function chase(o: Common & {
  who: string; path: (c: Run) => Vec3[]; caught: Exit; away: Exit; speed?: number; burst?: number; prompt?: string;
  /** He stops to jeer if the player falls this far behind (the opening). */
  waits?: number; jeers?: string[];
}): Step {
  const base = o.speed ?? 5.2, burst = o.burst ?? 6.9;
  return make(o, {
    outs: { caught: o.caught, away: o.away }, marker: o.who,
    enter: (c) => {
      const p = (c.local.path = o.path(c)), n = c.actor(o.who);
      c.vars.route = p;
      c.pace(o.who, base);
      if (n) c.route(o.who, p);
      c.use('seize', {
        position: () => { const q = c.at(o.who) ?? c.me; return { x: q.x, y: q.y + 1.1, z: q.z }; }, radius: 2.1, priority: 12,
        prompt: () => o.prompt ?? 'Seize him', onUse: () => { c.local.got = true; },
      });
    },
    tick: (c, dt) => {
      const n = c.actor(o.who), L = c.local;
      if (!n) return 'away';
      const d = Math.hypot(n.position.x - c.me.x, n.position.y - c.me.y, n.position.z - c.me.z);
      L.touch = d < 0.95 ? (L.touch ?? 0) + dt : 0;
      if (L.got || L.touch > 0.2 || c.hit.has(o.who) || c.isDown(o.who)) { c.face(o.who); return 'caught'; }
      const end = L.path[L.path.length - 1] as Vec3;
      if (flat(n.position, end) < 1.6 && Math.abs(n.position.y - end.y) < 1.5) return 'away';
      // Breath: 2.5 s of burst, then four at less than his pace.
      L.wind = Math.min(4, (L.wind ?? 4) + dt);
      if (d < 7 && L.wind >= 4) { L.burst = 2.5; L.wind = 0; }
      if (L.burst > 0) { L.burst -= dt; L.wind = 0; }
      const waiting = o.waits !== undefined && d > o.waits;
      const v = waiting ? 0.05 : L.burst > 0 ? burst : L.wind < 4 && d < 12 ? base * 0.9 : d > 35 ? base * 0.72 : base;
      if (v !== L.v) { L.v = v; c.pace(o.who, v); }
      if (waiting && o.jeers?.length && !(L.jeerAt > c.t)) { L.jeerAt = c.t + 9; c.say(o.who, o.jeers[(L.jeer = (L.jeer ?? -1) + 1) % o.jeers.length]!); }
      // Knocked off his way by somebody else: on he goes from the nearest point.
      if (L.last && flat(L.last, n.position) < 0.01 && !waiting) { if ((L.still = (L.still ?? 0) + dt) > 3) { L.still = 0; rejoin(c, o.who, L.path); } } else L.still = 0;
      L.last = { ...n.position };
      return null;
    },
    auto: (c, out) => {
      const n = c.actor(o.who);
      if (!n) return;
      if (out === 'caught') { beside(c, o.who, 0.7); c.press('seize'); }
      else if (o.waits !== undefined) c.game.player.teleport({ x: n.position.x + 9, y: n.position.y, z: n.position.z });
      else if (c.t < 0.1) c.game.player.teleport(c.spot({ x: n.position.x + 30, z: n.position.z + 14 }));
    },
  });
}
function rejoin(c: Run, who: string, path: Vec3[]) {
  const n = c.actor(who);
  if (!n) return;
  let best = 0, bd = Infinity;
  path.forEach((q, i) => { const d = Math.hypot(q.x - n.position.x, q.y - n.position.y, q.z - n.position.z); if (d < bd) { bd = d; best = i; } });
  c.route(who, path.slice(Math.min(best + 1, path.length - 1)));
}

/**
 * Follow without being noticed. He goes by the streets, stops every so often and looks behind
 * him; in his sight for `secs`, or farther off than `max` for ten seconds, and it is over.
 */
export function tail(o: Common & { who: string; path: (c: Run) => Vec3[]; next: Exit; seen: Exit; lost: Exit; max?: number; secs?: number; every?: number; speed?: number; with?: string[]; looks?: string[] }): Step {
  const max = o.max ?? 48, every = o.every ?? 26, limit = o.secs ?? 1.3;
  const leg = (c: Run) => {
    const L = c.local, from = L.gone as number, to = Math.min(L.length, from + every);
    L.gone = to; L.looking = 0;
    const pts: Vec3[] = [];
    for (let d = from + 2; d < to; d += 2) { const q = along(L.path, d); pts.push({ x: q.x, y: q.y, z: q.z }); }
    const e = along(L.path, to); pts.push({ x: e.x, y: e.y, z: e.z });
    L.end = pts[pts.length - 1]; L.back = e.yaw + Math.PI;
    c.route(o.who, pts);
  };
  return make({ ...o, objective: (c) => (c.local.warn ? 'He is looking round — get out of his sight' : typeof o.objective === 'function' ? o.objective(c) : o.objective ?? null) }, {
    outs: { next: o.next, seen: o.seen, lost: o.lost }, marker: o.who,
    enter: (c) => {
      const L = c.local;
      L.path = o.path(c); L.length = lengthOf(L.path); L.gone = 0; L.out = 0;
      c.vars.route = L.path;
      c.pace(o.who, o.speed ?? 1.9);
      leg(c);
      o.with?.forEach((w, i) => { const a = c.actor(o.who); if (a) c.order(w, { kind: 'follow', target: a.id, distance: 1.6 + i * 1.2 }); });
    },
    tick: (c, dt) => {
      const L = c.local, n = c.actor(o.who);
      if (!n) return 'lost';
      if (c.hit.has(o.who) || o.with?.some((w) => c.hit.has(w))) return 'seen';
      if (watched(c, o.who, limit, dt)) return 'seen';
      L.warn = L.looking > 0 || L[`eye:${o.who}`] > 0.15;
      L.out = flat(n.position, c.me) > max ? L.out + dt : 0;
      if (L.out > 10) return 'lost';
      if (L.looking > 0) { L.looking -= dt; if (L.looking <= 0) leg(c); return null; }
      L.legT = (L.legT ?? 0) + dt;
      if (flat(n.position, L.end) > 1 && L.legT < every * 1.5) return null;
      if (flat(n.position, L.end) > 1) place(n, L.end);
      L.legT = 0;
      if (L.gone >= L.length - 0.1) return 'next';
      L.looking = 2.1;
      c.order(o.who, { kind: 'stay', face: L.back });
      if (o.looks?.length) { c.say(o.who, o.looks[(L.k = (L.k ?? -1) + 1) % o.looks.length]!); }
      return null;
    },
    auto: (c, out) => {
      const n = c.actor(o.who);
      if (!n) return;
      const k = out === 'seen' ? 5 : -11, d = out === 'lost' ? 90 : 0;
      c.game.player.teleport({ x: n.position.x - Math.sin(n.yaw) * k + d, y: n.position.y, z: n.position.z - Math.cos(n.yaw) * k });
    },
  });
}

// ── fists ──

/** Put them all on the ground. Fists; they get up again and go. */
export function beat(o: Common & { foes: string[]; next: Exit; lost: Exit; need?: number }): Step {
  const need = o.need ?? o.foes.length;
  return make({ ...o, timeout: o.timeout ?? 300 }, {
    outs: { next: o.next, down: o.lost }, marker: (c) => c.at(o.foes.find((f) => !c.isDown(f)) ?? o.foes[0]!),
    enter: (c) => { for (const f of o.foes) c.order(f, { kind: 'fight', target: 'player' }); },
    tick: (c) => {
      const up = o.foes.filter((f) => !c.down.has(f));
      if (o.foes.length - up.length >= need) return 'next';
      if (Math.floor(c.t * 60) % 60 === 0) for (const f of up) { const n = c.actor(f); if (n && c.game.npcs.orderOf && c.game.npcs.orderOf(n.id).kind !== 'fight') c.order(f, { kind: 'fight', target: 'player' }); }
      return null;
    },
    leave: (c) => { for (const f of o.foes) c.order(f, { kind: 'stay' }); },
    auto: (c, out) => {
      if (out === 'down') { c.game.events.emit('player-down', { cause: 'a beating' }); return; }
      const f = o.foes.find((q) => !c.down.has(q));
      const n = f ? c.actor(f) : null;
      if (n) { beside(c, f!, 1.1); if (Math.floor(c.t * 60) % 20 === 0) c.game.npcs.strike(n.id, 40, { x: -1, y: 0, z: 0 }); }
    },
  });
}

/**
 * Walk someone through the streets while men try to seize them. Bands wait along the way and
 * come out when he is near; they go for the one he guards unless he stands in their way.
 */
export interface Band { at: number; foes: string[]; cry?: string }
export function escort(o: Common & { who: string; path: (c: Run) => Vec3[]; next: Exit; lost: Exit; bands: Band[]; r?: number }): Step {
  return make(o, {
    outs: { next: o.next, taken: o.lost, down: o.lost },
    marker: (c) => { const f = c.local.on as string[] | undefined; const g = f?.find((q) => !c.down.has(q)); return g ? c.at(g) : c.local.end ?? null; },
    enter: (c) => {
      const L = c.local; L.path = o.path(c); L.end = L.path[L.path.length - 1]; L.length = lengthOf(L.path); L.met = []; L.on = []; L.held = 0; L.apart = 0; L.go = 0;
      c.vars.route = L.path;
      // Taken up again from a save: he waited beside the player, not where he was first met.
      const w = c.actor(o.who);
      if (w && flat(w.position, c.me) > 30) place(w, c.spot(c.me, 1));
      c.order(o.who, { kind: 'follow', target: 'player', distance: 1.8, run: true });
    },
    tick: (c, dt) => {
      const L = c.local, w = c.actor(o.who);
      if (!w) return 'taken';
      o.bands.forEach((b, i) => {
        if (L.met.includes(i)) return;
        const p = along(L.path, L.length * b.at);
        if (flat(p, c.me) > 15) return;
        L.met.push(i);
        b.foes.forEach((f, k) => {
          const ahead = c.spot(along(L.path, Math.min(L.length, L.length * b.at + 7)), k + 1), n = c.actor(f);
          if (n) place(n, ahead);
          L.on.push(f);
        });
        if (b.cry) c.say(b.foes[0]!, '!' + b.cry);
      });
      const up = (L.on as string[]).filter((f) => !c.down.has(f));
      let hand = false;
      L.poll = (L.poll ?? 0) + dt;
      for (const f of up) {
        const n = c.actor(f);
        if (!n) continue;
        const me = flat(n.position, c.me), him = flat(n.position, w.position);
        if (him < 1.4 && me > 1.8) hand = true;
        const want = me < 4.5 || me < him ? 'player' : 'him';
        if (c.local[`do:${f}`] !== want || (L.poll > 1 && c.game.npcs.orderOf?.(n.id).kind === 'stay')) {
          c.local[`do:${f}`] = want;
          c.order(f, want === 'player' ? { kind: 'fight', target: 'player' } : { kind: 'follow', target: w.id, distance: 0.9, run: true });
        }
      }
      if (L.poll > 1) L.poll = 0;
      L.held = hand ? L.held + dt : Math.max(0, L.held - dt);
      if (hand && !L.cried) { L.cried = true; c.say(o.who, '!Help! They have me!'); }
      if (!hand) L.cried = false;
      if (L.held > 8) return 'taken';
      L.apart = flat(w.position, c.me) > 55 ? L.apart + dt : 0;
      if (L.apart > 15) return 'taken';
      return !up.length && c.near(L.end ? () => L.end : o.who, o.r ?? 6) && flat(w.position, L.end) < 14 ? 'next' : null;
    },
    leave: (c) => { for (const b of o.bands) for (const f of b.foes) if (c.has(f)) c.dismiss(f); c.order(o.who, { kind: 'stay' }); },
    auto: (c, out) => {
      const L = c.local;
      if (out === 'down') { c.game.events.emit('player-down', { cause: 'a beating' }); return; }
      if (out === 'taken') { const w = c.at(o.who)!; c.game.player.teleport({ x: w.x + 130, y: w.y, z: w.z }); return; }
      const f = (L.on as string[] | undefined)?.find((q) => !c.down.has(q)), n = f ? c.actor(f) : null, w = c.actor(o.who);
      if (n) { beside(c, f!, 1.1); if (L[`do:${f}`] === 'player' && Math.floor(c.t * 60) % 20 === 0) c.game.npcs.strike(n.id, 40, { x: -1, y: 0, z: 0 }); return; }
      if (w && L.path && flat(w.position, c.me) < 9) { L.go += 6 / 60; c.game.player.teleport(along(L.path, L.go)); }
    },
  });
}

/** Out of their hands: nobody after him any more, or far enough from the place. */
export function escape(o: Common & { from: Target; far: number; next: Exit; /** Distance alone is enough. */ easy?: boolean }): Step {
  return make({ ...o, timeout: o.timeout ?? 600 }, {
    outs: { next: o.next }, enter: (c) => { c.local.from = { ...(c.at(o.from) ?? c.me) }; },
    tick: (c) => (flat(c.local.from, c.me) > o.far && (o.easy || c.game.heat.level === 0 || flat(c.local.from, c.me) > o.far * 4) ? 'next' : null),
    auto: (c) => { const f = c.local.from as Vec3; c.game.player.teleport(c.spot({ x: f.x + o.far * 1.2, z: f.z + 4 })); c.game.heat.clear(); },
  });
}

// ── racing ──

/**
 * Round a course on a donkey against others. The rivals' beasts are led along the way by this
 * step (animals have no riders of their own), at a pace that tires and rallies as the player's does.
 */
export function race(o: Common & { course: (c: Run) => Vec3[]; rivals: string[]; won: Exit; lost: Exit; gates?: number; pace?: number }): Step {
  const gates = o.gates ?? 8;
  return make({ ...o, timeout: o.timeout ?? 480, late: o.late ?? o.lost, objective: (c) => {
    if (c.game.player.mount === null && !c.auto) return 'Up on a donkey — E';
    if (c.local.start > 0) return 'Wait for the shout';
    const ahead = (c.local.s as number[]).filter((s) => s > c.local.mine).length;
    return `Round the course — Shift to gallop  ·  ${['first', 'second', 'third', 'last'][Math.min(3, ahead)]}, post ${c.local.gate} of ${gates}`;
  } }, {
    outs: { won: o.won, lost: o.lost },
    marker: (c) => (c.game.player.mount === null && !c.auto ? c.at((q) => q.game.animals.all.find((a) => a.id === q.vars.donkey)?.position ?? null) : c.local.next ?? null),
    enter: (c) => {
      const L = c.local;
      L.path = o.course(c); L.length = lengthOf(L.path); L.gate = 1; L.mine = 0; L.s = o.rivals.map(() => 0); L.start = 3; L.next = along(L.path, L.length / gates);
      c.vars.route = L.path;
      L.beasts = o.rivals.map((_, i) => { const p = along(L.path, 1); const a = c.game.animals.spawn('donkey', c.spot(p, i + 1), { owner: null }); if (a) c.ownAnimal(a.id); return a?.id ?? -1; });
      for (const r of o.rivals) c.order(r, { kind: 'stay', anim: 'ride' });
    },
    tick: (c, dt) => {
      const L = c.local, g = c.game;
      if (g.player.mount === null && !c.auto && !L.off) { seat(c, o.rivals, dt); return null; }
      L.off = true;
      if (L.start > 0) { const was = Math.ceil(L.start); L.start -= dt; if (Math.ceil(L.start) !== was) g.audio.play('drum_dum', { at: c.me }); if (L.start <= 0) c.say(o.rivals[0]!, '!Alik! Go!'); seat(c, o.rivals, dt); return null; }
      if (flat(L.next, c.me) < 9) {
        L.mine = (L.length * L.gate) / gates; L.gate++;
        if (L.gate > gates) return 'won';
        g.audio.play('ui_tick'); L.next = along(L.path, (L.length * L.gate) / gates);
      }
      const base = o.pace ?? 5.4;
      o.rivals.forEach((_, i) => {
        // Gallop and blow, like any donkey; the one far ahead takes it easier, the one far behind digs in.
        const phase = (c.t * (1 + i * 0.13) + i * 5) % 20, gap = L.s[i] - L.mine;
        const v = (phase < 11 ? base * 1.32 : base * 0.62) * (gap > 60 ? 0.8 : gap < -50 ? 1.12 : 1);
        L.s[i] += v * dt;
      });
      seat(c, o.rivals, dt);
      return (L.s as number[]).some((s) => s >= L.length) ? 'lost' : null;
    },
    leave: (c) => { for (const r of o.rivals) c.order(r, { kind: 'stay' }); },
    auto: (c, out) => { if (out === 'won' && c.local.start <= 0) c.game.player.teleport(c.local.next); else if (out === 'lost') c.game.player.teleport(along(c.local.path, 0)); },
  });
}
function seat(c: Run, rivals: string[], dt: number) {
  const L = c.local;
  rivals.forEach((r, i) => {
    const b = c.game.animals.all.find((a) => a.id === L.beasts[i]) as { position: Vec3; yaw: number; speed?: number } | undefined, n = c.actor(r) as { position: Vec3; yaw: number } | null;
    const p = along(L.path, L.s[i] + 0.5), side = (i - (rivals.length - 1) / 2) * 1.5 + 0.8, x = p.x + Math.cos(p.yaw) * side, z = p.z - Math.sin(p.yaw) * side;
    const y = c.game.city.heightAt(x, z);
    if (b) {
      const was = L[`x${i}`] as Vec3 | undefined, v = was ? flat(was, { x, z }) / dt : 0;
      let turn = (p.yaw - b.yaw) % (2 * Math.PI); if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
      b.position.x = x; b.position.y = y; b.position.z = z; b.yaw += turn * Math.min(1, 7 * dt); b.speed = Math.min(9, v);
      L[`x${i}`] = { x, y, z };
    }
    if (n) { n.position.x = x; n.position.z = z; n.position.y = y - (b ? 0.05 : 0); if (b) n.yaw = b.yaw; }
  });
}
