// bin/ur session GAME_ID --film / --frame N (docs/engine/README.md §2, §21.8): the filmstrip built
// from a recorded film — each frame re-rendered to PNG (the picture under the overlay, with the
// game's stylesheets, at the recorded window size), merged with the trace, frames.json and index.html —
// and what was on screen at one frame.
import { existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { run } from "../../../src/back-to-ur/cli/main.ts";
import { startServer, type RunningServer } from "../../../src/back-to-ur/server/app.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

// a 2×2 JPEG
const JPEG = "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////2wBDAf//////////////////////////////////////////////////////////////////////////////////////wAARCAACAAIDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAP/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFAEBAAAAAAAAAAAAAAAAAAAAAP/EABQRAQAAAAAAAAAAAAAAAAAAAAD/2gAMAwEAAhEDEQA/AKAH/9k=";

async function cli(...argv: string[]) {
  let out = "";
  let err = "";
  const code = await run(argv, { out: (s) => (out += s + "\n"), err: (s) => (err += s + "\n"), env: {} });
  return { code, out, err };
}

let srv: RunningServer;
let dataDir: string;
let id: string;
beforeAll(async () => {
  dataDir = mkdtempSync(join(tmpdir(), "ur-filmcli-"));
  srv = await startServer({ host: "127.0.0.1", port: 0, contentDir: REAL_CONTENT_DIR, dataDir, logToStderr: false });
  const post = (path: string, body: unknown) => fetch(srv.url + path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
  id = ((await (await post("/api/games", { seed: 7 })).json()) as { game_id: string }).game_id;
  const t0 = 1_795_000_000_000;
  const texts = (notices: string[], panels: { id: string; text: string }[] = []) => ({ prompt: "Speak with the toll officer", notices, panels, dialogue: null, choices: [], bubbles: [], lessons: [], strip: "Day 1", guide: null });
  const frame = (n: number, reason: string, dom: string | null, tx: unknown) => ({ n, t: 1000 + n * 1000, at: t0 + n * 1000, gt: { day: 0, watch: "dawn" }, reason, w: 800, h: 500, dpr: 1, scroll: { x: 0, y: 0 }, scrolls: [], focus: "body", pointer: null, image: JPEG, dom, ...(dom === null ? { dom_same: true } : {}), texts: tx, ms: 3 });
  await post(`/api/games/${id}/film`, { session: "abc", inputs: [{ k: "keydown", t: 1500, at: t0 + 500, code: "KeyE", key: "e" }], frames: [
    frame(0, "start", '<div id="stage"><canvas id="city"></canvas><div id="overlay"></div></div><div id="notices"><div class="notice"><p>The sky is clouded.</p></div></div><div id="panels"></div>', texts(["The sky is clouded."])),
    frame(1, "tick", null, null),
    frame(2, "panel", '<div id="stage"><canvas id="city"></canvas><div id="overlay"></div></div><div id="notices"></div><div id="panels"><section class="panel band" data-panel="dialogue"><h2>Ipiq-Marduk</h2><p>A careful man.</p></section></div>', texts([], [{ id: "dialogue", text: "Ipiq-Marduk A careful man." }])),
  ] });
  // the trace of the same session
  mkdirSync(join(dataDir, "traces"), { recursive: true });
  writeFileSync(join(dataDir, "traces", `${id}.jsonl`), [
    { k: "start", t: 1000, at: t0, gt: { day: 0, watch: "dawn" }, mode: "new", w: 800, h: 500, session: "s" },
    { k: "pos", t: 1001, at: t0 + 1, gt: { day: 0, watch: "dawn" }, district: "district.karum", place: "place.toll_station", x: 9, y: 10, session: "s" },
    { k: "key", t: 2500, at: t0 + 1500, gt: { day: 0, watch: "dawn" }, fn: "interact", session: "s" },
    { k: "panel", t: 2600, at: t0 + 1600, gt: { day: 0, watch: "dawn" }, id: "dialogue", open: true, session: "s" },
  ].map((r) => JSON.stringify(r)).join("\n") + "\n");
});
afterAll(async () => {
  await srv?.close();
});

describe("bin/ur session --film", () => {
  it("builds the filmstrip from the recorded film, merged with the trace", async () => {
    const out = join(dataDir, "strip");
    const r = await cli("session", id, "--data-dir", dataDir, "--film", "--out", out);
    expect(r.code, r.err + r.out).toBe(0);
    const fm = JSON.parse(readFileSync(join(out, "frames.json"), "utf8"));
    expect(fm.frames.length).toBe(3);
    expect(fm.frames[0].reconstructed).toBe(false);
    for (const f of fm.frames) expect(existsSync(join(out, f.file))).toBe(true);
    // the unchanged overlay's texts are carried from the frame before
    expect(fm.frames[1].texts.notices).toEqual(["The sky is clouded."]);
    expect(fm.frames[2].caption).toMatch(/pressed E/);
    expect(fm.frames[2].tile).toEqual([9, 10]);
    expect(fm.leak_findings).toEqual([]);
    const png = readFileSync(join(out, fm.frames[2].file));
    expect(png.subarray(1, 4).toString()).toBe("PNG");
    expect(readFileSync(join(out, "index.html"), "utf8")).toContain(fm.frames[2].file);
    expect(r.out).toMatch(/3 frames/);
  }, 60_000);

  it("--frame N prints what was on the screen", async () => {
    const r = await cli("session", id, "--data-dir", dataDir, "--frame", "2");
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/frame 2/);
    expect(r.out).toMatch(/panel dialogue: Ipiq-Marduk A careful man/);
    expect(r.out).toMatch(/prompt: Speak with the toll officer/);
    expect(r.out).toMatch(/\(9,10\)/);
  });

  it("says so when a game has no film", async () => {
    const g = ((await (await fetch(srv.url + "/api/games", { method: "POST", headers: { "content-type": "application/json" }, body: "{}" })).json()) as { game_id: string }).game_id;
    const r = await cli("session", g, "--data-dir", dataDir, "--film");
    expect(r.code).toBe(1);
    expect(r.err).toMatch(/no film for this game.*--reconstruct/);
  });
});
