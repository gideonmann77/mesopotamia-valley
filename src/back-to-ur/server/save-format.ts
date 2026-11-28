// The save format and its loading rules (docs/engine/README.md §21.1, §21.2), with no Node APIs,
// so the server's GameStore and the static build's in-page server (docs/static §2) share them.

import { ENGINE_VERSION, apply, newGame, setup as engineSetup, stateHash, type ContentIndex } from "../engine/index.ts";
import type { RawAction } from "../engine/types/actions.ts";
import type { GameState } from "../engine/types/state.ts";

export const SAVE_FORMAT = "back-to-ur-save";
export const SAVE_VERSION = 1;

export interface SaveFile {
  format: typeof SAVE_FORMAT;
  version: number;
  engine_version: string;
  content_digest: string;
  game_id: string;
  seed: number;
  name?: string;
  /** §2.1 scripted setup (tools and tests only), applied to the fresh state before the actions */
  setup?: Record<string, unknown>;
  created: string;
  actions: RawAction[];
  snapshot: { seq: number; state_hash: string; state: GameState };
}

export interface Game {
  id: string;
  seed: number;
  name?: string;
  setup?: Record<string, unknown>;
  created: string;
  actions: RawAction[];
  state: GameState;
}

export class SaveError extends Error {
  code: "save_incompatible" | "game_not_found";
  constructor(code: SaveError["code"], message: string) {
    super(message);
    this.code = code;
  }
}

/** Pure migrations: index n migrates a save of version n+1 to n+2. None yet (version 1). */
export const MIGRATIONS: ((s: Record<string, unknown>) => Record<string, unknown>)[] = [];

/** HTTP status of an action rejection (§21.2). */
export function rejectionStatus(code: string): number {
  return code === "bad_params" || code === "unknown_action" ? 400 : 409;
}

/** A game from a parsed save (§21.1): the snapshot when digest, engine version and hash agree,
 *  else a replay from the seed. Throws SaveError("save_incompatible") when it cannot load. */
export function restoreSave(idx: ContentIndex, id: string, parsed: unknown): Game {
  let raw = parsed as Record<string, unknown>;
  if (typeof raw !== "object" || raw === null || raw.format !== SAVE_FORMAT || typeof raw.version !== "number") {
    throw new SaveError("save_incompatible", "not a save file");
  }
  if (raw.version > SAVE_VERSION) {
    throw new SaveError("save_incompatible", `save version ${raw.version} is newer than this server (${SAVE_VERSION})`);
  }
  for (let v = raw.version as number; v < SAVE_VERSION; v++) raw = MIGRATIONS[v - 1](raw);
  const s = raw as unknown as SaveFile;
  const base = { id, seed: s.seed, created: s.created, actions: s.actions, ...(s.name !== undefined ? { name: s.name } : {}), ...(s.setup !== undefined ? { setup: s.setup } : {}) };
  const snap = s.snapshot;
  if (s.content_digest === idx.set.digest && s.engine_version === ENGINE_VERSION && snap && snap.seq === s.actions.length && stateHash(snap.state) === snap.state_hash) {
    return { ...base, state: snap.state };
  }
  try {
    return { ...base, state: replay(idx, s.seed, s.actions, s.name, s.setup) };
  } catch {
    throw new SaveError("save_incompatible", "the save's actions do not replay under the current content");
  }
}

/** The save file of a game (§21.1); `snapshot: false` leaves the snapshot out (docs/static §2). */
export function saveFileOf(idx: ContentIndex, g: Game, snapshot = true): SaveFile | Omit<SaveFile, "snapshot"> {
  const file: Record<string, unknown> = {
    format: SAVE_FORMAT, version: SAVE_VERSION, engine_version: ENGINE_VERSION, content_digest: idx.set.digest,
    game_id: g.id, seed: g.seed, created: g.created, actions: g.actions,
  };
  if (snapshot) file.snapshot = { seq: g.state.seq, state_hash: stateHash(g.state), state: g.state };
  if (g.name !== undefined) file.name = g.name;
  if (g.setup !== undefined) file.setup = g.setup;
  return file as unknown as SaveFile;
}

/** A new game (§17.1 POST /api/games): the opening state and its events. */
export function createGame(idx: ContentIndex, id: string, seed: number, created: string, name?: string, setup?: Record<string, unknown>) {
  const r = newGame(idx, seed, name === undefined ? {} : { name });
  const state = setup === undefined ? r.state : engineSetup.apply(idx, r.state, setup);
  const g: Game = { id, seed, created, actions: [], state };
  if (name !== undefined) g.name = name;
  if (setup !== undefined) g.setup = setup;
  return { game: g, events: r.events };
}

/** Replay an action log from the seed (throws ActionRejected if an action no longer applies). */
export function replay(idx: ContentIndex, seed: number, actions: RawAction[], name?: string, setup?: Record<string, unknown>): GameState {
  let state = newGame(idx, seed, name === undefined ? {} : { name }).state;
  if (setup !== undefined) state = engineSetup.apply(idx, state, setup);
  for (const a of actions) state = apply(idx, state, a).state;
  return state;
}
