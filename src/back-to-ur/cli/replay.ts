// bin/ur replay SAVEFILE (docs/engine/README.md §2): loads a save, replays its action log from the seed
// (with its scripted setup, if any) and compares the result with the save's snapshot hash.
// Prints `replay ok <hash>` (exit 0), or the first diverging action index (exit 3); a save this build
// cannot read (format, version, content digest, engine version) exits 7.

import { readFileSync } from "node:fs";
import { DEFAULT_CONTENT_DIR, loadContent } from "../content/loader.ts";
import { ActionRejected } from "../engine/context.ts";
import { apply, buildIndex, ENGINE_VERSION, newGame, setup as engineSetup, stateHash } from "../engine/index.ts";
import { SAVE_FORMAT, SAVE_VERSION, type SaveFile } from "../server/saves.ts";
import { flag, UsageError, type Args, type Io } from "./main.ts";

export const REPLAY_MISMATCH = 3;
export const REPLAY_INCOMPATIBLE = 7;

export function replayCommand(args: Args, io: Io): number {
  const file = args.positional[0];
  if (!file) throw new UsageError("usage: bin/ur replay SAVEFILE");
  let save: SaveFile;
  try {
    save = JSON.parse(readFileSync(file, "utf8")) as SaveFile;
  } catch (e) {
    io.err(`replay: cannot read ${file}: ${e instanceof Error ? e.message : String(e)}`);
    return REPLAY_INCOMPATIBLE;
  }
  if (save?.format !== SAVE_FORMAT || save.version !== SAVE_VERSION || !Array.isArray(save.actions) || typeof save.seed !== "number") {
    io.err(`replay: ${file} is not a version ${SAVE_VERSION} save`);
    return REPLAY_INCOMPATIBLE;
  }
  const idx = buildIndex(loadContent(flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR).content);
  if (save.content_digest !== idx.set.digest || save.engine_version !== ENGINE_VERSION) {
    io.err(`replay: the save was made with other content or another engine (content ${save.content_digest.slice(0, 12)}, engine ${save.engine_version})`);
    return REPLAY_INCOMPATIBLE;
  }
  let state = newGame(idx, save.seed, save.name === undefined ? {} : { name: save.name }).state;
  if (save.setup !== undefined) state = engineSetup.apply(idx, state, save.setup);
  for (let i = 0; i < save.actions.length; i++) {
    try {
      state = apply(idx, state, save.actions[i]).state;
    } catch (e) {
      if (!(e instanceof ActionRejected)) throw e;
      io.out(`replay diverges at action ${i}: ${e.code}: ${e.message}`);
      return REPLAY_MISMATCH;
    }
  }
  const hash = stateHash(state);
  if (hash !== save.snapshot?.state_hash) {
    io.out(`replay diverges: after ${save.actions.length} actions the hash is ${hash}, the save's snapshot says ${save.snapshot?.state_hash}`);
    return REPLAY_MISMATCH;
  }
  io.out(`replay ok ${hash}`);
  return 0;
}
