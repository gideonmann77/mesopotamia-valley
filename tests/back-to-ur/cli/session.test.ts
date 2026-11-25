// bin/ur session (docs/engine/README.md §2, §21.6): a readable account of a played session merging the
// save (replayed), the server log and the client trace; summary header and friction list; --json,
// --since, --list. The operator's first session (save and log, no trace) is a fixture.
import { cpSync, mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { run } from "../../../src/back-to-ur/cli/main.ts";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex } from "../../../src/back-to-ur/engine/index.ts";
import { GameStore } from "../../../src/back-to-ur/server/saves.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const OPERATOR = join(import.meta.dirname, "..", "fixtures", "operator-session");
const OP_ID = "781b79f85e073ad4";

async function cli(...argv: string[]) {
  let out = "";
  let err = "";
  const code = await run(argv, { out: (s) => (out += s + "\n"), err: (s) => (err += s + "\n"), env: {} });
  return { code, out, err };
}

describe("bin/ur session on the operator's first session (save and log, no trace)", () => {
  it("prints the header, the friction list and a line per action and refusal", async () => {
    const r = await cli("session", OP_ID, "--data-dir", OPERATOR);
    expect(r.code, r.err).toBe(0);
    expect(r.out).toContain("no client trace for this game");
    expect(r.out).toMatch(/real duration\s+1[01]:\d\d/);
    // §17.4.1 talk now takes no time, so four of his later actions fall in the dawn watch on replay and are refused
    expect(r.out).toMatch(/actions accepted\s+27\b/);
    expect(r.out).toMatch(/actions refused\s+10\b.*ask_reading 3.*enter 5.*talk 2/);
    expect(r.out).toMatch(/traded\s+no/);
    expect(r.out).toMatch(/found home\s+no/);
    // friction: repeated identical refusals, doors tried while closed, places entered and left
    expect(r.out).toMatch(/repeated refusal: enter → closed ×4/);
    expect(r.out).toMatch(/repeated refusal: talk → not_here ×2/);
    expect(r.out).toMatch(/doors tried while closed: 5/);
    // replayed under this build, every place he entered and left says something (who is there,
    // or why nobody is and when to come back): none is entered and left with nothing shown
    expect(r.out).not.toMatch(/entered and left with nothing shown/);
    // a timeline line: real time, elapsed, game time, where, what
    expect(r.out).toMatch(/16:57:13 \+2:45 {2}\[dawn 1\/VIII\] at The King's Toll .*ask_reading.*refused \(refused\)/);
    expect(r.out).toMatch(/params not logged/);
  });

  it("--json gives the same as one object", async () => {
    const r = await cli("session", OP_ID, "--data-dir", OPERATOR, "--json");
    const j = JSON.parse(r.out);
    expect(j.game_id).toBe(OP_ID);
    expect(j.trace).toBe(false);
    expect(j.summary.accepted.total).toBe(27);
    expect(j.summary.refused.total).toBe(10);
    expect(j.friction.length).toBeGreaterThan(3);
    expect(j.entries.length).toBeGreaterThan(40);
  });

  it("--since keeps the later lines only", async () => {
    const r = await cli("session", OP_ID, "--data-dir", OPERATOR, "--since", "2026-11-23T17:04:00Z");
    expect(r.out).not.toMatch(/^16:5/m);
    expect(r.out).toMatch(/^17:05:21/m);
  });

  it("an unknown game exits 1", async () => {
    const r = await cli("session", "0000000000000000", "--data-dir", OPERATOR);
    expect(r.code).toBe(1);
  });
});

describe("bin/ur session with a client trace", () => {
  const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);
  const dir = mkdtempSync(join(tmpdir(), "ur-session-"));
  const store = new GameStore(idx, dir);
  const id = "00000000000000ab";
  const { game } = store.create(id, 11);
  const created = Date.parse(game.created);
  const acts = [
    { type: "talk", params: { person: "person.ipiq_marduk", topic: "show_pass" } },
    { type: "give", params: { person: "person.ipiq_marduk", silver_grains: 36 } },
  ];
  let state = game.state;
  for (const a of acts) state = apply(idx, state, a).state;
  store.save({ ...game, actions: acts, state });
  mkdirSync(join(dir, "logs"), { recursive: true });
  const iso = (ms: number) => new Date(created + ms).toISOString();
  writeFileSync(join(dir, "logs", "ur.log"), [
    { ts: iso(5000), event: "action", game_id: id, seq: 1, action_type: "talk" },
    { ts: iso(9000), event: "rejected", game_id: id, seq: 1, action_type: "ask_reading", status: "refused", params: { tablet: "tab_1", person: "person.ipiq_marduk" }, message: "Ipiq-Marduk cannot read" },
    { ts: iso(30000), event: "action", game_id: id, seq: 2, action_type: "give" },
  ].map((l) => JSON.stringify(l)).join("\n") + "\n");
  mkdirSync(join(dir, "traces"), { recursive: true });
  const gt = { day: 0, watch: "dawn" };
  const rec = (ms: number, r: Record<string, unknown>) => JSON.stringify({ t: ms, at: created + ms, gt, session: "s", recv: iso(ms), ...r });
  writeFileSync(join(dir, "traces", `${id}.jsonl`), [
    rec(100, { k: "start", mode: "new", w: 1280, h: 800, reduced: false, text_size: 100, touch: false }),
    rec(1000, { k: "pos", district: "district.karum", place: "place.toll_station", x: 12, y: 9 }),
    rec(4000, { k: "click", id: "talk-show_pass", label: "Show the tablet of the king" }),
    rec(8000, { k: "panel", id: "tablet", open: true }),
    rec(8900, { k: "click", act: "ask_reading", label: "Ask someone to read it" }),
    rec(9000, { k: "reply", type: "ask_reading", ok: false, code: "refused", message: "Ipiq-Marduk cannot read", shown: "Ipiq-Marduk cannot read tablets.", where: "inline:tablet" }),
    rec(9950, { k: "click", id: null, act: null, label: null }),
    rec(10000, { k: "panel", id: "tablet", open: false, dwell_ms: 2000 }),
    rec(26000, { k: "idle", ms: 15000 }),
    rec(27000, { k: "door", place: "place.tavern_reed_boat", text: "The Reed Boat is shut until the afternoon." }),
    rec(27500, { k: "door", place: "place.tavern_reed_boat", text: "The Reed Boat is shut until the afternoon." }),
    rec(28000, { k: "door", place: "place.tavern_reed_boat", text: "The Reed Boat is shut until the afternoon." }),
    rec(29000, { k: "error", message: "boom" }),
  ].join("\n") + "\n");

  it("merges the trace: positions, clicks, the message shown and where, panels with dwell, idle gaps, friction", async () => {
    const r = await cli("session", id, "--data-dir", dir);
    expect(r.code, r.err).toBe(0);
    expect(r.out).not.toContain("no client trace");
    expect(r.out).toMatch(/at The King's Toll \(12,9\) clicked "Ask someone to read it"/);
    expect(r.out).toMatch(/ask_reading .*→ refused \(refused\): "Ipiq-Marduk cannot read" — shown "Ipiq-Marduk cannot read tablets\." \(inline in the tablet panel\)/);
    expect(r.out).toMatch(/panels\s+tablet 1× 2s/);
    expect(r.out).toMatch(/longest idle\s+15s/);
    expect(r.out).toMatch(/panel opened and closed within 3 s: tablet/);
    expect(r.out).toMatch(/door answered without an action ×3: The Reed Boat/);
    // #48: a door notice the client shows without sending anything is not a door "tried while closed"
    expect(r.out).not.toMatch(/doors tried while closed/);
    expect(r.out).toMatch(/client error: boom/);
    // a click on a control with no words of its own (a panel's close ✕ before clickLabel) is not the ground
    expect(r.out).toMatch(/clicked an unlabelled control/);
    expect(r.out).not.toMatch(/clicked the ground at \(undefined\)/);
    // the trace's refusal and the log's are one line, not two
    expect(r.out.match(/refused \(refused\)/g)?.length).toBe(1);
  });

  it("--list names the games, newest first, with a trace mark", async () => {
    const both = mkdtempSync(join(tmpdir(), "ur-session-list-"));
    cpSync(dir, both, { recursive: true });
    cpSync(join(OPERATOR, "saves"), join(both, "saves"), { recursive: true });
    const r = await cli("session", "--list", "--data-dir", both);
    expect(r.code).toBe(0);
    expect(r.out).toContain(id);
    expect(r.out).toContain(OP_ID);
    expect(r.out).toMatch(new RegExp(`${id}.*trace yes`));
    expect(r.out).toMatch(new RegExp(`${OP_ID}.*Nūr-Sîn.*31 actions.*trace no`));
  });
});

describe("bin/ur session and the townspeople (§24.8)", () => {
  it("names the townspeople met and counts the requests heard, taken and done", async () => {
    const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);
    const dir = mkdtempSync(join(tmpdir(), "ur-session-town-"));
    const store = new GameStore(idx, dir);
    const id = "00000000000000cd";
    const { game } = store.create(id, 11);
    // Sîn-imnanni is at the boat landing at dawn of the first day, asking for a hand (work: no trust needed, §24.5.6)
    const acts = [
      { type: "leave", params: {} },
      { type: "enter", params: { place: "place.boat_landing" } },
      { type: "talk", params: { person: "person.sin_imnanni", topic: "work" } },
      { type: "answer_hook", params: { hook: "hook.sin_imnanni_1", choice: "take" } },
    ];
    let state = game.state;
    for (const a of acts) state = apply(idx, state, a).state;
    store.save({ ...game, actions: acts, state });
    const r = await cli("session", id, "--data-dir", dir);
    expect(r.code, r.err).toBe(0);
    expect(r.out).toMatch(/townspeople met\s+Sîn-imnanni/);
    expect(r.out).toMatch(/requests\s+heard 1, taken 1, done 1/);
    // §24.8 by status and kind, and the favours held
    expect(r.out).toMatch(/requests\s+heard 1, taken 1, done 1, refused 0, failed 0, lapsed 0/);
    expect(r.out).toMatch(/requests by kind\s+work: heard 1, taken 1, done 1/);
    // §21.6 requests heard by game day
    expect(r.out).toMatch(/requests heard by day\s+0:1/);
    expect(r.out).toMatch(/favours used\s+—/);
    expect(r.out).toMatch(/person trace\s+unknown \(no trace\)/);
    expect(r.out).toMatch(/favours held\s+—/);
  });
});

