// The Pack view (docs/client/README.md §5.2 "The Pack view", panel `carry`, "What you carry"):
// silver, what is carried with its load and a plain line, where a good is bought as far as he has
// learned it, the load against capacity and who carries more, what is worn, tablets carried, and
// what is at the house. Opened by I, the Pack corner button, the strip's silver, the clothing mark.

import { formatLoad, formatQty, formatSilver } from "../text/format.ts";
import { badge } from "../ui/badge.ts";
import { goodInfo, type GoodInfo } from "../ui/content.ts";
import { offered } from "../ui/controls.ts";
import { actBtn, h, note, section, svgEl } from "../ui/kit.ts";
import { NEED_WORDS } from "../ui/needs.ts";
import { packSvg } from "../ui/pictures.ts";
import { goodKind, goodSvg } from "../ui/scale.ts";
import type { Mark } from "../../../engine/types/content.ts";
import type { Need } from "../ui/needs.ts";
import type { Store } from "../store.ts";
import type { PanelSpec } from "./types.ts";

const SLOT_WORDS: Record<string, string> = { garment: "garment", cloak: "cloak", amulet: "amulet" };

/** "½ load", "2 loads": a line's load in the words of the strip's load (halves). */
export function loadWords(milli: number): string {
  const w = formatLoad(milli, 0).replace(/ of .*$/, "");
  return `${w === "0" ? "almost no" : w} load${w === "1" || w === "½" || w === "0" ? "" : "s"}`;
}

/** One plain line of what a good is, from the goods data (§5.2). */
export function aboutGood(g: GoodInfo, raw: Record<string, unknown> | undefined): string {
  const keeps = typeof raw?.shelf_days === "number" ? `; keeps ${raw.shelf_days} day${raw.shelf_days === 1 ? "" : "s"}` : "";
  if (g.food && g.drink) return `Food and drink${keeps}.`;
  if (g.food) return `Food${keeps}.`;
  if (g.drink) return `Drink${keeps}.`;
  if (g.clothing) return `Worn as a ${SLOT_WORDS[g.clothing] ?? g.clothing}.`;
  if (g.amulet) return "Worn as an amulet.";
  if (raw?.weights) return "Your own scale and weights: you can weigh silver yourself.";
  if (g.weapon) return "A weapon.";
  const unit = g.unit === "count" ? "piece" : g.unit;
  return `A trade good, bought and sold by the ${unit}.`;
}

export interface PackRow { good: string; lot: string; name: string; qty: string; load: string; about: string; sold: string | null; mark: Mark; source?: string; acts: ("eat" | "drink" | "wear")[]; where: string }
export interface PackModel {
  silver: string; silverGloss: string;
  carried: PackRow[]; load: string; carriers: string | null; carryMore: string | null;
  worn: { slot: string; good: string; name: string }[]; clothes: string | null;
  tablets: number; seal: string | null; weights: boolean;
  home: PackRow[]; homeNote: string;
}

/** The Pack view as data (§5.2), from the view and the bundle only. */
export function packModel(store: Store): PackModel {
  const v = store.view!;
  const av = v.actions_available;
  const goods = (store.content?.goods ?? []) as unknown as Record<string, unknown>[];
  const places = (store.content?.places ?? []) as unknown as { id: string; name: string; services?: { kinds?: { kind: string }[] } }[];
  const soldWhere = (good: string): string | null => {
    // an open errand's usual line for this good (engine §16 `usually`)
    for (const j of v.jobs) {
      if (j.status.startsWith("closed") || !j.usually) continue;
      const p = (j.goal?.params ?? {}) as { good?: string };
      // a goal that names no good counts for the good its usual line names ("buys tin")
      const named = new RegExp(`\\b${goodInfo(store, good).name.toLowerCase()}\\b`).test(j.usually.toLowerCase());
      if (j.goal?.action === "sell" && (p.good ? p.good === good : named)) return j.usually;
    }
    return null;
  };
  const row = (l: { lot: string; good: string; qty: number; where: string }): PackRow => {
    const g = goodInfo(store, l.good);
    const raw = goods.find((x) => x.id === l.good);
    const carried = l.where === "carried";
    const fd = raw?.food as { satiety?: number; thirst?: number } | undefined;
    const mostlyDrink = (fd?.thirst ?? 0) > (fd?.satiety ?? 0);
    const acts = carried ? ([
      // one verb per thing: what is mostly drink (beer) is drunk, the rest eaten (engine `eat`, `drink`
      // with a carried good need no place)
      g.food && !mostlyDrink ? "eat" : null,
      g.drink && (mostlyDrink || !g.food) ? "drink" : null,
      (g.clothing || g.amulet) && offered(av, "wear") ? "wear" : null,
    ].filter(Boolean) as PackRow["acts"]) : [];
    const sellable = !g.food && !g.drink && !g.clothing && !g.amulet && !raw?.weights;
    return {
      good: l.good, lot: l.lot, name: g.name, qty: g.unit === "count" ? `${l.qty}` : formatQty(g.unit, l.qty),
      load: loadWords(l.qty * g.bulk_milli), about: aboutGood(g, raw), sold: carried && sellable ? soldWhere(l.good) : null,
      mark: g.mark, source: g.source, acts, where: l.where,
    };
  };
  const c = v.player.carry;
  const hirePlace = (kind: string) => places.find((p) => (p.services?.kinds ?? []).some((x) => x.kind === kind))?.name.replace(/^The /, "the ") ?? null;
  const porter = hirePlace("porter"), donkey = hirePlace("donkey");
  const more = [porter ? `A porter is hired at ${porter}` : null, donkey ? `a donkey at ${donkey}` : null].filter(Boolean).join(", ");
  const worn = (["garment", "cloak", "amulet"] as const).filter((s) => v.player.worn[s]).map((s) => ({ slot: s, good: v.player.worn[s]!, name: store.nameOf(v.player.worn[s]!) }));
  const cl = v.player.needs.clothing;
  return {
    silver: formatSilver(v.player.silver_grains), silverGloss: "180 grains make a shekel",
    carried: v.player.inventory.filter((l) => l.where === "carried" && l.qty > 0).map(row),
    load: `Carrying ${formatLoad(c.load_milli, c.capacity_milli)} loads.`,
    carriers: c.carriers.length ? `With ${c.carriers.map((x) => `${x.hire ? "a hired " : "your "}${x.kind.replace(/_/g, " ")}`).join(" and ")}.` : null,
    carryMore: more ? `${more[0].toUpperCase()}${more.slice(1)}.` : null,
    worn, clothes: cl === null || cl === undefined ? null : `Your clothes: ${NEED_WORDS.clothing[Math.max(0, Math.min(3, cl))]}.`,
    tablets: v.tablets.filter((t) => t.physical.where === "carried" && t.state_word !== "lost").length,
    seal: v.player.seal?.formula ? `Your seal: ${v.player.seal.formula}` : null,
    weights: (v.player.weights_owned ?? []).length > 0,
    home: v.player.inventory.filter((l) => l.where === "house" && l.qty > 0).map(row),
    homeNote: "Go home to store or take.",
  };
}

export const carryPanel: PanelSpec<{ need?: Need } | undefined> = {
  id: "carry",
  title: () => "What you carry",
  placement: "sheet",
  className: "carry-panel",
  build(ctx) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body carry", "data-id": "pack" });
    const ico = (good: string) => svgEl(`<svg viewBox="-40 -52 80 60">${goodSvg(goodKind(good), good)}</svg>`, "good-ico");
    const act = (r: PackRow, a: PackRow["acts"][number]) =>
      a === "eat" ? actBtn({ ctx, type: "eat", params: () => ({ good: r.good, lots: 1 }) })
        : a === "drink" ? actBtn({ ctx, type: "drink", params: () => ({ source: r.good }) })
          : actBtn({ ctx, type: "wear", params: () => ({ good: r.good }) });
    const line = (r: PackRow, withActs: boolean) => h("li", { class: "pack-row", "data-good": r.good },
      ico(r.good),
      h("div", { class: "pack-main" },
        h("div", { class: "pack-head" }, h("span", { class: "pack-name", text: r.name }), badge(r.mark, true, false, r.source ?? null, "reader", r.good), h("span", { class: "pack-qty", text: r.qty }), h("span", { class: "pack-load", text: r.load })),
        h("p", { class: "pack-about", text: r.about }),
        r.sold ? h("p", { class: "pack-sold", "data-id": "pack-sold", text: r.sold }) : null,
      ),
      withActs && r.acts.length ? h("div", { class: "pack-acts" }, ...(r.acts.map((a) => act(r, a)).filter(Boolean) as HTMLElement[])) : null,
    );
    const draw = () => {
      body.replaceChildren();
      if (!store.view) return;
      const m = packModel(store);
      const c = store.view.player.carry;
      body.append(section("Silver", h("p", { class: "pack-silver", "data-id": "pack-silver" }, h("strong", { text: m.silver }), h("span", { class: "note", text: ` — ${m.silverGloss}` }))));
      body.append(section("Carried", m.carried.length ? h("ul", { class: "pack-list" }, ...m.carried.map((r) => line(r, true))) : note("You carry nothing.")));
      body.append(section("Your load", h("div", { class: "holding" }, svgEl(packSvg(c.load_milli / Math.max(1, c.capacity_milli), store.view.player.needs.donkey !== null), "pack"),
        h("div", {}, h("p", { text: m.load }), m.carriers ? h("p", { text: m.carriers }) : null, m.carryMore ? h("p", { class: "note", text: m.carryMore }) : null))));
      if (m.worn.length || m.clothes) body.append(section("Worn", m.worn.length ? h("ul", { class: "st-list" }, ...m.worn.map((w) => h("li", { class: "st-row" }, h("span", { class: "st-name" }, h("span", { text: w.name }), h("span", { class: "st-q", text: SLOT_WORDS[w.slot] })), actBtn({ ctx, type: "remove", params: () => ({ slot: w.slot }) })))) : null, m.clothes ? h("p", { class: "note", text: m.clothes }) : null));
      const ledger = h("button", { type: "button", class: "link", "data-id": "pack-ledger", text: "Tablets & debts" });
      ledger.onclick = () => ctx.open("ledger", undefined);
      body.append(section("Tablets and seal", h("p", {}, `${m.tablets === 0 ? "No tablets" : m.tablets === 1 ? "One tablet" : `${m.tablets} tablets`} carried — `, ledger), m.seal ? h("p", { text: m.seal }) : null, m.weights ? h("p", { text: "Your own scale and weights." }) : null));
      body.append(section("At your house", m.home.length ? h("ul", { class: "pack-list home" }, ...m.home.map((r) => line(r, false))) : note("Nothing stored at the house."), h("p", { class: "note", text: m.homeNote })));
    };
    draw();
    return { body, update: draw };
  },
};
