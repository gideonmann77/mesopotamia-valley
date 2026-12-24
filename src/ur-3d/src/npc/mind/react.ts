import type { CrimeEvent, NpcState, Vec3 } from '../../core/api';
import type { Agent, ReactKind } from './agent';
import * as L from './lines';
import { beginOrder, flee } from './orders';
import { stand, travel, tryMove, yawTo } from './move';
import { Footing } from './footing';
import type { NpcSystem } from './system';

/** What happens to people, and what they do about it without being told. */
const STATE: Record<ReactKind, NpcState> = {
  stumble: 'stunned', hit: 'stunned', down: 'down', getup: 'stunned', gawk: 'gawking', cower: 'cowering', panic: 'fleeing',
  jeer: 'following', talk: 'talking', flatten: 'gawking', alert: 'searching', angry: 'talking',
};
/** How far each kind of thing carries to ears that did not see it, metres. */
const HEARD: Partial<Record<CrimeEvent['kind'], number>> = { damage: 14, assault: 16, shove: 7 };

export function setReact(s: NpcSystem, a: Agent, kind: ReactKind, secs: number, x: number, z: number, point = false) {
  if (a.partner && kind !== 'talk') endTalk(s, a);
  const r = a.react;
  if (r) { r.kind = kind; r.until = s.now + secs; r.x = x; r.z = z; r.point = point; } else a.react = { kind, until: s.now + secs, x, z, point };
  a.state = STATE[kind];
  a.reactedAt = s.now;
  if (kind === 'stumble' || kind === 'hit' || kind === 'getup') s.playOnce(a, kind, secs);
  if (kind === 'panic') { a.route = null; a.routeAt = -1e9; a.calmAt = s.now; }
}

export function endReact(s: NpcSystem, a: Agent) {
  if (a.partner) endTalk(s, a);
  const k = a.react?.kind;
  a.react = null;
  if (k === 'panic' || k === 'jeer' || k === 'alert') { a.route = null; a.routeAt = -1e9; if (a.order.kind === 'default') a.stop = null; }
  a.state = 'idle';
}

export function endTalk(s: NpcSystem, a: Agent) {
  const b = a.partner;
  a.partner = null; a.chatAt = s.now + 40 + a.rand() * 60;
  if (b && b.partner === a) { b.partner = null; b.chatAt = s.now + 40 + b.rand() * 60; if (b.react?.kind === 'talk') { b.react = null; b.state = 'idle'; } }
}

/** Returns true while the reaction holds him. */
export function tickReact(s: NpcSystem, a: Agent, dt: number): boolean {
  knocked(s, a, dt);
  if (a.fall !== 0) return true;
  const r = a.react;
  if (!r) return false;
  const p = a.position, k = r.kind;
  a.state = STATE[k];
  if (s.now >= r.until) {
    if (k === 'stumble' && a.falls) { a.falls = false; setReact(s, a, 'down', 1.4 + a.rand(), r.x, r.z); return true; }
    if (k === 'down') { setReact(s, a, 'getup', 1, r.x, r.z); if (a.health < 40) a.health = 40; return true; }
    endReact(s, a);
    const then = a.after;
    a.after = null;
    if (then === 'grudge') {
      if (a.scripted || a.chase || a.order.kind === 'fight' || a.d2 > 400) return false;
      s.bark(a, L.GOT_UP, 3, true); setReact(s, a, 'angry', 3.5, s.pl.x, s.pl.z);
      return true;
    }
    if (then && !a.scripted && a.order.kind === 'default') {
      if (then === 'fight') { s.bark(a, L.FIGHT_BACK, 3, true); beginOrder(s, a, { kind: 'fight', target: 'player' }); }
      else if (then === 'panic') { s.bark(a, L.RUN_AWAY, 3, true); setReact(s, a, 'panic', 9, s.pl.x, s.pl.z); }
      else if (then === 'seeoff') beginOrder(s, a, { kind: 'chase', target: 'player', leash: 7, search: 1 });
      else { s.bark(a, L.SHOVED, 3, true); setReact(s, a, 'angry', 1.8, s.pl.x, s.pl.z); }
      return !!a.react;
    }
    return false;
  }
  const face = yawTo(r.x - p.x, r.z - p.z);
  switch (k) {
    case 'stumble': case 'hit': case 'getup': a.pose = 'idle'; break;
    case 'down': a.pose = 'down'; break;
    case 'gawk':
      a.pose = r.point && r.until - s.now > 1.5 ? 'point' : 'idle';
      stand(s, a, dt, face); break;
    case 'angry': a.pose = 'shout'; stand(s, a, dt, yawTo(s.pl.x - p.x, s.pl.z - p.z)); break;
    case 'cower': a.pose = 'cower'; stand(s, a, dt, face); break;
    case 'talk': {
      const b = a.partner;
      if (!b || !b.active) { endReact(s, a); return false; }
      a.pose = 'talk';
      const d = Math.hypot(b.position.x - p.x, b.position.z - p.z);
      if (d > 1.25) travel(s, a, b.position, a.walk * 0.7, dt, { reach: 1.15 });
      else stand(s, a, dt, yawTo(b.position.x - p.x, b.position.z - p.z));
      break;
    }
    case 'panic': {
      const live = Math.hypot(s.pl.x - p.x, s.pl.z - p.z) < 25;
      flee(s, a, live ? s.pl : { x: r.x, y: 0, z: r.z }, undefined, true, dt, () => { r.until = s.now; });
      break;
    }
    case 'jeer': {
      a.pose = 'wave';
      const d = Math.hypot(s.pl.x - p.x, s.pl.z - p.z);
      if (d > 4.5 && !s.pl.high) travel(s, a, s.pl, Math.min(a.run, 1.5 + d * 0.6), dt, { replan: 0.7, reach: 4 });
      else stand(s, a, dt, yawTo(s.pl.x - p.x, s.pl.z - p.z));
      if (a.rand() < dt / 3) s.bark(a, L.JEER, 1, true);
      break;
    }
    case 'alert':
      a.pose = 'search';
      if (travel(s, a, { x: r.x, y: 0, z: r.z }, a.run * 0.7, dt, { reach: 2.5 })) stand(s, a, dt, a.yaw + Math.sin(s.now * 1.7) * 0.8);
      break;
    case 'flatten': // back to the wall, eyes on him
      a.pose = 'idle';
      if (Math.abs(a.kx) + Math.abs(a.kz) < 0.3) stand(s, a, dt, yawTo(s.pl.x - p.x, s.pl.z - p.z));
      break;
  }
  return true;
}

/** Being pushed: slides along until it is spent, stops at walls, falls off roofs, bowls over the next man. */
function knocked(s: NpcSystem, a: Agent, dt: number) {
  const p = a.position, c = s.game.city;
  if (a.fall !== 0) {
    a.fall += 16 * dt; p.y -= a.fall * dt; p.x += a.kx * dt; p.z += a.kz * dt;
    a.onRoof = !c.walkable(p.x, p.z);
    const g = s.groundAt(a, p.x, p.z, true);
    if (p.y <= g) {
      p.y = g; const hard = a.fall; a.fall = 0; a.kx = a.kz = 0;
      a.onRoof = g - c.heightAt(p.x, p.z) > 1;
      a.health = Math.max(15, a.health - hard * 3);
      setReact(s, a, 'down', 5, p.x, p.z);
      s.game.events.emit('npc-down', { npc: a.id });
    }
    return;
  }
  const v = Math.hypot(a.kx, a.kz);
  if (v < 0.15) { a.kx = a.kz = 0; return; }
  const x = p.x + a.kx * dt, z = p.z + a.kz * dt;
  if (a.onRoof && c.topAt(x, z) < p.y - 1.2) { p.x = x; p.z = z; a.fall = 0.5; return; }
  tryMove(s, a, a.kx * dt, a.kz * dt);
  if (!a.onRoof) p.y = Footing.ease(p.y, s.groundAt(a, p.x, p.z), dt);
  const f = Math.exp(-4.5 * dt);
  a.kx *= f; a.kz *= f;
  if (v > 2 && a.react?.kind === 'stumble') {
    const b = s.touching(a, 0.75);
    if (b && b.react?.kind !== 'stumble' && b.react?.kind !== 'down') s.shoveFrom(b.id, { x: a.kx / v, y: 0, z: a.kz / v }, v * 0.8, a.id);
  }
}

/** Pushed by the player or by another man falling against him. */
export function shoved(s: NpcSystem, a: Agent, dir: Vec3, force: number, by: 'player' | number, bump = false) {
  if (a.indoors || a.react?.kind === 'down') return;
  const l = Math.hypot(dir.x, dir.z) || 1;
  a.hop = null;
  a.kx = (dir.x / l) * force * 1.3; a.kz = (dir.z / l) * force * 1.3;
  a.vx = a.vz = 0; a.route = null; a.swinging = false;
  if (a.chase) a.chase.held = 0;
  const steady = a.role === 'soldier' ? 0.35 : a.role === 'watch' ? 0.2 : a.looks.build === 'heavy' ? 0.15 : 0;
  a.falls = a.rand() < (force - 2) / 7 - steady;
  setReact(s, a, 'stumble', 0.7, a.position.x - dir.x, a.position.z - dir.z);
  if (by === 'player') {
    a.regard = Math.max(-100, a.regard - (bump ? 1 : 6));
    a.after = bump || !a.fighter || a.brave < 0.75 ? 'angry' : 'fight';
  } else a.after = 'angry';
  s.game.events.emit('npc-shoved', { npc: a.id, by });
}

export function struck(s: NpcSystem, a: Agent, damage: number, dir: Vec3, by: 'player' | number) {
  if (a.indoors || a.react?.kind === 'down') return;
  const l = Math.hypot(dir.x, dir.z) || 1;
  const tough = a.role === 'soldier' ? 0.6 : a.role === 'watch' ? 0.8 : 1;
  a.health = Math.max(0, a.health - damage * tough);
  a.kx = (dir.x / l) * 1.6; a.kz = (dir.z / l) * 1.6;
  a.hop = null; a.swinging = false; a.swingAt = Math.max(a.swingAt, s.now + 0.5);
  if (a.chase) a.chase.held = 0;
  if (by === 'player') a.regard = Math.max(-100, a.regard - 15);
  s.game.events.emit('npc-struck', { npc: a.id, by, damage });
  if (a.health <= 0) {
    a.after = by === 'player' && !a.guard ? 'grudge' : null; a.falls = false;
    if (by === 'player') s.house.wronged(a);
    a.hurtDay = s.game.clock.day;
    if (a.chase || a.order.kind === 'fight') beginOrder(s, a, a.scripted ? { kind: 'stay' } : { kind: 'default' });
    setReact(s, a, 'down', a.after ? 9 + a.rand() * 4 : 20, a.position.x + dir.x, a.position.z + dir.z);
    s.game.events.emit('npc-down', { npc: a.id });
    return;
  }
  setReact(s, a, 'hit', 0.4, a.position.x - dir.x, a.position.z - dir.z);
  if (by !== 'player') { a.after = null; return; }
  const beaten = a.health < 30 && !a.guard;
  if (a.order.kind === 'fight' && beaten && !a.scripted) { s.bark(a, L.YIELD, 3, true); beginOrder(s, a, { kind: 'default' }); a.after = 'panic'; } else a.after = a.guard || (a.fighter && a.brave > 0.55 && !beaten) ? 'fight' : 'panic';
}

/**
 * Something was done. Whoever sees it, or hears it when it is loud, answers by who he is.
 * The first to know raises the cry, once: that is what the heat rules listen for.
 */
export function onCrime(s: NpcSystem, e: CrimeEvent) {
  const loud = HEARD[e.kind] ?? 0, vis = s.game.player.visibility ?? 1;
  let first: Agent | null = null, best = Infinity;
  s.witnesses.length = 0;
  for (const a of s.list) {
    if (!a.active || a.indoors || a.react?.kind === 'down') continue;
    const d = Math.hypot(a.position.x - e.at.x, a.position.z - e.at.z);
    if (d > 45) continue;
    const mine = a.id === e.victim;
    // The one who is pushed or struck needs no eyes for it.
    const knows = (mine && loud > 0 && d < 6) || d < loud || s.canSee(a.id, e.at, vis);
    if (!knows) continue;
    s.witnesses.push(a);
    const rank = mine ? -1 : d;
    if (rank < best) { best = rank; first = a; }
  }
  if (e.by !== undefined && e.by !== 'player') { othersDeed(s, e, first); return; }
  if (!first) {
    if (e.kind === 'theft' && e.victim !== undefined) s.missed.push({ id: e.victim, at: s.now + 15 + s.rand() * 40 });
    return;
  }
  const who: Agent = first;
  for (const a of s.witnesses) {
    const mine = a.id === e.victim;
    resent(s, a, (mine ? LOSS[e.kind] : SEEN_LOSS[e.kind]) ?? (mine ? 25 : 6), !mine ? 12 : e.kind === 'damage' ? 15 : 60);
    a.sawPlayerT = s.now; a.sawX = s.pl.x; a.sawY = s.pl.y; a.sawZ = s.pl.z;
    respond(s, a, e, mine, a === who);
  }
  if (who.district) s.gossip(who.district, e.kind === 'assault' || e.kind === 'theft' || e.kind === 'sacrilege' ? 5 : 2);
  s.neighbours(e.at);
  s.game.events.emit('crime-witnessed', { ...e, witness: who.id });
}

/** What a deed costs him with the one it was done to, and with those who saw it. */
const LOSS: Partial<Record<CrimeEvent['kind'], number>> = { damage: 10, shove: 4 }, SEEN_LOSS: typeof LOSS = { damage: 3, shove: 2 };
/** He thinks less of the player, but one incident (nothing new for half a minute ends it) costs no more than `cap`. */
function resent(s: NpcSystem, a: Agent, n: number, cap: number) {
  if (s.now - a.grudgeAt > 30) a.grudge = 0;
  a.grudgeAt = s.now;
  const less = Math.max(0, Math.min(n, cap - a.grudge));
  a.grudge += less; a.regard = Math.max(-100, a.regard - less);
}
export function appease(s: NpcSystem, a: Agent) {
  if (s.now - a.grudgeAt < 60) a.regard = Math.min(100, a.regard + a.grudge * 0.8);
  a.grudge = 0; a.after = null;
  if (a.react && a.react.kind !== 'down' && a.react.kind !== 'getup') a.react = null;
  const o = a.order;
  if (!a.guard && !a.scripted && (o.kind === 'chase' || o.kind === 'fight') && o.target === 'player') beginOrder(s, a, { kind: 'default' });
}

/** Somebody else's doing: they cry out and look, and it is no business of the player's. */
function othersDeed(s: NpcSystem, e: CrimeEvent, first: Agent | null) {
  for (const a of s.witnesses) {
    if (a.id === e.by || a.scripted) continue;
    if (a.id === e.victim) s.bark(a, L.VICTIM[e.kind] ?? L.CRY[e.kind], 4, true);
    else if (a === first) s.bark(a, L.CRY[e.kind], 4, true);
    if (a.order.kind === 'default' && !a.react && !a.hop) setReact(s, a, a.guard ? 'alert' : 'gawk', 4 + s.rand() * 4, e.at.x, e.at.z, a === first);
  }
}

function respond(s: NpcSystem, a: Agent, e: CrimeEvent, mine: boolean, first: boolean) {
  const bodily = a.react && (a.react.kind === 'stumble' || a.react.kind === 'hit' || a.react.kind === 'getup');
  if (mine && !bodily) s.bark(a, L.VICTIM[e.kind] ?? L.CRY[e.kind], 4, true);
  else if (first && !bodily) s.bark(a, L.CRY[e.kind], 4, true);
  if (a.scripted || a.order.kind !== 'default' || bodily || a.hop) return;
  const { x, z } = e.at, roll = a.rand();
  const thing = e.kind === 'theft' || e.kind === 'animal_theft' || e.kind === 'boat_theft' || e.kind === 'damage';
  if (mine && thing) {
    if (a.fighter && a.brave > 0.3) beginOrder(s, a, { kind: 'chase', target: 'player', leash: 60, search: 4 });
    else setReact(s, a, a.fighter ? 'angry' : 'gawk', 5, x, z, true);
    return;
  }
  if (a.guard) return setReact(s, a, 'alert', 8, x, z);
  if (a.looks.age === 'child') return setReact(s, a, 'jeer', 7 + roll * 6, x, z);
  const near = Math.hypot(a.position.x - x, a.position.z - z) < 7;
  if (e.kind === 'assault' && near && roll < 0.45 - a.brave * 0.35) return setReact(s, a, 'panic', 6 + roll * 6, x, z);
  if (e.kind === 'assault' && near && a.brave < 0.35) return setReact(s, a, 'cower', 5 + roll * 3, x, z);
  setReact(s, a, 'gawk', 4 + roll * 5, x, z, roll < 0.5 || first);
}

/** Goods broken: their owner cries out over them, and sees whoever did it off his pitch. The law is another matter (onCrime). */
export function onBroken(s: NpcSystem, e: { at: Vec3; owner?: number; value: number }) {
  const a = e.owner === undefined ? null : s.byId(e.owner);
  if (!a || !a.active || a.indoors || a.scripted || a.react?.kind === 'down') return;
  const p = a.position, pl = s.pl;
  if (Math.hypot(p.x - e.at.x, p.z - e.at.z) > 12) return;
  const his = !pl.away && Math.hypot(pl.x - e.at.x, pl.z - e.at.z) < 6 && s.canSee(a.id, pl, 1);
  if (a.order.kind !== 'default' || a.react?.kind === 'angry' || a.react?.kind === 'stumble' || a.react?.kind === 'hit') return;
  // Once for the lot: a toppled stall is one grievance.
  if (his) resent(s, a, Math.min(5, 1 + e.value * 0.2), 15);
  s.bark(a, L.VICTIM.damage ?? L.SHOVED, 3, true);
  setReact(s, a, his ? 'angry' : 'gawk', 1.3, e.at.x, e.at.z, true);
  a.after = his && a.fighter ? 'seeoff' : null;
}

/** A crash, a whistle, running feet: idle heads turn, and those who search go to it. */
export function onNoise(s: NpcSystem, e: { at: Vec3; radius: number; kind: string }) {
  s.house.noise(e.at, e.radius);
  let heads = 0;
  for (const a of s.list) {
    if (!a.active || a.indoors) continue;
    if (Math.hypot(a.position.x - e.at.x, a.position.z - e.at.z) > e.radius) continue;
    const c = a.chase;
    if (c?.phase === 'search') {
      c.at.x = e.at.x; c.at.y = e.at.y; c.at.z = e.at.z; a.route = null;
      beginSearchAgain(s, a);
    } else if (e.kind !== 'running' && e.kind !== 'thud' && heads < 6 && !a.react && !a.scripted && a.order.kind === 'default' && s.now - a.reactedAt > 6) {
      heads++;
      setReact(s, a, 'gawk', 1.6 + a.rand() * 1.6, e.at.x, e.at.z);
    }
  }
}
function beginSearchAgain(s: NpcSystem, a: Agent) {
  a.chase!.phase = 'lost'; a.chase!.since = s.now;
  s.game.events.emit('chase-phase', { npc: a.id, phase: 'lost' });
}

/** Someone comes through at a run: out of his way. */
export function dodge(s: NpcSystem, a: Agent) {
  const pl = s.pl, p = a.position;
  const ox = p.x - pl.x, oz = p.z - pl.z, d = Math.hypot(ox, oz);
  if (d > 4.6 || pl.away || Math.abs(pl.y - p.y) > 1.4) return;
  const ux = pl.vx / pl.speed, uz = pl.vz / pl.speed, along = ox * ux + oz * uz;
  if (along < 0) return;
  const cross = ox * -uz + oz * ux;
  if (Math.abs(cross) > 1.15) return;
  if (d < 0.62) { // too late
    shoved(s, a, { x: ux + ox * 0.6, y: 0, z: uz + oz * 0.6 }, 2.4, 'player', true);
    return;
  }
  const side = cross === 0 ? a.slide : Math.sign(cross), v = 3.6;
  setReact(s, a, 'flatten', 0.9, pl.x, pl.z);
  a.kx = -uz * side * v; a.kz = ux * side * v;
  s.bark(a, L.DODGE, 1, true);
}
