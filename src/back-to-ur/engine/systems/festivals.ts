// System: festivals (docs/engine/README.md §3.5, §5.2, §5.4, §12.2). A festival day is announced at
// dawn (event `festival`); attending means being at one of the rite's places on its day in a day
// watch (dawn to afternoon), counted once per festival day (whatever the number of rites) as a deed (ward +1, temple +2) with
// the `first_festival` lesson. Closures of places on festival days are in schedule.ts (placeEnterable).

import { DAY_WATCHES, splitTime } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { emit } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { registerDawnHook, registerWatchHook } from "../registry.ts";
import { festivalsOn, record, today } from "./common.ts";
import { DEED_DELTAS, recordDeed } from "./deeds.ts";

/** Count attendance if the player is at a place of today's festival in a day watch (once per festival day). */
export function checkFestivalAttendance(ctx: Ctx): void {
  const s = ctx.state;
  const place = s.player.place;
  if (!place || !DAY_WATCHES.includes(splitTime(s.t).watch)) return;
  const day = today(s);
  for (const rite of festivalsOn(ctx, day)) {
    if (rite.places !== "all" && !rite.places.includes(place)) continue;
    if (Object.values(s.deeds).some((d) => d.kind === "festival" && Math.floor(d.t / 36) === day)) return;
    recordDeed(ctx, { kind: "festival", deltas: { ...DEED_DELTAS.festival } });
    record(ctx, "festivals_attended");
    fireTrigger(ctx, "first_festival");
  }
}

registerDawnHook("rollover", {
  name: "festivals.announce",
  run(ctx) {
    for (const rite of festivalsOn(ctx, today(ctx.state))) emit(ctx, "festival", `Today is ${rite.name}.`, { rite: rite.id });
  },
});

registerWatchHook({ name: "festivals.attendance", run: checkFestivalAttendance });
