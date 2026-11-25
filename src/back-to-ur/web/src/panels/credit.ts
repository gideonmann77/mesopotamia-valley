// The credit panel (docs/client/README.md §7.1): opened from dialogue with a person (Lend,
// Borrow, Collect, Repay) and from a tablet in the ledger (Extend, Forgive, Forfeit the pledge,
// Set the pledge to work, Release). Loan type, amount, term, pledge and witnesses are form fields.
// The interest and penalty are the engine's: they are shown as the view words them (the ledger's
// owed sum and due date) and in the tablet the engine writes — never computed here.

import type { DueSpec } from "../../../engine/types/actions.ts";
import type { LoanType } from "../../../engine/types/content.ts";
import { formatBarley, formatSilver, roman } from "../text/format.ts";
import { actBtn, actions, choiceRow, h, kv, note, section, select, stepper } from "../ui/kit.ts";
import { offered } from "../ui/controls.ts";
import { pledgedPeople } from "../ui/offers.ts";
import { presentPeople, KIND_WORDS } from "./tablet.ts";
import type { PanelSpec } from "./types.ts";

/** The creditor's verbs on a debt, from the view's row only: nothing once paid or forgiven; forfeit only with a pledge. */
export function creditorVerbs(cr: { status_word: string; pledge: { kind: string; ref: string } | null } | undefined): ("collect" | "extend" | "forgive" | "forfeit_pledge")[] {
  if (cr && (cr.status_word === "paid" || cr.status_word === "forgiven" || cr.status_word === "void")) return [];
  return ["collect", "extend", "forgive", ...(cr?.pledge ? (["forfeit_pledge"] as const) : [])];
}

export interface CreditParams { person?: string; tablet?: string; mode?: "lend" | "borrow"; amount?: number }

/** What the loan still needs in witnesses (engine §9.2: two people present, not parties); null when it has them. */
export function witnessHint(present: number, chosen: number): string | null {
  if (present === 0) return "A loan needs two witnesses who are here and not parties to it. No one else is here: go where people are.";
  if (chosen >= 2) return null;
  return chosen === 1 ? "Choose one more witness." : "Choose two witnesses.";
}

/** The engine's default loan type for each metal (engine §9.2): silver hubullum, barley qiptum. */
const DEFAULT_TYPE: Record<"silver" | "barley", LoanType> = { silver: "hubullum", barley: "qiptum" };
const ORDER: LoanType[] = ["hubullum", "qiptum", "simple", "partnership"];

/**
 * The loan types that can be written for this metal: those with a loan template carrying a sum
 * of it (or the partnership template, silver only), the engine's default first.
 */
export function loanTypesFor(templates: readonly { kind: string; loan_type?: string | null; slots: Record<string, string> }[] | undefined, kind: "silver" | "barley"): LoanType[] {
  const sum = kind === "silver" ? "sum_silver" : "sum_barley";
  const has = new Set<LoanType>();
  for (const t of templates ?? []) {
    if (!Object.values(t.slots).includes(sum)) continue;
    if (t.kind === "partnership") has.add("partnership");
    else if (t.kind === "loan" && t.loan_type) has.add(t.loan_type as LoanType);
  }
  const first = DEFAULT_TYPE[kind];
  return [...(has.has(first) ? [first] : []), ...ORDER.filter((x) => x !== first && has.has(x))];
}

// engine §9.1's fixed rates, which the client may state (§17.2); the tablet carries them
const LOAN_TYPES: { value: LoanType; text: string; hint: string }[] = [
  { value: "hubullum", text: "At interest (ḫubullum)", hint: "Interest is written on the tablet from the start: a fifth more for silver, a third more for barley." },
  { value: "qiptum", text: "Interest-free, with a penalty (qīptum)", hint: "Nothing more is owed if paid by the due month; after it, a once-only penalty of a fifth (silver) or a third (barley)." },
  { value: "simple", text: "A plain loan", hint: "Interest-free, with no penalty clause: the same sum is weighed back." },
  { value: "partnership", text: "A partnership", hint: "Capital for a venture; the lender's share of the gain is written on the tablet as a fixed sum." },
];

export const creditPanel: PanelSpec<CreditParams | undefined> = {
  id: "credit",
  title: (p, store) => (p?.tablet ? "Credit on a tablet" : p?.person ? `Credit with ${store.nameOf(p.person)}` : "Credit"),
  placement: "scene",
  className: "credit-panel",
  build(ctx, params) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body credit" });
    let mode: "lend" | "borrow" = params?.mode ?? "lend";
    let person = params?.person ?? "";
    let kind: "silver" | "barley" = "silver";
    let amount = params?.amount ?? 180;
    let loanType: LoanType = DEFAULT_TYPE.silver;
    let due = "";
    let pledge = "";
    const witnesses = new Set<string>();
    let repayAmt = 0, months = 1, receipt = true, level: "none" | "light" | "hard" = "light";

    const draw = () => {
      body.replaceChildren();
      const v = store.view;
      if (!v) return;
      const av = v.actions_available;
      // ------------------------------------------------ on a tablet
      const cr = params?.tablet ? v.credit.find((c) => c.tablet === params.tablet) : undefined;
      if (params?.tablet) {
        const t = v.tablets.find((x) => x.id === params.tablet);
        const rows: [string, Node | string | null][] = [
          ["Tablet", t ? (t.kind_known ? KIND_WORDS[t.kind_known] ?? t.kind_known : "a tablet") : params.tablet],
        ];
        if (cr) {
          rows.push([cr.role === "creditor" ? "Owed to you by" : "You owe", store.nameOf(cr.counterparty)]);
          if (cr.owed_grains !== undefined) rows.push(["Owed now", formatSilver(cr.owed_grains)]);
          if (cr.due_label) rows.push(["Due", cr.due_label]);
          rows.push(["Pledge", cr.pledge ? pledgeWords(cr.pledge) : "none"]);
          rows.push(["Standing", cr.status_word]);
        }
        const view = h("button", { class: "linkish", type: "button", text: "Open the tablet" });
        view.onclick = () => ctx.open("tablet", { tablet: params.tablet });
        body.append(section("The debt", kv(rows), h("p", { class: "help-line" }, view)));
        const p = () => ({ tablet: params.tablet! });
        if (!cr || cr.role === "creditor") {
          const ms = stepper({ label: "Months", value: months, min: 1, max: 6, fmt: (n) => `${n} month${n === 1 ? "" : "s"}`, onChange: (n) => (months = n) });
          const verbs = creditorVerbs(cr);
          body.append(section("As the creditor",
            verbs.length ? null : note("Nothing more is owed on this tablet."),
            verbs.includes("collect") ? actions(actBtn({ ctx, type: "collect", params: p, primary: true })) : null,
            verbs.includes("extend") && offered(av, "extend") ? h("div", { class: "row" }, h("span", { class: "field-label", text: "Extend by" }), ms.el, actBtn({ ctx, type: "extend", params: () => ({ ...p(), months }) })) : null,
            actions(verbs.includes("forgive") ? actBtn({ ctx, type: "forgive", params: p, confirm: "Forgive it: press again" }) : null, verbs.includes("forfeit_pledge") ? actBtn({ ctx, type: "forfeit_pledge", params: p, confirm: "Take the pledge: press again" }) : null),
          ));
        }
        if (!cr || cr.role === "debtor") {
          const owed = cr?.owed_grains ?? 0;
          if (!repayAmt) repayAmt = owed || 60;
          const rs = stepper({ label: "Amount to weigh out", value: repayAmt, min: 1, max: Math.max(1, Math.min(v.player.silver_grains, owed || v.player.silver_grains)), step: 1, fmt: formatSilver, onChange: (n) => (repayAmt = n) });
          const rc = h("input", { type: "checkbox", id: "credit-receipt" }) as HTMLInputElement;
          rc.checked = receipt;
          rc.onchange = () => (receipt = rc.checked);
          body.append(section("As the debtor",
            h("div", { class: "row" }, h("span", { class: "field-label", text: "Weigh out" }), rs.el),
            h("label", { class: "check" }, rc, " Have a receipt written (a tablet of payment)"),
            actions(actBtn({ ctx, type: "repay", params: () => ({ ...p(), amount: repayAmt, receipt }), primary: true })),
          ));
        }
        const held = pledgedPeople(v);
        if (held.length && (offered(av, "set_work") || offered(av, "release"))) {
          const who = select("The pledged person", held.map((id) => ({ value: id, text: store.nameOf(id) })), cr?.pledge?.ref ?? held[0]);
          const lv = choiceRow({ label: "Work", name: "credit-work", value: level, options: [{ value: "none", text: "No work" }, { value: "light", text: "Light work" }, { value: "hard", text: "Hard work" }], onChange: (x) => (level = x) });
          body.append(section("A person held in pledge",
            h("label", { class: "field" }, h("span", { class: "field-label", text: "Who" }), who),
            h("div", { class: "field-block" }, h("span", { class: "field-label", text: "Set to work" }), lv.el),
            actions(actBtn({ ctx, type: "set_work", params: () => ({ person: who.value, level }) }), actBtn({ ctx, type: "release", params: () => ({ person: who.value }), confirm: "Release: press again" })),
          ));
        }
        return;
      }
      // ------------------------------------------------ a new loan, with a person
      const tabs = h("div", { class: "seg tabs", role: "tablist", "aria-label": "Lend or borrow" });
      for (const m of ["lend", "borrow"] as const) {
        const b = h("button", { class: "tab", type: "button", role: "tab", "aria-selected": String(mode === m), text: m === "lend" ? "Lend to them" : "Borrow from them" });
        b.onclick = () => { mode = m; draw(); };
        tabs.append(b);
      }
      body.append(tabs);
      const who = select("With whom", peopleChoices(), person || undefined);
      who.onchange = () => (person = who.value);
      if (!person && who.value) person = who.value;
      const kc = choiceRow({ label: "What", name: "credit-kind", value: kind, options: [{ value: "silver", text: "Silver" }, { value: "barley", text: "Barley" }], onChange: (x) => { kind = x; amount = x === "silver" ? 180 : 300; draw(); } });
      const am = stepper({ label: "Amount", value: amount, min: kind === "silver" ? 30 : 10, max: kind === "silver" ? Math.max(30, mode === "lend" ? v.player.silver_grains : 18000) : 9000, step: kind === "silver" ? 30 : 10, fmt: kind === "silver" ? formatSilver : formatBarley, onChange: (n) => (amount = n) });
      const types = loanTypesFor(store.content?.templates, kind);
      if (!types.includes(loanType)) loanType = types[0] ?? DEFAULT_TYPE[kind];
      const lt = choiceRow({ label: "Kind of loan", name: "credit-type", value: loanType, options: LOAN_TYPES.filter((l) => types.includes(l.value)).map(({ value, text }) => ({ value, text })), onChange: (x) => { loanType = x; hint.textContent = LOAN_TYPES.find((l) => l.value === x)!.hint; } });
      const hint = h("p", { class: "help-line", text: LOAN_TYPES.find((l) => l.value === loanType)!.hint });
      const dueSel = select("Due", dueChoices(), due || undefined);
      dueSel.onchange = () => (due = dueSel.value);
      if (!due) due = dueSel.value;
      const pledgeSel = select("Pledge", [{ value: "", text: "No pledge" }, ...v.player.inventory.filter((l) => l.where === "carried" || l.where === "house").map((l) => ({ value: `lot:${l.lot}`, text: `${store.nameOf(l.good)} (${l.qty})` }))], pledge || undefined);
      pledgeSel.onchange = () => (pledge = pledgeSel.value);
      const wit = h("fieldset", { class: "checks" }, h("legend", { class: "field-label", text: "Witnesses" }));
      const present = presentPeople(v).filter((id) => id !== person);
      for (const id of present) {
        const c = h("input", { type: "checkbox", value: id }) as HTMLInputElement;
        c.checked = witnesses.has(id);
        c.onchange = () => { if (c.checked) witnesses.add(id); else witnesses.delete(id); holdSend(); };
        wit.append(h("label", { class: "check" }, c, ` ${store.nameOf(id)}`));
      }
      // engine §9.2: two witnesses present who are not parties, or the scribe will not write it
      for (const w of [...witnesses]) if (!present.includes(w)) witnesses.delete(w);
      const witLine = h("p", { class: "help-line", role: "status" });
      wit.append(witLine);
      const holdSend = () => {
        const hint = witnessHint(present.length, witnesses.size);
        witLine.textContent = hint ?? "";
        if (send) send.disabled = !!hint;
      };
      const dueSpec = (): DueSpec => (due === "harvest" ? "harvest" : { month: Number(due.split(":")[0]), year: Number(due.split(":")[1]) });
      const pledgeSpec = () => (pledge.startsWith("lot:") ? { pledge: { lot: pledge.slice(4) } } : {});
      const send = actBtn({ ctx, type: mode, primary: true, label: mode === "lend" ? "Have the tablet written and weigh out" : "Have the tablet written and receive", params: () => ({ person: who.value, kind, amount, loan_type: loanType, due: dueSpec(), ...pledgeSpec(), witnesses: [...witnesses] }) });
      body.append(
        h("label", { class: "field" }, h("span", { class: "field-label", text: mode === "lend" ? "Lend to" : "Borrow from" }), who),
        h("div", { class: "field-block" }, h("span", { class: "field-label", text: "What" }), kc.el),
        h("div", { class: "row" }, h("span", { class: "field-label", text: "Amount" }), am.el),
        h("div", { class: "field-block" }, h("span", { class: "field-label", text: "Kind of loan" }), lt.el, hint),
        h("div", { class: "row" }, h("label", { class: "field" }, h("span", { class: "field-label", text: "Due" }), dueSel), h("label", { class: "field" }, h("span", { class: "field-label", text: "Pledge" }), pledgeSel)),
        wit,
        note("A loan needs a scribe to write the tablet and witnesses to stand by it. The interest and any penalty are written into the tablet as the scribe sets them; the ledger shows what is owed."),
        actions(send),
      );
      if (!send) body.append(note(`${mode === "lend" ? "Lending" : "Borrowing"} is not open to you here now.`));
      holdSend();
      // the tablets with this person, to collect or repay
      const mine = v.credit.filter((c) => c.counterparty === (who.value || person));
      if (mine.length) {
        const ul = h("ul", { class: "plain-list compact" });
        for (const c of mine) {
          const b = h("button", { class: "linkish", type: "button", text: `${c.role === "creditor" ? "They owe you" : "You owe them"}${c.owed_grains !== undefined ? ` ${formatSilver(c.owed_grains)}` : ""}${c.due_label ? `, due ${c.due_label}` : ""} (${c.status_word})` });
          b.onclick = () => ctx.open("credit", { tablet: c.tablet, person: c.counterparty });
          ul.append(h("li", {}, b));
        }
        body.append(section("Tablets between you", ul));
      }
    };

    const pledgeWords = (pl: { kind: string; ref: string }) => {
      const v = store.view!;
      if (pl.kind === "object") {
        const lot = v.player.inventory.find((l) => l.lot === pl.ref);
        return lot ? `${store.nameOf(lot.good)} (${lot.qty})` : "goods";
      }
      return store.nameOf(pl.ref);
    };
    const peopleChoices = () => {
      const v = store.view!;
      const ids = new Set<string>([...(person ? [person] : []), ...presentPeople(v), ...v.credit.map((c) => c.counterparty)]);
      return [...ids].map((id) => ({ value: id, text: store.nameOf(id) }));
    };
    const dueChoices = () => {
      const v = store.view!;
      const months = (store.content?.months ?? []) as unknown as { id: string; number: number; yearname: string; name: string }[];
      const yn = store.content?.year_names ?? [];
      const i = Math.max(0, months.findIndex((m) => m.id === v.time.month_id));
      // engine §9.1: due at the end of the month named (this month or within twelve), checked at the next month's first dawn
      const out = months.slice(i, i + 13).map((m, k) => {
        const y = yn.find((x) => x.id === m.yearname)?.year ?? v.time.year;
        return { value: `${m.number}:${y}`, text: k === 0 ? `the end of this month (${roman(m.number)})` : `month ${roman(m.number)} of year ${y}` };
      });
      return [{ value: "harvest", text: "at the harvest (month ii)" }, ...out];
    };

    draw();
    return { body, update: draw };
  },
};
