// System: rites (docs/engine/README.md §14.4) and the dream rule (§14.3). The `rite` action performs a
// remedy offered at the place (`terms.remedies`; the player's house for kispum): it costs the same and
// is offered identically in every game; its record (rites_done, personal_offering_at, kispum_at,
// purified_at) is kept in every game and only the heavens' odds modifier reads it.
// Divination draws once on divination/<seq> against odds("divination.unfavourable", 5000); dreams draw
// twice on dream/<d> on every sleep (the dream, then its valence against odds("dream.bad", 5000)) and
// once on dream/<d>/text. The heaven changes those thresholds only (heavens.ts).

import { silverWords } from "../money.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit, rngFor } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { odds } from "../odds.ts";
import { actionDef, registerAction } from "../registry.ts";
import { absoluteTime } from "../calendar.ts";
import type { Remedy } from "../types/content.ts";
import { placeHere, record, today } from "./common.ts";
import { DEED_DELTAS, recordDeed } from "./deeds.ts";
import { addGoods, countGoods, removeGoods } from "./inventory.ts";
import { placeAcct } from "./ledger.ts";
import { paySilver } from "./movement.ts";
import { sleepHooks } from "./needs.ts";
import { passTime } from "./time.ts";

/** Monthly cap on temple standing from rites (§12.2), shared with the āšipu's purification. */
export const RITES_STANDING_CAP = 6;
export const DREAM_BP = 3000;

/** Whether the remedy is offered here (the place's terms, or the remedy's own `places`; kispum at home). */
export function remedyHere(ctx: Ctx, r: Remedy): boolean {
  const p = placeHere(ctx);
  if (!p) return false;
  if (r.kind === "kispum" && p.id === ctx.state.player.home) return true;
  if (p.terms?.remedies?.includes(r.id)) return true;
  return !!r.places?.includes(p.id);
}

function templeStanding(ctx: Ctx): void {
  const s = ctx.state;
  const key = String(Math.floor(today(s) / 4));
  if ((s.fortune.rites_by_month[key] ?? 0) >= RITES_STANDING_CAP) return;
  s.fortune.rites_by_month[key] = (s.fortune.rites_by_month[key] ?? 0) + 1;
  recordDeed(ctx, { kind: "rite", deltas: { ...DEED_DELTAS.rite } });
}

function answer(ctx: Ctx, r: Remedy, valence: "favourable" | "unfavourable", draw: number): string {
  const list = (r.answers ?? []).filter((a) => a.valence === valence);
  return list.length ? list[draw % list.length].text : valence === "favourable" ? "The signs are favourable." : "The signs are unfavourable.";
}

registerAction("rites", {
  type: "rite",
  available(ctx) {
    const p = placeHere(ctx);
    return !!p && ctx.idx.set.remedies.some((r) => remedyHere(ctx, r));
  },
  handler(ctx, { remedy }) {
    const s = ctx.state;
    const r = ctx.idx.remedies.get(remedy);
    if (!r) throw new ActionRejected("unknown_target", `no such rite ${remedy}`);
    if (!remedyHere(ctx, r)) throw new ActionRejected("not_here", `${r.name} is not performed here`);
    if (r.kind === "dream_reading" && !s.fortune.last_dream) throw new ActionRejected("refused", "you have no dream to tell");
    if (s.player.silver_grains < r.cost.grains) throw new ActionRejected("not_enough_silver", `you need ${silverWords(r.cost.grains)} of silver`);
    for (const g of r.cost.goods) {
      if (countGoods(s, g.good, ["carried"]) < g.qty) throw new ActionRejected("not_enough_goods", `you need ${g.qty} ${ctx.idx.goods.get(g.good)?.name ?? g.good}`);
    }
    const place = placeHere(ctx)!;
    paySilver(ctx, r.cost.grains, placeAcct(place.id));
    for (const g of r.cost.goods) removeGoods(ctx, g.good, g.qty, ["carried"], placeAcct(place.id));
    const day = today(s);
    s.fortune.rites_done[r.kind] = (s.fortune.rites_done[r.kind] ?? 0) + 1;
    record(ctx, `rite_${r.kind}`);
    fireTrigger(ctx, "first_rite");

    if (r.id === "remedy.temple_sleep") {
      // §14.4: temple sleep makes the next sleep there: a vigil to the evening, then the night in the temple
      emit(ctx, "rite_done", r.words || `${r.name}.`, { remedy: r.id });
      if (place.kind === "temple") templeStanding(ctx);
      s.fortune.temple_sleep_day = day;
      const evening = absoluteTime(day, "evening", 0);
      if (s.t < evening) passTime(ctx, evening - s.t, "You keep the vigil in the temple until night.");
      if (s.phase === "play" && !s.combat && !s.player.detained) actionDef("sleep").handler(ctx, {} as never);
      return;
    }

    passTime(ctx, r.moments, `${r.name}.`);
    emit(ctx, "rite_done", r.words || `${r.name}.`, { remedy: r.id });
    switch (r.kind) {
      case "personal_offering":
        s.fortune.personal_offering_at.push(day);
        break;
      case "kispum":
        s.fortune.kispum_at.push(day);
        break;
      case "purification":
        s.fortune.purified_at.push(day);
        templeStanding(ctx);
        break;
      case "offering":
        if (place.kind === "temple" || place.kind === "chapel") templeStanding(ctx);
        break;
      case "divination": {
        s.counters.divination = (s.counters.divination ?? 0) + 1;
        const g = rngFor(ctx, `divination/${s.counters.divination}`);
        const roll = g.below(10000);
        const pick = g.below(1000);
        const valence = roll < odds(ctx, "divination.unfavourable", 5000) ? "unfavourable" : "favourable";
        emit(ctx, "divination", answer(ctx, r, valence, pick), { remedy: r.id, valence });
        break;
      }
      case "dream_reading": {
        s.counters.divination = (s.counters.divination ?? 0) + 1;
        const pick = rngFor(ctx, `divination/${s.counters.divination}`).below(1000);
        const valence = s.fortune.last_dream!.valence === "bad" ? "unfavourable" : "favourable";
        emit(ctx, "divination", answer(ctx, r, valence, pick), { remedy: r.id, valence });
        break;
      }
      case "other":
        if (place.kind === "temple") templeStanding(ctx);
        if (r.id === "remedy.guardian_plaque" && ctx.idx.goods.has("item.clay_plaque")) addGoods(ctx, "item.clay_plaque", 1, "house", "world");
        break;
    }
  },
});

// ---------- dreams on every sleep (§14.3) ----------

sleepHooks.push({
  after(ctx) {
    const s = ctx.state;
    if (s.phase !== "play") return;
    const d = today(s);
    const g = rngFor(ctx, `dream/${d}`);
    const occurs = g.below(10000) < DREAM_BP;
    const bad = g.below(10000) < odds(ctx, "dream.bad", 5000); // drawn whether or not a dream occurs (§4)
    if (!occurs) return;
    const row = bad ? "dream_bad" : "dream_good";
    const texts = ctx.idx.set.events.filter((e) => e.kind === "fortune" && e.row === row).sort((a, b) => a.id.localeCompare(b.id));
    const t = rngFor(ctx, `dream/${d}/text`);
    const text = texts.length ? texts[t.below(texts.length)].text : "You dream.";
    s.fortune.last_dream = { day: d, valence: bad ? "bad" : "good" };
    emit(ctx, "dream", text, {});
    record(ctx, "dreams");
    fireTrigger(ctx, "first_dream");
  },
});

