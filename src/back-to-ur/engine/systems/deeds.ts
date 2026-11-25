// Standing and deeds: the primitives (docs/engine/README.md §12.1–12.3). Helpers only (no actions).
//
// changeStanding applies a delta to one faction score (clamped −100..100) and announces a band
// change. recordDeed creates a deed for an act that can change standing, with the people present as
// witnesses (and knowers); a deed's deltas apply to a faction once, when two of its members or one
// leader know it. learnDeed adds a knower (the knowledge-spread system of a later stage calls it at
// dawn, §12.3) and re-checks the factions.

import type { Ctx } from "../context.ts";
import { emit, nextId } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { standingBand } from "../money.ts";
import type { Faction } from "../types/content.ts";
import type { Deed } from "../types/state.ts";
import { presentPeople } from "./common.ts";

export { presentPeople } from "./common.ts";

export const FACTIONS: readonly Faction[] = ["ward", "merchants", "temple", "garrison"];

/** §12.2 deltas of the deeds these systems create (ward, merchants, temple, garrison). */
export const DEED_DELTAS = {
  repay_on_time: { ward: 2, merchants: 3 },
  default: { ward: -3, merchants: -8 },
  collect_sound: { merchants: 3 },
  forgive_poor: { ward: 5, merchants: -1, temple: 2 },
  distrainee_died: { ward: -15, merchants: -5, temple: -5 },
  false_weights: { ward: -5, merchants: -15, temple: -3 },
  rite: { temple: 1 },
  festival: { ward: 1, temple: 2 },
  rebel_business: { garrison: -2 },
  house_collapsed: { ward: -3 },
  bribe: {},
} as const satisfies Record<string, Partial<Record<Faction, number>>>;

/** Apply a standing delta now (clamped); emits standing_band when the band changes. */
export function changeStanding(ctx: Ctx, faction: Faction, delta: number): void {
  const st = ctx.state.player.standing;
  const before = standingBand(st[faction]);
  st[faction] = Math.max(-100, Math.min(100, st[faction] + delta));
  const after = standingBand(st[faction]);
  if (after !== before) {
    emit(ctx, "standing_band", `Among the ${faction} you are now ${after}.`, { faction, band: after });
    fireTrigger(ctx, "first_standing_band");
  }
}

function applyKnowledge(ctx: Ctx, deed: Deed): void {
  for (const f of FACTIONS) {
    if (deed.deltas[f] === undefined || deed.public_in.includes(f)) continue;
    const members = deed.known_by.flatMap((id) => {
      const p = ctx.idx.people.get(id);
      return p && p.faction === f ? [p] : [];
    });
    if (members.length >= 2 || members.some((p) => p.leader)) {
      deed.public_in.push(f);
      if (deed.deltas[f]) changeStanding(ctx, f, deed.deltas[f]!);
    }
  }
}

export interface DeedSpec {
  kind: string;
  deltas: Partial<Record<Faction, number>>;
  victim?: string | null;
  /** default: the people present (§12.3) */
  witnesses?: string[];
  /** the victim is aware and knows from the start */
  victimAware?: boolean;
}

/** Create a deed (§12.3) and apply its deltas to every faction that already knows it. */
export function recordDeed(ctx: Ctx, spec: DeedSpec): Deed {
  const s = ctx.state;
  const witnesses = [...new Set(spec.witnesses ?? presentPeople(ctx))].sort();
  const known = new Set(witnesses);
  if (spec.victim && spec.victimAware && ctx.idx.people.has(spec.victim)) known.add(spec.victim);
  const deed: Deed = {
    id: nextId(s, "deed"), kind: spec.kind, actor: "player", victim: spec.victim ?? null, place: s.player.place,
    district: s.player.district, t: s.t, witnesses, known_by: [...known].sort(), public_in: [], deltas: { ...spec.deltas },
  };
  s.deeds[deed.id] = deed;
  applyKnowledge(ctx, deed);
  return deed;
}

/** A person learns of a deed (spread, rumour, testimony); factions that now know it apply its deltas. */
export function learnDeed(ctx: Ctx, deedId: string, person: string): void {
  const deed = ctx.state.deeds[deedId];
  if (!deed || deed.known_by.includes(person)) return;
  deed.known_by.push(person);
  deed.known_by.sort();
  applyKnowledge(ctx, deed);
}
