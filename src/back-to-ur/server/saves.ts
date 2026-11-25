// Save files and the game store (docs/engine/README.md §21.1, §21.3).
// One file per game at <data-dir>/saves/<game_id>.json, written atomically (temp file, fsync,
// rename) after every accepted action. Loading replays the actions from the seed; the snapshot is
// used only when content digest and engine version match and its hash verifies.

import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, statSync, writeSync } from "node:fs";
import { join } from "node:path";
import { ENGINE_VERSION, apply, newGame, setup as engineSetup, stateHash, type ContentIndex } from "../engine/index.ts";
import { dayLabel } from "../engine/calendar.ts";
import type { RawAction } from "../engine/types/actions.ts";
import type { GameState } from "../engine/types/state.ts";

export const SAVE_FORMAT = "back-to-ur-save";
export const SAVE_VERSION = 1;
export const MAX_GAMES_IN_MEMORY = 32;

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
const MIGRATIONS: ((s: Record<string, unknown>) => Record<string, unknown>)[] = [];

export function writeAtomic(path: string, text: string): void {
  const tmp = `${path}.tmp-${process.pid}`;
  const fd = openSync(tmp, "w");
  try {
    writeSync(fd, text);
    fsyncSync(fd);
  } finally {
    closeSync(fd);
  }
  renameSync(tmp, path);
}

export class GameStore {
  private games = new Map<string, Game>();
  private queues = new Map<string, Promise<unknown>>();
  private incompatible = new Set<string>();
  readonly savesDir: string;

  constructor(readonly idx: ContentIndex, dataDir: string, private onLoaded?: (id: string, seq: number) => void) {
    this.savesDir = join(dataDir, "saves");
    mkdirSync(this.savesDir, { recursive: true });
  }

  private path(id: string) {
    return join(this.savesDir, `${id}.json`);
  }

  /** Run fn for one game after every earlier call for that game has finished (§21.3). */
  serialize<T>(id: string, fn: () => Promise<T> | T): Promise<T> {
    const prev = this.queues.get(id) ?? Promise.resolve();
    const next = prev.then(fn, fn);
    const tail = next.catch(() => undefined);
    this.queues.set(id, tail);
    void tail.then(() => {
      if (this.queues.get(id) === tail) this.queues.delete(id);
    });
    return next;
  }

  private remember(g: Game) {
    this.games.delete(g.id);
    this.games.set(g.id, g);
    while (this.games.size > MAX_GAMES_IN_MEMORY) this.games.delete(this.games.keys().next().value as string);
  }

  evictAll() {
    this.games.clear();
    this.incompatible.clear();
  }

  save(g: Game) {
    const file: SaveFile = {
      format: SAVE_FORMAT, version: SAVE_VERSION, engine_version: ENGINE_VERSION, content_digest: this.idx.set.digest,
      game_id: g.id, seed: g.seed, created: g.created, actions: g.actions,
      snapshot: { seq: g.state.seq, state_hash: stateHash(g.state), state: g.state },
    };
    if (g.name !== undefined) file.name = g.name;
    if (g.setup !== undefined) file.setup = g.setup;
    writeAtomic(this.path(g.id), JSON.stringify(file));
    this.remember(g);
  }

  create(id: string, seed: number, name?: string, setup?: Record<string, unknown>) {
    const r = newGame(this.idx, seed, name === undefined ? {} : { name });
    const state = setup === undefined ? r.state : engineSetup.apply(this.idx, r.state, setup);
    const g: Game = { id, seed, created: new Date().toISOString(), actions: [], state };
    if (name !== undefined) g.name = name;
    if (setup !== undefined) g.setup = setup;
    this.save(g);
    return { game: g, events: r.events };
  }

  /** Whether a game has a save (or is in memory), without loading it. */
  exists(id: string): boolean {
    return this.games.has(id) || (/^[0-9a-f]{16}$/.test(id) && existsSync(this.path(id)));
  }

  /** Load a game from memory or from its save. */
  get(id: string): Game {
    const mem = this.games.get(id);
    if (mem) {
      this.remember(mem);
      return mem;
    }
    if (this.incompatible.has(id)) throw new SaveError("save_incompatible", "this save cannot be loaded");
    const file = this.path(id);
    if (!/^[0-9a-f]{16}$/.test(id) || !existsSync(file)) throw new SaveError("game_not_found", `no game ${id}`);
    const g = this.load(id, file);
    this.remember(g);
    this.onLoaded?.(id, g.state.seq);
    return g;
  }

  private load(id: string, file: string): Game {
    let raw: Record<string, unknown>;
    try {
      raw = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      this.incompatible.add(id);
      throw new SaveError("save_incompatible", "the save file cannot be read");
    }
    if (raw.format !== SAVE_FORMAT || typeof raw.version !== "number") {
      this.incompatible.add(id);
      throw new SaveError("save_incompatible", "not a save file");
    }
    if (raw.version > SAVE_VERSION) {
      this.incompatible.add(id);
      throw new SaveError("save_incompatible", `save version ${raw.version} is newer than this server (${SAVE_VERSION})`);
    }
    for (let v = raw.version; v < SAVE_VERSION; v++) raw = MIGRATIONS[v - 1](raw);
    const s = raw as unknown as SaveFile;
    const base = { id, seed: s.seed, created: s.created, actions: s.actions, ...(s.name !== undefined ? { name: s.name } : {}), ...(s.setup !== undefined ? { setup: s.setup } : {}) };
    const snap = s.snapshot;
    if (s.content_digest === this.idx.set.digest && s.engine_version === ENGINE_VERSION && snap && snap.seq === s.actions.length && stateHash(snap.state) === snap.state_hash) {
      return { ...base, state: snap.state };
    }
    try {
      return { ...base, state: replay(this.idx, s.seed, s.actions, s.name, s.setup) };
    } catch {
      this.incompatible.add(id);
      throw new SaveError("save_incompatible", "the save's actions do not replay under the current content");
    }
  }

  /** Every save on disk (rescanned on each call, §17.1). */
  list(): { game_id: string; day_label: string; phase: string; updated: string }[] {
    const out: { game_id: string; day_label: string; phase: string; updated: string }[] = [];
    for (const f of readdirSync(this.savesDir)) {
      const m = /^([0-9a-f]{16})\.json$/.exec(f);
      if (!m) continue;
      try {
        const p = join(this.savesDir, f);
        const s = JSON.parse(readFileSync(p, "utf8")) as SaveFile;
        const st = s.snapshot?.state;
        if (!st) continue;
        out.push({ game_id: m[1], day_label: dayLabel(Math.floor(st.t / 36)), phase: st.phase, updated: statSync(p).mtime.toISOString() });
      } catch {
        /* skip unreadable saves */
      }
    }
    return out.sort((a, b) => b.updated.localeCompare(a.updated));
  }
}

/** Replay an action log from the seed (throws ActionRejected if an action no longer applies). */
export function replay(idx: ContentIndex, seed: number, actions: RawAction[], name?: string, setup?: Record<string, unknown>): GameState {
  let state = newGame(idx, seed, name === undefined ? {} : { name }).state;
  if (setup !== undefined) state = engineSetup.apply(idx, state, setup);
  for (const a of actions) state = apply(idx, state, a).state;
  return state;
}
