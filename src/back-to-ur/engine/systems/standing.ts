// System: standing and knowledge (docs/engine/README.md §12.1–12.3).
//
// The deltas of every deed the stage-2b-part-2 systems create (§12.2); the dawn spread of knowledge
// from knower to contact (slot `spread`, key `spread/<d>/<deed>`); identification of the player for
// unwitnessed acts; what the player hears of his own deeds in talk; and the garrison's gate (§12.1:
// suspect +6 moments when crossing the walls, shunned 1000 bp a visit of a false charge). The other
// band effects live where the option is offered (credit witnesses and temple loans, the elders'
// certificates, courts, seizures) and read `band()` from here.

import { splitTime } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { emit, rngFor } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { standingBand } from "../money.ts";
import { chance } from "../odds.ts";
import { registerAfterAction, registerDawnHook } from "../registry.ts";
import { whereIs } from "../schedule.ts";
import { advance } from "../time.ts";
import type { Faction } from "../types/content.ts";
import type { Deed } from "../types/state.ts";
import { today } from "./common.ts";
import { learnDeed } from "./deeds.ts";
import { chargeIfOfficial, openCase } from "./law.ts";

/** §12.2 rows added by commissions, law and combat (ward, merchants, temple, garrison). */
export const STANDING_DEEDS = {
  lawful_seizure_person: { ward: -3, merchants: 1 },
  wrongful_seizure: { ward: -10, merchants: -5, temple: -3, garrison: -5 },
  win_case: { merchants: 2 },
  lose_case: { ward: -2, merchants: -3 },
  settle: { ward: 2, merchants: 1, temple: 1 },
  false_oath: { ward: -15, merchants: -15, temple: -20, garrison: -5 },
  forgery_exposed: { ward: -20, merchants: -25, temple: -10, garrison: -5 },
  wound: { ward: -10, merchants: -5, temple: -3, garrison: -8 },
  kill: { ward: -30, merchants: -20, temple: -10, garrison: -20 },
  robber_beaten: { ward: 5, garrison: 3 },
  denounce: { ward: 3, merchants: 5, temple: 2 },
  witness_for: { ward: 3 },
} as const satisfies Record<string, Partial<Record<Faction, number>>>;

export type Band = ReturnType<typeof standingBand>;

/** The player's band with a faction (§12.1). */
export const band = (ctx: Ctx, f: Faction): Band => standingBand(ctx.state.player.standing[f]);
export const atLeast = (ctx: Ctx, f: Faction, b: "known" | "trusted") => ctx.state.player.standing[f] >= (b === "known" ? 20 : 50);
export const atMost = (ctx: Ctx, f: Faction, b: "suspect" | "shunned") => ctx.state.player.standing[f] <= (b === "suspect" ? -20 : -50);

const SPREAD_DAYS = 30;
const SPREAD_BP = 3000;

const homeDistrict = (ctx: Ctx, id: string) => {
  const p = ctx.idx.people.get(id);
  return p ? ctx.idx.places.get(p.home)?.district ?? null : null;
};

/** §12.3: the first person by id, alive and in the city, sharing the knower's home district or faction, who does not know yet. */
export function firstContact(ctx: Ctx, deed: Deed, knower: string): string | null {
  const k = ctx.idx.people.get(knower);
  if (!k) return null;
  const kd = homeDistrict(ctx, knower);
  const ids = ctx.idx.set.people.map((p) => p.id).sort();
  for (const id of ids) {
    if (id === knower || deed.known_by.includes(id)) continue;
    const st = ctx.state.people[id];
    if (!st?.alive || st.fled) continue;
    const p = ctx.idx.people.get(id)!;
    if (homeDistrict(ctx, id) === kd || (k.faction !== "none" && p.faction === k.faction)) return id;
  }
  return null;
}

registerDawnHook("spread", {
  name: "standing.spread",
  run(ctx) {
    const d = today(ctx.state);
    for (const deed of Object.values(ctx.state.deeds).sort((a, b) => a.t - b.t || a.id.localeCompare(b.id))) {
      if (d - Math.floor(deed.t / 36) >= SPREAD_DAYS || deed.known_by.length === 0) continue;
      const rng = rngFor(ctx, `spread/${d}/${deed.id}`);
      for (const knower of [...deed.known_by]) {
        const told = rng.chance(SPREAD_BP); // drawn for every knower, whether or not a contact exists (§4)
        if (!told) continue;
        const c = firstContact(ctx, deed, knower);
        if (c) {
          learnDeed(ctx, deed.id, c);
          chargeIfOfficial(ctx, deed.id, c);
        }
      }
    }
  },
});

// ---------- unwitnessed acts ----------

/** §12.3: 2000 bp + 1000 per person who saw the player in his district this watch, cap 8000 (before the heavens). */
export function identifyBase(ctx: Ctx): number {
  const { day, watch } = splitTime(ctx.state.t);
  let seen = 0;
  for (const p of ctx.idx.set.people) {
    const w = whereIs(ctx.idx, ctx.state, p.id, day, watch);
    if (w.district === ctx.state.player.district && !w.inside_closed) seen++;
  }
  return Math.min(8000, 2000 + 1000 * seen);
}

/**
 * The victim of an unwitnessed act discovers it and tries to identify the player (§12.3), on the
 * odds key `deeds.identify_player` (the heavens multiply it ×1.5 under Šamaš, cap 9000). Stream:
 * `spread/<day>/<deed>/identify` (no key is listed in §4; filed). Identified: the victim becomes a knower.
 */
export function identifyPlayer(ctx: Ctx, deed: Deed, victim: string): boolean {
  const rng = rngFor(ctx, `spread/${today(ctx.state)}/${deed.id}/identify`);
  const ok = chance(ctx, rng, "deeds.identify_player", identifyBase(ctx));
  if (ok) learnDeed(ctx, deed.id, victim);
  return ok;
}

// ---------- hearing of one's own deeds ----------

const DEED_TALK: Record<string, string> = {
  wrongful_seizure: "seized what was not yours to take",
  lawful_seizure_person: "took a debtor's dependant into your house",
  false_oath: "swore falsely before the god",
  forgery_exposed: "brought a forged tablet before the judges",
  wound: "drew blood in a quarrel",
  kill: "killed a man",
  robber_beaten: "fought off a robber on the road",
  denounce: "showed the judges that a claim was a lie",
  false_weights: "weigh with false stones",
  default: "did not pay what you owed",
  collect_sound: "collected a debt by the law",
  repay_on_time: "repay what you owe on the day",
  forgive_poor: "forgave a poor man his debt",
  win_case: "won your case",
  lose_case: "lost your case",
  settle: "settled your quarrel at the gate",
  theft: "robbed a fallen man",
  bribe: "pay men for their words",
};

/** A deed of the player's this person knows and has not yet mentioned to him (§12.3), or null. */
export function mentionNext(ctx: Ctx, person: string): Deed | null {
  const st = ctx.state.people[person];
  if (!st) return null;
  for (const d of Object.values(ctx.state.deeds).sort((a, b) => a.t - b.t || a.id.localeCompare(b.id))) {
    if (d.actor !== "player" || !d.known_by.includes(person) || st.mentioned_deeds.includes(d.id)) continue;
    return d;
  }
  return null;
}

/** The person tells the player what is said of him (talk, topic news). Returns whether anything was said. */
export function hearOwnDeed(ctx: Ctx, person: string): boolean {
  const d = mentionNext(ctx, person);
  if (!d) return false;
  ctx.state.people[person].mentioned_deeds.push(d.id);
  const name = ctx.idx.people.get(person)?.name ?? person;
  const text = `${name} says: "They say in the street that you ${DEED_TALK[d.kind] ?? "have done something people talk of"}."`;
  ctx.state.rumours_heard.push({ id: `about_${d.id}`, text, where: ctx.state.player.place ?? ctx.state.player.district, day: today(ctx.state) });
  emit(ctx, "rumour", text, { person, about: "player" });
  fireTrigger(ctx, "first_rumour_about_player");
  fireTrigger(ctx, "first_rumour_heard");
  return true;
}

// ---------- the gate (§12.1 garrison) ----------

/** Extra moments at the gate when crossing the walls (outer ↔ inner): garrison suspect or worse, +6. */
export function gateDelay(ctx: Ctx, from: string, to: string): number {
  const a = ctx.idx.districts.get(from)?.outer, b = ctx.idx.districts.get(to)?.outer;
  if (a === undefined || b === undefined || a === b) return 0;
  return atMost(ctx, "garrison", "suspect") ? 6 : 0;
}

const FALSE_CHARGE_BP = 1000;
const FALSE_CHARGE_GRAINS = 360;

registerAfterAction({
  name: "standing.gate",
  run(ctx, type, _params, before) {
    if (type !== "travel" || before.player.district === ctx.state.player.district) return;
    const delay = gateDelay(ctx, before.player.district, ctx.state.player.district);
    if (delay === 0) return;
    advance(ctx, delay);
    emit(ctx, "time_passed", "Soldiers at the gate stop you and question you.", { moments: delay });
    if (!atMost(ctx, "garrison", "shunned")) return;
    // goods searched; 1000 bp a visit of a false charge (stream per action: no key is listed in §4; filed)
    const rng = rngFor(ctx, `court/gate_${before.seq}`);
    if (!chance(ctx, rng, "standing.false_charge", FALSE_CHARGE_BP)) return;
    const soldier = ctx.idx.set.people.filter((p) => p.role === "soldier" && ctx.state.people[p.id]?.alive).map((p) => p.id).sort()[0];
    if (!soldier) return;
    openCase(ctx, { claimant: soldier, defendant: "player", kind: "false_charge", grains: FALSE_CHARGE_GRAINS, statement_true: false, text: "A soldier at the gate charges you with smuggling." });
  },
});
