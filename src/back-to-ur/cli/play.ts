// bin/ur play (§2): a thin HTTP client of the API, the command-line surface of the game.
//   play [--url URL] new [--seed N] [--name NAME] | list | view ID [--raw] | act ID JSON |
//        content [--raw] | audit ID | originals ID
// Exit 0 ok; 5 API error (body printed); 6 audit findings.

import { loadContent, DEFAULT_CONTENT_DIR } from "../content/loader.ts";
import { auditValue } from "../engine/leak.ts";
import { dayLabel } from "../engine/calendar.ts";
import type { GameEvent } from "../engine/types/events.ts";
import type { View } from "../engine/types/view.ts";
import { flag, UsageError, type Args, type Io } from "./main.ts";

export const DEFAULT_URL = "http://127.0.0.1:8740";

class ApiError extends Error {
  constructor(readonly status: number, readonly body: string) {
    super(`HTTP ${status}`);
  }
}

async function call(url: string, method: string, path: string, body?: unknown): Promise<unknown> {
  let res: Response;
  try {
    res = await fetch(url.replace(/\/$/, "") + path, {
      method,
      headers: body === undefined ? {} : { "content-type": "application/json" },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch (e) {
    throw new ApiError(0, JSON.stringify({ error: { code: "unreachable", message: `cannot reach ${url}: ${(e as Error).message}` } }));
  }
  const text = await res.text();
  if (!res.ok) throw new ApiError(res.status, text);
  return JSON.parse(text);
}

function summary(gameId: string, seq: number, v: View): string[] {
  const t = v.time;
  const d = (t.year - 10) * 48 + (t.month - 8) * 4 + (t.day - 1);
  const lines = [
    `game ${gameId}  seq ${seq}  phase ${v.phase}`,
    `${dayLabel(d)}, ${t.watch} (${t.moments_left} moments left)  ${t.weather.kind}${t.festival ? `  festival: ${t.festival.name}` : ""}`,
    `${v.player.name}  at ${v.player.place ?? "the street"} in ${v.player.district}  silver ${v.player.silver_grains} grains`,
    `carried: ${v.player.inventory.filter((l) => l.where === "carried").map((l) => `${l.good} ×${l.qty}`).join(", ") || "nothing"}`,
    `tablets: ${v.tablets.map((x) => x.id).join(", ") || "none"}`,
    `people here: ${v.district.people.map((p) => `${p.id}@${p.place ?? "street"}${p.at_door ? " (door)" : ""}`).join(", ") || "none"}`,
  ];
  if (v.lessons_pending.length) lines.push(`lessons pending: ${v.lessons_pending.map((l) => l.id).join(", ")}`);
  lines.push(`actions: ${v.actions_available.join(", ") || "none"}`);
  return lines;
}

const printEvents = (io: Io, events: GameEvent[]) => {
  for (const e of events) io.out(`${e.type}: ${e.text}`);
};

export async function playCommand(args: Args, io: Io): Promise<number> {
  const url = flag(args, "url") ?? DEFAULT_URL;
  const [verb, ...pos] = args.positional;
  try {
    switch (verb) {
      case "new": {
        const body: Record<string, unknown> = {};
        const seed = flag(args, "seed");
        if (seed !== undefined) body.seed = Number(seed);
        const name = flag(args, "name");
        if (name !== undefined) body.name = name;
        const r = (await call(url, "POST", "/api/games", body)) as { game_id: string; seq: number; view: View; events: GameEvent[] };
        for (const l of summary(r.game_id, r.seq, r.view)) io.out(l);
        printEvents(io, r.events);
        return 0;
      }
      case "list": {
        const r = (await call(url, "GET", "/api/games")) as { game_id: string; day_label: string; phase: string; updated: string }[];
        for (const g of r) io.out(`${g.game_id}  ${g.day_label}  ${g.phase}  ${g.updated}`);
        if (!r.length) io.out("no games");
        return 0;
      }
      case "view": {
        if (!pos[0]) throw new UsageError("view needs a game id");
        const r = (await call(url, "GET", `/api/games/${pos[0]}`)) as { game_id: string; seq: number; view: View };
        if (args.flags.raw) io.out(JSON.stringify(r, null, 1));
        else for (const l of summary(r.game_id, r.seq, r.view)) io.out(l);
        return 0;
      }
      case "act": {
        if (!pos[0] || !pos[1]) throw new UsageError("act needs a game id and an action as JSON");
        let action: unknown;
        try {
          action = JSON.parse(pos[1]);
        } catch {
          throw new UsageError(`not JSON: ${pos[1]}`);
        }
        const r = (await call(url, "POST", `/api/games/${pos[0]}/actions`, action)) as { seq: number; events: GameEvent[] };
        io.out(`seq ${r.seq}`);
        printEvents(io, r.events);
        return 0;
      }
      case "content": {
        const r = (await call(url, "GET", "/api/content")) as Record<string, unknown>;
        if (args.flags.raw) io.out(JSON.stringify(r, null, 1));
        else {
          for (const [k, v] of Object.entries(r)) {
            if (Array.isArray(v)) io.out(`${k.padEnd(12)} ${v.length}`);
            else if (v && typeof v === "object") io.out(`${k.padEnd(12)} ${Object.keys(v).length}`);
          }
          io.out(`digest       ${String(r.content_digest)}`);
        }
        return 0;
      }
      case "audit": {
        if (!pos[0]) throw new UsageError("audit needs a game id");
        const game = (await call(url, "GET", `/api/games/${pos[0]}`)) as { view: View };
        const bundle = await call(url, "GET", "/api/content");
        // spoiler entries are not in the bundle; take them from the local content when available
        let spoilerCodex: { id: string; body: string }[] = [];
        try {
          spoilerCodex = loadContent(flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR).content.codex.filter((c) => c.spoiler);
        } catch {
          /* audit without spoiler list */
        }
        const ending = game.view.phase === "ended";
        const findings = [
          ...auditValue(game, { spoilerCodex, ending }).map((f) => `view: ${f}`),
          ...auditValue(bundle, { spoilerCodex }).map((f) => `content: ${f}`),
        ];
        if (!findings.length) {
          io.out("audit ok");
          return 0;
        }
        for (const f of findings) io.out(f);
        return 6;
      }
      case "originals": {
        // §17.1, §3.22: the originals the game's ending has opened
        if (!pos[0]) throw new UsageError("originals needs a game id");
        const r = (await call(url, "GET", `/api/games/${pos[0]}/originals`)) as { artifacts: { id: string; kind: string; title: string }[] };
        for (const a of r.artifacts) io.out(`${a.id}  ${a.kind}  ${a.title}`);
        if (!r.artifacts.length) io.out("no originals opened (the game has not ended)");
        return 0;
      }
      default:
        throw new UsageError(`unknown verb ${verb ?? "(none)"}; use new, list, view, act, content, audit or originals`);
    }
  } catch (e) {
    if (e instanceof ApiError) {
      io.err(`API error ${e.status}`);
      io.out(e.body);
      return 5;
    }
    throw e;
  }
}
