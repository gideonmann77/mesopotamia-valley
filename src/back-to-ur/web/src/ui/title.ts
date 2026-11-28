// The title over the river (§7 shot 1): dawn, autumn rain, the skyline; "Ur. Month viii, year 10
// of Samsu-iluna."; New game and Continue. New game asks no name: the player is the scenario's
// `player.name`.

import type { ContentBundle } from "../api.ts";
import { tok } from "../palette.ts";
import { skylineCanvas } from "../skyline.ts";
import { h } from "./focus.ts";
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
  }

  hide() {
    cancelAnimationFrame(this.raf);
    this.root.hidden = true;
    this.root.replaceChildren();
  }

  get visible() { return !this.root.hidden; }

  private main() {
    const last = this.hooks.lastGame();
    const newBtn = h("button", { class: "btn primary", type: "button", text: "New game" });
    const err = h("p", { class: "sub", role: "alert" });
    newBtn.onclick = () => void this.begin(newBtn, err);
    const contBtn = h("button", { class: "btn", type: "button", text: "Continue" });
    if (!last) contBtn.setAttribute("disabled", "");
    else contBtn.onclick = () => this.hooks.cont(last);
    this.card.replaceChildren(
      h("h1", { text: "Mesopotamia Valley" }),
      h("p", { class: "sub", text: "Ur. Month viii, year 10 of Samsu-iluna." }),
      h("div", { class: "buttons" }, newBtn, contBtn),
      err,
    );
    newBtn.focus({ preventScroll: true });
  }

  /** New game asks no name (§7 shot 1, operator ruling): the player is the scenario's `player.name`. */
  private async begin(btn: HTMLElement, err: HTMLElement) {
    const name = this.content?.scenario.player?.name;
    if (!name) {
      err.textContent = "The scribe cannot find your name. Is the server running?";
      return;
    }
    btn.setAttribute("disabled", "");
    err.textContent = "";
    try {
      await this.hooks.newGame(name);
    } catch (e) {
      err.textContent = e instanceof Error ? `The scribe could not begin: ${e.message}` : "The scribe could not begin.";
      btn.removeAttribute("disabled");
    }
  }
}
