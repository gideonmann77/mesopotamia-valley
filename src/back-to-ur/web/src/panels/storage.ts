// The storage panel (docs/client/README.md §7.1): at home, at a rented store and at a chapel
// deposit — Store and Take for goods and tablets, and Retrieve for a hidden tablet. Two columns:
// what is carried, and what is kept here.

import type { View } from "../api.ts";
import { formatQty } from "../text/format.ts";
import { goodInfo } from "../ui/content.ts";
import { offered } from "../ui/controls.ts";
import { actBtn, h, note, section, stepper } from "../ui/kit.ts";
import { KIND_WORDS } from "./tablet.ts";
import type { PanelSpec } from "./types.ts";

type Lot = View["player"]["inventory"][number];

export const storagePanel: PanelSpec<undefined> = {
  id: "storage",
  title: (_p, store) => (store.view?.player.place ? `Storage: ${store.nameOf(store.view.player.place)}` : "Storage"),
  placement: "scene",
  className: "storage-panel",
  build(ctx) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body storage" });
    const qtys = new Map<string, number>();

    const lotRow = (l: Lot, verb: "store" | "take") => {
      const g = goodInfo(store, l.good);
      const li = h("li", { class: "st-row" }, h("span", { class: "st-name" }, h("span", { text: g.name }), h("span", { class: "st-q", text: formatQty(g.unit, l.qty) })));
      let q = qtys.get(`${verb}:${l.lot}`) ?? l.qty;
      if (l.qty > 1) {
        const st = stepper({ label: `How much ${g.name}`, value: q, min: Math.min(l.qty, g.lot || 1), max: l.qty, step: g.lot || 1, fmt: (n) => formatQty(g.unit, n), onChange: (n) => { q = n; qtys.set(`${verb}:${l.lot}`, n); } });
        li.append(st.el);
      }
      const b = actBtn({ ctx, type: verb, params: () => ({ lot: l.lot, qty: q }) });
      if (b) li.append(b);
      return li;
    };

    const draw = () => {
      body.replaceChildren();
      const v = store.view;
      if (!v) return;
      const av = v.actions_available;
      const carried = v.player.inventory.filter((l) => l.where === "carried");
      const kept = v.player.inventory.filter((l) => l.where !== "carried");
      const tabCarried = v.tablets.filter((t) => t.physical.where === "carried");
      const tabKept = v.tablets.filter((t) => t.physical.where === "house");
      const tabHidden = v.tablets.filter((t) => t.physical.where === "hidden");
      const tname = (id: string) => {
        const t = v.tablets.find((x) => x.id === id)!;
        return t.kind_known ? KIND_WORDS[t.kind_known] ?? t.kind_known : t.physical.envelope.present && t.physical.envelope.intact ? "a sealed tablet" : "a tablet";
      };
      const tRow = (id: string, verb: "store" | "take" | "retrieve_tablet") => {
        const li = h("li", { class: "st-row" }, h("span", { class: "st-name" }, h("span", { text: tname(id) }), h("span", { class: "st-q", text: "tablet" })));
        const b = actBtn({ ctx, type: verb, params: () => ({ tablet: id }) });
        if (b) li.append(b);
        return li;
      };
      const col1 = h("ul", { class: "st-list", "aria-label": "Carried" }, ...carried.map((l) => lotRow(l, "store")), ...tabCarried.map((t) => tRow(t.id, "store")));
      const col2 = h("ul", { class: "st-list", "aria-label": "Kept here" }, ...kept.map((l) => lotRow(l, "take")), ...tabKept.map((t) => tRow(t.id, "take")), ...tabHidden.map((t) => tRow(t.id, "retrieve_tablet")));
      body.append(h("div", { class: "st-cols" },
        section("You carry", carried.length + tabCarried.length ? col1 : note("You carry nothing to store.")),
        section("Kept here", kept.length + tabKept.length + tabHidden.length ? col2 : note("Nothing is kept here.")),
      ));
      if (!offered(av, "store") && !offered(av, "take") && !offered(av, "retrieve_tablet")) body.append(note("There is no store of yours here: storing and taking are open at your house, a rented store or a chapel deposit."));
    };
    draw();
    return { body, update: draw };
  },
};
