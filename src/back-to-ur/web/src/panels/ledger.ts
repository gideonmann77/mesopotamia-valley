// The ledger (docs/client/README.md §5.7, `L`): the tablets held, as small clay thumbnails (the
// tablet renderer at low detail) with what the view lets the player make out — kind, sum,
// counterparty, due date — and the view's state word. Filters by state. Selecting a tablet opens
// the viewer; the tablet's credit verbs (Extend, Forgive, Forfeit the pledge, Collect, Repay)
// open the credit panel on it (§7.1). Tablets left behind in the flight grey out with the word
// "uncollectable".

import type { ViewTablet } from "../../../engine/types/view.ts";
import { formatSilver } from "../text/format.ts";
import { sumEl } from "../ui/terms-dom.ts";
import { h, section } from "../ui/kit.ts";
import { tabletThumbSvg } from "../ui/tablet-render.ts";
import { offered } from "../ui/controls.ts";
import { KIND_WORDS } from "./tablet.ts";
import type { PanelSpec } from "./types.ts";

const STATES = ["held", "settled", "broken", "voided", "lost", "hidden", "uncollectable"] as const;
const CREDIT_VERBS = ["collect", "repay", "extend", "forgive", "forfeit_pledge", "set_work", "release"] as const;

export const ledgerPanel: PanelSpec<{ filter?: string } | undefined> = {
  id: "ledger",
  title: () => "Ledger",
  placement: "sheet",
  className: "ledger-panel",
  build(ctx, params) {
    const store = ctx.store;
    let filter = params?.filter ?? "all";
    const body = h("div", { class: "panel-body ledger" });

    const summary = (t: ViewTablet): string => {
      const kind = t.kind_known ? KIND_WORDS[t.kind_known] ?? t.kind_known : t.physical.envelope.present && t.physical.envelope.intact ? "A sealed tablet" : "A tablet you cannot read";
      return kind.charAt(0).toUpperCase() + kind.slice(1);
    };

    const draw = () => {
      body.replaceChildren();
      const v = store.view;
      if (!v) return;
      const counts = new Map<string, number>();
      for (const t of v.tablets) counts.set(t.state_word, (counts.get(t.state_word) ?? 0) + 1);
      const tabs = h("div", { class: "seg tabs filters", role: "group", "aria-label": "Show tablets" });
      for (const s of ["all", ...STATES.filter((x) => counts.has(x))]) {
        const n = s === "all" ? v.tablets.length : counts.get(s)!;
        const b = h("button", { class: "tab", type: "button", "aria-pressed": String(filter === s), "aria-selected": String(filter === s), text: `${s === "all" ? "All" : s} (${n})` });
        b.onclick = () => { filter = s; draw(); (body.querySelector(`.filters .tab[aria-pressed="true"]`) as HTMLElement | null)?.focus(); };
        tabs.append(b);
      }
      body.append(tabs);
      const shown = v.tablets.filter((t) => filter === "all" || t.state_word === filter);
      // appearance: the tablets stand on shelves, one shelf per state, as objects
      const shelves = new Map<string, HTMLElement>();
      const shelfFor = (state: string) => {
        let ul = shelves.get(state);
        if (!ul) { ul = h("ul", { class: "ledger-list ledger-shelf", "aria-label": `Tablets ${state}` }); shelves.set(state, ul); }
        return ul;
      };
      const order = (st: string) => { const i = (STATES as readonly string[]).indexOf(st); return i < 0 ? 99 : i; };
      for (const t of [...shown].sort((a, b) => order(a.state_word) - order(b.state_word))) {
        const list = shelfFor(t.state_word);
        const cr = v.credit.find((c) => c.tablet === t.id);
        const lines: (Node | string)[] = [];
        if (cr) {
          lines.push(h("span", { class: "lg-party", text: `${cr.role === "creditor" ? "Owed by" : "Owed to"} ${store.nameOf(cr.counterparty)}` }));
          if (cr.owed_grains !== undefined) lines.push(cr.owed_grains ? sumEl(store, formatSilver(cr.owed_grains), { grains: cr.owed_grains }, { spend: false }) : h("span", { text: "nothing owed" }));
          if (cr.due_label) lines.push(h("span", { text: `due ${cr.due_label}` }));
        } else {
          const read = Object.keys(t.facts_read).length;
          lines.push(h("span", { text: read ? `You have made out ${read === 1 ? "one part" : `${read} parts`} of it` : "Nothing on it made out yet" }));
        }
        const where = t.physical.where === "house" ? "at your house" : t.physical.where === "hidden" ? "hidden" : t.physical.where === "carried" ? "carried" : t.physical.where;
        const grey = t.state_word === "uncollectable" || t.state_word === "voided" || t.state_word === "lost";
        const thumb = h("span", { class: "lg-thumb", "aria-hidden": "true" });
        thumb.innerHTML = tabletThumbSvg(t.id, { envelope: t.physical.envelope.present && t.physical.envelope.intact, condition: t.physical.condition, state: t.state_word });
        const open = h("button", { class: `choice lg-row${grey ? " grey" : ""}`, type: "button", "data-id": `tablet-${t.id}`, "data-open-tablet": "", "aria-label": `${summary(t)}, ${t.state_word}. Open in the tablet viewer.` },
          thumb,
          h("span", { class: "lg-main" }, h("span", { class: "lg-kind", text: summary(t) }), h("span", { class: "lg-sub" }, ...lines.flatMap((x, i) => (i ? [" · ", x] : [x])))),
          h("span", { class: "lg-state" }, h("span", { class: `state-word s-${t.state_word}`, text: t.state_word }), h("span", { class: "lg-where", text: where })),
        );
        open.onclick = () => ctx.open("tablet", { tablet: t.id });
        const li = h("li", {}, open);
        const verbs = cr ? CREDIT_VERBS.filter((x) => offered(v.actions_available, x)) : [];
        if (cr && verbs.length && t.state_word === "held") {
          const c = h("button", { class: "btn small", type: "button", text: cr.role === "creditor" ? "Credit: collect, extend, forgive…" : "Credit: repay…" });
          c.onclick = () => ctx.open("credit", { tablet: t.id, person: cr.counterparty });
          li.append(h("div", { class: "lg-acts" }, c));
        }
        list.append(li);
      }
      if (!shown.length) body.append(h("p", { class: "note", text: v.tablets.length ? "No tablets in this state." : "You hold no tablets yet." }));
      for (const [state, ul] of shelves) body.append(h("section", { class: "shelf" }, h("h3", { class: "shelf-h", text: `${state.charAt(0).toUpperCase()}${state.slice(1)} · ${ul.children.length}` }), ul, h("div", { class: "shelf-board", "aria-hidden": "true" })));
      if (offered(v.actions_available, "retrieve_tablet") || v.tablets.some((t) => t.physical.where === "house" || t.physical.where === "hidden")) {
        const st = h("button", { class: "linkish", type: "button", text: "Tablets kept at the house or hidden: the storage panel" });
        st.onclick = () => ctx.open("storage", undefined);
        body.append(section("Kept elsewhere", h("p", { class: "help-line" }, st)));
      }
    };
    draw();
    return { body, update: draw };
  },
};
