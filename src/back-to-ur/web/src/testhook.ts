// The playtest hook (docs/client/README.md §11): `window.__ur`, read by `bin/ur playtest` to know
// where the player stands, what the prompt offers, which panels are open and whether the game is
// idle, and to plan a walk. It reads; it never acts — the playtest drives the game only with the
// keyboard, the pointer and the page's own controls, as a player would.

import type { Game } from "./game.ts";
import type { PanelHost } from "./panels/host.ts";
import type { Store } from "./store.ts";
import { tracer } from "./trace.ts";

export interface UrHook {
  view(): unknown;
  state(): Record<string, unknown>;
  route(target: string, onto?: boolean): { x: number; y: number }[] | null;
  /** the screen point (CSS px) of a tile's centre, for a pointer click */
  screenOf(x: number, y: number): { x: number; y: number };
  /** post the session trace now (the page is about to be closed); changes nothing in the game */
  flushTrace(): void;
}

export function installHook(env: { game: Game; host: PanelHost; store: Store; titleVisible(): boolean; frames?: () => unknown }) {
  const { game, host, store } = env;
  const hook: UrHook = {
    view: () => store.view,
    state: () => ({
      game_id: store.gameId,
      seq: store.seq,
      title: env.titleVisible(),
      panels: host.openIds,
      modal: host.modal,
      busy: store.ui.busy,
      online: store.ui.online,
      place: store.view?.player.place ?? null,
      ...game.testState(),
      frames: env.frames?.() ?? null,
      // §11: the counters the calm-interface checks read
      calm: { scroll_max: game.calm.scroll_max, dismissals: host.calm.dismissals, reopens: host.calm.reopens, talk_moves: game.calm.talk_moves, log_lines: game.log.size },
      word: game.word.text,
    }),
    route: (target, onto) => game.routeTo(target, onto),
    screenOf: (x, y) => game.project((x + 0.5) * 32, (y + 0.5) * 32),
    flushTrace: () => tracer.flush(),
  };
  (window as unknown as { __ur: UrHook }).__ur = hook;
}
