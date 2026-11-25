// The title over the river (§7 shot 1): dawn, autumn rain, the skyline; "Ur. Month viii, year 10
// of Samsu-iluna."; New game and Continue. New game first asks the name: the scenario's
// `player.name` (selected) and `player.names_allowed` from the content bundle.

import type { ContentBundle } from "../api.ts";
import { tok } from "../palette.ts";
import { skylineCanvas } from "../skyline.ts";
import { h } from "./focus.ts";
import { badge } from "./badge.ts";
import { figureFor, OPENING_BOATMAN, PLAYER_SPEC, type FigureSpec } from "../figures/spec.ts";
import { who } from "../townsfolk.ts";

export interface TitleHooks {
  newGame(name: string): Promise<void>;
  cont(id: string): void;
  lastGame(): string | null;
}

export class TitleScreen {
  private canvas = h("canvas", { "aria-hidden": "true" });
  private card = h("div", { class: "title-card" });
  private raf = 0;
  private t0 = performance.now();
  frozen: number | null = null;
  private onKey = (e: KeyboardEvent) => this.key(e);

  /** the boatman who brings him home, and the player in the bow (named figures only, §2.8) */
  private crew: FigureSpec[];

  constructor(private root: HTMLElement, private content: ContentBundle | null, private hooks: TitleHooks) {
    const b = who(content, OPENING_BOATMAN);
    this.crew = [...(b ? [figureFor(b)] : []), PLAYER_SPEC];
  }

  show() {
    this.root.replaceChildren(this.canvas, this.card);
    this.root.hidden = false;
    this.root.setAttribute("role", "main");
    this.main();
    const tick = () => {
      const t = this.frozen ?? (performance.now() - this.t0) / 1000;
      skylineCanvas(this.canvas, { key: "title", silhouette: 0, tone: tok("dawn"), rain: true, t, horizon: 0.68, crew: this.crew });
      if (this.frozen === null) this.raf = requestAnimationFrame(tick);
    };
    tick();
    window.addEventListener("keydown", this.onKey);
  }

  hide() {
    cancelAnimationFrame(this.raf);
    window.removeEventListener("keydown", this.onKey);
    this.root.hidden = true;
    this.root.replaceChildren();
  }

  get visible() { return !this.root.hidden; }

  private main() {
    const last = this.hooks.lastGame();
    const newBtn = h("button", { class: "btn primary", type: "button", text: "New game" });
    newBtn.onclick = () => this.names();
    const contBtn = h("button", { class: "btn", type: "button", text: "Continue" });
    if (!last) contBtn.setAttribute("disabled", "");
    else contBtn.onclick = () => this.hooks.cont(last);
    this.card.classList.remove("cloth");
    this.card.replaceChildren(
      h("h1", { text: "Back to Ur" }),
      h("p", { class: "sub", text: "Ur. Month viii, year 10 of Samsu-iluna." }),
      h("div", { class: "buttons" }, newBtn, contBtn),
    );
    newBtn.focus({ preventScroll: true });
  }

  private names() {
    const sc = this.content?.scenario.player;
    if (!sc) {
      this.card.replaceChildren(h("p", { class: "sub", text: "The scribe cannot find the list of names. Is the server running?" }));
      return;
    }
    const all = [sc.name, ...sc.names_allowed.filter((n) => n !== sc.name)];
    const list = h("ul", { class: "names", role: "radiogroup", "aria-label": "Your name" });
    all.forEach((n, i) => {
      const input = h("input", { type: "radio", name: "pname", value: n, id: `pname-${i}` }) as HTMLInputElement;
      if (i === 0) input.checked = true;
      // §7 shot 1: the given name (an invented man) and the names attested at Ur, each with its
      // meaning from the bundle and its badge
      const meaning = i === 0 ? "the name you were given" : sc.names_allowed_meanings?.[n] ?? "";
      const label = h("label", { for: `pname-${i}` }, input, h("span", { class: "nm", text: n }), badge(i === 0 ? "invented" : "attested", true));
      if (meaning) label.append(h("span", { class: "meaning", text: i === 0 ? meaning : `“${meaning}”` }));
      list.append(h("li", {}, label));
    });
    const go = h("button", { class: "btn primary", type: "button", text: "Begin" });
    const back = h("button", { class: "btn quiet", type: "button", text: "Back" });
    const err = h("p", { class: "sub", role: "alert" });
    back.onclick = () => this.main();
    go.onclick = async () => {
      const name = (list.querySelector("input:checked") as HTMLInputElement | null)?.value ?? sc.name;
      go.setAttribute("disabled", "");
      err.textContent = "";
      try {
        await this.hooks.newGame(name);
      } catch (e) {
        err.textContent = e instanceof Error ? `The scribe could not begin: ${e.message}` : "The scribe could not begin.";
        go.removeAttribute("disabled");
      }
    };
    this.card.classList.add("cloth");
    this.card.replaceChildren(
      h("h2", { class: "names-title", text: "What is your name?" }),
      h("p", { class: "names-help", text: "You come down the river from the north with tin and a tablet of the king." }),
      list,
      err,
      h("div", { class: "buttons" }, back, go),
    );
    (list.querySelector("input") as HTMLInputElement).focus({ preventScroll: true });
  }

  private key(e: KeyboardEvent) {
    if (e.key === "Escape" && this.card.querySelector(".names")) {
      this.main();
      e.preventDefault();
    }
  }
}
