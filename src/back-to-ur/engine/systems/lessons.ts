// System: lesson acknowledgement (docs/engine/README.md §16, §17.4 ack_lesson). Stage 1.
// Triggers are fired by the systems where the events happen, through engine/lessons.ts.

import { ActionRejected } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { registerAction, registerDawnHook } from "../registry.ts";
import { currentDay } from "./calendar.ts";

registerAction("lessons", {
  type: "ack_lesson",
  handler(ctx, { lesson }) {
    const p = ctx.state.lessons.pending;
    const i = p.findIndex((x) => x.id === lesson);
    if (i < 0) throw new ActionRejected("unknown_target", `${lesson} is not pending`);
    p.splice(i, 1);
  },
  available: (ctx) => ctx.state.lessons.pending.length > 0,
});

// The arrival trigger fires at the opening dawn, first of all triggers (the opening scene, §16):
// it runs in the rollover slot, before weather and every other dawn hook can fire one.
registerDawnHook("rollover", {
  name: "lessons.arrival",
  run(ctx) {
    if (currentDay(ctx.state) === 0) fireTrigger(ctx, "arrival");
  },
});
