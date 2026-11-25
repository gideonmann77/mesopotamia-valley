// List panels built in this stage: "What I have learned" (§5.9, §7), Nearby (§10: every
// interactable as a button, so the game is playable without the canvas), the pause menu with
// Settings (reduced motion, text size), the controls card (§6) and Pass time (wait 1-5 watches).

import type { PanelSpec } from "../panels/types.ts";
import { recordLegend } from "./record.ts";
import { h } from "./focus.ts";
import { VERB_WORDS } from "./affordances.ts";
import { renderTerms } from "./terms-dom.ts";

export const learnedPanel: PanelSpec<void> = {
  id: "learned",
  placement: "sheet",
  title: () => "What I have learned",
  build(ctx) {
    const body = h("div", { class: "panel-body" });
    const draw = () => {
      const list = ctx.store.ui.learned;
      if (!list.length) {
        body.replaceChildren(h("p", { text: "Nothing yet. People will tell you how things are done here." }));
        return;
      }
      const ul = h("ul", { class: "plain-list" });
      for (const l of list) {
        const li = h("li", { class: l.fresh ? "learned-new" : "" });
        li.append(...renderTerms(ctx.store, l.text));
        ul.append(li);
      }
      body.replaceChildren(ul);
      for (const l of list) l.fresh = false;
    };
    draw();
    return { body, update: draw };
  },
};

export interface NearbyItem { label: string; run(): void }

export const nearbyPanel: PanelSpec<{ items: () => NearbyItem[] }> = {
  id: "nearby",
  placement: "sheet",
  title: () => "Nearby",
  build(ctx, params) {
    const body = h("div", { class: "panel-body" });
    const draw = () => {
      const items = params.items();
      const ol = h("ol", { class: "choices" });
      items.slice(0, 30).forEach((it, i) => {
        const b = h("button", { class: "choice", type: "button" }, h("span", { class: "num", text: i < 9 ? String(i + 1) : "" }), h("span", { text: it.label }));
        b.onclick = () => {
          ctx.close();
          it.run();
        };
        ol.append(h("li", {}, b));
      });
      body.replaceChildren(items.length ? ol : h("p", { text: "There is nothing here to go to." }));
    };
    draw();
    return {
      body,
      update: draw,
      onKey(e) {
        if (/^[1-9]$/.test(e.key)) {
          const it = params.items()[Number(e.key) - 1];
          if (it) {
            ctx.close();
            it.run();
          }
          return true;
        }
        return false;
      },
    };
  },
};

/** §6: the full key and pointer map, shown in the menu's Help. */
export const CONTROLS: [string, string][] = [
  ["Arrows / WASD", "Walk, while no view is open; in a list, the arrows move between its choices"],
  ["E, Enter or Space", "On a person: talk. On a door: enter (or hear why not; again to leave word). On a way out: go. Anywhere else: what you can do here"],
  ["1–9", "Choose in the open list"],
  ["I / L / J / P / M / C", "Pack (what you carry) / Tablets & debts / Tasks / People / Map / Codex"],
  ["Click the silver", "Pack: what you carry"],
  ["H", "What has happened"],
  ["T, F", "Tablet: transliteration, flip"],
  ["+ / −", "Zoom"],
  ["Tab", "Move focus; on the city, cycle what is near"],
  ["Escape", "Back one view; with none open, this menu"],
  ["?", "This help"],
  ["Click or tap", "Walk there; on a person or door, go and talk or enter; with a view open, close it"],
  ["Click the bread (beer) mark", "Eat (drink) what you carry, or see where to"],
  ["Hover a small tablet mark", "From the record: how we know"],
];

/** §6 Help: what the marks of the strip mean, never on a card. */
export const HELP_NOTES: string[] = [
  "The date is a market day: four days of each month are lived, the 1st, 8th, 15th and 22nd; the days between pass quietly. The four dots under it show which.",
  "The sun on its arc shows the watch and how far into it the day is. Talking costs little; work, rest and travel take watches.",
  "The need marks show what is left by their picture and three pips: solid is left, open is gone. At the worst two they pulse; a click on the bread eats.",
  "The small clay tablet beside a name says how we know it: solid, in the record; half, inferred from evidence; outline, made for the game. Hover it for the source.",
];

export const controlsPanel: PanelSpec<void> = {
  id: "controls",
  placement: "scene",
  className: "narrow-scene",
  title: () => "Help",
  build() {
    const t = h("table", { class: "keys" });
    for (const [k, v] of CONTROLS) {
      const kb = h("td");
      k.split(/( \/ |, | or )/).forEach((part) => kb.append(/^( \/ |, | or )$/.test(part) ? part : h("kbd", { text: part })));
      t.append(h("tr", {}, kb, h("td", { text: v })));
    }
    return { body: h("div", { class: "panel-body help" }, t, recordLegend(), ...HELP_NOTES.map((n) => h("p", { class: "help-note", text: n }))) };
  },
};

export interface PauseParams {
  wait(watches: number): void;
  saveAndQuit(): void;
  settings: { reduced: () => boolean; setReduced(v: boolean): void; textSize: () => number; setTextSize(v: 100 | 125 | 150): void; record?: () => RecordSetting; setRecord?(v: RecordSetting): void };
  canWait: boolean;
}

export const pausePanel: PanelSpec<PauseParams> = {
  id: "pause",
  placement: "scene",
  className: "narrow-scene",
  title: () => "Rest a moment",
  build(ctx, p) {
    const body = h("div", { class: "panel-body settings" });
    // Pass time
    const pass = h("fieldset", {}, h("legend", { text: "Pass time" }));
    const sel = h("select", { "aria-label": "Watches to wait" });
    for (let i = 1; i <= 5; i++) sel.append(Object.assign(h("option", { value: String(i), text: i === 1 ? "1 watch" : `${i} watches` })));
    const waitBtn = h("button", { class: "btn", type: "button", text: "Wait" });
    if (!p.canWait) waitBtn.setAttribute("disabled", "");
    waitBtn.onclick = () => {
      ctx.close();
      p.wait(Number(sel.value));
    };
    pass.append(sel, " ", waitBtn);
    // Settings
    const set = h("fieldset", {}, h("legend", { text: "Settings" }));
    const rm = h("input", { type: "checkbox" }) as HTMLInputElement;
    rm.checked = p.settings.reduced();
    rm.onchange = () => p.settings.setReduced(rm.checked);
    set.append(h("label", {}, rm, "Reduced motion"));
    const sizes = h("div", { role: "radiogroup", "aria-label": "Text size" }, h("span", { text: "Text size: " }));
    // §5.5: every radio group always has a selection (the current value, else the first)
    const curSize = [100, 125, 150].includes(Number(p.settings.textSize())) ? Number(p.settings.textSize()) : 100;
    for (const s of [100, 125, 150] as const) {
      const r = h("input", { type: "radio", name: "textsize", value: String(s) }) as HTMLInputElement;
      r.checked = curSize === s;
      r.onchange = () => p.settings.setTextSize(s);
      sizes.append(h("label", {}, r, `${s} %`));
    }
    set.append(sizes);
    // §5.0 rule 4: Show the record — marks only, with sources, or hidden on the play surface
    if (p.settings.record && p.settings.setRecord) {
      const rec = h("div", { role: "radiogroup", "aria-label": "Show the record" }, h("span", { text: "Show the record: " }));
      const curRec = ["marks", "sources", "hidden"].includes(String(p.settings.record())) ? String(p.settings.record()) : "marks";
      for (const [val, words] of [["marks", "marks only"], ["sources", "with sources"], ["hidden", "hidden"]] as const) {
        const r = h("input", { type: "radio", name: "record", value: val }) as HTMLInputElement;
        r.checked = curRec === val;
        r.onchange = () => p.settings.setRecord!(val);
        rec.append(h("label", {}, r, words));
      }
      set.append(rec);
    }
    const controls = h("button", { class: "btn", type: "button", text: "Help", "data-id": "open-help" });
    controls.onclick = () => ctx.open("controls");
    const quit = h("button", { class: "btn quiet", type: "button", text: "Save and quit" });
    quit.onclick = () => p.saveAndQuit();
    const resume = h("button", { class: "btn primary", type: "button", text: "Go on" });
    resume.onclick = () => ctx.close();
    body.append(pass, set, h("p", {}, controls, " ", quit, h("br"), h("small", { text: "The game is saved after every action." })));
    const wrap = h("div", { class: "panel-body" }, body, h("div", { class: "panel-actions" }, resume));
    wrap.style.padding = "0";
    return { body: wrap, initialFocus: resume };
  },
};

export type RecordSetting = "marks" | "sources" | "hidden";

export const verbWord = (verb: string) => VERB_WORDS[verb] ?? verb.replace(/_/g, " ");

export { renderTerms };
