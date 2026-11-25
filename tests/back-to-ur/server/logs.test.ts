import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createLogger } from "../../../src/back-to-ur/server/logs.ts";

describe("server/logs (§21.4)", () => {
  it("writes whitelisted fields only, one JSON object per line", () => {
    const dir = mkdtempSync(join(tmpdir(), "ur-logs-"));
    const l = createLogger({ dataDir: dir });
    l.log({ event: "action", game_id: "abc", seq: 1, action_type: "wait", heaven: "silent" } as never);
    const rec = JSON.parse(readFileSync(join(dir, "logs", "ur.log"), "utf8").trim());
    expect(Object.keys(rec).sort()).toEqual(["action_type", "event", "game_id", "level", "seq", "ts"]);
  });

  it("rotates at the size limit and keeps three files", () => {
    const dir = mkdtempSync(join(tmpdir(), "ur-logs-"));
    const l = createLogger({ dataDir: dir, maxBytes: 200 });
    for (let i = 0; i < 40; i++) l.log({ event: "request", path: `/api/health/${i}`, status: 200, ms: 1 });
    const f = join(dir, "logs", "ur.log");
    expect(existsSync(f)).toBe(true);
    expect(existsSync(`${f}.1`)).toBe(true);
    expect(existsSync(`${f}.2`)).toBe(true);
    expect(existsSync(`${f}.3`)).toBe(false);
  });
});
