// System: fortune (docs/engine/README.md §14.2, §3.12, §3.5): the fortune table that runs in every game
// (rows F1–F9 for the player and N1 for each living NPC), ambient colour events, scheduled events and
// the documented events of the months. Texts come from events.json and are the same in every heaven.
//
// Draw discipline (§4): at each dawn of play, every row draws once on fortune/<d>/<row> whether or not
// its condition holds; a row that fires draws its details (text, kind, which tablet) on the same stream
// after that. N1 draws once per living NPC, in id order, on npc_fortune/<d>/<person>. Thresholds go
// through odds() (keys fortune.<row>, fortune.N1:<person>), which the heavens may change (§14.3); the
// number and order of draws never depend on the heaven.

import { MOMENTS_PER_WATCH, dateOfDay, monthIdOfDay, splitTime } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { emit, rngFor, rngResume } from "../context.ts";
import { odds } from "../odds.ts";
import { registerDawnHook, registerWatchHook } from "../registry.ts";
import { monthNow, needLow, noteEventSeen, placeHere, record, today } from "./common.ts";
import { startFight, ROBBER } from "./combat.ts";
import { takeFromLot } from "./inventory.ts";
import { moveSilver, personAcct } from "./ledger.ts";
import { beginCondition, hasWarmth, sleepHooks } from "./needs.ts";
import { applyPriceShock, contentDay } from "./trade.ts";
import type { Rng } from "../rng.ts";

export interface RowDef {
  row: string;
  base: number;
}

/** §14.2 rows and base rates (bp a day). */
export const ROWS: readonly RowDef[] = [
  { row: "F1", base: 150 }, { row: "F2", base: 60 }, { row: "F3", base: 80 }, { row: "F4", base: 80 }, { row: "F5", base: 100 },
  { row: "F6", base: 40 }, { row: "F7", base: 30 }, { row: "F8", base: 20 }, { row: "F9", base: 30 }, { row: "N1", base: 50 },
];
const BASE = Object.fromEntries(ROWS.map((r) => [r.row, r.base])) as Record<string, number>;
export const PLAYER_ROWS = ROWS.filter((r) => r.row !== "N1").map((r) => r.row);
export const THRESHOLD_CAP = 9500;
export const AMBIENT_BP = 2500;
export const F8_RETURN_BP = 1000;

/** Mundane factors (§14.2), permille, applied in every game. */
export function mundaneFactors(ctx: Ctx, row: string): number[] {
  const s = ctx.state;
  switch (row) {
    case "F1":
      return [...(monthNow(ctx)?.weather.cold && !hasWarmth(ctx) ? [2000] : []), ...(needLow(s) ? [1500] : [])];
    case "F2":
      return placeHere(ctx)?.kind === "market" ? [1500] : [];
    case "F6":
      return s.weather.day === today(s) && s.weather.rain ? [1500] : [];
    default:
      return [];
  }
}

/** The threshold of a row (§14.2): min(9500, base × mundane / 1000 × heaven / 1000). `row` may be N1:<person>. */
export function rowThreshold(ctx: Ctx, row: string): number {
  let t = BASE[row.startsWith("N1:") ? "N1" : row];
  for (const f of mundaneFactors(ctx, row)) t = Math.floor((t * f) / 1000);
  return Math.min(THRESHOLD_CAP, odds(ctx, `fortune.${row}`, t));
}

/** Whether a row's condition holds now (§14.2). */
export function rowCondition(ctx: Ctx, row: string): boolean {
  const s = ctx.state;
  const p = s.player;
  switch (row) {
    case "F1":
      return p.conditions.length === 0;
    case "F2":
      return p.silver_grains >= 360;
    case "F4":
      return !p.house.collapsed;
    case "F5":
      return p.activity === "sleep" && p.place === p.home && !p.house.collapsed;
    case "F7":
      return !!p.donkey?.owned;
    case "F8":
      return storedTablets(ctx).length > 0;
    default:
      return true;
  }
}

const storedTablets = (ctx: Ctx) =>
  Object.values(ctx.state.tablets)
    .filter((t) => t.holder === "player" && t.location === "stored" && t.kept_at === "house")
    .sort((a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4)));

/** Content texts of a row (events.json kind fortune), in id order. */
export function rowTexts(ctx: Ctx, row: string): string[] {
  return ctx.idx.set.events.filter((e) => e.kind === "fortune" && e.row === row).sort((a, b) => a.id.localeCompare(b.id)).map((e) => e.text);
}
const pick = (texts: string[], r: Rng) => (texts.length ? texts[r.below(texts.length)] : "");

function noteFired(ctx: Ctx, row: string): void {
  const f = ctx.state.fortune;
  (f.fired ??= []).push({ row, day: today(ctx.state) });
  record(ctx, `fortune_${row}`);
}

// ---------- the player's rows ----------

function fire(ctx: Ctx, row: string, r: Rng): void {
  const s = ctx.state;
  const p = s.player;
  const text = pick(rowTexts(ctx, row), r);
  noteFired(ctx, row);
  noteEventSeen(ctx, text);
  switch (row) {
    case "F1": {
      const kind = r.below(2) === 0 ? "fever" : "flux";
      emit(ctx, "misfortune", text, {});
      beginCondition(ctx, kind);
      return;
    }
    case "F2": {
      const lost = Math.min(p.silver_grains, Math.max(18, Math.floor(p.silver_grains / 10)));
      moveSilver(ctx, "player", "world:fortune", lost);
      emit(ctx, "misfortune", text, {}); // data keys are the same for every row (§14.5 structure)
      return;
    }
    case "F3": {
      const held = p.silver_grains + p.house_silver_grains;
      const found = Math.min(360, Math.max(18, Math.floor((held * 5) / 100)));
      moveSilver(ctx, "world:fortune", "player", found);
      emit(ctx, "windfall", text, {});
      return;
    }
    case "F4": {
      const stored = s.inventory.filter((l) => l.where === "house" && !l.pledged_to && l.qty > 0);
      const spoil = r.below(2) === 0 && stored.length > 0;
      if (spoil) {
        for (const l of [...stored]) takeFromLot(ctx, l, Math.max(1, Math.floor(l.qty / 10)), "world:spoilage");
      } else p.house.roof = Math.max(0, p.house.roof - 15);
      emit(ctx, "misfortune", text, {});
      return;
    }
    case "F5":
      s.fortune.disturbed_day = today(s);
      emit(ctx, "misfortune", text, {});
      return;
    case "F6":
      emit(ctx, "misfortune", text, {});
      beginCondition(ctx, "bruised");
      return;
    case "F7":
      p.donkey!.lame_days = 4; // the body slot (after fortune) counts one off this dawn: lame today and two more days
      emit(ctx, "donkey", text, { state: "lame", days: 3 }); // the same keys as needs.ts donkey events
      return;
    case "F8": {
      const list = storedTablets(ctx);
      const t = list[r.below(list.length)];
      t.location = "lost";
      (s.fortune.lost_tablets ??= []).push(t.id);
      emit(ctx, "tablet_lost", text, { tablet: t.id });
      return;
    }
    case "F9":
      s.fortune.robbers_day = today(s);
      return;
  }
}

/** Lost tablets turn up again with 1000 bp a day each (§14.2 F8), in id order. */
function tabletsReturn(ctx: Ctx, day: number): void {
  const lost = ctx.state.fortune.lost_tablets ?? [];
  if (!lost.length) return;
  const r = rngFor(ctx, `fortune/${day}/F8/return`);
  for (const id of [...lost].sort()) {
    const ok = r.below(10000) < F8_RETURN_BP;
    const t = ctx.state.tablets[id];
    if (!ok || !t || t.location !== "lost") continue;
    t.location = "stored";
    t.kept_at = "house";
    ctx.state.fortune.lost_tablets = (ctx.state.fortune.lost_tablets ?? []).filter((x) => x !== id);
    emit(ctx, "tablet_found", "A tablet you had lost turns up again in the house.", { tablet: id });
  }
}

// ---------- N1 ----------

function npcRows(ctx: Ctx, day: number): void {
  const s = ctx.state;
  const texts = rowTexts(ctx, "N1");
  for (const id of Object.keys(s.people).sort()) {
    const n = s.people[id];
    // §3.20 a townsperson's fortune is his storyline, not N1
    if (!n.alive || n.fled || ctx.idx.townspeople.has(id)) continue;
    const r = rngFor(ctx, `npc_fortune/${day}/${id}`);
    if (r.below(10000) >= rowThreshold(ctx, `N1:${id}`)) continue;
    const ill = r.below(2) === 0;
    const text = pick(texts, r);
    if (ill) n.ill = { kind: "fever", days_left: Math.max(n.ill?.days_left ?? 0, 3) };
    else {
      const loss = Math.floor(n.savings_grains / 10);
      if (loss > 0) moveSilver(ctx, personAcct(id), "world:fortune", loss);
    }
    (s.fortune.npc_news ??= []).push({ person: id, day, text, told: false });
    if (s.fortune.npc_news.length > 40) s.fortune.npc_news = s.fortune.npc_news.slice(-40);
  }
}

// ---------- ambient, scheduled and documented events ----------

function ambient(ctx: Ctx, day: number): void {
  const s = ctx.state;
  const r = rngResume(ctx, `ambient/${day}`);
  const fires = r.below(10000) < AMBIENT_BP;
  const month = dateOfDay(day).month;
  const here = s.player.place, district = s.player.district;
  const rows = ctx.idx.set.events
    .filter((e) => e.kind === "ambient" && (e.months ?? []).includes(month) && (!e.where || e.where === here || e.where === district))
    .sort((a, b) => a.id.localeCompare(b.id));
  if (!fires || rows.length === 0) return;
  const e = rows[r.below(rows.length)];
  emit(ctx, "ambient", e.text, {});
  noteEventSeen(ctx, e.id);
  const eff = e.effect;
  if (typeof eff === "object" && "price_shock" in eff) applyPriceShock(ctx, eff.price_shock.good, eff.price_shock.permille, eff.price_shock.days);
  if (typeof eff === "object" && "close_places" in eff) (s.market.closures ??= []).push({ day, watch: "morning", kinds: [...eff.close_places] });
  record(ctx, "ambient_events");
}


function scheduled(ctx: Ctx, day: number): void {
  for (const e of [...ctx.idx.set.events].sort((a, b) => a.id.localeCompare(b.id))) {
    if (e.kind !== "scheduled" || !e.date || contentDay(ctx, e.date) !== day) continue;
    emit(ctx, "scheduled", e.text, {});
  }
  const month = ctx.idx.months.get(monthIdOfDay(day));
  const d = dateOfDay(day).day;
  for (const doc of month?.documented ?? []) {
    if (doc.day !== d || doc.spoiler) continue;
    emit(ctx, "scheduled", doc.text, {});
  }
  ctx.state.market.closures = (ctx.state.market.closures ?? []).filter((c) => c.day >= day);
}


// ---------- hooks ----------

registerDawnHook("rollover", {
  name: "fortune.scheduled",
  run(ctx) {
    if (ctx.state.phase !== "play") return;
    scheduled(ctx, today(ctx.state));
  },
});

registerDawnHook("fortune", {
  name: "fortune.rows",
  run(ctx) {
    const s = ctx.state;
    if (s.t === 0 || s.phase !== "play") return;
    const day = today(s);
    for (const row of PLAYER_ROWS) {
      const r = rngFor(ctx, `fortune/${day}/${row}`);
      const roll = r.below(10000); // drawn whether or not the condition holds (§4)
      if (roll < rowThreshold(ctx, row) && rowCondition(ctx, row)) fire(ctx, row, r);
      if (s.phase !== "play") return;
    }
    tabletsReturn(ctx, day);
    npcRows(ctx, day);
    ambient(ctx, day);
  },
});

/** F9: robbers fall upon a player in an outer district at evening or night of the day the row fired. */
registerWatchHook({
  name: "fortune.robbers",
  run(ctx) {
    const s = ctx.state;
    if (s.phase !== "play" || s.fortune.robbers_day !== today(s) || s.combat || s.player.detained) return;
    const w = splitTime(s.t).watch;
    if (w !== "evening" && w !== "night") return;
    if (!ctx.idx.districts.get(s.player.district)?.outer) return;
    s.fortune.robbers_day = -1;
    const f9 = pick(rowTexts(ctx, "F9"), rngFor(ctx, `fortune/${today(s)}/F9/text`));
    emit(ctx, "misfortune", f9, {});
    noteEventSeen(ctx, f9);
    startFight(ctx, ROBBER, "opponent");
  },
});

/** F5: a disturbed night at home restores 60, not 100 (§14.2). */
sleepHooks.push({
  restore(ctx, restore, where) {
    return where === "home" && ctx.state.fortune.disturbed_day === today(ctx.state) ? Math.min(restore, 60) : restore;
  },
});

export const WATCH_MOMENTS = MOMENTS_PER_WATCH;
