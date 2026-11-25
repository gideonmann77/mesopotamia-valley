// Rites, offerings, dreams and omens (docs/client/README.md §5.12, §7.1, §8). From a prompt at a
// temple, a chapel or the house vault the panel lists the place's remedies with their costs and
// moments; performing one plays its scene. Each scene is ONE fixed scene, identical in every game:
//   Offering — the altar close-up, the offering (from content by item id) set down, incense smoke
//              rising in a fixed loop; 4.0 s; then the content's ritual words; then the events.
//   Dream    — a night grade, soft-edged figures drifting at a fixed speed; 5.0 s; then the text.
//   Omen     — the omen's subject drawn per content id; 3.0 s; then the diviner's words.
// Only whitelisted content ids (ui/scenes.ts) and the event's text reach a scene: nothing else in
// the view or the game's hidden state can change what is drawn, how long it lasts, or its motion.

import type { GameEvent } from "../api.ts";
import { alpha, mix, tok } from "../palette.ts";
import { formatSilver, formatQty } from "../text/format.ts";
import { goodInfo, powerName, remedies, remediesAt, type RemedyInfo } from "../ui/content.ts";
import { badge } from "../ui/badge.ts";
import { offered } from "../ui/controls.ts";
import { btn, h, note } from "../ui/kit.ts";
import { goodKind, goodSvg } from "../ui/scale.ts";
import { sceneInput, sceneSpec, type SceneKind, type SceneSpec } from "../ui/scenes.ts";
import { altarBackdrop, dreamBackdrop, palmSil, personSpec, smoke, tableau } from "../ui/tableau.ts";
import { renderTerms } from "../ui/terms-dom.ts";
import type { PanelSpec } from "./types.ts";

export interface RiteParams { scene?: SceneKind; event?: GameEvent; /** shot mode: an offering scene by remedy id, not performed */ remedy?: string }
const W = 200, H = 110, GY = 100;

/** The offering scene: altar, the offering set on it, smoke. Depends only on the item's kind. */
function offeringSvg(itemId: string | null): string {
  const item = itemId ? goodSvg(goodKind(itemId), "offering").replace(/^<svg[^>]*>/, "").replace(/<\/svg>$/, "") : "";
  const top = GY - 30;
  const placed = item
    ? `<g class="offering-item" transform="translate(${W / 2} ${top}) scale(.26)">${item}</g>`
    : `<g transform="translate(${W / 2} ${top})"><path d="M-9 0q9 3.4 18 0l-1.6 -3.4h-14.8z" fill="${tok("terracotta").css()}" stroke="${mix(tok("terracotta"), tok("bitumen"), 0.5).css()}" stroke-width=".4"/><path d="M-6 -3.4q6 -4 12 0z" fill="${tok("wool-cream").css()}"/></g>`;
  return tableau(W, H, altarBackdrop(W, H, GY), [{ spec: personSpec(null, "worshipper"), x: 46, y: GY + 4, pose: { dir: 1, gesture: 1 }, label: "You stand before the altar" }], "The offering at the altar", placed + smoke(W / 2 + 40, GY - 24));
}

/** The dream: a sleeper on the roof under the stars; soft-edged figures drifting at a fixed speed. */
function dreamSvg(): string {
  // the dream's figures: small and faint, standing in the sky over the sleeper like people half seen
  const figs = [0, 1, 2].map((i) => `<g class="drift d${i}" filter="url(#dsoft)"><g transform="translate(${60 + i * 40} ${58 - (i % 2) * 8}) scale(.62)"><path d="M0 0l3 -30q-4 -8 1 -13q-5 -9 3 -11q8 2 3 11q5 5 1 13l3 30z" fill="${alpha(mix(tok("whitewash"), tok("canal-light"), 0.3), 0.34 - i * 0.06).css()}"/></g></g>`).join("");
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="A dream: you sleep on the roof under the stars, and shapes move in the dark"><defs><filter id="dsoft"><feGaussianBlur stdDeviation="1.2"/></filter></defs>${dreamBackdrop(W, H, 90)}${figs}</svg>`;
}

/** The omen's subject, chosen by content id only: oil on water, a liver, birds, a lamp flame. */
export function omenSubject(id: string | null): "oil" | "liver" | "birds" | "flame" {
  const s = id ?? "";
  if (/oil/.test(s)) return "oil";
  if (/extisp|liver|lamb|sheep/.test(s)) return "liver";
  if (/bird/.test(s)) return "birds";
  if (/lamp|flame|smoke|incense/.test(s)) return "flame";
  return "oil";
}

const cs = (t: Parameters<typeof tok>[0]) => tok(t).css();
const edge = (t: Parameters<typeof tok>[0], k = 0.5) => mix(tok(t), tok("bitumen"), k).css();

/** The diviner's room: a dark, lamp-lit interior and a reed mat the subject is set on. */
function divinerRoom(lampX: number): string {
  const wall = mix(tok("whitewash-smoked"), tok("bitumen"), 0.55);
  let s = `<rect width="${W}" height="${H}" fill="${wall.css()}"/><rect width="${W}" height="22" fill="${mix(wall, tok("bitumen"), 0.2).css()}"/>`;
  s += `<path d="M0 64L${W} 64V${H}H0z" fill="${mix(tok("reed-dry"), tok("bitumen"), 0.35).css()}"/>`;
  for (let x = -40; x < W + 40; x += 6) s += `<path d="M${x} 64l${(x - 100) * 0.35} 46" stroke="${alpha(tok("bitumen"), 0.18).css()}" stroke-width=".4"/>`;
  s += `<path d="M18 104L40 68H160L182 104Z" fill="${tok("reed-dry").css()}" stroke="${edge("reed-dry")}" stroke-width=".6"/>`;
  for (let x = 40; x <= 160; x += 5) s += `<path d="M${x} 68L${18 + (x - 40) * (164 / 120)} 104" stroke="${alpha(tok("bitumen"), 0.16).css()}" stroke-width=".35"/>`;
  s += `<circle cx="${lampX}" cy="58" r="40" fill="${alpha(tok("lamp"), 0.1).css()}"/><circle cx="${lampX}" cy="58" r="22" fill="${alpha(tok("lamp"), 0.12).css()}"/>`;
  s += `<path d="M${lampX - 7} 64q7 4 14 0l3 -2.6h-20z" fill="${cs("terracotta")}" stroke="${edge("terracotta")}" stroke-width=".5"/><path class="flame" d="M${lampX + 5} 61q2.6 -8 -.6 -11.4q4.6 4.4 2.8 11.4z" fill="${cs("lamp")}"/>`;
  return s;
}

function omenSvg(id: string | null): string {
  const subj = omenSubject(id);
  let s = "";
  if (subj === "oil") {
    s = divinerRoom(156)
      + `<ellipse cx="96" cy="84" rx="44" ry="13" fill="${alpha(tok("bitumen"), 0.25).css()}"/>`
      + `<path d="M54 76q42 26 84 0z" fill="${cs("terracotta")}" stroke="${edge("terracotta")}" stroke-width=".8"/>`
      + `<ellipse cx="96" cy="76" rx="42" ry="9" fill="${mix(tok("terracotta"), tok("bitumen"), 0.25).css()}" stroke="${edge("terracotta")}" stroke-width=".8"/>`
      + `<ellipse cx="96" cy="76.6" rx="37" ry="7" fill="${mix(tok("canal"), tok("bitumen"), 0.2).css()}"/>`
      + `<path d="M70 75q10 -3 22 -1" stroke="${alpha(tok("canal-light"), 0.6).css()}" stroke-width=".6" fill="none"/>`
      + `<g class="oil"><ellipse cx="100" cy="77" rx="7" ry="2" fill="${alpha(tok("barley-gold"), 0.35).css()}" stroke="${cs("barley-gold")}" stroke-width=".9"/><ellipse cx="111" cy="78.4" rx="3.4" ry="1.1" fill="none" stroke="${cs("barley-gold")}" stroke-width=".7"/></g>`
      + `<path d="M126 52q4 -2 6 2l-6 14q-1 2 -2 0z" fill="${cs("terracotta")}" stroke="${edge("terracotta")}" stroke-width=".5"/><circle cx="123.6" cy="70" r="1" fill="${cs("barley-gold")}"/>`;
  } else if (subj === "liver") {
    // a clay liver model, ruled into fields and pierced, beside the lamb's liver itself
    s = divinerRoom(160)
      + `<ellipse cx="94" cy="88" rx="46" ry="9" fill="${alpha(tok("bitumen"), 0.25).css()}"/>`
      + `<path d="M50 82q2 -30 40 -32q36 -2 48 18q4 10 -6 16q-24 10 -54 6q-26 -2 -28 -8z" fill="${cs("clay-tablet")}" stroke="${cs("clay-tablet-shadow")}" stroke-width="1"/>`
      + `<path d="M56 74q30 -18 76 -4" fill="none" stroke="${cs("clay-tablet-light")}" stroke-width="1.4" opacity=".7"/>`
      + `<path d="M62 64l60 16M70 56l14 30M98 52l-4 36M118 58l-14 28M58 76l74 -6" fill="none" stroke="${cs("clay-tablet-shadow")}" stroke-width=".6"/>`
      + [[74, 66], [88, 72], [104, 64], [112, 76], [80, 80], [96, 82], [122, 70]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="1.1" fill="${cs("clay-tablet-shadow")}"/>`).join("")
      + `<path d="M104 48q6 -6 10 0q-3 4 -10 0z" fill="${cs("clay-tablet")}" stroke="${cs("clay-tablet-shadow")}" stroke-width=".6"/>`;
  } else if (subj === "birds") {
    // over the roofs at the edge of the city: the birds' flight across a pale sky
    const sk = [mix(tok("sky-haze"), tok("dawn"), 0.4), tok("sky-haze"), mix(tok("sky-haze"), tok("wool-cream"), 0.5)];
    s = sk.map((c, i) => `<rect x="0" y="${i * 26}" width="${W}" height="27" fill="${c.css()}"/>`).join("")
      + `<rect x="0" y="78" width="${W}" height="32" fill="${mix(tok("dust"), tok("wool-cream"), 0.3).css()}"/>`
      + `<path d="M0 92V84h14v-5h22v7h18v-9h12v-6h30v4h12v8h20v-6h26v9h18v-4h28v14z" fill="${mix(tok("dawn"), tok("mudbrick"), 0.55).css()}"/>`
      + palmSil(44, 79, 22, 2, mix(tok("dawn"), tok("palm-green"), 0.5)) + palmSil(160, 76, 26, -3, mix(tok("dawn"), tok("palm-green"), 0.5))
      + `<path d="M0 92H${W}V${H}H0z" fill="${mix(tok("mudbrick"), tok("dust"), 0.3).css()}"/><path d="M0 92H${W}" stroke="${edge("mudbrick")}" stroke-width=".6"/>`
      + [0, 1, 2, 3, 4].map((i) => `<path class="bird b${i}" d="M${36 + i * 28} ${30 + (i % 2) * 10 - (i === 2 ? 6 : 0)}q4 -4.6 8 -.6q4 -4 8 .6q-4 -1.8 -8 .6q-4 -2.4 -8 -.6z" fill="${cs("ink")}"/>`).join("");
  } else {
    // a lamp on a stand in a dark niche, its flame and the smoke over it
    s = divinerRoom(-60)
      + `<path d="M74 64V30q26 -22 52 0V64z" fill="${mix(tok("whitewash-smoked"), tok("bitumen"), 0.72).css()}"/>`
      + `<circle cx="100" cy="44" r="30" fill="${alpha(tok("lamp"), 0.1).css()}"/><circle cx="100" cy="46" r="16" fill="${alpha(tok("lamp"), 0.16).css()}"/>`
      + `<path d="M92 64l2 -10h12l2 10z" fill="${cs("mudbrick-shade")}" stroke="${edge("mudbrick-shade")}" stroke-width=".5"/>`
      + `<path d="M84 52q14 8 30 0l5 -4q-4 -1 -8 1h-27z" fill="${cs("terracotta")}" stroke="${edge("terracotta")}" stroke-width=".6"/>`
      + `<path d="M84 52q14 4 26 -2" fill="none" stroke="${mix(tok("terracotta"), tok("lamp"), 0.4).css()}" stroke-width=".6"/>`
      + `<path class="flame" d="M116 48q5 -11 -1 -18q2 7 -3 10q-1 4 1 8z" fill="${cs("lamp")}"/><path d="M115.4 47q2 -4 0 -7q-1.6 3 -1 7z" fill="${cs("wool-cream")}"/>`
      + `<path class="smoke s0" d="M115 28q-4 -6 0 -12t0 -12" fill="none" stroke="${alpha(tok("whitewash"), 0.35).css()}" stroke-width="1.4" stroke-linecap="round"/>`;
  }
  const label = subj === "oil" ? "oil on water in the diviner's bowl" : subj === "liver" ? "the liver, beside a clay model of one" : subj === "birds" ? "birds in flight over the roofs" : "a lamp flame in a dark room";
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" role="img" aria-label="The omen: ${label}">${s}</svg>`;
}

/** What a scene says when it has played: the rite's words, the scene's line, then what the world
 *  said, each once (a rite's result is never printed twice). */
export function sceneLines(words: string | null, sceneText: string | null | undefined, held: string[]): string[] {
  const out: string[] = [];
  for (const t of [words, sceneText, ...held]) if (t && !out.includes(t.trim())) out.push(t.trim());
  return out;
}

export function sceneSvg(s: SceneSpec, offeringItem: string | null): string {
  return s.scene === "offering" ? offeringSvg(offeringItem) : s.scene === "dream" ? dreamSvg() : omenSvg(s.id);
}

export const ritePanel: PanelSpec<RiteParams | undefined> = {
  id: "rite",
  title: (p, store) => (p?.scene === "dream" ? "A dream" : p?.scene === "omen" ? "The omen" : p?.scene === "offering" ? "The offering" : store.view?.player.place ? `Rites at ${store.nameOf(store.view.player.place)}` : "Rites"),
  placement: "scene",
  className: "rite-panel",
  build(ctx, params) {
    const store = ctx.store;
    const body = h("div", { class: "panel-body rite" });
    const held: string[] = [];
    let playing = false;
    let question = "";

    const play = (spec: SceneSpec, words: string | null, offeringItem: string | null, done?: Promise<unknown>) => {
      playing = true;
      body.replaceChildren();
      const fig = h("figure", { class: `rite-scene sc-${spec.scene}` });
      fig.innerHTML = sceneSvg(spec, offeringItem);
      const text = h("div", { class: "rite-text", role: "status", "aria-live": "polite" });
      // a scene the world sent (a dream, an omen) closes on Continue; a rite performed from the list returns to it
      const cont = btn("Continue", () => (!params?.scene && store.view?.actions_available.includes("rite") ? listView() : ctx.close()), "btn primary");
      cont.hidden = true;
      body.append(fig, text, h("div", { class: "act-row" }, cont));
      const show = () => {
        playing = false;
        for (const t of sceneLines(words, spec.text, held.splice(0))) text.append(t === words?.trim() ? h("p", { class: "words" }, ...renderTerms(store, t)) : h("p", { text: t }));
        cont.hidden = false;
        cont.focus();
      };
      const wait = new Promise((r) => setTimeout(r, store.ui.shot ? 0 : spec.durationMs));
      void Promise.all([wait, done ?? Promise.resolve()]).then(show);
    };

    const perform = (r: RemedyInfo) => {
      const scene: SceneKind = r.kind === "divination" ? "omen" : r.kind === "dream_reading" ? "omen" : "offering";
      const spec = sceneSpec(sceneInput(scene, null, r.id));
      const req = ctx.act({ type: "rite", params: { remedy: r.id, ...(r.asks && question ? { question } : {}) } }).then(() => true, () => false);
      void req.then((ok) => { if (!ok) listView(); });
      play(spec, r.words, r.goods[0]?.good ?? null, req);
    };

    const listView = () => {
      body.replaceChildren();
      const v = store.view;
      if (!v) return;
      const list = remediesAt(store, v.player.place);
      if (!list.length) { body.append(note("There is no rite to perform here.")); return; }
      const can = offered(v.actions_available, "rite");
      const ul = h("ul", { class: "remedies" });
      list.forEach((r, i) => {
        const cost = [r.grains ? formatSilver(r.grains) : "", ...r.goods.map((g) => `${formatQty(goodInfo(store, g.good).unit, g.qty)} ${goodInfo(store, g.good).name.toLowerCase()}`)].filter(Boolean).join(" and ") || "nothing";
        const b = h("button", { class: "choice remedy", type: "button", disabled: can ? undefined : "" },
          h("span", { class: "num", text: String(i + 1) }),
          h("span", { class: "rm-main" }, h("span", { class: "rm-name" }, r.name, " ", badge(r.mark, true)), h("span", { class: "rm-cost", text: `${r.deity ? `${powerName(store, r.deity)} · ` : ""}costs ${cost}${r.moments ? ` · takes ${r.moments === 1 ? "a moment" : `${r.moments} moments`}` : ""}` })));
        b.onclick = () => perform(r);
        const li = h("li", {}, b);
        if (r.source) li.append(h("p", { class: "source with-sources", text: r.source }));
        ul.append(li);
      });
      body.append(ul);
      if (list.some((r) => r.asks)) {
        // §17.4: the question is free words the engine does not read
        const q = h("input", { type: "text", maxlength: "400", placeholder: "Will the debt be paid?", value: question }) as HTMLInputElement;
        q.oninput = () => (question = q.value.trim());
        body.append(h("label", { class: "field" }, h("span", { class: "field-label", text: "For a divination, your question (in your own words)" }), q));
      }
      if (!can) body.append(note("No rite can be performed here now."));
    };

    if (params?.scene) {
      const spec = sceneSpec(sceneInput(params.scene, params.event ?? null, params.remedy ?? null));
      const r = spec.scene === "offering" && spec.id ? remedies(store).find((x) => x.id === spec.id) ?? null : null;
      play(spec, r?.words ?? null, r?.goods[0]?.good ?? null);
    } else listView();

    return {
      body,
      onEvent(e) {
        // the rite's own events come after the scene: hold them until it has played
        if (playing) { held.push(e.text); return true; }
        return false;
      },
      onKey(e) {
        if (playing || !/^[1-9]$/.test(e.key)) return false;
        const b = body.querySelectorAll<HTMLButtonElement>(".remedy")[Number(e.key) - 1];
        if (!b) return false;
        b.click();
        return true;
      },
    };
  },
};
