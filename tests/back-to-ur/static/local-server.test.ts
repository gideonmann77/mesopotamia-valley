// The in-page server of the static build (docs/static/README.md §2): the routes of engine §17.1
// answered without HTTP, saves in a Storage (§21.1 format), the quota fallbacks.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { buildIndex } from "../../../src/back-to-ur/engine/index.ts";
import { LocalServer, SAVE_PREFIX, installLocalServer } from "../../../src/back-to-ur/web/src/local/server.ts";
import { FIXTURE_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(FIXTURE_DIR).content);

/** A Storage held in a Map, with an optional byte limit to provoke QuotaExceededError. */
class MemStorage implements Storage {
  m = new Map<string, string>();
  limit = Infinity;
  get length() { return this.m.size; }
  key(i: number) { return [...this.m.keys()][i] ?? null; }
  getItem(k: string) { return this.m.get(k) ?? null; }
  setItem(k: string, v: string) {
    const used = [...this.m.entries()].filter(([x]) => x !== k).reduce((a, [x, y]) => a + x.length + y.length, 0);
    if (used + k.length + v.length > this.limit) throw new DOMException("full", "QuotaExceededError");
    this.m.set(k, v);
  }
  removeItem(k: string) { this.m.delete(k); }
  clear() { this.m.clear(); }
}

let store: MemStorage;
let srv: LocalServer;
beforeEach(() => {
  store = new MemStorage();
  srv = new LocalServer(idx, store);
});

describe("static: routes (§2, engine §17.1)", () => {
  it("health says no trace and no film", async () => {
    const r = await srv.handle("GET", "/api/health");
    expect(r.status).toBe(200);
    expect(r.body).toMatchObject({ ok: true, engine_version: "1.0.0", trace: false, film: false, data_dir: null });
    expect((r.body as any).content_digest).toBe(idx.set.digest);
  });

  it("content is the public bundle with engine version and digest", async () => {
    const r = await srv.handle("GET", "/api/content");
    expect(r.status).toBe(200);
    expect((r.body as any).content_digest).toBe(idx.set.digest);
    expect((r.body as any).signs.length).toBeGreaterThan(10);
    expect(r.body).not.toHaveProperty("jobs");
  });

  it("creates a game (201, view, opening events) and saves it in the Storage", async () => {
    const r = await srv.handle("POST", "/api/games", { seed: 42 });
    expect(r.status).toBe(201);
    const b = r.body as any;
    expect(b.game_id).toMatch(/^[0-9a-f]{16}$/);
    expect(b.seq).toBe(0);
    expect(b.view.player).toBeTruthy();
    expect(Array.isArray(b.events)).toBe(true);
    const save = JSON.parse(store.getItem(SAVE_PREFIX + b.game_id)!);
    expect(save).toMatchObject({ format: "back-to-ur-save", version: 1, seed: 42, actions: [] });
    expect(save.snapshot.seq).toBe(0);
  });

  it("a random seed when none is given", async () => {
    const a = (await srv.handle("POST", "/api/games", {})).body as any;
    const b = (await srv.handle("POST", "/api/games", {})).body as any;
    expect(a.game_id).not.toBe(b.game_id);
  });

  it("refuses a bad seed or name (400 bad_params)", async () => {
    expect((await srv.handle("POST", "/api/games", { seed: -1 })).status).toBe(400);
    const r = await srv.handle("POST", "/api/games", { name: 7 });
    expect(r.status).toBe(400);
    expect((r.body as any).error.code).toBe("bad_params");
  });

  it("applies an action, saves it, and GET returns the same seq", async () => {
    const g = (await srv.handle("POST", "/api/games", { seed: 1 })).body as any;
    const r = await srv.handle("POST", `/api/games/${g.game_id}/actions`, { type: "wait", params: { watches: 2 }, expect_seq: 0 });
    expect(r.status).toBe(200);
    expect((r.body as any).seq).toBe(1);
    expect(JSON.parse(store.getItem(SAVE_PREFIX + g.game_id)!).actions).toEqual([{ type: "wait", params: { watches: 2 } }]);
    const again = await srv.handle("GET", `/api/games/${g.game_id}`);
    expect((again.body as any).seq).toBe(1);
  });

  it("errors as engine §21.2: unknown action 400, rejection 409, stale 409, extra field 400, unknown game 404", async () => {
    const g = (await srv.handle("POST", "/api/games", { seed: 1 })).body as any;
    const path = `/api/games/${g.game_id}/actions`;
    const fly = await srv.handle("POST", path, { type: "fly", params: {} });
    expect([fly.status, (fly.body as any).error.code]).toEqual([400, "unknown_action"]);
    expect((await srv.handle("POST", path, { type: "enter", params: { place: "place.no_such_place" } })).status).toBe(409);
    const stale = await srv.handle("POST", path, { type: "wait", params: { watches: 1 }, expect_seq: 5 });
    expect([stale.status, (stale.body as any).error.code]).toEqual([409, "stale"]);
    expect((await srv.handle("POST", path, { type: "wait", params: { watches: 1 }, pad: 1 })).status).toBe(400);
    const missing = await srv.handle("GET", "/api/games/0123456789abcdef");
    expect([missing.status, (missing.body as any).error.code]).toEqual([404, "game_not_found"]);
    expect((await srv.handle("GET", "/api/nothing")).status).toBe(404);
  });

  it("applies actions on one game in order", async () => {
    const g = (await srv.handle("POST", "/api/games", { seed: 1 })).body as any;
    const rs = await Promise.all([1, 2, 3].map(() => srv.handle("POST", `/api/games/${g.game_id}/actions`, { type: "wait", params: { watches: 1 } })));
    expect(rs.map((r) => (r.body as any).seq)).toEqual([1, 2, 3]);
  });

  it("trace and film are 204 and keep nothing", async () => {
    const g = (await srv.handle("POST", "/api/games", { seed: 1 })).body as any;
    const before = store.length;
    expect((await srv.handle("POST", `/api/games/${g.game_id}/trace`, { session: "s", records: [{}] })).status).toBe(204);
    expect((await srv.handle("POST", `/api/games/${g.game_id}/film`, { session: "s", frames: [], inputs: [] })).status).toBe(204);
    expect(store.length).toBe(before);
  });

  it("originals are empty before the ending", async () => {
    const g = (await srv.handle("POST", "/api/games", { seed: 1 })).body as any;
    const r = await srv.handle("GET", `/api/games/${g.game_id}/originals`);
    expect(r.status).toBe(200);
    expect((r.body as any).artifacts).toEqual([]);
  });

  it("lists this browser's games, newest first, and ignores other keys", async () => {
    store.setItem("ur.lastGame", "x");
    const a = (await srv.handle("POST", "/api/games", { seed: 1 })).body as any;
    await new Promise((ok) => setTimeout(ok, 5));
    const b = (await srv.handle("POST", "/api/games", { seed: 2 })).body as any;
    const list = (await srv.handle("GET", "/api/games")).body as any[];
    expect(list.map((x) => x.game_id)).toEqual([b.game_id, a.game_id]);
    expect(list[0]).toHaveProperty("day_label");
  });
});

describe("static: saves (§2, engine §21.1)", () => {
  it("a fresh page (new LocalServer, same Storage) resumes the game from the snapshot", async () => {
    const g = (await srv.handle("POST", "/api/games", { seed: 5 })).body as any;
    const done = (await srv.handle("POST", `/api/games/${g.game_id}/actions`, { type: "wait", params: { watches: 3 } })).body as any;
    const fresh = new LocalServer(idx, store);
    const r = (await fresh.handle("GET", `/api/games/${g.game_id}`)).body as any;
    expect(r.seq).toBe(1);
    expect(r.view).toEqual(done.view);
  });

  it("a save without a snapshot loads by replay", async () => {
    const g = (await srv.handle("POST", "/api/games", { seed: 5 })).body as any;
    const done = (await srv.handle("POST", `/api/games/${g.game_id}/actions`, { type: "wait", params: { watches: 3 } })).body as any;
    const key = SAVE_PREFIX + g.game_id;
    const s = JSON.parse(store.getItem(key)!);
    delete s.snapshot;
    store.setItem(key, JSON.stringify(s));
    const r = (await new LocalServer(idx, store).handle("GET", `/api/games/${g.game_id}`)).body as any;
    expect(r.view).toEqual(done.view);
  });

  it("an unreadable save is 409 save_incompatible", async () => {
    store.setItem(SAVE_PREFIX + "0123456789abcdef", "{not json");
    const r = await srv.handle("GET", "/api/games/0123456789abcdef");
    expect([r.status, (r.body as any).error.code]).toEqual([409, "save_incompatible"]);
  });

  it("when storage is full, saves without the snapshot; when still full, plays on in memory with one warning", async () => {
    const g = (await srv.handle("POST", "/api/games", { seed: 5 })).body as any;
    const key = SAVE_PREFIX + g.game_id;
    const full = store.getItem(key)!;
    const s = JSON.parse(full);
    delete s.snapshot;
    store.limit = key.length + JSON.stringify({ ...s, actions: [{ type: "wait", params: { watches: 1 } }] }).length + 10;
    await srv.handle("POST", `/api/games/${g.game_id}/actions`, { type: "wait", params: { watches: 1 } });
    const saved = JSON.parse(store.getItem(key)!);
    expect(saved.snapshot).toBeUndefined();
    expect(saved.actions.length).toBe(1);

    store.limit = 10;
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    const r1 = await srv.handle("POST", `/api/games/${g.game_id}/actions`, { type: "wait", params: { watches: 1 } });
    const r2 = await srv.handle("POST", `/api/games/${g.game_id}/actions`, { type: "wait", params: { watches: 1 } });
    expect([(r1.body as any).seq, (r2.body as any).seq]).toEqual([2, 3]);
    expect(warn).toHaveBeenCalledTimes(1);
    warn.mockRestore();
  });
});

describe("static: the page's sources are browser-safe", () => {
  for (const f of ["src/back-to-ur/server/save-format.ts", "src/back-to-ur/web/src/local/server.ts"]) {
    it(f, () => {
      const src = readFileSync(join(import.meta.dirname, "../../..", f), "utf8");
      expect(src).not.toMatch(/from\s+["']node:/);
      expect(src).not.toMatch(/from\s+["'][^"']*server\/(app|saves|logs|film)\.ts["']/);
    });
  }
});

describe("static: fetch is answered in the page (§2)", () => {
  it("/api/… goes to the in-page server; other paths go to the host; beacons to /api are dropped", async () => {
    const hostCalls: string[] = [];
    const win = {
      fetch: async (input: RequestInfo | URL) => { hostCalls.push(String(input)); return new Response("font", { status: 200 }); },
      navigator: { sendBeacon: (_u: string) => { hostCalls.push("beacon"); return true; } },
    } as unknown as Window & typeof globalThis;
    installLocalServer(srv, win);
    const made = await win.fetch("/api/games", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seed: 3 }) });
    expect(made.status).toBe(201);
    expect(((await made.json()) as any).game_id).toMatch(/^[0-9a-f]{16}$/);
    const health = await win.fetch("/api/health");
    expect(((await health.json()) as any).trace).toBe(false);
    const bad = await win.fetch("/api/games", { method: "POST", body: "{nope" });
    expect([bad.status, ((await bad.json()) as any).error.code]).toEqual([400, "bad_json"]);
    expect((await win.fetch("fonts/x.woff2")).status).toBe(200);
    expect(win.navigator.sendBeacon("/api/games/0123456789abcdef/trace", "x")).toBe(true);
    expect(hostCalls).toEqual(["fonts/x.woff2"]);
  });
});
