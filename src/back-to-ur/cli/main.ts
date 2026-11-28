// bin/ur (docs/engine/README.md §2): argument parsing for every subcommand.
// run() returns the exit code so tests can drive it in-process; the bottom of this file is the
// process entry point used by bin/ur.

import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { checkContentCommand } from "./check-content.ts";
import { textsCommand } from "./texts.ts";
import { peopleCommand } from "./people.ts";
import { playCommand } from "./play.ts";
import { screenshotsCommand } from "./screenshots.ts";
import { playtestCommand } from "./playtest.ts";
import { serveCommand } from "./serve.ts";
import { sessionCommand } from "./session.ts";
import { buildStaticCommand, serveStaticCommand } from "./build-static.ts";
import { replayCommand } from "./replay.ts";
import { simulateCommand } from "./simulate.ts";

export interface Io {
  out: (line: string) => void;
  err: (line: string) => void;
  env: Record<string, string | undefined>;
}

export class UsageError extends Error {}

/** Parsed flags: --name value, --flag (true), and positional words. */
export interface Args {
  flags: Record<string, string | true>;
  positional: string[];
}

const BOOLEAN_FLAGS = new Set(["json", "raw", "help", "reveal", "check", "no-trace", "list", "reconstruct", "film", "no-film"]);

export function parseArgs(argv: string[]): Args {
  const flags: Record<string, string | true> = {};
  const positional: string[] = [];
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq > 0) flags[a.slice(2, eq)] = a.slice(eq + 1);
      else if (BOOLEAN_FLAGS.has(a.slice(2)) || i + 1 >= argv.length || argv[i + 1].startsWith("--")) flags[a.slice(2)] = true;
      else flags[a.slice(2)] = argv[++i];
    } else positional.push(a);
  }
  return { flags, positional };
}

export function flag(args: Args, name: string): string | undefined {
  const v = args.flags[name];
  if (v === true) throw new UsageError(`--${name} needs a value`);
  return v;
}

/** §2 serve --data-dir default: $UR_DATA_DIR, else /data/back-to-ur if that directory exists, else ./var. */
export function defaultDataDir(env: Record<string, string | undefined>, exists: (p: string) => boolean = existsSync): string {
  if (env.UR_DATA_DIR) return env.UR_DATA_DIR;
  if (exists("/data/back-to-ur")) return "/data/back-to-ur";
  return resolve("var");
}

export const HELP = `usage: bin/ur <subcommand> [options]   (all accept --content-dir DIR)

subcommands:
  serve          serve the API and web/   --host 127.0.0.1 --port 8740 --data-dir DIR --log-level info [--no-trace] [--no-film]
  session        read a played session   GAME_ID | --list   [--data-dir DIR] [--json] [--since ISO|30m|2h|1d]
                 [--film [--out DIR] | --frame N | --reconstruct --server URL [--out DIR] [--build DIR]]
  check-content  validate the content files (§3.18)   --json
  texts          list every player-visible string with its source id (§3.19)   [--check] [--json]
  people         read the cast from content: who is where, each watch, and their storylines (§24.8)
                 [--district D] [--day d/M/Y] [--person ID] [--json]
  play           command-line client of the API   --url URL  new [--seed N] [--name NAME] | list |
                 view ID [--raw] | act ID JSON | content [--raw] | audit ID
  simulate       play whole games with the bot   --seed N | --seeds A-B [--json] [--repeat K] [--save-to DATA_DIR] [--reveal]
  screenshots    capture the screenshot manifest   --out DIR [--shots a,b] [--manifest PATH] [--port N] [--data-dir DIR]
  playtest       play the game in a browser from scripts   [NAME ...] --out DIR [--port N] [--data-dir DIR] [--cpu-slowdown N]
                 [--static DIR | --url URL]  (no game server: against a static build, docs/static)
  replay         replay a save and compare hashes   SAVEFILE
  build-static   the game as a static site, engine in the page (docs/static)   --out DIR
  serve-static   serve a static build's files and nothing else   DIR [--host 127.0.0.1] [--port 8741]
`;

export async function run(argv: string[], io: Io): Promise<number> {
  const [sub, ...rest] = argv;
  try {
    const args = parseArgs(rest);
    switch (sub) {
      case undefined:
      case "--help":
      case "-h":
      case "help":
        io.out(HELP);
        return sub === undefined ? 1 : 0;
      case "check-content":
        return checkContentCommand(args, io);
      case "texts":
        return textsCommand(args, io);
      case "people":
        return peopleCommand(args, io);
      case "serve":
        return await serveCommand(args, io);
      case "play":
        return await playCommand(args, io);
      case "screenshots":
        return await screenshotsCommand(args, io);
      case "simulate":
        return await simulateCommand(args, io);
      case "playtest":
        return await playtestCommand(args, io);
      case "replay":
        return replayCommand(args, io);
      case "build-static":
        return await buildStaticCommand(args, io);
      case "serve-static":
        return await serveStaticCommand(args, io);
      case "session":
        return await sessionCommand(args, io);
      default:
        io.err(`unknown subcommand: ${sub}\n${HELP}`);
        return 1;
    }
  } catch (e) {
    if (e instanceof UsageError) {
      io.err(`${sub}: ${e.message}`);
      return 1;
    }
    throw e;
  }
}

const isMain = process.argv[1] && resolve(process.argv[1]) === resolve(new URL(import.meta.url).pathname);
if (isMain) {
  const io: Io = { out: (s) => process.stdout.write(s + "\n"), err: (s) => process.stderr.write(s + "\n"), env: process.env };
  run(process.argv.slice(2), io).then(
    (code) => {
      // serve keeps the process alive itself; everything else exits with its code
      if (code !== -1) process.exitCode = code;
    },
    (e) => {
      process.stderr.write(`${e instanceof Error ? e.stack ?? e.message : String(e)}\n`);
      process.exitCode = 1;
    },
  );
}
