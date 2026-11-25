// System: combat (docs/engine/README.md §19, §17.4): attack, stance, after_combat; startFight for
// engine-initiated fights (robbers, F9, are rolled by the fortune system of a later stage); rounds,
// moves, weapons, wounds (§19.2), killing, and the legal aftermath by victim class (§19.3); the
// view's `combat` section (§17.2).
//
// Randomness: one stream per round, `combat/<combat>/<round>` (§4), with five draws in fixed order
// whatever happens: the NPC's move, the player's hit roll, the NPC's hit roll, the flee roll, the
// speak roll (§4: a draw is consumed whether or not its result matters).

import { splitTime } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit, nextId, rngFor } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { shekels } from "../money.ts";
import { odds } from "../odds.ts";
import { registerAction, registerViewSection } from "../registry.ts";
import { advance } from "../time.ts";
import type { ConditionKind } from "../types/state.ts";
import type { CombatState } from "../types/state.ts";
import type { Level, View } from "../types/view.ts";
import { needLow, personOf, presentPeople, requirePresent } from "./common.ts";
import { recordDeed } from "./deeds.ts";
import { findLot } from "./inventory.ts";
import { openCase, PENALTY } from "./law.ts";
import { moveSilver, personAcct } from "./ledger.ts";
import { beginCondition } from "./needs.ts";
import { identifyPlayer, STANDING_DEEDS } from "./standing.ts";

export type Move = "strike" | "guard" | "grapple" | "flee" | "yield" | "speak";

/** A move in words: what you do, what your opponent does. */
const MOVE_WORDS: Record<Move, [string, string]> = {
  strike: ["strike", "strikes"], guard: ["guard yourself", "guards himself"], grapple: ["grapple", "grapples"],
  flee: ["try to run", "tries to run"], yield: ["give way", "gives way"], speak: ["try to talk", "tries to talk"],
};
export const ROBBER = "robber";
const MAX_ROUNDS = 6;
const ROBBER_TEMPER = 80;

/** §19.1 hit chance (percent) of an attacking move against the defender's move. */
export const HIT: Record<"strike" | "grapple", Record<Move, number>> = {
  strike: { strike: 50, guard: 25, grapple: 60, flee: 40, yield: 70, speak: 70 },
  grapple: { strike: 30, guard: 60, grapple: 40, flee: 50, yield: 70, speak: 70 },
};

const weaponOf = (ctx: Ctx, good: string | null | undefined) => (good ? ctx.idx.goods.get(good)?.weapon ?? null : null);

/** The player's starting vigour: 6, −2 if wounded, −1 if any need is low (§19.1). */
export function playerVigour(ctx: Ctx): number {
  const s = ctx.state;
  return 6 - (s.player.conditions.some((c) => c.kind === "wounded") ? 2 : 0) - (needLow(s) ? 1 : 0);
}

const robberWeapon = (ctx: Ctx) =>
  ctx.idx.set.goods.filter((g) => g.weapon).sort((a, b) => a.weapon!.attack - b.weapon!.attack || a.id.localeCompare(b.id))[0]?.id ?? null;

/** Begin a fight (§19): with a person, or an unnamed robber (`ROBBER`), engine-initiated or by attack. */
export function startFight(ctx: Ctx, opponent: string, attackedFirst: "player" | "opponent", playerWeapon: string | null = null): CombatState {
  const s = ctx.state;
  const robber = opponent === ROBBER;
  const c: CombatState = {
    id: nextId(s, "combat"), opponent, round: 0, player_vigour: playerVigour(ctx), opponent_vigour: 6 - (robber ? 0 : s.people[opponent]?.hurt ?? 0),
    player_lost: 0, opponent_lost: 0, player_struck: false, opponent_struck: false, attacked_first: attackedFirst, outcome: "ongoing",
    kind: robber ? "robber" : "person", player_weapon: playerWeapon, opponent_weapon: robber ? robberWeapon(ctx) : ctx.idx.people.get(opponent)?.weapon ?? null,
    opponent_yielded: false, night_house: false, last_moves: [], settled: false,
  };
  const w = splitTime(s.t).watch;
  c.night_house = (w === "evening" || w === "night") && s.player.place === s.player.home;
  s.combat = c;
  if (!robber) s.people[opponent].in_combat = true;
  emit(ctx, "combat_began", robber ? "A robber falls upon you!" : attackedFirst === "player" ? `You attack ${ctx.idx.people.get(opponent)?.name}.` : `${ctx.idx.people.get(opponent)?.name} attacks you!`, { combat: c.id, opponent });
  fireTrigger(ctx, "first_combat");
  return c;
}

function temperOf(ctx: Ctx, c: CombatState): number {
  return c.kind === "robber" ? ROBBER_TEMPER : ctx.idx.people.get(c.opponent)?.traits.temper ?? 50;
}

/** The NPC's move from one draw below(100) (§19.1). */
export function npcMove(temper: number, vigour: number, roll: number): Move {
  if (vigour <= 2) {
    if (roll < 50) return "yield";
    if (roll < 80) return "flee";
  }
  if (temper >= 60) return roll % 100 < 50 ? "strike" : roll % 100 < 70 ? "grapple" : "guard";
  return roll % 100 < 50 ? "guard" : roll % 100 < 80 ? "strike" : "speak";
}

function hitChance(ctx: Ctx, attack: "strike" | "grapple", def: Move, atkWeapon: string | null, defWeapon: string | null, attackerIsPlayer: boolean): number {
  let h = HIT[attack][def] + (weaponOf(ctx, atkWeapon)?.attack ?? 0);
  if (def === "guard") h -= weaponOf(ctx, defWeapon)?.guard ?? 0;
  if (attackerIsPlayer && needLow(ctx.state)) h -= 10;
  return Math.max(0, Math.min(100, h));
}

/** Resolve one attack: hit if roll < chance; damage = weapon (unarmed 1), +1 in the lowest tenth of the hit range. */
function strikeDamage(ctx: Ctx, chance: number, roll: number, weapon: string | null): number {
  if (roll >= chance) return 0;
  return (weaponOf(ctx, weapon)?.damage ?? 1) + (roll < Math.floor(chance / 10) ? 1 : 0);
}

const attacking = (m: Move): m is "strike" | "grapple" => m === "strike" || m === "grapple";

function round(ctx: Ctx, move: Move): void {
  const s = ctx.state;
  const c = s.combat!;
  c.round += 1;
  const rng = rngFor(ctx, `combat/${c.id}/${c.round}`);
  const d = { npc: rng.below(100), pHit: rng.below(100), nHit: rng.below(100), flee: rng.below(10000), speak: rng.below(10000) };
  const nm = npcMove(temperOf(ctx, c), c.opponent_vigour, d.npc);
  c.last_moves = [move, nm];
  const name = c.kind === "robber" ? "The robber" : ctx.idx.people.get(c.opponent)?.name ?? c.opponent;
  const end = (o: NonNullable<CombatState["outcome"]>): void => {
    c.outcome = o;
  };
  // yields and words end the fight before blows
  if (move === "yield") return end("player_yielded");
  if (nm === "yield") {
    c.opponent_yielded = true;
    return end("opponent_yielded");
  }
  if (move === "speak" && !c.player_struck && d.speak < odds(ctx, "combat.speak", (100 - temperOf(ctx, c)) * 50)) {
    emit(ctx, "said", `Your words calm ${name}.`, { combat: c.id });
    return end("ended");
  }
  if (nm === "speak" && !c.opponent_struck && d.speak < odds(ctx, "combat.speak", 50 * 50)) {
    emit(ctx, "said", `${name} lowers his hands and talks.`, { combat: c.id });
    return end("ended");
  }
  const pAtk = () => {
    if (!attacking(move)) return;
    const dmg = strikeDamage(ctx, hitChance(ctx, move, nm, c.player_weapon ?? null, c.opponent_weapon ?? null, true), d.pHit, c.player_weapon ?? null);
    c.player_struck = true;
    c.opponent_vigour -= dmg;
    c.opponent_lost += dmg;
  };
  const nAtk = () => {
    if (!attacking(nm)) return;
    const dmg = strikeDamage(ctx, hitChance(ctx, nm, move, c.opponent_weapon ?? null, c.player_weapon ?? null, false), d.nHit, c.opponent_weapon ?? null);
    c.opponent_struck = true;
    c.player_vigour -= dmg;
    c.player_lost += dmg;
  };
  const fleeOk = (v: number) => d.flee < odds(ctx, "combat.flee", 6000 - (v <= 2 ? 2000 : 0));
  if (move === "flee") {
    nAtk(); // the pursuer's attack is resolved first
    if (c.player_vigour <= 0) return end("player_down");
    if (fleeOk(c.player_vigour)) return end("fled");
  } else if (nm === "flee") {
    pAtk();
    if (c.opponent_vigour <= 0) return end("opponent_down");
    if (fleeOk(c.opponent_vigour)) return end("fled");
  } else {
    pAtk();
    nAtk();
  }
  if (c.player_vigour <= 0) return end("player_down");
  if (c.opponent_vigour <= 0) return end("opponent_down");
  if (c.round >= MAX_ROUNDS) end("ended");
}

const woundOf = (lost: number): ConditionKind | null => (lost >= 5 ? "grievous" : lost >= 3 ? "wounded" : lost >= 1 ? "bruised" : null);

/** Who brings a charge for a person: the victim, or for a wardum (or the dead) the head of the household. */
function claimantFor(ctx: Ctx, victim: string, dead: boolean): string | null {
  const p = ctx.idx.people.get(victim);
  if (!p) return null;
  if (p.class !== "wardum" && !dead) return victim;
  const head = ctx.idx.set.people.filter((x) => x.home === p.home && x.id !== victim && x.class !== "wardum" && ctx.state.people[x.id]?.alive).map((x) => x.id).sort()[0];
  return head ?? ctx.idx.set.people.filter((x) => x.role === "soldier").map((x) => x.id).sort()[0] ?? null;
}

/** §19.3: harm to a person who did not attack first (or was killed after yielding) is charged by class. */
function chargeHarm(ctx: Ctx, c: CombatState, killed: boolean): void {
  const victim = c.opponent;
  const p = ctx.idx.people.get(victim);
  if (!p) return;
  const selfDefence = c.attacked_first === "opponent" && !(killed && c.opponent_yielded);
  if (killed && c.night_house) return; // a night intruder in the player's house (LE §§12–13)
  if (selfDefence) return;
  const witnesses = presentPeople(ctx).filter((w) => w !== victim);
  const deed = recordDeed(ctx, killed
    ? { kind: "kill", deltas: { ...STANDING_DEEDS.kill }, victim, witnesses }
    : { kind: "wound", deltas: p.class === "wardum" ? {} : { ...STANDING_DEEDS.wound }, victim, witnesses, victimAware: true });
  const claimant = claimantFor(ctx, victim, killed);
  if (!claimant) return;
  // an unwitnessed killing is known only if the family identifies the player (§12.3)
  if (killed && witnesses.length === 0 && !identifyPlayer(ctx, deed, claimant)) {
    // unknown for now; the charge is brought if the deed ever reaches an official (§11.1)
    deed.charge = p.class === "wardum" ? { kind: "kill_slave", grains: PENALTY.slave_killed, capital: false, claimant } : { kind: "kill", grains: 0, capital: true, claimant };
    return;
  }
  if (p.class === "wardum") {
    const grains = killed ? PENALTY.slave_killed : PENALTY.injury.wardum;
    openCase(ctx, { claimant, defendant: "player", kind: killed ? "kill_slave" : "injury", grains, deed: deed.id, statement_true: true, venue: "judges", text: `${ctx.idx.people.get(claimant)?.name} sues you for harm to his slave.` });
  } else if (killed) {
    openCase(ctx, { claimant, defendant: "player", kind: "kill", grains: null, capital: true, deed: deed.id, statement_true: true, text: `${ctx.idx.people.get(claimant)?.name} charges you with the blood of ${p.name}.` });
  } else {
    const grains = p.class === "awilum" ? PENALTY.injury.awilum : PENALTY.injury.mushkenum;
    openCase(ctx, { claimant, defendant: "player", kind: "injury", grains, deed: deed.id, statement_true: true, venue: "judges", text: `${p.name} sues you for his wounds.` });
  }
}

function finish(ctx: Ctx): void {
  const s = ctx.state;
  const c = s.combat!;
  const name = c.kind === "robber" ? "The robber" : ctx.idx.people.get(c.opponent)?.name ?? c.opponent;
  emit(ctx, "combat_ended", {
    opponent_down: `${name} is down.`, opponent_yielded: `${name} yields.`, player_down: "You fall.", player_yielded: "You yield.",
    fled: "The fight breaks off as one side runs.", ended: "The fight is over.", ongoing: "",
  }[c.outcome ?? "ended"], { combat: c.id, outcome: c.outcome ?? "ended" });
  // wounds (§19.2)
  const pw = woundOf(c.player_lost);
  if (pw) {
    beginCondition(ctx, pw);
    if (pw !== "bruised") fireTrigger(ctx, "first_wound");
  }
  if (c.kind === "person" && s.people[c.opponent]) {
    const n = s.people[c.opponent];
    n.in_combat = false;
    n.hurt = Math.min(6, (n.hurt ?? 0) + c.opponent_lost);
    const ow = woundOf(c.opponent_lost);
    if (ow) n.ill = { kind: ow, days_left: ow === "grievous" ? 10 : ow === "wounded" ? 4 : 1 };
  }
  // a robber takes the purse when the player yields or falls (§19.1)
  if (c.kind === "robber" && (c.outcome === "player_yielded" || c.outcome === "player_down") && s.player.silver_grains > 0) {
    emit(ctx, "misfortune", "The robber takes your purse.", { grains: s.player.silver_grains });
    moveSilver(ctx, "player", "world:fortune", s.player.silver_grains);
  }
  if (c.kind === "robber" && (c.outcome === "opponent_down" || c.outcome === "opponent_yielded" || (c.outcome === "fled" && c.last_moves?.[1] === "flee"))) {
    recordDeed(ctx, { kind: "robber_beaten", deltas: { ...STANDING_DEEDS.robber_beaten } });
  }
  // wounding is charged now; killing on after_combat
  if (c.kind === "person" && c.opponent_lost >= 3 && c.outcome !== "opponent_down" && c.outcome !== "opponent_yielded") chargeHarm(ctx, c, false);
  if (c.outcome !== "opponent_down" && c.outcome !== "opponent_yielded") s.combat = null;
}

// ---------- actions ----------

function weaponParam(ctx: Ctx, weapon?: string): string | null {
  if (!weapon) return null;
  const s = ctx.state;
  const lot = findLot(s, weapon);
  const good = lot ? lot.good : weapon;
  const carried = s.inventory.some((l) => l.good === good && l.where === "carried" && l.qty > 0);
  if (!carried || !ctx.idx.goods.get(good)?.weapon) throw new ActionRejected("unknown_target", "you carry no such weapon");
  return good;
}

registerAction("combat", {
  type: "attack",
  handler(ctx, { person, weapon }) {
    const s = ctx.state;
    const p = requirePresent(ctx, person);
    if (s.combat) throw new ActionRejected("refused", "you are already fighting");
    if (!s.people[person].alive) throw new ActionRejected("unknown_target", `${p.name} is dead`);
    const w = weaponParam(ctx, weapon);
    recordDeed(ctx, { kind: "assault", deltas: {}, victim: person, victimAware: true });
    startFight(ctx, person, "player", w);
  },
});

registerAction("combat", {
  type: "stance",
  available: (ctx) => ctx.state.combat?.outcome === "ongoing",
  handler(ctx, { move }) {
    const c = ctx.state.combat;
    if (!c || c.outcome !== "ongoing") throw new ActionRejected("refused", "you are not fighting");
    round(ctx, move);
    emit(ctx, "combat_round", `You ${MOVE_WORDS[move as Move][0]}; your opponent ${MOVE_WORDS[c.last_moves![1] as Move][1]}.`, { combat: c.id, round: c.round, move, opponent_move: c.last_moves![1] });
    if (c.outcome !== "ongoing") finish(ctx);
  },
});

registerAction("combat", {
  type: "after_combat",
  // offered only while someone is down or has yielded and their fate is not yet chosen
  available: (ctx) => { const c = ctx.state.combat; return !!c && (c.outcome === "opponent_down" || c.outcome === "opponent_yielded") && !c.settled; },
  handler(ctx, { choice }) {
    const s = ctx.state;
    const c = s.combat;
    if (!c || !(c.outcome === "opponent_down" || c.outcome === "opponent_yielded") || c.settled) throw new ActionRejected("refused", "there is no one at your mercy");
    c.settled = true;
    const robber = c.kind === "robber";
    const victim = c.opponent;
    if (choice === "kill") {
      if (!robber) {
        s.people[victim].alive = false;
        s.people[victim].in_combat = false;
        emit(ctx, "death", `${personOf(ctx, victim).name} is dead.`, { person: victim });
        chargeHarm(ctx, c, true);
      } else emit(ctx, "said", "The robber will rob no one again.", {});
    } else if (choice === "take_purse") {
      if (!robber) {
        const g = Math.min(s.people[victim].savings_grains, shekels(2));
        if (g > 0) moveSilver(ctx, personAcct(victim), "player", g);
        const deed = recordDeed(ctx, { kind: "theft", deltas: { ...STANDING_DEEDS.wrongful_seizure }, victim, victimAware: true });
        openCase(ctx, { claimant: victim, defendant: "player", kind: "wrongful_seizure", grains: g, deed: deed.id, statement_true: true, venue: "judges", text: `${personOf(ctx, victim).name} accuses you of robbing him.` });
      }
    } else if (choice === "bind") {
      if (!robber) {
        // lawful only as a §11.5 seizure of a debtor's person with a claim and two witnesses; otherwise wrongful
        const deed = recordDeed(ctx, { kind: "wrongful_seizure", deltas: { ...STANDING_DEEDS.wrongful_seizure }, victim, victimAware: true });
        openCase(ctx, { claimant: victim, defendant: "player", kind: "wrongful_seizure", grains: 0, deed: deed.id, statement_true: true, venue: "judges", text: `${personOf(ctx, victim).name} accuses you of binding him without right.` });
      }
    }
    // harm to a non-attacker who was only wounded is charged on any choice but kill
    if (choice !== "kill" && !robber && c.opponent_lost >= 3) chargeHarm(ctx, c, false);
    s.combat = null;
    advance(ctx, 1);
  },
});

// ---------- view (§17.2) ----------

const level = (v: number): Level => Math.max(0, Math.min(3, Math.ceil(v / 2))) as Level;

registerViewSection("combat", (ctx): View["combat"] => {
  const c = ctx.state.combat;
  if (!c) return null;
  const moves = c.outcome === "ongoing" ? ["strike", "guard", "grapple", "flee", "yield", "speak"] : ["spare", "kill", "bind", "take_purse"];
  return { opponent: c.opponent, round: c.round, player_vigour: level(c.player_vigour), opponent_vigour: level(c.opponent_vigour), moves };
});

