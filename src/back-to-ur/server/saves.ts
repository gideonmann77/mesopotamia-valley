// Save files and the game store (docs/engine/README.md §21.1, §21.3).
// One file per game at <data-dir>/saves/<game_id>.json, written atomically (temp file, fsync,
// rename) after every accepted action. Loading replays the actions from the seed; the snapshot is
// used only when content digest and engine version match and its hash verifies.

import { closeSync, existsSync, fsyncSync, mkdirSync, openSync, readFileSync, readdirSync, renameSync, statSync, writeSync } from "node:fs";
import { join } from "node:path";
import type { ContentIndex } from "../engine/index.ts";
import { dayLabel } from "../engine/calendar.ts";
import { SaveError, createGame, restoreSave, saveFileOf, type Game, type SaveFile } from "./save-format.ts";

export { SAVE_FORMAT, SAVE_VERSION, SaveError, replay, type Game, type SaveFile } from "./save-format.ts";

export const MAX_GAMES_IN_MEMORY = 32;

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
    writeAtomic(this.path(g.id), JSON.stringify(saveFileOf(this.idx, g)));
    this.remember(g);
  }

  create(id: string, seed: number, name?: string, setup?: Record<string, unknown>) {
    const r = createGame(this.idx, id, seed, new Date().toISOString(), name, setup);
    this.save(r.game);
    return r;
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
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(file, "utf8"));
    } catch {
      this.incompatible.add(id);
      throw new SaveError("save_incompatible", "the save file cannot be read");
    }
    try {
      return restoreSave(this.idx, id, raw);
    } catch (e) {
      this.incompatible.add(id);
      throw e;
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
