// Commissions (docs/client/README.md §5.7, `J`; §7.1): each commission as a card — who asked,
// what for, the reward, the tablet it rests on (opens the viewer), the dossier of clues with their
// sources, the deadline as a date (never "days left"), and the state — with its buttons: Accept,
// Decline, Investigate (each method with its target picker), Demand, Seize, Ask the judges for an
// order, Search, Report back (sound / void / false, as the player judges), Denounce. The client
// never says whether a claim is sound; it shows only what the player knows.

import type { InvestigateMethod } from "../../../engine/types/content.ts";
import type { View } from "../api.ts";
import { offered } from "../ui/controls.ts";
import { actBtn, actions, choiceRow, h, kv, note, section, select } from "../ui/kit.ts";
import { goalWords, ORDER_KINDS, placeOffers, whereNow } from "../ui/offers.ts";
import { presentPeople } from "./tablet.ts";
import { favoursSection, requestsSection } from "./people.ts";
import type { PanelSpec } from "./types.ts";

type Job = View["jobs"][number];

const METHODS: { value: InvestigateMethod; text: string; needs: "person" | "target" | null; hint: string }[] = [
  { value: "read", text: "Read the tablet", needs: null, hint: "Read the tablet the claim rests on yourself." },
  { value: "consult_scribe", text: "Ask a scribe", needs: null, hint: "Pay a scribe to read it (a reading fee)." },
  { value: "ask_witness", text: "Ask a witness", needs: "person", hint: "Ask someone who stood witness." },
  { value: "check_date", text: "Check the date", needs: null, hint: "Set the tablet's date against the year names." },
  { value: "visit_debtor", text: "Visit the debtor", needs: null, hint: "Hear what the debtor says." },
  { value: "check_seal", text: "Check a seal", needs: "person", hint: "Compare a seal impression with its owner's seal." },
  { value: "examine", text: "Examine something", needs: "target", hint: "Look closely at a mark, a door seal, a stack, a token." },
];
const METHOD_WORD = Object.fromEntries(METHODS.map((m) => [m.value, m.text]));
const STATUS_WORDS: Record<string, string> = { offered: "offered to you", accepted: "accepted", investigating: "in hand", closed: "closed", returned: "reported", expired: "past its date",
  closed_recovered: "settled", closed_reported_void: "reported to the giver", closed_reported_false: "reported to the giver",
  closed_failed: "failed", closed_expired: "past its date", closed_abandoned: "given up" };

/** The investigation a commission starts with: its tablet if it rests on one, else its debtor. */
/**
 * The sections a commission card shows: an errand (the view gives it a goal) is done by doing it,
 * so it has no investigation, pressing or report (the engine refuses them for errands).
 */
export function cardSections(j: { status: string; goal: unknown }): ("found" | "accept" | "errand" | "investigate" | "press" | "report")[] {
  const errand = !!j.goal;
  if (j.status === "offered") return errand ? ["accept"] : ["found", "accept"];
  return errand ? ["errand"] : ["found", "investigate", "press", "report"];
}

export function defaultMethod(j: Pick<Job, "tablet">): InvestigateMethod {
  return j.tablet ? "read" : "visit_debtor";
}

export const commissionsPanel: PanelSpec<{ job?: string; requests?: boolean } | undefined> = {
  id: "commissions",
  title: () => "Commissions",
  placement: "sheet",
  className: "commissions-panel",
  build(ctx, params) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body commissions" });
    let open = params?.job ?? store.view?.jobs.find((j) => !/^closed/.test(j.status))?.id ?? store.view?.jobs[0]?.id ?? null;
    const methodOf = new Map<string, InvestigateMethod>();

    const card = (j: Job, v: View) => {
      const av = v.actions_available;
      const isOpen = open === j.id;
      const head = h("button", { class: "job-head", type: "button", "aria-expanded": String(isOpen) },
        h("span", { class: "job-title", text: j.title }),
        h("span", { class: "job-meta", text: `${store.nameOf(j.giver)} · ${STATUS_WORDS[j.status] ?? j.status}` }),
        // an open errand's goal line, and where it can be done now, on its card even when folded (§5.7)
        ...(goalWords(j.goal, store, j.markers[0]?.person) && !/^closed/.test(j.status)
          ? [h("span", { class: "job-goal", "data-id": `goal-${j.id}`, "data-title": j.title, text: `${goalWords(j.goal, store, j.markers[0]?.person)}${whereNow(j, store) ? ` ${whereNow(j, store)}.` : ""}` })]
          : []),
        // §5.7 the stable usual places and hours (engine §16 `usually`), the same whenever it is read
        ...(j.usually && !/^closed/.test(j.status) ? [h("span", { class: "job-usual", "data-id": `usual-${j.id}`, text: j.usually })] : []));
      head.onclick = () => { open = isOpen ? null : j.id; draw(); };
      const el = h("article", { class: `job-card${isOpen ? " open" : ""}`, "aria-label": j.title }, head);
      if (!isOpen) return el;
      const tab = j.tablet ? h("button", { class: "linkish", type: "button", text: "Open the tablet" }) : null;
      if (tab) tab.onclick = () => ctx.open("tablet", { tablet: j.tablet });
      const mapBtn = j.markers.length ? h("button", { class: "linkish", type: "button", text: `On the map (${j.markers.length})` }) : null;
      if (mapBtn) mapBtn.onclick = () => ctx.open("map", { job: j.id });
      el.append(
        h("blockquote", { class: "claim" }, h("p", { text: `“${j.claim_text}”` }), h("footer", { text: `— ${store.nameOf(j.giver)}` })),
        kv([
          ...(goalWords(j.goal, store, j.markers[0]?.person) ? [["To do", goalWords(j.goal, store, j.markers[0]?.person)!] as [string, string]] : []),
          ["Reward", j.reward],
          ["By", j.deadline_label],
          ["Tablet", tab ?? "none given"],
          ["Where", j.markers.length ? h("span", {}, j.markers.map((m) => [m.person ? store.nameOf(m.person) : null, m.place ? store.nameOf(m.place) : null, store.nameOf(m.district)].filter(Boolean).join(", ")).join("; "), " ", mapBtn ?? "") : "nowhere marked yet"],
        ]),
      );
      const dossier = h("ol", { class: "dossier" });
      for (const d of j.dossier) dossier.append(h("li", {}, h("span", { class: "d-method", text: METHOD_WORD[d.method] ?? d.method }), h("p", { text: d.text }), h("p", { class: "source", text: `From ${d.source}` })));
      const parts = cardSections(j);
      if (parts.includes("found")) el.append(section("What you have found", j.dossier.length ? dossier : note("Nothing yet.")));
      if (parts.includes("errand")) {
        el.append(note("This is done by doing it: no tablet to read and nothing to report."));
        return el;
      }
      if (j.status === "offered") {
        el.append(actions(actBtn({ ctx, type: "accept_job", params: () => ({ job: j.id }), primary: true }), actBtn({ ctx, type: "decline_job", params: () => ({ job: j.id }) })));
        return el;
      }
      // investigate: a method and its target
      if (offered(av, "investigate")) {
        const m = methodOf.get(j.id) ?? defaultMethod(j);
        const mc = choiceRow({ label: "How", name: `inv-${j.id}`, value: m, options: METHODS.map(({ value, text }) => ({ value, text })), onChange: (x) => { methodOf.set(j.id, x); draw(); } });
        const spec = METHODS.find((x) => x.value === m)!;
        const people = [...new Set([...presentPeople(v), ...j.markers.map((x) => x.person).filter((x): x is string => !!x)])];
        const targets = [...people.map((id) => ({ value: id, text: store.nameOf(id) })), ...(v.player.place ? [{ value: v.player.place, text: store.nameOf(v.player.place) }] : []), ...(j.tablet ? [{ value: j.tablet, text: "the tablet" }] : [])];
        const pick = spec.needs === "person" ? select("Whom", people.map((id) => ({ value: id, text: store.nameOf(id) }))) : spec.needs === "target" ? select("What", targets) : null;
        const go = actBtn({ ctx, type: "investigate", label: "Investigate", primary: true, params: () => ({ job: j.id, method: m, ...(spec.needs === "person" && pick ? { person: pick.value } : {}), ...(spec.needs === "target" && pick ? { target: pick.value } : {}) }) });
        el.append(section("Investigate", mc.el, h("p", { class: "help-line", text: spec.hint }),
          h("div", { class: "row" }, pick ? h("label", { class: "field inline" }, h("span", { class: "field-label", text: spec.needs === "person" ? "Whom" : "What" }), pick) : null, go)));
      }
      // pressing the claim
      const seizeT = select("Seize", [{ value: "goods", text: "goods" }, { value: "person", text: "a person" }, { value: "field", text: "a field" }]);
      const orderK = select("An order to", ORDER_KINDS.map((k) => ({ value: k.value, text: k.text })));
      const searchFor = j.markers.find((x) => x.place)?.place ?? null;
      const here = v.player.place ? store.place(v.player.place) : null;
      const canSearch = !!here && placeOffers(here, v, "search");
      // what to look for: the commission's tablet, or a person it names (engine §17.4 `search.for`)
      const lookFor = select("Look for", [...(j.tablet ? [{ value: j.tablet, text: "the tablet" }] : []), ...j.markers.filter((m) => m.person).map((m) => ({ value: m.person!, text: store.nameOf(m.person!) }))]);
      el.append(section("Press the claim",
        actions(
          actBtn({ ctx, type: "demand", params: () => ({ job: j.id }) }),
        ),
        canSearch && lookFor.options.length ? h("div", { class: "row" }, h("label", { class: "field inline" }, h("span", { class: "field-label", text: `Search ${store.nameOf(v.player.place!)} for` }), lookFor), actBtn({ ctx, type: "search", params: () => ({ place: v.player.place!, for: lookFor.value }), confirm: "Search: press again" })) : null,
        canSearch ? note("Entering a house to search it without the judges' order is a wrong in law.") : null,
        offered(av, "request_order") ? h("div", { class: "row" }, h("label", { class: "field inline" }, h("span", { class: "field-label", text: "An order to" }), orderK), actBtn({ ctx, type: "request_order", params: () => ({ job: j.id, kind: orderK.value }) })) : null,
        offered(av, "seize") ? h("div", { class: "row" }, h("label", { class: "field inline" }, h("span", { class: "field-label", text: "Seize" }), seizeT), actBtn({ ctx, type: "seize", params: () => ({ job: j.id, target: seizeT.value }), confirm: "Seize: press again" })) : null,
        searchFor && searchFor !== v.player.place ? note(`To search ${store.nameOf(searchFor)}, go there first.`) : null,
      ));
      // report back and denounce
      let report: "recovered" | "void" | "false" | "failed" = "recovered";
      const rc = choiceRow({ label: "Your report", name: `rep-${j.id}`, value: report, options: [{ value: "recovered", text: "The debt is sound: recovered" }, { value: "void", text: "It is void" }, { value: "false", text: "The claim is false" }, { value: "failed", text: "I could not recover it" }], onChange: (x) => (report = x) });
      const who = select("Denounce", [...new Set([j.giver, ...presentPeople(v), ...j.markers.map((x) => x.person).filter((x): x is string => !!x)])].map((id) => ({ value: id, text: store.nameOf(id) })));
      el.append(section("Report back",
        rc.el,
        actions(actBtn({ ctx, type: "return_job", params: () => ({ job: j.id, report }), primary: true })),
        offered(av, "denounce") ? h("div", { class: "row" }, h("label", { class: "field inline" }, h("span", { class: "field-label", text: "Denounce" }), who), actBtn({ ctx, type: "denounce", params: () => ({ job: j.id, person: who.value }), confirm: "Denounce: press again" })) : null,
      ));
      return el;
    };

    const draw = () => {
      body.replaceChildren();
      const v = store.view;
      if (!v) return;
      // §5.7: what townspeople asked of the player, and how it stands (from the journal)
      const info = (id: string) => ctx.open("person", { person: id });
      // a taken request can be let go, anywhere, with a confirm (engine §24.5 drop)
      const reqs = requestsSection(store, info, (hook, confirm) => actBtn({ ctx, type: "answer_hook", params: () => ({ hook, choice: "drop" }), label: "Let it go", confirm }));
      const owed = favoursSection(store, info);
      if (reqs && params?.requests) body.append(reqs);
      if (!v.jobs.length) {
        body.append(note("No one has asked you to recover anything yet. Merchants at the quay and the assembly may offer commissions."));
      }
      for (const j of v.jobs) body.append(card(j, v));
      if (reqs && !params?.requests) body.append(reqs);
      if (owed) body.append(owed);
    };
    draw();
    return { body, update: draw };
  },
};
