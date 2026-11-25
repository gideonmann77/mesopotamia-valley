// bin/ur simulate (docs/engine/README.md §2, §20): plays whole games with the built-in bot and prints a
// summary per seed (days, actions, cause of ending, final state hash, coverage table of the §20 systems).
//   --seed N | --seeds A-B   --json   --repeat K   --save-to DATA_DIR   --reveal
// Exit: 0 all games ended with every system exercised (and, with --seeds, every request kind taken); 2 coverage incomplete; 3 nondeterminism under
// --repeat; 1 crash or bad arguments.

import { randomBytes } from "node:crypto";
import { checkContent, formatProblem, summaryLine } from "../content/check.ts";
import { DEFAULT_CONTENT_DIR, loadContent } from "../content/loader.ts";
import { buildIndex } from "../engine/index.ts";
import { playGame, SYSTEMS, type GameResult } from "../engine/simulate.ts";
import { GameStore } from "../server/saves.ts";
import { flag, UsageError, type Args, type Io } from "./main.ts";

function seedsOf(args: Args): number[] {
  const one = flag(args, "seed");
  const range = flag(args, "seeds");
  if (one !== undefined && range !== undefined) throw new UsageError("give --seed N or --seeds A-B, not both");
  if (one !== undefined) {
    if (!/^\d+$/.test(one)) throw new UsageError(`bad --seed ${one}`);
    return [Number(one)];
  }
  if (range !== undefined) {
    const m = /^(\d+)-(\d+)$/.exec(range);
    if (!m || Number(m[1]) > Number(m[2])) throw new UsageError(`bad --seeds ${range} (A-B with A <= B)`);
    return Array.from({ length: Number(m[2]) - Number(m[1]) + 1 }, (_, i) => Number(m[1]) + i);
  }
  throw new UsageError("--seed N or --seeds A-B is required");
}

export async function simulateCommand(args: Args, io: Io): Promise<number> {
  const seeds = seedsOf(args);
  const repeatText = flag(args, "repeat") ?? "1";
  if (!/^[1-9]\d*$/.test(repeatText)) throw new UsageError(`bad --repeat ${repeatText}`);
  const repeat = Number(repeatText);
  const saveTo = flag(args, "save-to");
  const contentDir = flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR;
  const report = checkContent(contentDir);
  if (report.errors.length) {
    for (const p of report.errors) io.err(formatProblem(p));
    io.err(summaryLine(report));
    return 1;
  }
  const idx = buildIndex(loadContent(contentDir).content);
  const store = saveTo ? new GameStore(idx, saveTo) : null;
  const json: Record<string, unknown>[] = [];
  let incomplete = false;
  let mismatch = false;
  // §20 requests by kind across the run
  const byKind: Record<string, { taken: number; done: number }> = {};
  const kinds = [...new Set([...idx.townspeople.values()].flatMap((p) => p.beats.flatMap((b) => (b.hook && b.hook.kind !== "talk" ? [b.hook.kind] : []))))].sort();
  for (const seed of seeds) {
    let r: GameResult;
    const hashes: string[] = [];
    try {
      r = playGame(idx, seed);
      hashes.push(r.hash);
      for (let k = 1; k < repeat; k++) hashes.push(playGame(idx, seed).hash);
    } catch (e) {
      io.err(`simulate: seed ${seed} crashed: ${e instanceof Error ? (e.stack ?? e.message) : String(e)}`);
      return 1;
    }
    for (const [k, n] of Object.entries(r.requests)) {
      const t = (byKind[k] ??= { taken: 0, done: 0 });
      t.taken += n.taken;
      t.done += n.done;
    }
    const match = hashes.every((h) => h === hashes[0]);
    if (!match) mismatch = true;
    const missing = SYSTEMS.filter((x) => !r.coverage[x]);
    if (missing.length || r.state.phase !== "ended") incomplete = true;
    let saved: string | null = null;
    if (store) {
      saved = randomBytes(8).toString("hex");
      store.save({ id: saved, seed, created: new Date().toISOString(), actions: r.actions, state: r.state });
    }
    const reveal = args.flags.reveal ? { heaven: r.state.hidden.heaven, end_day: r.state.hidden.end_day, climate: r.state.hidden.climate } : {};
    if (args.flags.json) {
      json.push({
        seed, days: r.days, actions: r.actions.length, cause: r.cause, hash: r.hash, coverage: r.coverage, missing, requests: r.requests,
        ...(repeat > 1 ? { repeats: hashes.length, repeats_match: match } : {}), ...(saved ? { saved } : {}), ...reveal,
      });
      continue;
    }
    io.out(`seed ${seed}: ${r.days} days, ${r.actions.length} actions, ended by ${r.cause}, hash ${r.hash}`);
    if (args.flags.reveal) io.out(`  heaven ${reveal.heaven}; end day ${reveal.end_day}; legal climate ${JSON.stringify(reveal.climate)}`);
    io.out("  coverage:");
    for (const x of SYSTEMS) io.out(`    ${r.coverage[x] ? "[x]" : "[ ]"} ${x}`);
    if (missing.length) io.out(`  not exercised: ${missing.join(", ")}`);
    if (repeat > 1) io.out(match ? `  repeats: ${repeat} runs, all hashes match` : `  repeats: hashes differ: ${hashes.join(" ")}`);
    if (saved) io.out(`saved ${saved}`);
  }
  const never = kinds.filter((k) => !byKind[k]?.taken);
  if (args.flags.json) io.out(JSON.stringify({ games: json, requests_by_kind: byKind, kinds_never_taken: never }, null, 1));
  else {
    io.out(`requests by kind, across ${seeds.length} game${seeds.length === 1 ? "" : "s"} (taken/done):`);
    io.out(`  ${kinds.map((k) => `${k} ${byKind[k]?.taken ?? 0}/${byKind[k]?.done ?? 0}`).join(", ")}`);
    if (never.length) io.out(`  never taken: ${never.join(", ")}`);
  }
  // §20: the kinds are judged across a run of --seeds, not one game
  if (never.length && flag(args, "seeds") !== undefined) incomplete = true;
  return mismatch ? 3 : incomplete ? 2 : 0;
}
