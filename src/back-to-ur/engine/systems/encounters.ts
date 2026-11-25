// System: the §20 coverage encounters (docs/engine/README.md §20). "To guarantee coverage, the scenario
// places one scripted encounter per uncovered system if it has not occurred by day 60 (a robbery on the
// way to the fields, a summons over a debt, a job offer)." At dawn of day 60:
//   combat (no fight so far)       → a robbery armed for the player's next journey between districts
//   courts and oaths (no oath yet) → a summons: a merchant claims a debt of one shekel, with no tablet
//   commissions (none accepted)    → a debt-collection job offered by its giver
//   standing bands (none changed)  → word of the player's deeds reaches each faction: a deed no member of
//                                    a faction it touches knows is learnt by that faction's first member
// "On the way to the fields" is read as "on the road": the robbery falls on the next crossing whatever
// its destination (filed as an issue). No draws are taken, so the streams are untouched (§4).

import type { Ctx } from "../context.ts";
import { emit } from "../context.ts";
import { registerAfterAction, registerDawnHook } from "../registry.ts";
import { startFight, ROBBER } from "./combat.ts";
import { today } from "./common.ts";
import { FACTIONS, learnDeed } from "./deeds.ts";
import { offerJob } from "./jobs.ts";
import { openCase } from "./law.ts";
import type { Venue } from "../types/content.ts";

export const ENCOUNTER_DAY = 60;
const SHEKEL = 180;
/** the summons leaves two clear days before its session */
const SUMMONS_LEAD = 3;
export const ROBBERY_TEXT = "On the road two men step out from behind a wall and come at you for your purse.";

registerDawnHook("jobs", {
  name: "encounters.place",
  run(ctx) {
    const s = ctx.state;
    if (s.phase !== "play" || today(s) !== ENCOUNTER_DAY) return;
    if (!s.record.fought) s.encounters = { robbery: true };
    if (!Object.values(s.cases).some((c) => c.oath_to !== null)) summons(ctx);
    if (!s.record.band_changed) wordSpreads(ctx);
    if (!Object.values(s.jobs).some((j) => j.status !== "offered")) {
      const offered = new Set(Object.values(s.jobs).map((j) => j.job));
      const job = [...ctx.idx.set.jobs].sort((a, b) => a.id.localeCompare(b.id))
        .find((j) => j.mode === "debt" && !offered.has(j.id) && s.people[j.giver]?.alive !== false);
      if (job) offerJob(ctx, job);
    }
  },
});

function wordSpreads(ctx: Ctx): void {
  const s = ctx.state;
  const people = [...ctx.idx.set.people].sort((a, b) => a.id.localeCompare(b.id));
  for (const f of FACTIONS) {
    const member = people.find((p) => p.faction === f && s.people[p.id]?.alive !== false);
    if (!member) continue;
    for (const d of Object.values(s.deeds).sort((a, b) => a.id.localeCompare(b.id))) {
      if (d.actor !== "player" || !(f in d.deltas)) continue;
      if (d.known_by.some((p) => ctx.idx.people.get(p)?.faction === f)) continue;
      learnDeed(ctx, d.id, member.id);
    }
  }
}

function summons(ctx: Ctx): void {
  const s = ctx.state;
  const household = new Set(ctx.idx.set.scenario.household);
  const claimant = [...ctx.idx.set.people].sort((a, b) => a.id.localeCompare(b.id))
    .find((p) => p.role === "merchant" && s.people[p.id]?.alive !== false && !household.has(p.id));
  if (!claimant) return;
  // before the elders; §11.2 moves the session past any day the court's place is closed
  const venue: Venue = "elders";
  openCase(ctx, {
    claimant: claimant.id, defendant: "player", kind: "debt", grains: SHEKEL, tablet: null, statement_true: false, venue,
    session_from: today(s) + SUMMONS_LEAD,
    text: `${claimant.name} says you owe him a shekel of silver from the spring and brings the claim, though he shows no tablet.`,
  });
}

registerAfterAction({
  name: "encounters.road",
  run(ctx, type) {
    const s = ctx.state;
    if (s.combat) s.record.fought = 1;
    if (ctx.events.some((e) => e.type === "standing_band")) s.record.band_changed = 1;
    if (type !== "travel" || !s.encounters?.robbery || s.phase !== "play" || s.combat || s.player.detained) return;
    s.encounters.robbery = false;
    emit(ctx, "misfortune", ROBBERY_TEXT, {});
    startFight(ctx, ROBBER, "opponent");
    s.record.fought = 1;
  },
});
