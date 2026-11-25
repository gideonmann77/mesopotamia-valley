// Small forms opened from dialogue (docs/client/README.md §7.1): Give… (silver or a good, with a
// stepper), Declare a lost tablet void (`request_certificate`, with the elders) and Commission a
// forgery (`commission_forgery`, offered only when the view offers it).

import { formatBarley, formatQty, formatSilver, roman } from "../text/format.ts";
import { errandAsk, forgeryTemplates } from "../ui/offers.ts";
import { goodInfo } from "../ui/content.ts";
import { actBtn, choiceRow, h, kv, note, select, stepper } from "../ui/kit.ts";
import { presentPeople, KIND_WORDS } from "./tablet.ts";
import type { PanelSpec } from "./types.ts";

export const givePanel: PanelSpec<{ person: string }> = {
  id: "give",
  title: (p, store) => `Give to ${store.nameOf(p.person)}`,
  placement: "scene",
  className: "form-panel",
  build(ctx, params) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body form" });
    // an open errand that asks for silver sets the sum (the toll on the tin, §7 shot 5)
    const asked = store.view ? errandAsk(store.view, params.person) : null;
    let what: "silver" | "good" = "silver", grains = asked?.silver_grains ?? 6, lot = "";
    const draw = () => {
      body.replaceChildren();
      const v = store.view;
      if (!v) return;
      const lots = v.player.inventory.filter((l) => l.where === "carried");
      const wc = choiceRow({ label: "What", name: "give-what", value: what, options: [{ value: "silver", text: "Silver" }, { value: "good", text: "Something you carry" }], onChange: (x) => { what = x; draw(); } });
      body.append(h("div", { class: "field-block" }, h("span", { class: "field-label", text: "What" }), wc.el));
      if (what === "silver") {
        const st = stepper({ label: "How much silver", value: Math.min(grains, v.player.silver_grains), min: 1, max: Math.max(1, v.player.silver_grains), step: 1, fmt: formatSilver, onChange: (n) => (grains = n) });
        body.append(h("div", { class: "row" }, h("span", { class: "field-label", text: "How much" }), st.el));
        if (asked) body.append(note(`${store.nameOf(params.person)} asks for ${formatSilver(asked.silver_grains)}.`));
      } else if (lots.length) {
        if (!lot || !lots.some((l) => l.lot === lot)) lot = lots[0].lot;
        const sel = select("Which", lots.map((l) => ({ value: l.lot, text: `${goodInfo(store, l.good).name} (${formatQty(goodInfo(store, l.good).unit, l.qty)})` })), lot);
        sel.onchange = () => { lot = sel.value; draw(); };
        body.append(h("div", { class: "row" }, h("label", { class: "field" }, h("span", { class: "field-label", text: "Which" }), sel)), note("You hand over the whole of it."));
      } else body.append(note("You carry nothing to give."));
      // a gift is one act: the form closes when it is done, so the reply is seen in the scene
      const go = actBtn({ ctx, type: "give", primary: true, label: "Give", after: (ok) => { if (ok) ctx.close(); }, params: () => (what === "silver" ? { person: params.person, silver_grains: grains } : { person: params.person, lot }) });
      body.append(h("div", { class: "act-row" }, go ?? note("Giving is not open to you now.")));
    };
    draw();
    return { body, update: draw };
  },
};

export const certificatePanel: PanelSpec<{ person?: string }> = {
  id: "certificate",
  title: () => "Declare a lost tablet void",
  placement: "scene",
  className: "form-panel",
  build(ctx) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body form" });
    const witnesses = new Set<string>();
    const draw = () => {
      body.replaceChildren();
      const v = store.view;
      if (!v) return;
      const lost = v.tablets.filter((t) => t.state_word === "lost" || t.physical.where === "lost");
      const ref = select("The tablet", lost.length ? lost.map((t) => ({ value: t.id, text: `${t.kind_known ? KIND_WORDS[t.kind_known] ?? t.kind_known : "a tablet"} (${t.state_word})` })) : v.credit.map((c) => ({ value: c.tablet, text: `the tablet with ${store.nameOf(c.counterparty)}` })));
      const fs = h("fieldset", { class: "checks" }, h("legend", { class: "field-label", text: "Witnesses who will swear to it" }));
      for (const id of presentPeople(v)) {
        const cb = h("input", { type: "checkbox" }) as HTMLInputElement;
        cb.checked = witnesses.has(id);
        cb.onchange = () => (cb.checked ? witnesses.add(id) : witnesses.delete(id));
        fs.append(h("label", { class: "check" }, cb, ` ${store.nameOf(id)}`));
      }
      body.append(
        note("The elders write a tablet saying the lost one is void: whoever later shows it can claim nothing by it."),
        h("label", { class: "field" }, h("span", { class: "field-label", text: "The lost tablet" }), ref), fs,
        h("div", { class: "act-row" }, actBtn({ ctx, type: "request_certificate", primary: true, params: () => ({ tablet_ref: ref.value, witnesses: [...witnesses] }) })),
      );
    };
    draw();
    return { body, update: draw };
  },
};

export const forgeryPanel: PanelSpec<{ person: string }> = {
  id: "forgery",
  title: (p, store) => `A tablet from ${store.nameOf(p.person)}`,
  placement: "scene",
  className: "form-panel",
  build(ctx, params) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body form" });
    const templates = forgeryTemplates(store.content?.templates);
    let template = templates.find((t) => t.kind === "loan")?.id ?? templates[0]?.id ?? "";
    const values = new Map<string, string | number>();
    let dateYear = "", dateMonth = 0, dateDay = 1;
    const draw = () => {
      body.replaceChildren();
      const v = store.view;
      if (!v) return;
      const tpl = templates.find((t) => t.id === template);
      const tsel = select("Kind of tablet", templates.map((t) => ({ value: t.id, text: `${KIND_WORDS[t.kind] ?? t.kind}: ${t.id.replace(/^tablet\./, "").replace(/_/g, " ")}` })), template);
      tsel.onchange = () => { template = tsel.value; values.clear(); draw(); };
      const people = [...new Set(["player", ...v.credit.map((c) => c.counterparty), ...presentPeople(v), ...v.district.people.map((p) => p.id)])].filter((x) => x !== params.person);
      const personName = (id: string) => (id === "player" ? `yourself (${v.player.name})` : store.nameOf(id));
      const rows: [string, Node][] = [["Kind", tsel]];
      // one control per declared slot (engine §17.4: the template's declared slots)
      for (const [slot, type] of Object.entries(tpl?.slots ?? {})) {
        const label = slot.replace(/_n$/, "").replace(/_/g, " ");
        let ctl: HTMLElement;
        if (type === "person") {
          if (!values.has(slot)) values.set(slot, people[0] ?? "player");
          const sel = select(label, people.map((id) => ({ value: id, text: personName(id) })), String(values.get(slot)));
          sel.onchange = () => values.set(slot, sel.value);
          ctl = sel;
        } else if (type === "sum_silver" || type === "sum_barley") {
          if (!values.has(slot)) values.set(slot, type === "sum_silver" ? 180 : 60);
          ctl = stepper({ label, value: Number(values.get(slot)), min: 1, max: 18000, step: type === "sum_silver" ? 30 : 10, fmt: type === "sum_silver" ? formatSilver : formatBarley, onChange: (n) => values.set(slot, n) }).el;
        } else if (type === "month") {
          if (!values.has(slot)) values.set(slot, v.time.month);
          const sel = select(label, Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), text: `month ${roman(i + 1)}` })), String(values.get(slot)));
          sel.onchange = () => values.set(slot, Number(sel.value));
          ctl = sel;
        } else if (type === "good") {
          const goods = store.content?.goods ?? [];
          if (!values.has(slot)) values.set(slot, goods[0]?.id ?? "");
          const sel = select(label, goods.map((g) => ({ value: g.id, text: g.name })), String(values.get(slot)));
          sel.onchange = () => values.set(slot, sel.value);
          ctl = sel;
        } else {
          if (!values.has(slot)) values.set(slot, "");
          const inp = h("input", { type: "text", maxlength: "60", value: String(values.get(slot)), "aria-label": label }) as HTMLInputElement;
          inp.oninput = () => values.set(slot, inp.value);
          ctl = inp;
        }
        rows.push([label.charAt(0).toUpperCase() + label.slice(1), ctl]);
      }
      // the date written on it: any year name, month and written day (a forger can backdate)
      const yns = store.content?.year_names ?? [];
      if (!dateYear) dateYear = v.time.yearname;
      if (!dateMonth) dateMonth = v.time.month;
      const ysel = select("Year", yns.map((y) => ({ value: y.id, text: y.text })), dateYear);
      ysel.onchange = () => (dateYear = ysel.value);
      const msel = select("Month", Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), text: `month ${roman(i + 1)}` })), String(dateMonth));
      msel.onchange = () => (dateMonth = Number(msel.value));
      const dsel = select("Day", [1, 8, 15, 22].map((d) => ({ value: String(d), text: `day ${d}` })), String(dateDay));
      dsel.onchange = () => (dateDay = Number(dsel.value));
      rows.push(["Dated", h("span", { class: "row" }, dsel, msel, ysel)]);
      body.append(
        note("The tablet will say what you ask it to say, sealed in an envelope; it is ready the next day. The forger takes 2 shekels."),
        kv(rows),
        h("div", { class: "act-row" }, actBtn({ ctx, type: "commission_forgery", primary: true, confirm: "Have it written: press again", after: (ok) => { if (ok) ctx.close(); }, params: () => ({ person: params.person, template, slots: { ...Object.fromEntries(values), yearname: dateYear, month: dateMonth, day: dateDay } }) })),
      );
    };
    draw();
    return { body, update: draw };
  },
};
