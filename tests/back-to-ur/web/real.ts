// Real games for the client's pure tests: the engine on the real content, its view and the public
// content bundle, so panel logic is tested against the shapes the server actually sends (no
// fixture views). A game may be started with a §2.1 setup, like a screenshot entry.
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { buildBundle } from "../../../src/back-to-ur/content/bundle.ts";
import { apply, buildIndex, newGame, setup as engineSetup, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import type { GameEvent } from "../../../src/back-to-ur/engine/types/events.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import type { ContentBundle, View } from "../../../src/back-to-ur/web/src/api.ts";
import { Store } from "../../../src/back-to-ur/web/src/store.ts";
import { CONTENT_DIR } from "./paths.ts";

const loaded = loadContent(CONTENT_DIR).content!;
export const IDX = buildIndex(loaded);
export const BUNDLE = JSON.parse(JSON.stringify(buildBundle(loaded))) as ContentBundle;

export interface RealGame {
  state: GameState;
  view(): View;
  /** apply one action; throws on a rejection */
  act(type: string, params?: Record<string, unknown>): GameEvent[];
  /** a client Store holding the bundle and the current view */
  store(): Store;
}

export function realGame(seed = 11, setup?: Record<string, unknown>): RealGame {
  let state = newGame(IDX, seed).state;
  if (setup) state = engineSetup.apply(IDX, state, setup);
  const g: RealGame = {
    get state() { return state; },
    set state(s) { state = s; },
    // the view the server sends, with the here verbs (engine §17.2)
    view: () => viewOf(IDX, state, { verbs: true }),
    act(type, params = {}) {
      const r = apply(IDX, state, { type, params } as never);
      state = r.state;
      return r.events;
    },
    store() {
      const s = new Store();
      s.setContent(BUNDLE);
      s.setView("g", 1, viewOf(IDX, state));
      return s;
    },
  };
  return g;
}
