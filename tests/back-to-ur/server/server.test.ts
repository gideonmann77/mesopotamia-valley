import { existsSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startServer, type RunningServer } from "../../../src/back-to-ur/server/app.ts";
import { auditValue } from "../../../src/back-to-ur/engine/leak.ts";
import { FIXTURE_DIR } from "../helpers.ts";

let srv: RunningServer;
let dataDir: string;
let webDir: string;

const api = async (method: string, path: string, body?: unknown, headers: Record<string, string> = {}) => {
  const res = await fetch(srv.url + path, {
    method,
    headers: { "content-type": "application/json", ...headers },
    body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    /* not JSON */
  }
  return { status: res.status, json, text, headers: res.headers };
};

beforeAll(async () => {
  dataDir = mkdtempSync(join(tmpdir(), "ur-data-"));
  webDir = mkdtempSync(join(tmpdir(), "ur-web-"));
  writeFileSync(join(webDir, "index.html"), "<!doctype html><title>Mesopotamia Valley</title>");
  writeFileSync(join(webDir, "app.css"), "body{}");
  srv = await startServer({ host: "127.0.0.1", port: 0, contentDir: FIXTURE_DIR, dataDir, webDir, logToStderr: false });
});
afterAll(async () => {
  await srv.close();
});

describe("server: routes (§17.1)", () => {
  it("GET /api/health", async () => {
    const r = await api("GET", "/api/health");
    expect(r.status).toBe(200);
    expect(r.json).toMatchObject({ ok: true, engine_version: "1.0.0" });
    expect(r.json.content_digest).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  it("GET /api/content sends the bundle with an ETag and honours If-None-Match", async () => {
    const r = await api("GET", "/api/content");
    expect(r.status).toBe(200);
    expect(r.json.content_digest).toBe(r.headers.get("etag")?.replace(/"/g, ""));
    expect(r.json.signs.length).toBeGreaterThan(10);
    expect(r.json).not.toHaveProperty("jobs");
    const again = await api("GET", "/api/content", undefined, { "if-none-match": r.headers.get("etag")! });
    expect(again.status).toBe(304);
  });

  it("POST /api/games creates a game: 201 with view and opening events, and a save on disk", async () => {
    const r = await api("POST", "/api/games", { seed: 42 });
    expect(r.status).toBe(201);
    expect(r.json.game_id).toMatch(/^[0-9a-f]{16}$/);
    expect(r.json.seq).toBe(0);
    expect(r.json.view.player.place).toBe("place.toll_station");
    expect(r.json.events.map((e: any) => e.type)).toContain("day_began");
    const save = JSON.parse(readFileSync(join(dataDir, "saves", `${r.json.game_id}.json`), "utf8"));
    expect(save).toMatchObject({ format: "back-to-ur-save", version: 1, engine_version: "1.0.0", seed: 42, actions: [] });
    expect(save.snapshot.seq).toBe(0);
    expect(save.snapshot.state_hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it("accepts wait, persists it, and serves the game back", async () => {
    const g = (await api("POST", "/api/games", { seed: 7 })).json;
    const r = await api("POST", `/api/games/${g.game_id}/actions`, { type: "wait", params: { watches: 2 }, expect_seq: 0 });
    expect(r.status).toBe(200);
    expect(r.json.seq).toBe(1);
    expect(r.json.view.time.watch).toBe("midday");
    expect(r.json.events[0].type).toBe("time_passed");
    const save = JSON.parse(readFileSync(join(dataDir, "saves", `${g.game_id}.json`), "utf8"));
    expect(save.actions).toEqual([{ type: "wait", params: { watches: 2 } }]);
    const back = await api("GET", `/api/games/${g.game_id}`);
    expect(back.json).toMatchObject({ game_id: g.game_id, seq: 1 });
    expect(back.json.view.time.watch).toBe("midday");
  });

  it("maps rejections to the error model (§21.2) and saves nothing", async () => {
    const g = (await api("POST", "/api/games", { seed: 8 })).json;
    const path = `/api/games/${g.game_id}/actions`;
    expect((await api("POST", path, { type: "fly", params: {} })).json.error.code).toBe("unknown_action");
    expect((await api("POST", path, { type: "fly", params: {} })).status).toBe(400);
    const bad = await api("POST", path, { type: "wait", params: { watches: 0 } });
    expect([bad.status, bad.json.error.code]).toEqual([400, "bad_params"]);
    const stub = await api("POST", path, { type: "enter", params: { place: "place.no_such_place" } });
    expect([stub.status, stub.json.error.code]).toEqual([409, "not_here"]);
    const stale = await api("POST", path, { type: "wait", params: { watches: 1 }, expect_seq: 5 });
    expect([stale.status, stale.json.error.code]).toEqual([409, "stale"]);
    const badJson = await api("POST", path, "{nope");
    expect([badJson.status, badJson.json.error.code]).toEqual([400, "bad_json"]);
    const big = await api("POST", path, JSON.stringify({ type: "wait", params: { watches: 1 }, pad: "x".repeat(70000) }));
    expect([big.status, big.json.error.code]).toEqual([413, "body_too_large"]);
    const save = JSON.parse(readFileSync(join(dataDir, "saves", `${g.game_id}.json`), "utf8"));
    expect(save.actions).toEqual([]);
    const missing = await api("GET", "/api/games/0123456789abcdef");
    expect([missing.status, missing.json.error.code]).toEqual([404, "game_not_found"]);
    expect((await api("POST", "/api/games", { seed: -1 })).status).toBe(400);
    expect((await api("POST", "/api/games", { name: "Gilgamesh" })).json.error.code).toBe("bad_params");
  });

  it("serializes concurrent actions on one game", async () => {
    const g = (await api("POST", "/api/games", { seed: 9 })).json;
    const path = `/api/games/${g.game_id}/actions`;
    const rs = await Promise.all([1, 2, 3, 4].map(() => api("POST", path, { type: "wait", params: { watches: 1 } })));
    expect(rs.map((r) => r.json.seq).sort()).toEqual([1, 2, 3, 4]);
    expect((await api("GET", `/api/games/${g.game_id}`)).json.seq).toBe(4);
  });

  it("lists games by rescanning saves, including ones written by others", async () => {
    const g = (await api("POST", "/api/games", { seed: 10 })).json;
    const list = (await api("GET", "/api/games")).json;
    const row = list.find((x: any) => x.game_id === g.game_id);
    expect(row).toMatchObject({ day_label: "1/VIII/Si 10", phase: "play" });
    expect(Date.parse(row.updated)).not.toBeNaN();
  });

  it("reloads a game from its save by replay after eviction, and refuses newer save versions", async () => {
    const g = (await api("POST", "/api/games", { seed: 11 })).json;
    await api("POST", `/api/games/${g.game_id}/actions`, { type: "wait", params: { watches: 3 } });
    const before = (await api("GET", `/api/games/${g.game_id}`)).json;
    srv.store.evictAll();
    const after = (await api("GET", `/api/games/${g.game_id}`)).json;
    expect(after).toEqual(before);
    const file = join(dataDir, "saves", `${g.game_id}.json`);
    const save = JSON.parse(readFileSync(file, "utf8"));
    writeFileSync(file, JSON.stringify({ ...save, version: 2 }));
    srv.store.evictAll();
    const r = await api("GET", `/api/games/${g.game_id}`);
    expect([r.status, r.json.error.code]).toEqual([409, "save_incompatible"]);
  });

  it("never serves hidden state over HTTP", async () => {
    const g = (await api("POST", "/api/games", { seed: 12 })).json;
    expect(auditValue(g)).toEqual([]);
    expect(JSON.stringify(g)).not.toContain('"hidden"');
  });

  it("serves static files from web/, index.html for /, and 404 outside it", async () => {
    const root = await api("GET", "/");
    expect(root.status).toBe(200);
    expect(root.headers.get("content-type")).toMatch(/text\/html/);
    expect((await api("GET", "/app.css")).headers.get("content-type")).toMatch(/text\/css/);
    expect((await api("GET", "/../package.json")).status).toBe(404);
    expect((await api("GET", "/%2e%2e/package.json")).status).toBe(404);
    expect((await api("GET", "/nope.js")).status).toBe(404);
    expect((await api("GET", "/api/nope")).status).toBe(404);
  });

  it("logs JSON lines to <data-dir>/logs/ur.log without hidden facts", async () => {
    const log = readFileSync(join(dataDir, "logs", "ur.log"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    expect(log.some((l) => l.event === "request" && typeof l.ms === "number")).toBe(true);
    expect(log.some((l) => l.event === "action" && l.action_type === "wait")).toBe(true);
    expect(log.some((l) => l.event === "rejected")).toBe(true);
    expect(log.some((l) => l.event === "saved")).toBe(true);
    for (const l of log) expect(Object.keys(l)).not.toContain("heaven");
    expect(existsSync(join(dataDir, "saves"))).toBe(true);
    expect(readdirSync(join(dataDir, "saves")).every((f) => f.endsWith(".json"))).toBe(true);
  });
});

describe("server: the packaged web/ directory", () => {
  it("serves a placeholder index.html until the client is built", async () => {
    const dataDir = mkdtempSync(join(tmpdir(), "ur-data-"));
    const s = await startServer({ host: "127.0.0.1", port: 0, contentDir: FIXTURE_DIR, dataDir, logToStderr: false });
    try {
      const r = await fetch(s.url + "/");
      expect(r.status).toBe(200);
      expect(await r.text()).toContain("Mesopotamia Valley");
    } finally {
      await s.close();
    }
  });
});
