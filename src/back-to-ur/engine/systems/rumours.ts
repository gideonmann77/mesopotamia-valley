// System: rumours (docs/engine/README.md §3.13, §5.2 slot 8, §15.2; world events.md "Rumours",
// heavens.md ghost and monster reports). Ordinary rumours and reports enter the air on their `from`
// date; foreshadowing rumours enter by calendar chance on rumour/<d> (never by the end day); eve signs
// fire on end_day − 1 and with 3000 bp on eve/<d> from day 68. The player hears a rumour by being at a
// place of one of its `heard_at` kinds (one a watch) or from a person's news (talk, newsHooks), who
// also tells of NPC misfortunes (N1). Truth rule: a rumour's hidden `true` only decides how the person
// it names reacts when it is told to him (a false one is denied); it is never sent or scored.

import { dateOfDay, dayOfDate } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { emit, rngFor } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { registerDawnHook, registerWatchHook } from "../registry.ts";
import type { Rumour } from "../types/content.ts";
import { placeHere, record, today } from "./common.ts";
import { newsHooks } from "./talk_hooks.ts";
import { rumourRef, voicesPious } from "./talk_more.ts";

export const EVE_FROM_DAY = 68;
export const EVE_BP = 3000;
/** Stock eve signs (content has no `eve` events; filed): ambiguous by design. */
export const EVE_TEXTS = [
  "Carts stand loaded in the lanes before dawn, and nobody says where they are going.",
  "The dogs of the quarter bark all night at the north road.",
  "A neighbour's door is shut and sealed with mud, though no one has died there.",
];

/** §15.2: foreshadowing chance by calendar, in bp. */
export function foreshadowBp(day: number): number {
  const { year, month } = dateOfDay(day);
  if (year >= 12) return 5000;
  if (year === 11 && (month === 9 || month === 10)) return 1500;
  if (year === 11 && month >= 11) return 3000;
  return 0;
}

function fromDay(ctx: Ctx, r: Rumour): number {
  const yn = ctx.idx.yearNames.get(r.from.yearname);
  if (!yn) return Infinity;
  const year = yn.si_equivalent.year + (r.from.month < yn.si_equivalent.month_from ? 1 : 0);
  return dayOfDate({ year, month: r.from.month, day: 1 });
}

const sorted = (ctx: Ctx) => [...ctx.idx.set.rumours].sort((a, b) => a.id.localeCompare(b.id));
const heard = (ctx: Ctx, id: string) => ctx.state.rumours_heard.some((h) => h.id === id);

function hear(ctx: Ctx, r: Rumour, text: string, data: Record<string, string>): void {
  const s = ctx.state;
  s.rumours_heard.push({ id: r.id, text, where: s.player.place ?? s.player.district, day: today(s) });
  emit(ctx, "rumour", text, data);
  record(ctx, "rumours_heard");
  fireTrigger(ctx, "first_rumour_heard");
}

/** §24.5.2 favour `warning`: he tells the first rumour in the air the player has not heard; false when none. */
export function tellRumour(ctx: Ctx, person: string): boolean {
  const r = unheard(ctx, true)[0];
  if (!r) return false;
  hear(ctx, r, `${ctx.idx.people.get(person)?.name ?? person} says: "${r.text}"`, { person });
  return true;
}

/** The unheard rumours in the air, oldest first (by arrival). */
const unheard = (ctx: Ctx, opening = false) => {
  let air = [...(ctx.state.rumours_air ?? [])];
  // §17.4: in talk, ordinary rumours are in the air from their date, the opening day included (the
  // dawn hook does not run at the opening dawn); overheard ones wait for the next dawn
  // the newest first: the day's own news before old reports
  if (opening && today(ctx.state) === 0) {
    const fresh = sorted(ctx).filter((r) => !r.foreshadow && !air.includes(r.id) && fromDay(ctx, r) <= 0);
    const news = (r: Rumour) => fromDay(ctx, r) === 0 && r.id.startsWith("rumour.");
    air = [...fresh.filter(news).map((r) => r.id), ...air, ...fresh.filter((r) => !news(r)).map((r) => r.id)];
  }
  return air.filter((id) => !heard(ctx, id)).map((id) => ctx.idx.set.rumours.find((r) => r.id === id)!).filter(Boolean);
};

registerDawnHook("rumours", {
  name: "rumours.dawn",
  run(ctx) {
    const s = ctx.state;
    if (s.phase !== "play" || s.t === 0) return;
    const d = today(s);
    const air = (s.rumours_air ??= []);
    for (const r of sorted(ctx)) if (!r.foreshadow && !air.includes(r.id) && fromDay(ctx, r) <= d) air.push(r.id);
    // foreshadowing: one draw for the chance, one for the pick, every day (§4)
    const g = rngFor(ctx, `rumour/${d}`);
    const roll = g.below(10000);
    const pick = g.below(1 << 30);
    const pool = sorted(ctx).filter((r) => r.foreshadow && !air.includes(r.id) && fromDay(ctx, r) <= d);
    if (roll < foreshadowBp(d) && pool.length) {
      const total = pool.reduce((a, r) => a + Math.max(1, r.weight), 0);
      let k = pick % total;
      for (const r of pool) {
        k -= Math.max(1, r.weight);
        if (k < 0) {
          air.push(r.id);
          break;
        }
      }
    }
    // eve signs (§15.2)
    if (d >= EVE_FROM_DAY) {
      const e = rngFor(ctx, `eve/${d}`);
      const chance = e.below(10000) < EVE_BP;
      const which = e.below(EVE_TEXTS.length);
      if (d === s.hidden.end_day - 1 || chance) {
        const content = ctx.idx.set.events.filter((x) => x.kind === "eve").sort((a, b) => a.id.localeCompare(b.id));
        const text = content.length ? content[which % content.length].text : EVE_TEXTS[which];
        s.counters.eve_signs = (s.counters.eve_signs ?? 0) + 1;
        emit(ctx, "ambient", text, {});
      }
    }
  },
});

/** Overhearing: at a place of a heard_at kind, one unheard rumour a watch. */
registerWatchHook({
  name: "rumours.overhear",
  run(ctx) {
    const s = ctx.state;
    if (s.phase !== "play" || s.player.activity === "sleep" || s.combat || s.player.detained) return;
    const p = placeHere(ctx);
    if (!p) return;
    const r = unheard(ctx).find((x) => x.heard_at.includes(p.kind));
    if (r) hear(ctx, r, `People here are saying: "${r.text}"`, {});
  },
});

newsHooks.push((ctx, person) => {
  const s = ctx.state;
  const name = ctx.idx.people.get(person)?.name ?? person;
  let said = false;
  const news = (s.fortune.npc_news ?? []).find((n) => !n.told && n.person !== person);
  if (news) {
    news.told = true;
    const who = ctx.idx.people.get(news.person)?.name ?? news.person;
    const text = `${name} says: "At ${who}'s house: ${news.text}"`;
    s.rumours_heard.push({ id: `news_${news.person}_${news.day}`, text, where: s.player.place ?? s.player.district, day: today(s) });
    emit(ctx, "rumour", text, { person });
    fireTrigger(ctx, "first_rumour_heard");
    said = true;
  }
  const r = unheard(ctx, true)[0];
  if (r) {
    hear(ctx, r, `${name} says: "${r.text}"`, { person });
    if (r.about === person && r.true === false) emit(ctx, "said", `${name}: "That is not so, whatever they say."`, { person });
    else if (r.readings) {
      // #40, §17.4: he says what he makes of it, pious or practical by who he is
      const pious = voicesPious(ctx, person);
      const text = pious ? r.readings.pious : r.readings.practical;
      if (text) {
        const npc = s.people[person] as unknown as { readings_told?: string[] };
        (npc.readings_told ??= []).push(r.id);
        emit(ctx, "said", `${name}: "${text}"`, { person, reading: pious ? "pious" : "practical", ...rumourRef(r.id) });
      }
    }
    said = true;
  }
  return said;
});
