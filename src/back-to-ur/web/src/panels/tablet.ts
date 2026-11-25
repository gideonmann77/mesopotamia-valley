// The tablet viewer (docs/client/README.md §5.6, §6, §7.1, §9, §10): a clay tablet with its signs
// set in Noto Sans Cuneiform and stamped into the clay. Known signs carry a dotted underline and a
// gloss card on hover or focus (sign, readings in italic, meaning, badge); unknown signs carry no
// gloss and no underline; unlisted words are wedge groups drawn in code. T shows two lines under
// each tablet line — transliteration and translation — revealing only what the view marks as
// readable (or heard); with nothing readable it says only "You cannot read this yet". F flips
// obverse and reverse. Seal impressions, the envelope (opened as an action, with cracks spreading
// and pieces falling away), damage and the tablet's ledger data follow the view. The toolbar holds
// Read, Ask someone to read it, Open the envelope, Break and Hide here (§7.1).

import { realExample } from "../ui/artifact.ts";
import type { GameEvent, View } from "../api.ts";
import type { LineFact } from "../../../engine/types/content.ts";
import type { ViewTablet } from "../../../engine/types/view.ts";
import { formatSilver, roleWords } from "../text/format.ts";
import { maskedTranslit, readability, signGloss, signLabel, translationOf, UNREADABLE, type Gloss, type KnownSign } from "../text/signs.ts";
import { badge } from "../ui/badge.ts";
import { actBtn, actions, btn, h, kv, section, select } from "../ui/kit.ts";
import { claySvg, crumbleSvg, flakeSvg, sealSceneSvg, unlistedSvg } from "../ui/tablet-render.ts";
import { renderTerms } from "../ui/terms-dom.ts";
import type { PanelContext, PanelSpec } from "./types.ts";
import type { Store } from "../store.ts";
import { tracer } from "../trace.ts";

export interface TabletParams { tablet?: string; event?: GameEvent; reading?: boolean }

type Side = "obverse" | "reverse" | "envelope";
const SIDE_WORD: Record<Side, string> = { obverse: "Front", reverse: "Back", envelope: "Envelope" };
const FACTS: [LineFact, string][] = [["kind", "What it is"], ["party", "The parties"], ["sum", "The sum"], ["date", "The date"], ["due", "When it is due"], ["clause", "Its terms"], ["witness", "The witnesses"], ["seal", "The seals"]];
export const KIND_WORDS: Record<string, string> = {
  loan: "a loan", receipt: "a receipt", sale: "a sale", lease: "a lease", partnership: "a partnership", pledge: "a pledge",
  verdict: "a verdict", no_claim: "a tablet of no claim", lost_certificate: "a certificate for a lost tablet", royal_pass: "the tablet of the king",
  letter: "a letter", exercise: "a school exercise",
};
const WHERE_WORDS: Record<string, string> = { carried: "carried with you", house: "kept at your house", hidden: "hidden", elsewhere: "elsewhere", lost: "lost" };

function sidesOf(t: ViewTablet): Side[] {
  const present = new Set(t.lines.map((l) => l.side));
  const out: Side[] = [];
  if (present.has("obverse") || (!present.has("envelope") && !present.size)) out.push("obverse");
  if (present.has("reverse")) out.push("reverse");
  if (present.has("envelope")) out.push("envelope");
  if (!out.length) out.push("obverse");
  return out;
}

export const tabletPanel: PanelSpec<TabletParams | undefined> = {
  id: "tablet",
  placement: "scene",
  className: "tablet-panel",
  title: (p, store) => {
    const t = store.view?.tablets.find((x) => x.id === p?.tablet) ?? store.view?.tablets[0];
    if (!t) return "Tablet";
    if (t.kind_known) return `Tablet: ${KIND_WORDS[t.kind_known] ?? t.kind_known}`;
    return t.physical.envelope.present && t.physical.envelope.intact ? "A sealed tablet" : "A tablet";
  },
  build(ctx, params) {
    const store = ctx.store;
    let tabletId = params?.tablet ?? store.view?.tablets[0]?.id ?? null;
    let side: Side | null = null;
    let showReading = !!params?.reading;
    let zoom = 1;
    let wasSealed: boolean | null = null;
    const body = h("div", { class: "panel-body tablet-view" });
    const bar = h("div", { class: "tablet-bar" });
    const stage = h("div", { class: "tablet-stage" });
    const card = h("div", { class: "gloss-card", role: "tooltip", hidden: "" });
    const tools = h("div", { class: "tablet-tools" });
    const facts = h("div", { class: "tablet-facts" });
    body.append(bar, stage, h("div", { class: "tablet-side" }, tools, facts));
    stage.append(card);
    let resize: ResizeObserver | null = null;
    let tabletEl: HTMLElement | null = null;

    const tablet = (): ViewTablet | null => store.view?.tablets.find((t) => t.id === tabletId) ?? null;
    const known = (): KnownSign[] => store.view?.literacy.known_signs ?? [];

    // ------------------------------------------------------------------ the tablet itself
    const signEl = (g: Gloss, seed: string): HTMLElement => {
      if (g.kind === "unlisted") {
        const el = h("span", { class: "sign unlisted", tabindex: "-1", role: "img", "aria-label": signLabel(g) });
        el.innerHTML = unlistedSvg(g.n, seed);
        return el;
      }
      if (g.kind === "damaged") {
        const el = h("span", { class: "sign damaged", tabindex: "-1", role: "img", "aria-label": signLabel(g) });
        el.innerHTML = flakeSvg(seed);
        return el;
      }
      const el = h("span", { class: g.kind === "known" ? "sign known" : "sign", tabindex: "-1", role: "img", "aria-label": signLabel(g), lang: "akk-Xsux" }, g.glyph);
      (el as HTMLElement & { gloss?: Gloss }).gloss = g;
      return el;
    };

    const showCard = (el: HTMLElement) => {
      const g = (el as HTMLElement & { gloss?: Gloss }).gloss;
      tracer.rec("tablet", { tablet: tabletId, what: "sign", sign: g && g.kind === "known" ? (g as { id?: string }).id ?? null : null });
      card.replaceChildren();
      if (!g || g.kind !== "known") {
        if (el.matches(":focus-visible") || el === document.activeElement) {
          card.append(h("p", { class: "gloss-none", text: el.getAttribute("aria-label") ?? "" }));
        } else {
          card.hidden = true;
          return;
        }
      } else {
        card.append(
          h("div", { class: "gloss-head" }, h("span", { class: "gloss-glyph", text: g.glyph, "aria-hidden": "true" }),
            h("div", {}, h("div", { class: "gloss-read" }, h("i", { text: g.translit })), h("div", { class: "gloss-mean", text: g.meaning }))),
          h("p", { class: "gloss-logo" }, ...renderTerms(store, g.reading)),
          h("p", { class: "gloss-src" }, badge(g.mark, false, false, g.source)),
        );
      }
      card.hidden = false;
      const sr = stage.getBoundingClientRect(), er = el.getBoundingClientRect();
      const cw = card.offsetWidth, ch = card.offsetHeight;
      let x = er.left - sr.left + stage.scrollLeft + er.width / 2 - cw / 2;
      x = Math.max(stage.scrollLeft + 4, Math.min(stage.scrollLeft + sr.width - cw - 4, x));
      let y = er.top - sr.top + stage.scrollTop - ch - 8;
      // never over the sign's own reading: if there is no room above, go below the whole line
      // (its transliteration and translation), not just below the sign
      const lr = (el.closest(".tline") ?? el).getBoundingClientRect();
      if (y < stage.scrollTop + 4) y = Math.max(er.bottom, lr.bottom) - sr.top + stage.scrollTop + 6;
      card.style.left = `${Math.round(x)}px`;
      card.style.top = `${Math.round(y)}px`;
    };
    const hideCard = () => (card.hidden = true);

    const drawTablet = () => {
      stage.replaceChildren(card);
      hideCard();
      resize?.disconnect();
      const t = tablet();
      if (!t) {
        stage.append(h("p", { class: "note", text: "You hold no tablets." }));
        return;
      }
      const sides = sidesOf(t);
      if (!side || !sides.includes(side)) side = sides[0];
      const sealed = t.physical.envelope.present && t.physical.envelope.intact;
      const isEnvelope = side === "envelope";
      const el = h("div", { class: `tablet${isEnvelope ? " envelope" : ""}`, "data-side": side, role: "group", "aria-label": `${isEnvelope ? "The envelope" : `The ${side} of the tablet`}${sealed ? "; the tablet is sealed inside" : ""}` });
      el.style.setProperty("--tz", String(zoom));
      const clay = h("div", { class: "clay-box" });
      const linesEl = h("div", { class: "tlines" });
      el.append(clay, linesEl);
      const kn = known();
      const lines = t.lines.filter((l) => l.side === side);
      const read = readability(t, kn);
      lines.forEach((l, i) => {
        const row = h("div", { class: "tline" });
        const signs = h("div", { class: "tsigns" });
        l.signs.forEach((s, k) => signs.append(signEl(signGloss(s, kn), `${t.id}:${side}:${i}:${k}`)));
        row.append(signs);
        if (showReading && read !== "none") {
          const tr = translationOf(l);
          row.append(
            h("div", { class: "t-translit", lang: "akk-Latn" }, h("i", { text: maskedTranslit(l, kn) })),
            h("div", { class: "t-trans" }, tr.text, tr.from ? h("span", { class: "heard", text: ` — as ${store.nameOf(tr.from)} read it` }) : ""),
          );
        }
        linesEl.append(row);
      });
      if (!lines.length) linesEl.append(h("p", { class: "t-empty", text: isEnvelope ? "The envelope is blank." : "This side is blank." }));
      if (showReading && read === "none") linesEl.append(h("p", { class: "t-unread", text: UNREADABLE }));
      // seal impressions roll across the envelope (or the reverse of a tablet without one)
      const sealSide: Side = t.physical.envelope.present ? "envelope" : sides.includes("reverse") ? "reverse" : "obverse";
      if (side === sealSide) t.seals.forEach((s, si) => {
        const band = h("div", { class: "seal-band", role: "group", "aria-label": `Seal impression ${si + 1}${s.owner_known ? `: ${store.nameOf(s.owner_known)}` : ""}` });
        const ins = h("div", { class: "seal-ins" });
        s.signs.forEach((x, k) => ins.append(signEl(signGloss(x, kn), `${t.id}:seal:${si}:${k}`)));
        if (!s.signs.length) ins.append(h("span", { class: "seal-blank", "aria-hidden": "true" }));
        const scene = h("div", { class: "seal-scene-box" });
        band.append(scene, ins);
        linesEl.append(band);
        requestAnimationFrame(() => {
          const r = scene.getBoundingClientRect();
          if (r.width) scene.innerHTML = sealSceneSvg(`${t.id}:${si}`, Math.round(r.width), Math.round(r.height));
        });
      });
      stage.append(el);
      tabletEl = el;
      // the clay is drawn to the laid-out size, with ruling between the lines
      const paint = () => {
        const w = Math.round(el.offsetWidth), hh = Math.round(el.offsetHeight);
        if (!w || !hh) return;
        const rules = [...linesEl.querySelectorAll<HTMLElement>(".tline")].slice(0, -1).map((r) => r.offsetTop + r.offsetHeight + linesEl.offsetTop + 2);
        clay.innerHTML = claySvg({ id: t.id, w, h: hh, envelope: isEnvelope, condition: isEnvelope ? (t.physical.envelope.intact ? t.physical.condition : "damaged") : t.physical.condition, rules, inset: 18 });
        for (const b of el.querySelectorAll<HTMLElement>(".seal-band")) {
          const sc = b.querySelector<HTMLElement>(".seal-scene-box")!;
          const r = sc.getBoundingClientRect();
          if (r.width) sc.innerHTML = sealSceneSvg(`${t.id}:${[...el.querySelectorAll(".seal-band")].indexOf(b)}`, Math.round(r.width), Math.round(r.height));
        }
      };
      paint();
      resize = new ResizeObserver(() => paint());
      resize.observe(el);
      // roving focus over the signs: one tab stop, arrows move
      const all = [...el.querySelectorAll<HTMLElement>(".sign")];
      if (all.length) all[0].tabIndex = 0;
      el.addEventListener("focusin", (e) => {
        const s = (e.target as HTMLElement).closest<HTMLElement>(".sign");
        if (s) showCard(s);
      });
      el.addEventListener("focusout", hideCard);
      el.addEventListener("mouseover", (e) => {
        const s = (e.target as HTMLElement).closest<HTMLElement>(".sign.known");
        if (s) showCard(s);
      });
      el.addEventListener("mouseleave", () => { if (!el.contains(document.activeElement)) hideCard(); });
      el.addEventListener("keydown", (e) => {
        const cur = (e.target as HTMLElement).closest<HTMLElement>(".sign");
        if (!cur) return;
        const i = all.indexOf(cur);
        let j = -1;
        if (e.key === "ArrowRight") j = i + 1;
        else if (e.key === "ArrowLeft") j = i - 1;
        else if (e.key === "Home") j = 0;
        else if (e.key === "End") j = all.length - 1;
        else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
          // the nearest sign on the next or previous line
          const line = cur.closest(".tline, .seal-band");
          const rows = [...el.querySelectorAll(".tline, .seal-band")];
          const target = rows[rows.indexOf(line!) + (e.key === "ArrowDown" ? 1 : -1)];
          const cand = target ? [...target.querySelectorAll<HTMLElement>(".sign")] : [];
          if (cand.length) {
            const x = cur.getBoundingClientRect().left;
            j = all.indexOf(cand.reduce((a, b) => (Math.abs(b.getBoundingClientRect().left - x) < Math.abs(a.getBoundingClientRect().left - x) ? b : a)));
          }
        }
        if (j >= 0 && j < all.length) {
          cur.tabIndex = -1;
          all[j].tabIndex = 0;
          all[j].focus();
          e.preventDefault();
          e.stopPropagation();
        }
      });
    };

    // ------------------------------------------------------------------ the bar: sides, flip, reading, zoom
    const drawBar = () => {
      bar.replaceChildren();
      const t = tablet();
      const v = store.view;
      if (v && v.tablets.length > 1) {
        const s = select("Tablet", v.tablets.map((x, i) => ({ value: x.id, text: `${i + 1}. ${x.kind_known ? KIND_WORDS[x.kind_known] ?? x.kind_known : x.physical.envelope.intact && x.physical.envelope.present ? "a sealed tablet" : "a tablet"} (${x.state_word})` })), tabletId ?? undefined);
        s.onchange = () => { tabletId = s.value; side = null; drawAll(); ctx.setTitle(tabletPanel.title({ tablet: tabletId }, store)); };
        bar.append(h("label", { class: "field inline" }, h("span", { class: "field-label", text: "Tablet" }), s));
      }
      if (!t) return;
      const sides = sidesOf(t);
      const tabs = h("div", { class: "seg tabs", role: "tablist", "aria-label": "Side" });
      for (const sd of sides) {
        const b = h("button", { class: "tab", type: "button", role: "tab", "aria-selected": String(sd === side), text: SIDE_WORD[sd] });
        b.onclick = () => turn(sd);
        tabs.append(b);
      }
      bar.append(tabs);
      if (sides.includes("obverse") && sides.includes("reverse")) bar.append(btn("Turn over (F)", () => flip()));
      const rd = h("button", { class: "btn toggle", type: "button", "aria-pressed": String(showReading), "data-id": "tablet-reading", text: "Reading (T)" });
      rd.onclick = () => toggleReading();
      bar.append(rd);
      const zm = h("div", { class: "zoom", role: "group", "aria-label": "Size of the tablet" });
      zm.append(btn("−", () => setZoom(zoom - 0.25), "step"), btn("+", () => setZoom(zoom + 0.25), "step"));
      (zm.children[0] as HTMLElement).setAttribute("aria-label", "Smaller");
      (zm.children[1] as HTMLElement).setAttribute("aria-label", "Larger");
      bar.append(zm);
    };

    const turn = (sd: Side) => {
      if (sd === side) return;
      const reduced = store.ui.reducedMotion || !!store.ui.shot;
      if (reduced || !tabletEl) {
        side = sd;
        drawAll();
        return;
      }
      tabletEl.classList.add("turning");
      setTimeout(() => {
        side = sd;
        drawAll();
        tabletEl?.classList.add("turned");
        requestAnimationFrame(() => requestAnimationFrame(() => tabletEl?.classList.remove("turned")));
      }, 150);
    };
    const flip = () => {
      tracer.rec("tablet", { tablet: tabletId, what: "flip" });
      const t = tablet();
      if (!t) return;
      const sides = sidesOf(t).filter((s) => s !== "envelope");
      if (sides.length < 2) return;
      turn(side === "obverse" ? "reverse" : "obverse");
    };
    const toggleReading = () => { showReading = !showReading; tracer.rec("tablet", { tablet: tabletId, what: "toggle", on: showReading }); drawBar(); drawTablet(); };
    const setZoom = (z: number) => { zoom = Math.max(0.75, Math.min(2, z)); drawTablet(); };

    // ------------------------------------------------------------------ actions (§7.1)
    const drawTools = () => {
      tools.replaceChildren();
      const t = tablet();
      if (!t) return;
      const v = store.view!;
      const p = () => ({ tablet: t.id });
      // engine §17.4 ask_reading: only a scribe or a priest reads; the fee is the scribe's reading
      const present = presentPeople(v, ctx);
      const readers = present.filter((id) => READER_ROLES.has(store.person(id)?.role ?? ""));
      const fee = (store.content?.services.find((x) => x.id === "service.scribe_reading")?.price_grains as number | undefined) ?? 10;
      const askSel = readers.length ? select("Whom to ask", readers.map((id) => ({ value: id, text: `${store.nameOf(id)}, ${roleWords(store.person(id)!.role)} (${store.person(id)!.role === "priest" ? `${formatSilver(fee)}, or free if the temple trusts you` : formatSilver(fee)})` }))) : null;
      const ask = askSel ? actBtn({ ctx, type: "ask_reading", params: () => ({ tablet: t.id, person: askSel.value }) }) : null;
      const sealed = t.physical.envelope.present && t.physical.envelope.intact;
      // B13: the king's tablet is never offered to break or hide; when he can read none of it,
      // closing is the first thing to do (Read stays, not first)
      const blind = readability(t, v.literacy.known_signs) === "none";
      const close = blind ? h("button", { class: "btn primary", type: "button", "data-id": "tablet-close", text: "Close" }) : null;
      if (close) close.onclick = () => ctx.close();
      const row = actions(
        close,
        actBtn({ ctx, type: "read", params: p, primary: !blind }),
        sealed ? actBtn({ ctx, type: "open_envelope", params: p }) : null,
        t.kings ? null : actBtn({ ctx, type: "break_tablet", params: p, confirm: "Break it: press again" }),
        t.kings ? null : actBtn({ ctx, type: "hide_tablet", params: p }),
      );
      tools.append(row);
      if (ask && askSel) tools.append(h("div", { class: "act-row" }, h("label", { class: "field inline" }, h("span", { class: "field-label", text: "Ask" }), askSel), ask));
      else tools.append(h("p", { class: "help-line", "data-id": "no-reader" }, noReaderLine(store, present, fee)));
      if (readability(t, v.literacy.known_signs) !== "full") tools.append(h("p", { class: "help-line", "data-id": "learn-signs" }, learnLine(store)));
      const help = h("p", { class: "help-line" }, "Known signs are underlined; hover or focus one to see its reading. The signs are drawn from a modern font, not an Ur scribe's hand: ");
      const link = h("button", { class: "linkish", type: "button", text: "about the sign shapes" });
      link.onclick = () => ctx.open("codex", { entry: "codex.sign_shapes" });
      help.append(link, ".");
      tools.append(help);
    };

    // ------------------------------------------------------------------ what can be made out
    const drawFacts = () => {
      facts.replaceChildren();
      const t = tablet();
      if (!t) return;
      const v = store.view!;
      const rows: [string, Node | string | null][] = [];
      rows.push(["What it is", t.kind_known ? KIND_WORDS[t.kind_known] ?? t.kind_known : "not yet made out"]);
      const read = FACTS.filter(([f]) => f !== "kind" && t.facts_read[f]).map(([, w]) => w.toLowerCase());
      const unread = FACTS.filter(([f]) => f !== "kind" && !t.facts_read[f]).map(([, w]) => w.toLowerCase());
      rows.push(["Made out", read.length ? read.join(", ") : "nothing yet"]);
      if (read.length) rows.push(["Not made out", unread.length ? unread.join(", ") : "—"]);
      const cr = v.credit.find((c) => c.tablet === t.id);
      if (cr) {
        rows.push([cr.role === "creditor" ? "Owed to you by" : "You owe", store.nameOf(cr.counterparty)]);
        if (cr.owed_grains !== undefined) rows.push(["Amount", formatSilver(cr.owed_grains)]);
        if (cr.due_label) rows.push(["Due", cr.due_label]);
        rows.push(["Standing", cr.status_word]);
      }
      const sealed = t.physical.envelope.present && t.physical.envelope.intact;
      rows.push(["The clay", [t.physical.condition === "intact" ? "whole" : t.physical.condition, t.physical.envelope.present ? (sealed ? "in its sealed envelope" : "its envelope opened") : "no envelope"].join("; ")]);
      rows.push(["Where", `${WHERE_WORDS[t.physical.where] ?? t.physical.where} (${t.state_word})`]);
      const sealList = h("ul", { class: "plain-list compact" });
      t.seals.forEach((s, i) => {
        const who = s.owner_known ? store.nameOf(s.owner_known) : "an owner you do not know";
        const formula = s.formula ? `, “${s.formula}”` : "";
        const match = s.matches_seen === true ? " — it matches the seal you have seen" : s.matches_seen === false ? " — it does not match the seal you have seen" : "";
        const li = h("li", { text: `Seal ${i + 1}: ${who}${formula}${match}` });
        const p = s.owner_known ? store.person(s.owner_known) : null;
        if (p) li.append(" ", badge(p.mark));
        sealList.append(li);
      });
      if (t.seals.length) rows.push(["Seals", sealList]);
      const heard = t.lines.filter((l) => l.heard);
      if (heard.length) rows.push(["Read to you", [...new Set(heard.map((l) => store.nameOf(l.heard!.from)))].join(", ")]);
      facts.append(section("What you can make out", kv(rows)));
      // §9: anything historical carries its badge — the tablet type's evidence is in the codex
      if (t.kind_known) facts.append(h("p", { class: "tablet-record" }, "Its wording ", badge("invented", false, false, `The wording of this tablet is composed for the game from Old Babylonian formulas found in the record.${realExample(t.kind_known)}`)));
    };

    const drawAll = () => {
      drawBar();
      drawTablet();
      drawTools();
      drawFacts();
    };
    drawAll();
    wasSealed = (() => { const t = tablet(); return t ? t.physical.envelope.present && t.physical.envelope.intact : null; })();

    /** The envelope is opened: cracks spread and pieces fall away, then the inner tablet. */
    const crumble = (then: () => void) => {
      const el = tabletEl;
      if (!el || store.ui.reducedMotion || store.ui.shot) return then();
      const w = el.offsetWidth, hh = el.offsetHeight;
      const ov = h("div", { class: "crumble-box" });
      ov.innerHTML = crumbleSvg(w, hh, tabletId ?? "t");
      el.append(ov);
      el.classList.add("crumbling");
      setTimeout(then, 1000);
    };

    return {
      body,
      onKey(e) {
        if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return false;
        const k = e.key.toLowerCase();
        if (k === "t") { toggleReading(); return true; }
        if (k === "f") { flip(); return true; }
        if (k === "+" || k === "=") { setZoom(zoom + 0.25); return true; }
        if (k === "-") { setZoom(zoom - 0.25); return true; }
        return false;
      },
      update() {
        const t = tablet();
        if (!t && store.view?.tablets.length) tabletId = store.view.tablets[0].id;
        const sealedNow = t ? t.physical.envelope.present && t.physical.envelope.intact : null;
        const opened = wasSealed === true && sealedNow === false;
        wasSealed = sealedNow;
        if (opened) crumble(() => { side = "obverse"; drawAll(); });
        else drawAll();
        ctx.setTitle(tabletPanel.title({ tablet: tabletId ?? undefined }, store));
      },
      dispose() { resize?.disconnect(); },
    };
  },
};

/** People present with the player: the one he is with, and those at his place (or in his street). */
export function presentPeople(v: View, _ctx?: PanelContext): string[] {
  const out = new Set<string>();
  if (v.player.with_person) out.add(v.player.with_person);
  if (v.here.person) out.add(v.here.person.id);
  // engine §5.4: someone waiting at the door stands in the street, not in here
  for (const p of v.district.people) if (p.place && p.place === v.player.place && !p.at_door) out.add(p.id);
  return [...out];
}


const READER_ROLES = new Set(["scribe", "priest"]);

/** Why no one here reads, and who would (engine §17.4 ask_reading). */
export function noReaderLine(store: Store, present: string[], fee: number): string {
  const here = present.map((id) => store.nameOf(id));
  const cannot = here.length ? `${here.join(" and ")} cannot read. ` : "";
  return `${cannot}A scribe reads a tablet aloud for ${formatSilver(fee)} (the scribes at the House of Tablets in the Old Quarter); a priest at a temple reads one too.`;
}

/** Where the signs are taught and what a session costs (engine §13.1 study). */
export function learnLine(store: Store): string {
  const school = store.place("place.school_house");
  const cost = (store.content?.services.find((x) => x.id === "service.school")?.price_grains as number | undefined) ?? 30;
  const teacher = store.person("person.awil_ilim");
  return `To read it yourself, learn the signs: ${teacher ? `${teacher.name} teaches` : "they teach"} at ${school?.name ?? "the school"}${school ? ` in ${store.district(school.district)?.name ?? "the Old Quarter"}` : ""}, ${formatSilver(cost)} a session, three signs at a time.`;
}
