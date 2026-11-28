// Session film (docs/engine/README.md §17.1, §21.7): POST /api/games/{id}/film stores each frame's
// picture and overlay under <data-dir>/film/<id>/ and a line per frame and per input in film.jsonl;
// `--no-film` (film: false) writes nothing and health says so; the size cap thins the oldest
// walking frames first.
import { existsSync, mkdtempSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gunzipSync, gzipSync } from "node:zlib";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startServer, type RunningServer } from "../../../src/back-to-ur/server/app.ts";
import { FIXTURE_DIR } from "../helpers.ts";

const servers: RunningServer[] = [];
async function server(film: boolean, filmCap?: number) {
  const dataDir = mkdtempSync(join(tmpdir(), "ur-film-"));
  const webDir = mkdtempSync(join(tmpdir(), "ur-web-"));
  writeFileSync(join(webDir, "index.html"), "<!doctype html><title>Mesopotamia Valley</title>");
  const srv = await startServer({ host: "127.0.0.1", port: 0, contentDir: FIXTURE_DIR, dataDir, webDir, logToStderr: false, film, filmCap });
  servers.push(srv);
  const api = async (method: string, path: string, body?: unknown) => {
    const res = await fetch(srv.url + path, { method, headers: { "content-type": "application/json" }, body: body === undefined ? undefined : typeof body === "string" ? body : JSON.stringify(body) });
    const text = await res.text();
    return { status: res.status, json: text ? JSON.parse(text) : null };
  };
  const game = async () => (await api("POST", "/api/games", { seed: 5 })).json.game_id as string;
  return { srv, dataDir, api, game };
}

const JPEG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 0xff, 0xd9]).toString("base64");
const frame = (n: number, extra: Record<string, unknown> = {}) => ({
  n, t: 1000 + n * 100, at: 1_795_000_000_000 + n * 100, gt: { day: 0, watch: "dawn" }, reason: "notice", w: 1440, h: 685, dpr: 2,
  scroll: { x: 0, y: 0 }, scrolls: [], focus: "body", pointer: null, image: JPEG, dom: `<div id="panels">frame ${n}</div>`, texts: { prompt: null, notices: [`n${n}`], panels: [], dialogue: null, choices: [], bubbles: [], lessons: [], strip: "", guide: null }, ms: 2.5, ...extra,
});

let on: Awaited<ReturnType<typeof server>>;
let off: Awaited<ReturnType<typeof server>>;
beforeAll(async () => {
  on = await server(true);
  off = await server(false);
});
afterAll(async () => {
  for (const s of servers) await s.close();
});

describe("POST /api/games/{id}/film (§21.7)", () => {
  it("health says whether filming is on", async () => {
    expect((await on.api("GET", "/api/health")).json).toMatchObject({ film: true });
    expect((await off.api("GET", "/api/health")).json).toMatchObject({ film: false });
  });

  it("stores the picture and the overlay as files and a line per frame and per input", async () => {
    const id = await on.game();
    const r = await on.api("POST", `/api/games/${id}/film`, { session: "s1", frames: [frame(0), frame(1, { dom: null, dom_same: true })], inputs: [{ k: "keydown", t: 1001, at: 1, code: "KeyE", key: "e" }] });
    expect(r.status).toBe(204);
    const dir = join(on.dataDir, "film", id);
    const lines = readFileSync(join(dir, "film.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    const frames = lines.filter((l) => l.kind === "frame");
    expect(frames.length).toBe(2);
    expect(frames[0]).toMatchObject({ session: "s1", n: 0, reason: "notice", w: 1440, image: "s1/f00000.jpg", dom: "s1/d00000.html.gz" });
    expect(frames[0].texts.notices).toEqual(["n0"]);
    // an unchanged overlay points at the last one stored
    expect(frames[1]).toMatchObject({ image: "s1/f00001.jpg", dom: "s1/d00000.html.gz", dom_same: true });
    expect(typeof frames[0].recv).toBe("string");
    expect(readFileSync(join(dir, "s1", "f00000.jpg")).subarray(0, 2)).toEqual(Buffer.from([0xff, 0xd8]));
    expect(gunzipSync(readFileSync(join(dir, "s1", "d00000.html.gz"))).toString("utf8")).toBe('<div id="panels">frame 0</div>');
    expect(lines.filter((l) => l.kind === "input")[0]).toMatchObject({ k: "keydown", code: "KeyE", session: "s1" });
    // no picture or overlay inline in the log
    expect(lines.every((l) => typeof l.image !== "string" || l.image.endsWith(".jpg"))).toBe(true);
  });

  it("refuses unknown games, malformed batches and pictures that are not JPEG", async () => {
    expect((await on.api("POST", "/api/games/0000000000000000/film", { session: "x", frames: [], inputs: [] })).status).toBe(404);
    const id = await on.game();
    expect((await on.api("POST", `/api/games/${id}/film`, { session: "x", frames: "no", inputs: [] })).status).toBe(400);
    expect((await on.api("POST", `/api/games/${id}/film`, { session: "../x", frames: [], inputs: [] })).status).toBe(400);
    expect((await on.api("POST", `/api/games/${id}/film`, { session: "x", frames: [frame(0, { image: Buffer.from("<svg>").toString("base64") })], inputs: [] })).status).toBe(400);
  });

  it("takes a batch larger than the API's 64 KiB, up to its own limit", async () => {
    const id = await on.game();
    const big = "x".repeat(300_000);
    expect((await on.api("POST", `/api/games/${id}/film`, { session: "s1", frames: [frame(0, { dom: big })], inputs: [] })).status).toBe(204);
    expect((await on.api("POST", `/api/games/${id}/film`, { session: "s1", frames: [frame(1, { dom: "y".repeat(9_000_000) })], inputs: [] })).status).toBe(413);
  });

  it("writes nothing under --no-film", async () => {
    const id = await off.game();
    expect((await off.api("POST", `/api/games/${id}/film`, { session: "s1", frames: [frame(0)], inputs: [] })).status).toBe(204);
    expect(existsSync(join(off.dataDir, "film"))).toBe(false);
  });

  it("over the size cap, thins the oldest walking frames first", async () => {
    const capped = await server(true, 40_000);
    const id = await capped.game();
    const pic = Buffer.alloc(4000, 7);
    pic[0] = 0xff; pic[1] = 0xd8;
    for (let n = 0; n < 20; n++) {
      await capped.api("POST", `/api/games/${id}/film`, { session: "s1", frames: [frame(n, { reason: n % 4 === 0 ? "notice" : "tick", image: pic.toString("base64"), dom: n === 0 ? "<p>a</p>" : null, dom_same: n > 0 })], inputs: [] });
    }
    const dir = join(capped.dataDir, "film", id, "s1");
    const pics = readdirSync(dir).filter((f) => f.endsWith(".jpg"));
    expect(pics.length).toBeLessThan(20);
    // every screen-change frame is kept; the walking frames that went are the oldest ones
    for (const n of [0, 4, 8, 12, 16]) expect(pics).toContain(`f${String(n).padStart(5, "0")}.jpg`);
    expect(pics).toContain("f00019.jpg");
    expect(pics).not.toContain("f00001.jpg");
    const lines = readFileSync(join(capped.dataDir, "film", id, "film.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    expect(lines.some((l) => l.kind === "thinned")).toBe(true);
    // a gzip helper is in reach for the reader
    expect(gunzipSync(gzipSync("ok")).toString()).toBe("ok");
  });
});
