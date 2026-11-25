// The ending (docs/client/README.md §5.13, §7.1): not foreshadowed. Three stages:
//   carry    — what the player can take (capacity pictured as his own pack and, if owned, the
//              donkey's panniers; no boat), goods, tablets and people: Take, Leave, Hide, Ask to
//              come; Set out confirms. No timer.
//   death    — a single still scene (the lane at dusk, a closed door, a lamp set down), the same
//              for both causes, then the epilogue.
//   epilogue — pages, player-controlled, no auto-advance: the engine's plain past-tense lines,
//              then "What the record says": codex.coda and the spoiler entries, with badges and
//              sources. The heaven is never named or hinted.

import type { GameEvent } from "../api.ts";
import { tok } from "../palette.ts";
import { formatQty, formatSilver } from "../text/format.ts";
import { badge } from "../ui/badge.ts";
import { goodInfo } from "../ui/content.ts";
import { epiloguePages, flightEntries, flightRows, itemKey, type FlightEntry } from "../ui/ending-model.ts";
import { actBtn, btn, h, note, section, svgEl } from "../ui/kit.ts";
import { lampSvg, packSvg } from "../ui/pictures.ts";
import { emptiedCity, emptiedCityFigs, laneBackdrop, tableau } from "../ui/tableau.ts";
import { formatLoad } from "../text/format.ts";
import { renderTerms } from "../ui/terms-dom.ts";
import { KIND_WORDS } from "./tablet.ts";
import type { PanelSpec } from "./types.ts";

export type EndingStage = "carry" | "death" | "epilogue";
export interface EndingParams { stage?: EndingStage; event?: GameEvent; page?: number }

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
const DEATH_CAUSES = new Set(["death_wound", "death_sentence"]);

export const endingPanel: PanelSpec<EndingParams | undefined> = {
  id: "ending",
  title: (p, store) => {
    const st = p?.stage ?? (store.view?.phase === "ended" ? "epilogue" : "carry");
    return st === "carry" ? "What you will carry" : st === "death" ? "Dusk" : "The record of your stay";
  },
  placement: "scene",
  className: "ending-panel",
  build(ctx, params) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body ending" });
    let stage: EndingStage = params?.stage ?? (store.view?.phase === "ended" ? (DEATH_CAUSES.has(store.view.epilogue?.cause ?? "") ? "death" : "epilogue") : "carry");
    let page = params?.page ?? 0;
    let lastLine = params?.event?.text ?? "";

    const label = (e: FlightEntry): string => {
      const v = store.view!;
      // the engine's label, except for a tablet, which is named as the player knows it
      if (e.label && e.kind !== "tablet") return e.label;
      const i = e.item;
      if ("silver" in i) return `${formatSilver(i.qty)} of silver`;
      if ("lot" in i) {
        const l = v.player.inventory.find((x) => x.lot === i.lot);
        const g = l ? goodInfo(store, l.good) : null;
        return g ? `${g.name}${i.qty ?? l?.qty ? `, ${formatQty(g.unit, i.qty ?? l!.qty)}` : ""}` : i.lot;
      }
      if ("tablet" in i) {
        const t = v.tablets.find((x) => x.id === i.tablet);
        const cr = v.credit.find((c) => c.tablet === i.tablet);
        return `${t?.kind_known ? KIND_WORDS[t.kind_known] ?? t.kind_known : "a tablet"}${cr ? ` (${cr.role === "creditor" ? "owed by" : "owed to"} ${store.nameOf(cr.counterparty)})` : ""}`;
      }
      return store.nameOf(i.person);
    };

    const carry = () => {
      const v = store.view!;
      const f = v.flight;
      if (!f) { body.append(note("There is nothing to choose now.")); return; }
      const donkey = v.player.needs.donkey !== null;
      const pack = h("div", { class: "carry-load" }, svgEl(packSvg(f.load_milli / Math.max(1, f.capacity_milli), donkey), donkey ? "pack wide" : "pack"),
        h("p", {}, h("strong", { text: `Carrying ${formatLoad(f.load_milli, f.capacity_milli)} loads` }), donkey ? " — your pack and the donkey's panniers." : " — what you can carry on your back."));
      body.append(h("p", { class: "lead", text: "People are moving toward the quay and the gaps in the wall, bundles on their heads. Choose what goes with you." }), pack);
      // silver is taken in part: match it by kind, lots by lot id, others by the whole item
      const keyOf = (e: FlightEntry) => (e.kind === "silver" ? "silver" : "lot" in e.item ? `lot:${e.item.lot}` : itemKey(e.item));
      const takenE = flightEntries(f.taken);
      const taken = new Set(takenE.map(keyOf));
      const hidden = new Set(flightEntries(f.hidden).map(keyOf));
      const ul = h("ul", { class: "flight-list" });
      for (const e of flightRows(f)) {
        const k = keyOf(e);
        const state = taken.has(k) ? "taken" : hidden.has(k) ? "hidden" : "left";
        const row = h("li", { class: `fl-row st-${state}` },
          h("span", { class: "fl-name" }, h("span", { text: cap(label(e)) }), e.bulk_milli ? h("span", { class: "fl-bulk", text: ` · ${e.bulk_milli < 250 ? "light" : `${formatLoad(e.bulk_milli, 0).split(" of ")[0]} ${e.bulk_milli > 1250 ? "loads" : "load"}`}` }) : null as unknown as Node, h("span", { class: "fl-state", text: e.kind === "person" ? (state === "taken" ? "will come with you" : "not yet asked") : state === "taken" ? (e.kind === "silver" ? `you will take ${label(takenE.find((x) => x.kind === "silver")!)}` : "you will take it") : state === "hidden" ? "hidden here" : "left behind" })));
        const p = () => ({ item: e.item });
        const acts = h("span", { class: "fl-acts" });
        if (e.kind === "person") {
          // §5.13 a helped townsperson: why he is offered, and his answer in his own words
          if (e.why) row.append(h("span", { class: "fl-why", text: ` — ${e.why}` }));
          if (e.answer !== undefined) {
            row.append(h("p", { class: "fl-answer", "data-id": `answer-${(e.item as { person: string }).person}`, text: `“${e.answer}” — ${e.coming ? "will come with you" : "will not come"}` }));
          } else {
            const ask = actBtn({ ctx, type: "flight_ask", params: () => ({ person: (e.item as { person: string }).person }), label: "Ask to come" });
            if (ask) acts.append(ask);
          }
        } else {
          if (state !== "taken") { const b = actBtn({ ctx, type: "flight_take", params: p, label: "Take" }); if (b) acts.append(b); }
          if (state === "taken") { const b = actBtn({ ctx, type: "flight_leave", params: p, label: "Leave" }); if (b) acts.append(b); }
          if (state !== "hidden" && e.kind !== "silver") { const b = actBtn({ ctx, type: "flight_hide", params: p, label: "Hide" }); if (b) acts.append(b); }
        }
        row.append(acts);
        ul.append(row);
      }
      body.append(section("What you could take", ul));
      body.append(h("div", { class: "act-row" }, actBtn({ ctx, type: "flight_depart", params: () => ({}), primary: true, label: "Set out", confirm: "Set out now: press again" })));
      if (lastLine) body.append(h("p", { class: "note", role: "status", text: lastLine }));
    };

    const death = () => {
      const fig = h("figure", { class: "death-scene" });
      fig.innerHTML = `<svg viewBox="0 0 200 90" preserveAspectRatio="xMidYMid slice" role="img" aria-label="The lane at dusk, a closed door, a lamp set down">${laneBackdrop(200, 90, 80, true, true)}<g transform="translate(100 82) scale(.45)">${lampSvg(0, 0)}</g></svg>`;
      // the engine's words for the death, as the event or the epilogue gives them
      const words = lastLine || store.view?.epilogue?.lines?.[0] || "";
      body.append(fig, words ? h("p", { class: "death-words", role: "status", text: words }) : "", h("div", { class: "act-row" }, btn("Continue", () => { stage = "epilogue"; page = 0; draw(); }, "btn primary")));
    };

    const epilogue = () => {
      const v = store.view!;
      const ep = v.epilogue;
      if (!ep) { body.append(note("The record is not yet written.")); return; }
      const pages = epiloguePages(ep.lines, 64);
      const total = pages.length + 1;
      page = Math.min(page, total - 1);
      // appearance only: the epilogue is set as a quiet page under one fixed picture of the city
      const scene = h("figure", { class: "epi-scene" });
      scene.innerHTML = tableau(240, 70, emptiedCity(240, 70), emptiedCityFigs(240, 70), "Ur at dawn, emptied: smoke on the horizon, a last few people walking away down the road");
      const last = page >= pages.length;
      const box = h("div", { class: last ? "epi-page epi-record" : "epi-page", role: "region", "aria-live": "polite", "aria-label": `Page ${page + 1} of ${total}` });
      const orn = h("div", { class: "epi-orn", "aria-hidden": "true" });
      // a row of impressed wedges, as on the edge of a tablet
      orn.innerHTML = `<svg viewBox="0 0 90 10" width="135" height="15">${Array.from({ length: 7 }, (_, i) => { const x = 6 + i * 13; return `<path d="M${x} 2l5 3-5 3z" fill="${tok("clay-tablet-shadow").css()}"/><path d="M${x + 5} 5h4" stroke="${tok("clay-tablet-shadow").css()}" stroke-width="1"/>`; }).join("")}</svg>`;
      box.append(orn);
      if (page < pages.length) {
        for (const l of pages[page]) box.append(h("p", { text: l }));
      } else {
        box.append(h("h3", { class: "epi-h", text: "What the record says" }));
        const entries = [...(ep.coda ? [ep.coda] : []), ...((store.content?.codex ?? []) as unknown as { id: string; title: string; body: string; mark: "attested" | "inferred" | "invented"; source?: string; spoiler?: boolean }[]).filter((c) => c.spoiler && v.codex.unlocked.includes(c.id) && c.id !== ep.coda?.id)];
        for (const c of entries) box.append(h("article", { class: "coda" }, h("h4", {}, c.title === "What the record says" ? "" : c.title, " ", badge(c.mark, false, false, c.source, "reader")), ...c.body.split(/\n\n+/).map((p) => h("p", {}, ...renderTerms(store, p))), c.source ? h("p", { class: "source", text: `From the record: ${c.source}` }) : ""));
        if (!entries.length) box.append(note("The coda is not in this build's content."));
      }
      const prev = btn("Back", () => { page = Math.max(0, page - 1); draw(); });
      const next = btn(page < total - 1 ? "Next" : "Title", () => { if (page < total - 1) { page++; draw(); } else { location.hash = ""; location.reload(); } }, "btn primary");
      prev.disabled = page === 0;
      body.append(scene, box, h("div", { class: "act-row epi-nav" }, prev, h("span", { class: "pageno", text: `${page + 1} / ${total}` }), next));
      requestAnimationFrame(() => next.focus({ preventScroll: true }));
    };

    const draw = () => {
      body.replaceChildren();
      body.classList.toggle("epi-body", stage === "epilogue");
      if (!store.view) return;
      if (stage === "carry") carry();
      else if (stage === "death") death();
      else epilogue();
      ctx.setTitle(endingPanel.title({ stage }, store));
    };
    draw();
    return {
      body,
      update() {
        const v = store.view;
        // setting out (or dying) ends the carry stage: draw the next stage once; the epilogue then pages by itself
        const was = stage;
        if (v?.phase === "ended" && stage === "carry") stage = DEATH_CAUSES.has(v.epilogue?.cause ?? "") ? "death" : "epilogue";
        if (stage !== "epilogue" || was !== stage) { page = 0; draw(); }
      },
      onEvent(e) {
        lastLine = e.text;
        if (stage === "carry") draw();
        return true;
      },
      onKey(e) {
        if (stage !== "epilogue") return false;
        if (e.key === "ArrowRight") { (body.querySelector(".epi-nav .primary") as HTMLButtonElement | null)?.click(); return true; }
        if (e.key === "ArrowLeft") { (body.querySelector(".epi-nav .btn:not(.primary)") as HTMLButtonElement | null)?.click(); return true; }
        return false;
      },
    };
  },
};
