// The client's session trace (docs/client/README.md §11 "Session trace", engine §21.5): batching,
// throttled positions, idle gaps, refusals with what was shown and where, panel dwell, text only as
// its length, nothing when off; and the records built from real views and events carry no hidden state.
import { describe, expect, it } from "vitest";
import { Tracer, clickLabel, replyRecordFields, type TraceRecord } from "../../../src/back-to-ur/web/src/trace.ts";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { Bot } from "../../../src/back-to-ur/engine/bot.ts";
import { auditValue } from "../../../src/back-to-ur/engine/leak.ts";
import { FIXTURE_DIR } from "../helpers.ts";

function harness(enabled = true) {
  let now = 0;
  const posted: { session: string; records: TraceRecord[] }[] = [];
  const timers: { at: number; fn: () => void }[] = [];
  const tr = new Tracer({
    session: "sess",
    now: () => now,
    wall: () => 1_700_000_000_000 + now,
    post: (b) => posted.push(b),
    schedule: (fn, ms) => { const t = { at: now + ms, fn }; timers.push(t); return t; },
    cancel: (h) => { const i = timers.indexOf(h as never); if (i >= 0) timers.splice(i, 1); },
    gameTime: () => ({ day: 0, watch: "dawn" }),
  });
  tr.enabled = enabled;
  const advance = (ms: number) => {
    now += ms;
    for (const t of [...timers].sort((a, b) => a.at - b.at)) if (t.at <= now) { timers.splice(timers.indexOf(t), 1); t.fn(); }
  };
  const all = () => posted.flatMap((b) => b.records);
  return { tr, posted, advance, all };
}

describe("Tracer (client §11)", () => {
  it("stamps every record and posts batches every 5 s and at 200 records", () => {
    const h = harness();
    h.tr.rec("start", { mode: "new" });
    expect(h.posted).toEqual([]);
    h.advance(5000);
    expect(h.posted.length).toBe(1);
    expect(h.posted[0].session).toBe("sess");
    expect(h.posted[0].records[0]).toMatchObject({ k: "start", t: 0, at: 1_700_000_000_000, gt: { day: 0, watch: "dawn" }, mode: "new" });
    for (let i = 0; i < 200; i++) h.tr.rec("key", { fn: "interact" });
    expect(h.posted.length).toBe(2);
    expect(h.posted[1].records.length).toBe(200);
  });

  it("records nothing when off", () => {
    const h = harness(false);
    h.tr.rec("start", {});
    h.tr.pos("district.karum", null, 1, 1);
    h.advance(10000);
    h.tr.flush();
    expect(h.all()).toEqual([]);
  });

  it("throttles positions to one per 500 ms but keeps the last tile, and always records a place change", () => {
    const h = harness();
    h.tr.pos("district.karum", null, 1, 1);
    h.advance(100);
    h.tr.pos("district.karum", null, 2, 1);
    h.advance(100);
    h.tr.pos("district.karum", null, 3, 1);
    h.advance(100);
    h.tr.pos("district.karum", "place.toll_station", 3, 2);
    h.advance(1000);
    h.tr.flush();
    const pos = h.all().filter((r) => r.k === "pos").map((r) => [r.x, r.y, r.place]);
    expect(pos).toEqual([[1, 1, null], [3, 2, "place.toll_station"]]);
    h.tr.pos("district.karum", "place.toll_station", 4, 2);
    h.advance(100);
    h.tr.pos("district.karum", "place.toll_station", 5, 2);
    h.advance(1000);
    h.tr.flush();
    expect(h.all().filter((r) => r.k === "pos").map((r) => r.x)).toEqual([1, 3, 4, 5]);
  });

  it("records an idle gap when input resumes after more than 10 s", () => {
    const h = harness();
    h.tr.activity();
    h.advance(4000);
    h.tr.activity();
    h.advance(12000);
    h.tr.activity();
    h.tr.flush();
    expect(h.all().filter((r) => r.k === "idle").map((r) => r.ms)).toEqual([12000]);
  });

  it("a refusal carries the words shown and where; unshown after a second", () => {
    const h = harness();
    h.tr.refused("ask_reading", "refused", "Ipiq-Marduk cannot read");
    h.tr.shown("Ipiq-Marduk cannot read tablets.", "inline:tablet");
    h.tr.refused("enter", "closed", "The Reed Boat is closed now");
    h.advance(1500);
    h.tr.flush();
    const r = h.all().filter((x) => x.k === "reply");
    expect(r[0]).toMatchObject({ type: "ask_reading", ok: false, code: "refused", message: "Ipiq-Marduk cannot read", shown: "Ipiq-Marduk cannot read tablets.", where: "inline:tablet" });
    expect(r[1]).toMatchObject({ type: "enter", ok: false, where: "not shown" });
  });

  it("panels record their dwell on close; text input only its length", () => {
    const h = harness();
    h.tr.panel("ledger", true);
    h.advance(2500);
    h.tr.panel("ledger", false);
    h.tr.input("question", "will the oath hold?");
    h.tr.flush();
    const recs = h.all();
    expect(recs.find((r) => r.k === "panel" && r.open === false)).toMatchObject({ id: "ledger", dwell_ms: 2500 });
    expect(recs.find((r) => r.k === "input")).toEqual(expect.objectContaining({ field: "question", length: 19 }));
    expect(JSON.stringify(recs)).not.toContain("oath");
  });

  it("an accepted reply keeps the event types and texts only", () => {
    expect(replyRecordFields("talk", 4, [{ type: "said", t: { day: 0, watch: "dawn" }, text: "A: \"hi\"", data: { person: "p" } }])).toEqual({ type: "talk", ok: true, seq: 4, events: [{ type: "said", text: "A: \"hi\"" }] });
  });
});

describe("trace records carry no hidden state (engine §21.5, §17.5)", () => {
  it("records built from 150 bot actions on the sentinel fixture pass the leak check", () => {
    const content = loadContent(FIXTURE_DIR).content;
    const idx = buildIndex(content);
    const spoilerCodex = content.codex.filter((c) => c.spoiler);
    let { state } = newGame(idx, 3);
    const bot = new Bot(idx);
    const h = harness();
    for (let i = 0; i < 150 && state.phase !== "ended"; i++) {
      const v = viewOf(idx, state);
      const a = bot.next(v);
      h.tr.rec("action", { type: a.type, params: a.params });
      try {
        const r = apply(idx, state, a);
        state = r.state;
        h.tr.rec("reply", replyRecordFields(a.type, state.seq, r.events));
        const v2 = viewOf(idx, state);
        if (v2.here.person) h.tr.rec("dialogue", { person: v2.here.person.id, text: v2.here.person.says, choices: [] });
        h.tr.pos(v2.player.district, v2.player.place, i, i);
      } catch (e) {
        h.tr.refused(a.type, (e as { code?: string }).code ?? "error", (e as Error).message);
        h.tr.shown((e as Error).message, "notice");
      }
    }
    h.tr.flush();
    expect(h.all().length).toBeGreaterThan(150);
    expect(auditValue(h.all(), { spoilerCodex, endDay: state.hidden.end_day, sentinels: ["SENTINEL"] })).toEqual([]);
  });
});

describe("people records (client §11, everyone is someone)", () => {
  it("records approaches, And you?, requests seen once, answers and info cards", () => {
    const h = harness();
    h.tr.person("approached", "person.beja");
    h.tr.person("self", "person.beja");
    h.tr.person("request_seen", "person.beja", { hook: "hook.beja_1", kind: "find" });
    h.tr.person("request_seen", "person.beja", { hook: "hook.beja_1", kind: "find" });
    h.tr.person("request_taken", "person.beja", { hook: "hook.beja_1" });
    h.tr.person("request_refused", "person.abum_waqar", { hook: "hook.abum_waqar_1" });
    h.tr.person("info_card", "person.erra_bani", { from: "about" });
    h.tr.flush();
    const recs = h.all().filter((r) => r.k === "person");
    expect(recs.map((r) => r.what)).toEqual(["approached", "self", "request_seen", "request_taken", "request_refused", "info_card"]);
    expect(recs[2]).toMatchObject({ person: "person.beja", hook: "hook.beja_1", kind: "find" });
    expect(recs[5]).toMatchObject({ person: "person.erra_bani", from: "about" });
  });
});

describe("the film's hold on the trace (client §11 session film)", () => {
  it("hands every record to a listener (the film), and says the game time", () => {
    const h = harness();
    const seen: string[] = [];
    h.tr.onRecord = (r) => seen.push(r.k);
    h.tr.rec("notice", { text: "a" });
    h.tr.pos("district.karum", null, 1, 2);
    expect(seen).toEqual(["notice", "pos"]);
    expect(h.tr.gameTime()).toEqual({ day: 0, watch: "dawn" });
  });

  it("names a clicked control by its words, else by its accessible name (an icon-only close button)", () => {
    expect(clickLabel({ own: "  Show the   tablet ", aria: null })).toBe("Show the tablet");
    expect(clickLabel({ own: "", aria: "Close" })).toBe("Close");
    expect(clickLabel({ own: "", aria: null })).toBe(null);
    expect(clickLabel({ own: "x".repeat(80), aria: null })!.length).toBe(60);
  });
});
