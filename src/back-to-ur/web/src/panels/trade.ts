// The trade panel (docs/client/README.md §5.5): built around the pictured balance. The good on
// offer sits in the left pan, the price as weight stones in the right; beside it the good's name
// with its badge, a quantity stepper in the good's lot, the counterpart's quote as text, what the
// player holds and can carry, Haggle (three steps; words flip when selling), Weights (theirs
// always; own true / own other only when owned — drawn identically), Check the weights when the
// view offers it, and Buy / Sell / Leave. The client shows the engine's quote; it never computes a
// price or a refusal. Trade events arrive as a result line under the scale.

import type { GameEvent } from "../api.ts";
import { formatLoad, formatQty, formatSilver } from "../text/format.ts";
import { badge } from "../ui/badge.ts";
import { goodInfo, type GoodInfo } from "../ui/content.ts";
import { offered } from "../ui/controls.ts";
import { actBtn, actions, btn, choiceRow, h, numberKeys, section, stepper, svgEl } from "../ui/kit.ts";
import { Beam, goodKind, goodSvg, scaleSvg, stonesSvg } from "../ui/scale.ts";
import { packSvg } from "../ui/pictures.ts";
import { scaleTilt } from "../ui/weights.ts";
import { quoteFor as quote } from "../ui/offers.ts";
import { carriedList, favourLine, panLoad, refusedResult, resultWith, tiltWords, withFavour } from "../ui/trade-help.ts";
import { errandTrade } from "../ui/offers.ts";
import { firsts, sumEl } from "../ui/terms-dom.ts";
import type { PanelSpec } from "./types.ts";

export interface TradeParams { person?: string; mode?: "buy" | "sell"; good?: string }

type Entry = { good: string; ask: [number, number, number]; bid: [number, number, number]; per_qty: number; refused: boolean };

const HAGGLE_BUY = ["Their price", "Offer a little less", "Offer much less"];
const HAGGLE_SELL = ["Their price", "Ask a little more", "Ask much more"];
/** Said once per game at the first scale (§5.5): whose stones are in the pan, and what checking them does. */
export const WEIGHTS_LINE = "These are the seller's own stones. Doubt them? Weigh them against true stones where the standard weights are kept, or against your own set; it takes a watch.";

export const tradePanel: PanelSpec<TradeParams | undefined> = {
  id: "trade",
  placement: "scene",
  className: "trade-panel",
  title: (p, store) => {
    const who = p?.person ?? store.view?.here.person?.id ?? store.view?.player.with_person;
    return who ? `Trade with ${store.nameOf(who)}` : `Trade at ${store.nameOf(store.view?.here.place ?? "")}`;
  },
  build(ctx, params) {
    const store = ctx.store;
    // a good chosen by name that the player carries and they buy opens on selling it (§11 `trade:{good}`)
    const sellsHere = (good: string) => (store.view?.player.inventory ?? []).some((i) => i.good === good && i.where === "carried") && (store.view?.here.market ?? []).some((e) => e.good === good && e.bid.some((x) => x > 0));
    // §5.5: with nothing chosen, the view opens on what an open errand asks (the tin to sell, the bread to buy)
    const asked = !params?.good && !params?.mode && store.view ? errandTrade(store.view) : null;
    let mode: "buy" | "sell" = params?.mode ?? asked?.mode ?? (params?.good && sellsHere(params.good) ? "sell" : "buy");
    let goodId: string | null = params?.good ?? asked?.good ?? null;
    let haggle: 0 | 1 | 2 = 0;
    let weights: "theirs" | "own_true" | "own_false" = "theirs";
    let qty = 1;
    let phase: "quote" | "struck" | "refused" = "quote";
    let resultText = "";
    let weightsLine: boolean | null = null;
    /** the measure notes this panel has shown, kept while it is redrawn */
    const notesHeld = new Map<string, boolean>();

    const body = h("div", { class: "panel-body trade" });
    const scaleBox = h("figure", { class: "scale-box" });
    const stoneLegend = h("figcaption", { class: "stone-legend" });
    const result = h("p", { class: "trade-result", role: "status", "aria-live": "polite", "data-id": "trade-result" });
    // §5.5 a price favour held in this district, said before the purchase; the favour used, before the bought line
    const favour = h("p", { class: "favour-line", "data-id": "favour-line" });
    let favourUsedText: string | null = null;
    const tilt = h("p", { class: "tilt-words", "data-id": "tilt" });
    const left = h("div", { class: "trade-left" });
    const detail = h("div", { class: "trade-detail" });
    const list = h("div", { class: "trade-list" });
    const right = h("div", { class: "trade-right" }, detail);
    left.append(scaleBox, tilt, favour, result, list);
    body.append(left, right);
    let beam: Beam | null = null;

    const market = (): Entry[] => store.view?.here.market ?? [];
    const held = (good: string) => (store.view?.player.inventory ?? []).filter((i) => i.good === good && i.where === "carried").reduce((a, i) => a + i.qty, 0);
    const buyable = () => market().filter((e) => e.ask.some((x) => x > 0));
    const sellable = () => market().filter((e) => e.bid.some((x) => x > 0) && held(e.good) > 0);
    const rows = () => (mode === "buy" ? buyable() : sellable());
    const entry = () => market().find((e) => e.good === goodId) ?? null;

    let struck: { good: string; qty: number; grains: number } | null = null;
    const quoteFor = (e: Entry, h0: number) => (mode === "buy" ? e.ask[h0] : e.bid[h0]);
    /** the stones for the chosen quantity: exact for per_qty, otherwise "about" by §17.2 */
    const totalFor = (e: Entry, g: GoodInfo) => {
      const q = quoteFor(e, haggle);
      // once struck, the pan holds the sum the engine weighed out (engine §17.3 bought/sold grains)
      const q0 = phase === "struck" && struck && struck.good === e.good && struck.qty === qty ? { grains: struck.grains, exact: true } : quote(e, mode, haggle, qty);
      // #60: while a price favour will be used, the pan holds the price less its tenth
      const grains = phase === "struck" ? q0.grains : withFavour(q0.grains, mode === "buy" && !!favourLine(store));
      const exact = q0.exact;
      return { grains, exact, per: `${formatSilver(q)} for ${formatQty(g.unit, e.per_qty)}` };
    };

    const drawScale = () => {
      const e = entry();
      const g = e ? goodInfo(store, e.good) : null;
      const t = e && g ? totalFor(e, g) : null;
      const label = e && g && t
        ? `The balance: ${formatQty(g.unit, qty)} of ${g.name} in the left pan; ${t.exact ? "" : "about "}${formatSilver(t.grains)} in weight stones in the right pan.`
        : "The balance, empty.";
      const load = e && g ? panLoad(g.unit, qty, g.lot) : { copies: 1, mark: null };
      scaleBox.innerHTML = scaleSvg({ good: e?.good ?? null, grains: t?.grains ?? 0, label, copies: load.copies, mark: load.mark });
      scaleBox.append(stoneLegend);
      const stones = t ? stonesSvg(t.grains).labels : [];
      stoneLegend.textContent = stones.length ? `In the pan: ${stones.join(" · ")}` : "Choose a good to weigh.";
      beam = new Beam(scaleBox.querySelector("svg")!, () => store.ui.reducedMotion || !!store.ui.shot);
      const asked = e ? quoteFor(e, 0) : 0, offeredG = e ? quoteFor(e, haggle) : 0;
      beam.set(scaleTilt(e ? phase : "idle", asked, offeredG));
      tilt.textContent = tiltWords(e ? phase : "idle", haggle, mode);
    };

    const drawDetail = () => {
      detail.replaceChildren();
      const v = store.view;
      if (!v) return;
      const tabs = h("div", { class: "seg tabs", role: "tablist", "aria-label": "Buy or sell" });
      for (const m of ["buy", "sell"] as const) {
        const b = h("button", { class: "tab", type: "button", role: "tab", "aria-selected": String(mode === m), "data-id": `mode-${m}`, text: m === "buy" ? "Buy from them" : "Sell to them" });
        b.onclick = () => { mode = m; goodId = null; phase = "quote"; drawAll(); };
        tabs.append(b);
      }
      detail.append(tabs);
      const e = entry();
      if (!e) {
        detail.append(h("p", { class: "note", text: rows().length ? "Choose a good from the list." : mode === "buy" ? "Nothing is offered for sale here now." : "They buy nothing you carry." }));
        return;
      }
      const g = goodInfo(store, e.good);
      // §5.0 rule 4: the good's record mark beside its name; the source written only "with sources"
      const name = h("h3", { class: "good-name" }, h("span", { text: g.name }), " ", badge(g.mark, false, false, g.source, "play", g.id));
      detail.append(name);
      if (g.source) detail.append(h("p", { class: "source with-sources", "data-id": "source", text: g.source }));
      if (e.refused) {
        detail.append(h("p", { class: "note strong", text: "They will not deal with you in this." }));
      }
      const t = totalFor(e, g);
      const perEl = () => h("strong", { class: "quote-v" }, sumEl(store, t.per, { grains: quoteFor(e, haggle) }, { held: notesHeld }));
      const quote = h("p", { class: "quote", "data-id": "quote" }, h("span", { class: "quote-k", text: mode === "buy" ? "They ask" : "They offer" }), " ", perEl());
      detail.append(quote);
      // quantity in the good's lot
      const maxQ = mode === "sell" ? held(e.good) : Math.max(g.lot, g.lot * 50);
      qty = Math.max(g.lot, Math.min(qty - (qty % g.lot) || g.lot, maxQ));
      const st = stepper({ label: "Quantity", value: qty, min: g.lot, max: Math.max(g.lot, maxQ), step: g.lot, fmt: (n) => formatQty(g.unit, n), onChange: (n) => { qty = n; phase = "quote"; drawScale(); drawTotal(); } });
      const total = h("p", { class: "total" });
      const drawTotal = () => {
        const tt = totalFor(e, g);
        total.replaceChildren(h("span", { class: "quote-k", text: "On the scale" }), " ", h("strong", {}, sumEl(store, `${tt.exact ? "" : "about "}${formatSilver(tt.grains)}`, { grains: tt.grains }, { spend: false })));
      };
      drawTotal();
      detail.append(h("div", { class: "row" }, h("span", { class: "field-label", text: "How much" }), st.el), total);
      // haggle
      const words = mode === "buy" ? HAGGLE_BUY : HAGGLE_SELL;
      const hg = choiceRow<0 | 1 | 2>({
        label: "Haggle", name: "haggle", value: haggle,
        options: [0, 1, 2].map((n) => ({ value: n as 0 | 1 | 2, text: words[n] })),
        onChange: (n) => { haggle = n; phase = "quote"; drawScale(); drawTotal(); quote.lastElementChild!.replaceWith(h("strong", { class: "quote-v" }, sumEl(store, totalFor(e, g).per, { grains: quoteFor(e, haggle) }, { held: notesHeld }))); },
      });
      // weights: theirs always; own sets only when owned
      const owned = v.player.weights_owned ?? [];
      const wopts: { value: typeof weights; text: string }[] = [{ value: "theirs", text: "Their weights" }];
      if (owned.includes("true_set")) wopts.push({ value: "own_true", text: "My weights" });
      if (owned.includes("false_set")) wopts.push({ value: "own_false", text: "My other weights" });
      if (!wopts.some((o) => o.value === weights)) weights = "theirs";
      const wg = choiceRow({ label: "Whose weights", name: "weights", value: weights, options: wopts, onChange: (w) => (weights = w) });
      detail.append(h("div", { class: "field-block" }, h("span", { class: "field-label", text: "Haggle" }), hg.el));
      detail.append(h("div", { class: "field-block" }, h("span", { class: "field-label", text: "Weights in the pan" }), wg.el));
      // the first time at a scale, a line in the world's voice says whose stones these are and what checking does
      if (weightsLine === null) weightsLine = firsts(store).take("weights_line");
      if (weightsLine) detail.append(h("p", { class: "world-line", "data-id": "weights-line", text: WEIGHTS_LINE }));
      // what is held and carried
      const carry = v.player.carry;
      const pack = h("div", { class: "holding" }, svgEl(packSvg(carry.load_milli / Math.max(1, carry.capacity_milli)), "pack"),
        h("div", {},
          h("div", { text: `You hold ${held(e.good) ? formatQty(g.unit, held(e.good)) : "none"} of this.` }),
          h("div", {}, "Silver: ", sumEl(store, formatSilver(v.player.silver_grains), { grains: v.player.silver_grains }, { spend: false }), "."),
          h("div", { "data-id": "carrying" }, `Carrying ${formatLoad(carry.load_milli, carry.capacity_milli)} loads: ${carriedList(v.player.inventory ?? [], (gd) => goodInfo(store, gd))}.`)));
      detail.append(pack);
      const verb = mode === "buy" ? "buy" : "sell";
      const go = actBtn({
        ctx, type: verb, primary: true,
        params: () => ({ good: e.good, qty, haggle, weights }),
      });
      // §5.5: where food is sold and eaten, "Buy and eat" eats it at the counter (engine buy with eat)
      const pc = v.player.place ? store.place(v.player.place) as unknown as { actions?: string[] } | null : null;
      const food = !!(store.content?.goods.find((x) => x.id === e.good) as { food?: unknown } | undefined)?.food;
      const eat = mode === "buy" && food && !!pc?.actions?.includes("eat") ? actBtn({ ctx, type: "buy", label: "Buy and eat", params: () => ({ good: e.good, qty, haggle, weights, eat: true }) }) : null;
      // its own act name, so "buy" names the plain Buy alone
      if (eat) { eat.dataset.id = "buy-eat"; eat.dataset.act = "buy-eat"; }
      const check = actBtn({ ctx, type: "check_weights", params: () => (store.view?.here.person ? { person: store.view.here.person.id } : {}) });
      const leave = btn("Leave", () => ctx.close(), "btn quiet");
      if (go && e.refused) go.disabled = true;
      detail.append(actions(go, eat, check, leave));
      if (!offered(v.actions_available, verb)) detail.append(h("p", { class: "note", text: mode === "buy" ? "Buying is not open to you here now." : "Selling is not open to you here now." }));
    };

    const drawList = () => {
      list.replaceChildren();
      const items = rows();
      if (!goodId && items.length) goodId = items[0].good;
      const ol = h("ol", { class: "goods", "aria-label": mode === "buy" ? "Goods for sale" : "Goods you can sell" });
      items.forEach((e, i) => {
        const g = goodInfo(store, e.good);
        const b = h("button", { class: "choice good-row", type: "button", "aria-pressed": String(e.good === goodId) },
          h("span", { class: "num", text: i < 9 ? String(i + 1) : "" }),
          svgEl(`<svg viewBox="-40 -52 80 60">${goodSvg(goodKind(e.good), e.good)}</svg>`, "good-ico"),
          h("span", { class: "good-n" }, h("span", { text: g.name }), " ", badge(g.mark, true)),
          h("span", { class: "good-q" }, sumEl(store, `${formatSilver(mode === "buy" ? e.ask[0] : e.bid[0])} / ${formatQty(g.unit, e.per_qty)}`, null)));
        b.dataset.id = e.good;
        b.onclick = () => { goodId = e.good; qty = g.lot; haggle = 0; phase = "quote"; resultText = ""; drawAll(); (list.querySelector(`[aria-pressed="true"]`) as HTMLElement | null)?.focus(); };
        ol.append(h("li", {}, b));
      });
      list.append(section(mode === "buy" ? "For sale here" : "What they will buy", items.length ? ol : null));
      // the highlighted row is the selected one: it takes the focus and is scrolled into view
      selected = list.querySelector<HTMLElement>(`[aria-pressed="true"]`);
      // scroll the goods list itself (never the whole panel) so the selected row is in view
      const sel = selected, ol2 = list.querySelector<HTMLElement>(".goods");
      const reveal = () => {
        if (!sel || !ol2 || !ol2.isConnected || ol2.scrollHeight <= ol2.clientHeight) return;
        const top = sel.closest("li")!.offsetTop, bottom = top + sel.offsetHeight; // the list is the offset parent
        if (top < ol2.scrollTop) ol2.scrollTop = top;
        else if (bottom > ol2.scrollTop + ol2.clientHeight) ol2.scrollTop = bottom - ol2.clientHeight;
      };
      // once the panel is in the page (it is built before it is mounted)
      setTimeout(reveal, 0);
      requestAnimationFrame(reveal);
    };
    let selected: HTMLElement | null = null;

    const drawAll = () => {
      drawList();
      drawDetail();
      drawScale();
      result.textContent = resultText;
      const fl = mode === "buy" ? favourLine(store) : null;
      favour.textContent = fl ?? "";
      favour.hidden = !fl;
    };
    drawAll();

    return {
      body,
      initialFocus: selected ?? undefined,
      onKey: (ev) => numberKeys(list)(ev),
      update() {
        // a new view: keep the selection if the good is still on offer
        if (goodId && !rows().some((e) => e.good === goodId)) goodId = null;
        const keepPhase = phase;
        drawList();
        drawDetail();
        drawScale();
        if (keepPhase === "struck") beam?.to(0, true);
        result.textContent = resultText;
        const fl = favourLine(store);
        favour.textContent = fl ?? "";
        favour.hidden = !fl;
      },
      onRefusal(line: string, a: { type: string }) {
        if (a.type !== "buy" && a.type !== "sell") return false;
        resultText = refusedResult(a.type, line);
        result.textContent = resultText;
        return true;
      },
      onEvent(e: GameEvent) {
        if (e.type === "favour_used") { favourUsedText = e.text; result.textContent = e.text; return true; }
        if (!["bought", "sold", "haggle_refused", "cheated_noticed", "weights_checked", "false_weights_detected", "spoiled"].includes(e.type)) return false;
        resultText = e.type === "bought" ? resultWith(favourUsedText, e.text) : e.text;
        favourUsedText = null;
        result.textContent = resultText;
        if (e.type === "bought" || e.type === "sold") {
          phase = "struck";
          const d = e.data as { good?: string; qty?: number; grains?: number };
          struck = typeof d.grains === "number" && d.good && typeof d.qty === "number" ? { good: d.good, qty: d.qty, grains: d.grains } : null;
          // start from the quoting lean, then settle level over 600 ms
          const en = entry();
          if (beam && en) {
            beam.set(scaleTilt("quote", quoteFor(en, 0), quoteFor(en, haggle)));
            beam.to(0, true);
          }
        } else if (e.type === "haggle_refused") phase = "refused";
        // the words follow the beam (§5.5)
        tilt.textContent = tiltWords(entry() ? phase : "idle", haggle, mode);
        return true;
      },
    };
  },
};
