// The here view (docs/client/README.md §5.0 rule 3, §7.1): the one view of where the player stands,
// opened on entering a place, from "Look around" and with `E` when nothing is in reach. Who is here
// (each a choice to talk), then the engine's verbs (engine §17.2 `here.verbs`) with their cost in
// time and silver, greyed with the reason when they cannot be done now, then the openers of other
// views. The rest of this note describes the older place card:
// It lists the place's services with their fees and per-unit from content and view, and the
// prompts the view offers here: Sleep and Rest at home or a lodging, Drink at a well, a healer,
// Repair at home, Hire and Rent, Work here (a watches stepper), Study and a tutor, the storage,
// the rites, the trade, the court, and Leave. Nothing is offered that the view does not offer.

import type { View } from "../api.ts";
import { formatBarley, formatSilver, roleWords } from "../text/format.ts";
import { sumEl } from "../ui/terms-dom.ts";
import { recordMark } from "../ui/record.ts";
import { promptLabel } from "../townsfolk.ts";
import { remediesAt, serviceInfo } from "../ui/content.ts";
import { offered } from "../ui/controls.ts";
import { rentChoices, placeOffers } from "../ui/offers.ts";
import { actBtn, h, kv, note, section, select, stepper } from "../ui/kit.ts";
import { presentPeople, KIND_WORDS } from "./tablet.ts";
import type { PanelSpec } from "./types.ts";

const HIRE_KINDS = new Set(["porter", "donkey", "donkey_driver", "labour", "boat", "plasterer", "witness"]);
const PER_WORDS: Record<string, string> = { night: "a night", day: "a day", use: "each time", tablet: "a tablet", month: "a month", trip: "a trip", watch: "a watch" };


/** A here verb as the view lists it, with its cost in words (§5.0 rule 3, rule 6). */
export interface HereChoice { verb: string; label: string; cost: string; ok: boolean; why: string | null; primary: boolean; action: { type: string; params: Record<string, unknown> } }

const WATCH_WORDS = ["", "a watch", "two watches", "three watches", "four watches", "five watches"];

/** The time a verb takes, in the words the choices use: "a while", "a watch", "two watches", "until dawn". */
export function timeWords(verb: string, moments: number): string {
  if (verb === "sleep") return "until dawn";
  if (moments <= 0) return "";
  if (moments < 6) return "a while";
  const w = Math.round(moments / 6);
  return WATCH_WORDS[w] ?? `${w} watches`;
}

/** The engine's here verbs (engine §17.2 `here.verbs`), each with its cost in time and silver. */
export function hereChoices(v: View): HereChoice[] {
  const verbs = (v.here as { verbs?: { verb: string; label: string; action: { type: string; params: Record<string, unknown> }; moments: number; grains: number; ok: boolean; why: string | null; primary: boolean }[] }).verbs ?? [];
  // §5.0 rule 3: Sleep is shown only when it can be done (never greyed, never in the morning)
  return verbs.filter((x) => x.verb !== "sleep" || x.ok).map((x) => ({
    verb: x.verb, label: x.label, ok: x.ok, why: x.why, primary: x.primary, action: x.action,
    // a verb that cannot be done now says why instead of what it would cost
    // (a cost the label already says, "Sleep until dawn", is not said twice)
    cost: x.ok ? [timeWords(x.verb, x.moments), x.grains > 0 ? formatSilver(x.grains) : ""].filter((w) => w && !(w === "until dawn" && x.label.includes(w))).join(", ") : "",
  }));
}

/** Talking with someone here goes through the game (it walks nowhere: approach, then the band). */
let talkTo: ((person: string, first?: { type: string; params: Record<string, unknown> }) => void) | null = null;
export function onHereTalk(f: (person: string, first?: { type: string; params: Record<string, unknown> }) => void) { talkTo = f; }

export const placePanel: PanelSpec<undefined> = {
  id: "place",
  title: (_p, store) => (store.view?.player.place ? store.nameOf(store.view.player.place) : store.view ? store.nameOf(store.view.district.id) : "Here"),
  // §5.1: the here view shares the band with the conversation; the city stays live
  placement: "band",
  modal: false,
  className: "place-panel",
  build(ctx) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body place" });
    let hireDays = 1, rentMonths = 1;
    /** the numbered choices, in order (1-9 choose) */
    let numbered: HTMLButtonElement[] = [];

    const draw = () => {
      body.replaceChildren();
      numbered = [];
      const v = store.view;
      if (!v) return;
      ctx.setTitle(placePanel.title(undefined, store));
      const av = v.actions_available;
      const placeId = v.player.place;
      const place = placeId ? (store.place(placeId) as unknown as { kind: string; mark: "attested" | "inferred" | "invented"; source?: string } | null) : null;
      const choice = (label: string, cost: string, opts: { id?: string; verb?: string; act?: string; primary?: boolean; ok?: boolean; why?: string | null; run: () => void | Promise<void> }) => {
        const n = numbered.length + 1;
        const b = h("button", { class: `choice here-choice${opts.primary ? " primary" : ""}`, type: "button" }, h("span", { class: "num", text: String(n) }), h("span", { class: "choice-label", text: label })) as HTMLButtonElement;
        if (cost) b.append(h("span", { class: "choice-hint", text: ` (${cost})` }));
        if (opts.id) b.dataset.id = opts.id;
        if (opts.verb) b.dataset.verb = opts.verb;
        if (opts.act) b.dataset.act = opts.act;
        if (opts.ok === false) {
          b.setAttribute("aria-disabled", "true");
          b.classList.add("greyed");
          if (opts.why) b.append(h("span", { class: "choice-why", text: ` — ${opts.why}` }));
          b.onclick = () => undefined;
        } else b.onclick = () => void opts.run();
        numbered.push(b);
        return h("li", {}, b);
      };
      if (place) {
        // the place's name with its record mark (§5.0 rule 4), the source written only "with sources"
        const name = h("p", { class: "place-kind" }, `${/^[aeiou]/.test(place.kind) ? "An" : "A"} ${roleWords(place.kind)} in ${store.nameOf(v.player.district)} `, recordMark(place.mark, place.source, "play", false, placeId));
        body.append(h("header", { class: "place-head" }, h("div", { class: "place-id" }, name, place.source ? h("p", { class: "source with-sources", text: place.source }) : "")));
        if (!presentPeople(v).length && v.here.empty) body.append(h("p", { class: "place-empty", "data-id": "place-empty", text: v.here.empty }));
      }
      // who is here, each a choice (§5.0 rule 3), a group set apart from what can be done here (§4 spacing)
      const people = h("ol", { class: "choices here-list here-people", "aria-label": "Who is here" });
      const list = h("ol", { class: "choices here-list here-verbs" });
      // C16: what can be done here comes first (it is never cut off below the people), then who is here
      const addPeople = () => {
        const ids = presentPeople(v);
        const labels = ids.map((id) => promptLabel(store.content, v, id, "Talk with", v.people_met.some((p) => p.id === id)));
        ids.forEach((id, i) => {
          // two alike carry his name ("Talk with Urdu, the priest")
          const twin = labels.filter((l) => l === labels[i]).length > 1;
          const label = twin ? labels[i].replace(/^Talk with (the |an? )?/, `Talk with ${store.nameOf(id)}, $1`).replace(/, $/, "") : labels[i];
          people.append(choice(label, "", { id: `here-talk-${id}`, run: () => talkTo?.(id) }));
        });
      };
      // the engine's verbs, with their costs and, greyed, why not
      for (const c of hereChoices(v)) {
        // a verb said to someone (the hand-over of an errand) is said in the conversation with him (§5.4)
        const to = c.verb === "give_errand" && typeof c.action.params.person === "string" ? c.action.params.person : null;
        list.append(choice(c.label, c.cost, { verb: c.verb, act: c.action.type, primary: c.primary, ok: c.ok, why: c.why, run: to && talkTo ? () => talkTo?.(to, c.action) : async () => { try { await ctx.act(c.action as never); } catch { /* inline */ } } }));
      }
      // the openers of other views the actions allow
      const pc = placeId ? store.place(placeId) : null;
      const at = (t: Parameters<typeof placeOffers>[2]) => placeOffers(pc, v, t);
      const home = offered(av, "repair_house");
      if (v.here.market.length && (at("buy") || at("sell"))) {
        const keeper = v.here.person?.id ?? presentPeople(v)[0];
        list.append(choice(keeper ? `Trade with ${store.nameOf(keeper)}` : "Trade", "", { id: "here-trade", verb: "trade", run: () => ctx.open("trade", { person: v.here.person?.id }) }));
      }
      if (at("store") || home || offered(av, "retrieve_tablet")) list.append(choice("Store and take", "", { id: "here-storage", verb: "store", run: () => ctx.open("storage", undefined) }));
      if (at("rite") && remediesAt(store, placeId).length) list.append(choice("Rites and offerings", "", { id: "here-rite", verb: "rite", run: () => ctx.open("rite", undefined) }));
      if (at("sue") || v.cases.length) list.append(choice("The court", "", { id: "here-court", verb: "court", run: () => ctx.open("court", undefined) }));
      if (at("seek_healer") && placeId) list.append(choice("See the healer", "", { verb: "seek_healer", act: "seek_healer", run: async () => { try { await ctx.act({ type: "seek_healer", params: { place: placeId } } as never); } catch { /* inline */ } } }));
      if (offered(av, "leave") && placeId) list.append(choice(`Leave ${store.nameOf(placeId)}`, "", { verb: "leave", act: "leave", run: async () => { try { await ctx.act({ type: "leave", params: {} }); ctx.close(); } catch { /* inline */ } } }));
      addPeople();
      body.append(list);
      if (people.children.length) body.append(people);
      // tutor, hire and rent keep their small forms
      if (at("tutor")) {
        const who = presentPeople(v);
        const tabs = v.tablets.filter((t) => t.physical.where === "carried");
        if (who.length && tabs.length) {
          const p = select("Tutor", who.map((id) => ({ value: id, text: store.nameOf(id) })));
          const t = select("On the tablet", tabs.map((x) => ({ value: x.id, text: x.kind_known ? KIND_WORDS[x.kind_known] ?? x.kind_known : "a tablet" })));
          body.append(section("Take a lesson", h("div", { class: "row" }, h("label", { class: "field" }, h("span", { class: "field-label", text: "Tutor" }), p), h("label", { class: "field" }, h("span", { class: "field-label", text: "On" }), t), actBtn({ ctx, type: "tutor", params: () => ({ person: p.value, tablet: t.value }) }))));
        }
      }
      if (v.here.services.length) {
        body.append(section("Services here", kv(v.here.services.map((s) => {
          const info = serviceInfo(store, s.service);
          const price = s.price_grains !== null ? formatSilver(s.price_grains) : s.price_sila !== null ? formatBarley(s.price_sila) : "by agreement";
          const amount = s.price_grains !== null ? { grains: s.price_grains } : s.price_sila !== null ? { sila: s.price_sila } : null;
          return [info.name, sumEl(store, `${price} ${PER_WORDS[s.per] ?? s.per}`, amount, { spend: false })];
        }))));
      }
      const hires = v.here.services.filter((s) => HIRE_KINDS.has(s.kind));
      if (at("hire") && hires.length) {
        const kind = select("Hire", hires.map((s) => ({ value: s.kind, text: serviceInfo(store, s.service).name })));
        const st = stepper({ label: "Days", value: hireDays, min: 1, max: 8, fmt: (n) => `${n} day${n > 1 ? "s" : ""}`, onChange: (n) => (hireDays = n) });
        body.append(section("Hire", h("div", { class: "row" }, h("label", { class: "field" }, h("span", { class: "field-label", text: "Whom" }), kind), st.el, actBtn({ ctx, type: "hire", params: () => ({ kind: kind.value, days: hireDays }) }))));
      }
      const rents = rentChoices(v.here.services);
      if (at("rent") && rents.length) {
        const what = select("Rent", rents);
        const st = stepper({ label: "Months", value: rentMonths, min: 1, max: 3, fmt: (n) => `${n} month${n > 1 ? "s" : ""}`, onChange: (n) => (rentMonths = n) });
        body.append(section("Rent", h("div", { class: "row" }, h("label", { class: "field" }, h("span", { class: "field-label", text: "What" }), what), st.el, actBtn({ ctx, type: "rent", params: () => ({ what: what.value, months: rentMonths }) }))));
      }
      const hired = v.player.carry.carriers.filter((c) => c.hire !== null);
      if (offered(av, "dismiss") && hired.length) {
        body.append(section("Hired", ...hired.map((c) => h("div", { class: "row" }, h("span", { text: roleWords(c.kind) }), actBtn({ ctx, type: "dismiss", params: () => ({ hire: c.hire }) })))));
      }
      if (!placeId && !numbered.length) body.append(note("You are in the street. Walk up to a door or a person, or press N for what is nearby."));
    };
    draw();
    return {
      body,
      update: draw,
      get initialFocus() { return numbered.find((b) => !b.classList.contains("greyed")) ?? undefined; },
      onKey(e) {
        if (/^[1-9]$/.test(e.key)) {
          const b = numbered[Number(e.key) - 1];
          if (b) { b.click(); return true; }
        }
        return false;
      },
    };
  },
};

export type { View };
