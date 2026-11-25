// The engine's public face. Importing it switches on every system listed in systems/index.ts.
// Pure TypeScript: no Node modules, no clock, no Math.random (checked by tests/back-to-ur/engine/purity.test.ts).

import "./systems/index.ts";
import { canonicalHash } from "./canonical.ts";
import type { GameState } from "./types/state.ts";

export const ENGINE_VERSION = "1.0.0";

export { ActionRejected } from "./context.ts";
export { apply } from "./dispatch.ts";
export { newGame, type NewGameOptions } from "./newgame.ts";
export { viewOf } from "./view.ts";
export { isImplemented, implementedActions } from "./registry.ts";
export { buildIndex, type ContentIndex } from "./content_index.ts";
export { canonicalJson } from "./canonical.ts";
export { dayLabel } from "./calendar.ts";
/** §2.1 scripted setup (cli/ tools and tests only): setup.apply(idx, state, setup). */
export * as setup from "./setup.ts";

/** SHA-256 of the canonical JSON of the state (§4). */
export const stateHash = (state: GameState) => canonicalHash(state);
