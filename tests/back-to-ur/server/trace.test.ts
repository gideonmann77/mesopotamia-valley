// Session trace (docs/engine/README.md §17.1, §21.4, §21.5): POST /api/games/{id}/trace appends the
// client's records to <data-dir>/traces/<id>.jsonl; `--no-trace` writes nothing and health says so;
// a rejected action is logged with its params and the engine's message.
import { existsSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startServer, type RunningServer } from "../../../src/back-to-ur/server/app.ts";
import { FIXTURE_DIR } from "../helpers.ts";

const servers: RunningServer[] = [];
async function server(trace: boolean) {
  const dataDir = mkdtempSync(join(tmpdir(), "ur-trace-"));
  const webDir = mkdtempSync(join(tmpdir(), "ur-web-"));
  writeFileSync(join(webDir, "index.html"), "<!doctype html><title>Mesopotamia Valley</title>");
  const srv = await startServer({ host: "127.0.0.1", port: 0, contentDir: FIXTURE_DIR, dataDir, webDir, logToStderr: false, trace });
  servers.push(srv);
  const api = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(srv.url + path, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  };
  return { srv, dataDir, api };
}

let on: Awaited<ReturnType<typeof server>>;
let off: Awaited<ReturnType<typeof server>>;
beforeAll(async () => {
  on = await server(true);
  off = await server(false);
});
afterAll(async () => {
  for (const s of servers) await s.close();
});

describe("POST /api/games/{id}/trace (§21.5)", () => {
  it("health says whether tracing is on and names the data dir", async () => {
    expect((await on.api("GET", "/api/health")).json).toMatchObject({ trace: true, data_dir: on.dataDir });
    expect((await off.api("GET", "/api/health")).json).toMatchObject({ trace: false });
  });

  it("appends each record as one JSON line with recv and session", async () => {
    const g = await on.api("POST", "/api/games", { seed: 5 });
    const id = g.json.game_id;
    const records = [{ k: "start", t: 1, at: 1700000000000, gt: { day: 0, watch: "dawn" }, mode: "new" }, { k: "pos", t: 20, at: 1700000000019, gt: null, district: "district.karum", x: 3, y: 4 }];
    const r = await on.api("POST", `/api/games/${id}/trace`, { session: "s1", records });
    expect(r.status).toBe(204);
    await on.api("POST", `/api/games/${id}/trace`, { session: "s1", records: [{ k: "idle", t: 30000, at: 1700000030000, gt: null, ms: 12000 }] });
    const lines = readFileSync(join(on.dataDir, "traces", `${id}.jsonl`), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    expect(lines.map((l) => l.k)).toEqual(["start", "pos", "idle"]);
    expect(lines[0]).toMatchObject({ session: "s1", mode: "new" });
    expect(typeof lines[0].recv).toBe("string");
  });

  it("refuses unknown games and malformed batches", async () => {
    expect((await on.api("POST", "/api/games/0000000000000000/trace", { session: "x", records: [] })).status).toBe(404);
    const g = await on.api("POST", "/api/games", { seed: 6 });
    const id = g.json.game_id;
    expect((await on.api("POST", `/api/games/${id}/trace`, { session: "x", records: "no" })).status).toBe(400);
    expect((await on.api("POST", `/api/games/${id}/trace`, { session: "x", records: [1, 2] })).status).toBe(400);
    expect((await on.api("POST", `/api/games/${id}/trace`, { session: "x", records: Array.from({ length: 501 }, () => ({ k: "pos" })) })).status).toBe(400);
  });

  it("writes nothing under --no-trace", async () => {
    const g = await off.api("POST", "/api/games", { seed: 7 });
    const id = g.json.game_id;
    const r = await off.api("POST", `/api/games/${id}/trace`, { session: "s", records: [{ k: "start", t: 0, at: 0, gt: null }] });
    expect(r.status).toBe(204);
    expect(existsSync(join(off.dataDir, "traces", `${id}.jsonl`))).toBe(false);
  });

  it("never changes the game: seq and save are untouched by a trace", async () => {
    const g = await on.api("POST", "/api/games", { seed: 8 });
    const id = g.json.game_id;
    const save = readFileSync(join(on.dataDir, "saves", `${id}.json`), "utf8");
    await on.api("POST", `/api/games/${id}/trace`, { session: "s", records: [{ k: "action", t: 1, at: 1, gt: null, type: "wait", params: { watches: 1 } }] });
    expect(readFileSync(join(on.dataDir, "saves", `${id}.json`), "utf8")).toBe(save);
    expect((await on.api("GET", `/api/games/${id}`)).json.seq).toBe(0);
  });
});

describe("the log of a rejected action (§21.4)", () => {
  it("carries the params and the engine's message", async () => {
    const g = await on.api("POST", "/api/games", { seed: 9 });
    const id = g.json.game_id;
    const r = await on.api("POST", `/api/games/${id}/actions`, { type: "wait", params: { watches: 9 } });
    expect(r.status).toBe(400);
    const log = readFileSync(join(on.dataDir, "logs", "ur.log"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    const rej = log.find((l) => l.event === "rejected" && l.game_id === id);
    expect(rej).toMatchObject({ action_type: "wait", status: "bad_params", params: { watches: 9 } });
    expect(typeof rej.message).toBe("string");
    expect(rej.message.length).toBeGreaterThan(0);
  });
});
