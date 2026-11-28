// engine §17.1 GET /api/games/{id}/originals, and the pictures of the originals served from web/artifacts/.
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startServer, type RunningServer } from "../../../src/back-to-ur/server/app.ts";
import { FIXTURE_DIR } from "../helpers.ts";
import { playCommand } from "../../../src/back-to-ur/cli/play.ts";

let srv: RunningServer;
beforeAll(async () => {
  const dataDir = mkdtempSync(join(tmpdir(), "ur-data-"));
  const webDir = mkdtempSync(join(tmpdir(), "ur-web-"));
  writeFileSync(join(webDir, "index.html"), "<!doctype html><title>Mesopotamia Valley</title>");
  mkdirSync(join(webDir, "artifacts", "x"), { recursive: true });
  writeFileSync(join(webDir, "artifacts", "x", "a.jpg"), Buffer.from([0xff, 0xd8, 0xff, 0xd9]));
  srv = await startServer({ host: "127.0.0.1", port: 0, contentDir: FIXTURE_DIR, dataDir, webDir, logToStderr: false });
});
afterAll(async () => { await srv.close(); });

describe("server: the originals", () => {
  it("answers an unended game with no originals, and an unknown game with 404", async () => {
    const g = await (await fetch(`${srv.url}/api/games`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seed: 3 }) })).json();
    const r = await fetch(`${srv.url}/api/games/${g.game_id}/originals`);
    expect(r.status).toBe(200);
    expect(await r.json()).toEqual({ artifacts: [], artifact_index: {} });
    const missing = await fetch(`${srv.url}/api/games/0000000000000000/originals`);
    expect(missing.status).toBe(404);
    expect((await missing.json()).error.code).toBe("game_not_found");
  });
  it("serves a picture of an original as an image", async () => {
    const r = await fetch(`${srv.url}/artifacts/x/a.jpg`);
    expect(r.status).toBe(200);
    expect(r.headers.get("content-type")).toMatch(/^image\/jpeg/);
  });
});

describe("bin/ur play originals ID (engine §2)", () => {
  it("prints what the ending has opened, or says nothing is opened yet", async () => {
    const g = await (await fetch(`${srv.url}/api/games`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seed: 4 }) })).json();
    const out: string[] = [];
    const code = await playCommand({ flags: { url: srv.url }, positional: ["originals", g.game_id] }, { out: (l) => out.push(l), err: () => {}, env: {} });
    expect(code).toBe(0);
    expect(out).toEqual(["no originals opened (the game has not ended)"]);
  });
});
