// bin/ur session GAME_ID | --list (docs/engine/README.md §2, §21.6): reads the save, the server log
// (ur.log and its rotations) and the client trace of a game from the data dir and prints the
// account built by session-lib.ts.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { DEFAULT_CONTENT_DIR, loadContent } from "../content/loader.ts";
import { buildIndex } from "../engine/index.ts";
import type { SaveFile } from "../server/saves.ts";
import { defaultDataDir, flag, UsageError, type Args, type Io } from "./main.ts";
import { buildSession, dur, formatSession, type LogRec, type TraceRec } from "./session-lib.ts";
import { reconstructSession } from "./film-reconstruct.ts";
import { filmCommand, frameCommand } from "./film.ts";

function readJsonl<T>(file: string): T[] {
  if (!existsSync(file)) return [];
  const out: T[] = [];
  for (const line of readFileSync(file, "utf8").split("\n")) {
    if (!line.trim()) continue;
    try {
      out.push(JSON.parse(line) as T);
    } catch {
      /* a torn last line */
    }
  }
  return out;
}

function readLogs(dataDir: string): LogRec[] {
  const dir = join(dataDir, "logs");
  return ["ur.log.2", "ur.log.1", "ur.log"].flatMap((f) => readJsonl<LogRec>(join(dir, f)));
}

/** `--since`: an ISO time, or 30m / 2h / 1d back from now. */
export function parseSince(text: string, now = Date.now()): number {
  const m = /^(\d+)([smhd])$/.exec(text);
  if (m) return now - Number(m[1]) * { s: 1000, m: 60000, h: 3600000, d: 86400000 }[m[2] as "s" | "m" | "h" | "d"];
  const t = Date.parse(text);
  if (Number.isNaN(t)) throw new UsageError(`bad --since ${text} (an ISO time, or 30m, 2h, 1d)`);
  return t;
}

export async function sessionCommand(args: Args, io: Io): Promise<number> {
  const dataDir = resolve(flag(args, "data-dir") ?? defaultDataDir(io.env));
  const savesDir = join(dataDir, "saves");
  if (args.flags.list === true) {
    if (!existsSync(savesDir)) {
      io.err(`session: no saves in ${dataDir}`);
      return 1;
    }
    const logs = readLogs(dataDir);
    const rows: { id: string; last: number; line: string }[] = [];
    for (const f of readdirSync(savesDir)) {
      const m = /^([0-9a-f]{16})\.json$/.exec(f);
      if (!m) continue;
      try {
        const save = JSON.parse(readFileSync(join(savesDir, f), "utf8")) as SaveFile;
        const tracePath = join(dataDir, "traces", `${m[1]}.jsonl`);
        const hasTrace = existsSync(tracePath);
        const times = logs.filter((l) => l.game_id === m[1]).map((l) => Date.parse(l.ts));
        const last = Math.max(statSync(join(savesDir, f)).mtimeMs, hasTrace ? statSync(tracePath).mtimeMs : 0, ...times);
        const played = last - Date.parse(save.created);
        rows.push({ id: m[1], last, line: `${m[1]}  ${save.name ?? "—"}  last ${new Date(last).toISOString().slice(0, 19)}Z  ${save.actions.length} actions  played ${dur(played)}  trace ${hasTrace ? "yes" : "no"}` });
      } catch {
        /* unreadable save */
      }
    }
    rows.sort((a, b) => b.last - a.last);
    for (const r of rows) io.out(r.line);
    if (!rows.length) io.out("no games");
    return 0;
  }
  const id = args.positional[0];
  if (!id) throw new UsageError("usage: bin/ur session GAME_ID [--data-dir DIR] [--json] [--since ISO|30m] [--reconstruct --server URL [--out DIR] [--build DIR]] | --list");
  const savePath = join(savesDir, `${id}.json`);
  if (!/^[0-9a-f]{16}$/.test(id) || !existsSync(savePath)) {
    io.err(`session: no game ${id} in ${dataDir}`);
    return 1;
  }
  if (args.flags.reconstruct === true) {
    // §21.7: rebuild the screens of a session recorded before filming, against a server of the build played
    const server = flag(args, "server");
    if (!server) throw new UsageError("--reconstruct needs --server URL (a bin/ur serve of the build that was played)");
    const out = resolve(flag(args, "out") ?? join(dataDir, "film", id, "reconstructed"));
    const gap = flag(args, "max-gap");
    const limit = flag(args, "limit");
    return reconstructSession({ id, dataDir, server, out, build: flag(args, "build"), maxGapMs: gap ? Number(gap) : undefined, limit: limit ? Number(limit) : undefined, io });
  }
  if (args.flags.film === true || flag(args, "frame") !== undefined) {
    // §21.8: the recorded film, re-rendered as a filmstrip, or one frame's texts
    const idx0 = buildIndex(loadContent(flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR).content);
    const names = (x: string) => idx0.places.get(x)?.name ?? idx0.people.get(x)?.name ?? idx0.districts.get(x)?.name ?? (idx0 as unknown as { townspeople: Map<string, { name: string }> }).townspeople.get(x)?.name ?? x;
    const n = flag(args, "frame");
    if (n !== undefined) return frameCommand({ dataDir, id, n: Number(n), names, io });
    return filmCommand({ dataDir, id, out: resolve(flag(args, "out") ?? join(dataDir, "film", id, "strip")), names, io });
  }
  const save = JSON.parse(readFileSync(savePath, "utf8")) as SaveFile;
  const idx = buildIndex(loadContent(flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR).content);
  const trace = readJsonl<TraceRec>(join(dataDir, "traces", `${id}.jsonl`));
  const sinceText = flag(args, "since");
  const s = buildSession(idx, save, readLogs(dataDir), trace, sinceText ? { since: parseSince(sinceText) } : {});
  io.out(args.flags.json === true ? JSON.stringify(s, null, 1) : formatSession(s));
  return 0;
}
