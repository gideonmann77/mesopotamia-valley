// People (docs/client/README.md §5.4 info card, §5.9 People view, §5.7 requests): who a person is
// (name with its meaning, title, home, the evidence badge and source line) and what the player has
// learned of him (the public line of his situation once heard, his latest words, the people he is
// tied to among those met), and the list of everyone met by district with where each was last
// seen and the latest words, the dead and departed shown as such. Built from the bundle, the view
// and the view's people_met, requests and favours (journal.ts); nothing the player has not been shown.

import type { Mark } from "../../../engine/types/content.ts";
import type { Store } from "../store.ts";
import type { JournalRequest } from "../journal.ts";
import { metByDistrict } from "../journal.ts";
import { who } from "../townsfolk.ts";
import { dateLabel } from "../ui/content.ts";
import { badge } from "../ui/badge.ts";
import { h, note, section } from "../ui/kit.ts";
import { requestCard } from "../ui/requests.ts";
import { watchWord } from "../text/format.ts";
import type { PanelSpec } from "./types.ts";

export interface InfoCard {
  id: string;
  name: string;
  meaning: string | null;
  title: string;
  home: string | null;
  mark: Mark;
  source: string | null;
  situation: string | null;
  words: string | null;
  ties: { id: string; name: string }[];
  fate: string | null;
  where: string | null;
  appearance: string;
  met: boolean;
}

const FATE_WORDS = { dead: "Dead, a neighbour told you", departed: "Gone from the city, a neighbour told you" } as const;

function whereWords(store: Store, seen: { district: string; place: string | null; day: number; watch: string } | null): string | null {
  if (!seen) return null;
  const at = seen.place ? placeWords(store, seen.place) : `in the street, ${store.nameOf(seen.district)}`;
  return `${at.replace(/^The /, "the ").replace(/^./, (c) => c.toUpperCase())}; ${dateLabel(store, seen.day).replace(/ · year.*$/, "")}, ${watchWord(seen.watch as never)}`;
}

/** A home or haunt in words: a place's name, or a spot's description up to its first ";". */
export function placeWords(store: Store, id: string): string {
  if (id.startsWith("spot.")) {
    const sp = store.content?.spots?.find((s) => s.id === id);
    return sp ? sp.what.split(";")[0].trim() : store.nameOf(id.split(".")[1] ? `district.${id.split(".")[1]}` : id);
  }
  return store.nameOf(id);
}

export function infoCard(store: Store, id: string): InfoCard {
  const w = who(store.content, id);
  const jp = store.journal.people[id];
  const v = store.view;
  const live = v?.district.people.find((p) => p.id === id);
  return {
    id,
    name: w?.name ?? store.nameOf(id),
    meaning: w?.meaning ?? null,
    title: live?.title || w?.title || "",
    home: w?.home ? placeWords(store, w.home) : null,
    mark: w?.mark ?? "invented",
    source: w?.source ?? null,
    situation: jp?.met ? (live?.met ? live.situation : null) ?? jp.situation : null,
    words: jp?.words ?? null,
    ties: (jp?.ties ?? []).map((t) => ({ id: t, name: store.nameOf(t) })).filter((t) => !t.name.startsWith("person.")),
    fate: jp?.fate ? FATE_WORDS[jp.fate] : null,
    where: whereWords(store, jp?.seen ?? null),
    appearance: w?.public.appearance ?? "",
    // met by the engine's word (people_met, or the person here with met set): never "not spoken" mid-talk
    met: !!jp?.met || !!live?.met || (v?.people_met ?? []).some((m) => m.id === id),
  };
}

export interface PeopleRow { id: string; name: string; title: string; where: string; words: string | null; fate: string | null; mark: Mark }

/** Everyone met, by district of last sighting (§5.9). */
export function peopleList(store: Store): { district: string; people: PeopleRow[] }[] {
  return metByDistrict(store.journal, (id) => store.nameOf(id)).map(([d, ps]) => ({
    district: d ? store.nameOf(d) : "Not seen since",
    people: ps.map((p) => {
      const c = infoCard(store, p.id);
      return { id: p.id, name: c.name, title: c.title, where: c.where ?? "", words: p.words, fate: c.fate, mark: c.mark };
    }),
  }));
}

/** The goal line of a request in Commissions (§5.7): what is left to do, plainly. */
export function requestLine(r: Pick<JournalRequest, "kind" | "status" | "person" | "target" | "goal"> & { reason?: JournalRequest["reason"] }, nameOf: (id: string) => string): string {
  const p = nameOf(r.person);
  const t = r.target && r.target !== r.person ? nameOf(r.target) : null;
  if (r.status === "asked") return `Asked of you; not yet answered. Speak with ${p} to answer.`;
  if (r.status === "done") return "Done.";
  if (r.status === "refused") return "You said no.";
  if (r.status === "failed") return "It came to nothing.";
  if (r.status === "lapsed") return r.reason === "dropped" ? "You let it go." : "Past doing now.";
  // the hook's own goal words (engine §24.5.3) when it has them
  const goal = r.goal?.trim().replace(/[.]$/, "");
  if (goal) return `Now: ${goal.charAt(0).toLowerCase()}${goal.slice(1)}.`;
  switch (r.kind) {
    case "find": return `Now: find ${t ?? "the one asked for"} and speak with them, then go back to ${p}.`;
    case "errand": return `Now: carry ${p}'s word to ${t ?? "the one named"}.`;
    case "quarrel": return `Now: speak for ${p} when the elders or judges next sit.`;
    case "rite": return `Now: be at the rite when it is held.`;
    case "loan": return `Now: lend ${t ?? p} the silver, before a scribe (Credit, with ${t ?? p}).`;
    default: return `Now: what you promised ${p}.`;
  }
}

const STATUS = { asked: "asked", taken: "your word given", done: "done", refused: "refused", lapsed: "lapsed", failed: "came to nothing" } as const;

export interface RequestRow { hook: string; person: string; state: string; words: string; deadline: string | null; reward: string; goal: string; elsewhere: string | null; canDrop: boolean; confirm: string }

/** §5.7 the view's requests as Commissions shows them: open ones first (the view's order). */
export function requestRows(store: Store): RequestRow[] {
  const v = store.view;
  const nameOf = (id: string) => store.nameOf(id);
  return (v?.requests ?? []).map((r) => {
    const j = store.journal.requests[r.id];
    const sex = who(store.content, r.person)?.sex === "f" ? "f" : "m";
    const card = requestCard({ id: r.id, kind: r.kind, grains: r.grains, good: r.good, target: r.target, label: r.label, goal: r.goal, place: r.place, qty: r.qty, favour: r.favour, reward_grains: r.reward_grains, reward_goods: r.reward_goods }, r.person, nameOf, sex);
    const open = r.status === "asked" || r.status === "taken";
    // a taken request whose target or place is in another district names that district
    const at = r.place ? (store.content?.places.find((p) => p.id === r.place)?.district ?? store.content?.spots?.find((x) => x.id === r.place)?.district) : r.target ? v?.district.people.find((p) => p.id === r.target) ? v.player.district : null : null;
    return {
      hook: r.id, person: r.person,
      state: r.status === "lapsed" && r.reason === "dropped" ? "let go" : STATUS[r.status as keyof typeof STATUS] ?? r.status,
      words: r.words, deadline: open ? `By ${r.until_label}` : null, reward: card.reward,
      goal: requestLine(j ?? { ...r, person: r.person, reason: r.reason }, nameOf),
      elsewhere: r.status === "taken" && at && at !== v?.player.district ? store.nameOf(at) : null,
      canDrop: r.status === "taken",
      confirm: `Let it go? ${store.nameOf(r.person)} will know you did not do it.`,
    };
  });
}

/** §5.7 Owed to you: the view's favours, who, what and how. */
export function favourRows(store: Store): { id: string; person: string; name: string; label: string; how: string }[] {
  return (store.view?.favours ?? []).map((f) => ({ id: f.id, person: f.person, name: store.nameOf(f.person), label: f.label, how: f.how }));
}

/** The requests section of Commissions (§5.7): open ones first, each with its goal line and a way to let it go. */
export function requestsSection(store: Store, openInfo: (id: string) => void, drop?: (hook: string, confirm: string) => HTMLElement | null): HTMLElement | null {
  const rs = requestRows(store);
  if (!rs.length) return null;
  const full = rs.filter((r) => r.canDrop).length >= 3;
  return section(full ? "Asked of you in the town — you have promises enough to keep: three." : "Asked of you in the town",
    ...rs.map((r) => {
      const card = h("div", { class: `req-card`, "data-id": `request-${r.hook}` },
        h("div", { class: "req-head" }, personLink(store, r.person, openInfo), h("span", { class: "req-status", text: ` · ${r.state}` })),
        r.words ? h("p", { class: "req-words", text: `“${r.words}”` }) : null,
        r.deadline ? h("p", { class: "req-deadline", text: r.deadline }) : null,
        h("p", { class: "req-reward", text: `In return: ${r.reward}.` }),
        h("p", { class: "req-goal", "data-id": `goal-${r.hook}`, text: r.goal }),
        r.elsewhere ? h("p", { class: "req-where", text: `In ${r.elsewhere.replace(/^The /, "the ")}.` }) : null,
      );
      const b = r.canDrop && drop ? drop(r.hook, r.confirm) : null;
      if (b) { b.dataset.id = `drop-${r.hook}`; b.classList.add("req-drop"); card.append(b); }
      return card;
    }));
}

/** §5.7 Owed to you: shown only when something is owed. */
export function favoursSection(store: Store, openInfo: (id: string) => void): HTMLElement | null {
  const fs = favourRows(store);
  if (!fs.length) return null;
  return section("Owed to you", ...fs.map((f) => h("div", { class: "favour-card", "data-id": `favour-${f.id}` },
    h("div", { class: "req-head" }, personLink(store, f.person, openInfo)),
    h("p", { class: "favour-label", text: f.label }),
    h("p", { class: "favour-how", text: f.how }),
  )));
}

/** A person's name as a link to his info card (§5.4). */
export function personLink(store: Store, id: string, open: (id: string) => void): HTMLElement {
  const b = h("button", { type: "button", class: "person-link", "data-id": `info-${id}`, text: store.nameOf(id) });
  b.onclick = () => open(id);
  return b;
}

export const personPanel: PanelSpec<{ person: string }> = {
  id: "person",
  title: () => "Who they are",
  placement: "sheet",
  className: "person-panel",
  build(ctx, params) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body person-card" });
    // (the nameplate and `about` links record where it was opened from; the panel records it was)
    const draw = () => {
      const c = infoCard(store, params.person);
      body.replaceChildren();
      body.append(...[
        h("div", { class: "pc-name" }, h("span", { class: "name", text: c.name }), badge(c.mark, false, true, c.source, "reader", c.id)),
        c.meaning ? h("p", { class: "pc-meaning", text: `The name means “${c.meaning.replace(/^["“]|["”]$/g, "")}”.` }) : null,
        h("p", { class: "pc-title", text: [c.title, c.home ? `of ${c.home.replace(/^The /, "the ")}` : null].filter(Boolean).join(", ") }),
        c.fate ? h("p", { class: "pc-fate", text: `${c.fate}.` }) : null,
        c.appearance ? h("p", { class: "pc-appearance", text: c.appearance }) : null,
        section("What you have learned",
          c.situation ? h("p", { class: "pc-situation", text: c.situation }) : null,
          c.words ? h("p", { class: "pc-words", text: `Last said to you: “${c.words}”` }) : null,
          c.where ? h("p", { class: "pc-where", text: `Last seen: ${c.where}.` }) : null,
          !c.situation && !c.words && !c.where ? note(c.met ? "You have met; they have told you nothing of themselves yet." : "Nothing yet: you have not spoken with them.") : null,
        ),
        c.ties.length ? section("Tied to", h("ul", { class: "pc-ties" }, ...c.ties.map((t) => h("li", {}, personLink(store, t.id, (id) => ctx.open("person", { person: id })))))) : null,
        c.source ? h("p", { class: "source", text: `From the record: ${c.source}` }) : null,
      ].filter((x): x is HTMLElement => !!x));
    };
    draw();
    return { body, update: draw };
  },
};

export const peoplePanel: PanelSpec<undefined> = {
  id: "people",
  title: () => "People",
  placement: "sheet",
  className: "people-panel",
  build(ctx) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body people" });
    const draw = () => {
      const groups = peopleList(store);
      body.replaceChildren();
      if (!groups.length) { body.append(note("You have spoken with no one yet. Everyone in the town can be spoken with: walk up and press E.")); return; }
      for (const g of groups) body.append(section(g.district, h("ul", { class: "people-list" }, ...g.people.map((r) => h("li", { class: `pp-row${r.fate ? " pp-gone" : ""}`, "data-id": `person-${r.id}` },
        h("div", { class: "pp-head" }, personLink(store, r.id, (id) => ctx.open("person", { person: id })), badge(r.mark, false, true, null, "reader"), h("span", { class: "pp-title", text: r.title ? `, ${r.title}` : "" })),
        r.fate ? h("p", { class: "pp-fate", text: `${r.fate}.` }) : h("p", { class: "pp-where", text: r.where ? `Last seen: ${r.where}` : "" }),
        r.words ? h("p", { class: "pp-words", text: `“${r.words}”` }) : null,
      )))));
    };
    draw();
    return { body, update: draw };
  },
};
