// Talk never says nothing (docs/engine/README.md §17.4 "Talk always says something"): over every person
// of the real content and every month of the game, asking for news, for work, and about a subject the
// person knows nothing of, twice running, never yields a bare no-content line; a person short of work
// names someone who has work and where he is, or says why there is none.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { MOMENTS_PER_DAY } from "../../../src/back-to-ur/engine/calendar.ts";
import { speak } from "../../../src/back-to-ur/engine/systems/talk.ts";
import type { Ctx } from "../../../src/back-to-ur/engine/context.ts";
import type { GameEvent } from "../../../src/back-to-ur/engine/types/events.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);
const BARE = ["I have no work for you.", "I have heard nothing worth telling.", "I know nothing of that."];
const bare = (e: GameEvent) => BARE.some((b) => e.text.endsWith(`"${b}"`));

describe("talk always says something (§17.4)", () => {
  it("news, work and ask-about never give a bare line, for every person in every month", () => {
    const failures: string[] = [];
    // the first day of each month the game can reach (VIII of year 10 to the end of year 12)
    for (let m = 0; m < 28; m++) {
      const { state } = newGame(idx, 5);
      state.t = m * 4 * MOMENTS_PER_DAY + MOMENTS_PER_DAY / 3;
      for (const p of idx.set.people) {
        if (p.role === "child") continue;
        const ctx: Ctx = { idx, state, events: [] } as unknown as Ctx;
        for (const [topic, subject] of [["news"], ["news"], ["work"], ["work"], ["ask_about", "place.sealed_store_nowhere"], ["ask_about", "place.shut_house"], ["ask_about", "place.shut_house"]] as [string, string?][]) {
          ctx.events = [];
          speak(ctx, p.id, topic as never, subject);
          const said = ctx.events.filter((e) => e.type === "said" || e.type === "rumour" || e.type === "job_offered");
          if (!said.length) failures.push(`${p.id} m${m} ${topic}: nothing said`);
          else if (said.every(bare)) failures.push(`${p.id} m${m} ${topic}: ${said[0].text}`);
        }
      }
    }
    expect(failures.slice(0, 10)).toEqual([]);
  });

  it("asked about work with none, a person names who has work and where, or why not", () => {
    const { state } = newGame(idx, 5);
    const ctx: Ctx = { idx, state, events: [] } as unknown as Ctx;
    speak(ctx, "person.ipiq_marduk", "work");
    const text = ctx.events.map((e) => e.text).join(" ");
    expect(text).toMatch(/Ipiq-Marduk: "/);
    expect(text).not.toMatch(/I have no work for you\."$/);
    expect(text).toMatch(/ at | ask | because | until /i);
  });

  it("on the first morning someone tells the king's order on the walls, and voices a reading of it (#40)", () => {
    const { state } = newGame(idx, 5);
    const ctx: Ctx = { idx, state, events: [] } as unknown as Ctx;
    const said: string[] = [];
    for (let i = 0; i < 6; i++) {
      ctx.events = [];
      speak(ctx, "person.ipiq_marduk", "news");
      said.push(ctx.events.map((e) => e.text).join(" "));
    }
    const r = idx.set.rumours.find((x) => x.id === "rumour.wall_order")!;
    const at = said.findIndex((x) => /walls/.test(x));
    expect(at).toBeGreaterThanOrEqual(0);
    // he says what he makes of it (a toll inspector: the practical reading)
    expect(said[at]).toContain(r.readings!.practical);
    expect(new Set(said).size).toBe(said.length);
  });
});

describe("a person whose watch ends takes his leave (§17.4)", () => {
  it("Ubar-Ninazu, talked to at the end of the morning at the fish landing, says he must go and the talk ends", async () => {
    const { apply } = await import("../../../src/back-to-ur/engine/index.ts");
    const { absoluteTime } = await import("../../../src/back-to-ur/engine/calendar.ts");
    let { state } = newGame(idx, 5);
    state.player.place = "place.fish_landing";
    state.player.district = idx.places.get("place.fish_landing")!.district;
    state.t = absoluteTime(0, "morning", 5);
    state.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
    // §17.4.1 the first three questions in a watch take no time; the fourth takes the last moment of the morning
    let r = apply(idx, state, { type: "talk", params: { person: "person.ubar_ninazu", topic: "news" } });
    for (let i = 0; i < 3; i++) r = apply(idx, r.state, { type: "talk", params: { person: "person.ubar_ninazu", topic: "news" } });
    expect(r.events.map((e) => e.text).join(" ")).toMatch(/Ubar-Ninazu takes his leave/);
    expect(r.state.player.with_person).toBe(null);
    expect(viewOf(idx, r.state).here.person).toBeFalsy();
  });
});

describe("show my seal (§17.4.1)", () => {
  it("the person reads the player's own seal aloud, and one with a seal rolls his in return", async () => {
    const { apply } = await import("../../../src/back-to-ur/engine/index.ts");
    const { state } = newGame(idx, 5);
    const r = apply(idx, state, { type: "talk", params: { person: "person.ipiq_marduk", topic: "show_seal" } });
    const text = r.events.map((e) => e.text).join(" ");
    expect(text).toMatch(/reads your seal: "Nūr-Sîn, son of Nanna-mansum, servant of Nanna\."/);
    expect(text).not.toMatch(/no seal/);
  });
});

describe("a request is never made and left in one reply (§17.4.1)", () => {
  it("a question answered with his request takes no time, even after the free three, so he stays to hear the answer", async () => {
    const { apply } = await import("../../../src/back-to-ur/engine/index.ts");
    const { absoluteTime } = await import("../../../src/back-to-ur/engine/calendar.ts");
    const { state } = newGame(idx, 5);
    state.player.place = "place.fish_landing";
    state.player.district = idx.places.get("place.fish_landing")!.district;
    state.t = absoluteTime(0, "morning", 5);
    state.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
    let r = apply(idx, state, { type: "talk", params: { person: "person.ubar_ninazu", topic: "news" } });
    for (let i = 0; i < 2; i++) r = apply(idx, r.state, { type: "talk", params: { person: "person.ubar_ninazu", topic: "news" } });
    const t = r.state.t;
    r = apply(idx, r.state, { type: "talk", params: { person: "person.ubar_ninazu", topic: "work" } });
    expect(r.events.some((e) => e.type === "said" && (e.data as { request?: string }).request)).toBe(true);
    expect(r.state.t).toBe(t);
    expect(r.events.map((e) => e.text).join(" ")).not.toMatch(/takes his leave/);
    expect(r.state.player.with_person).toBe("person.ubar_ninazu");
  });
});

describe("the watch turns in the world (§5.1)", () => {
  it("a line says the watch has turned; in the afternoon of the first day it says where to eat and sleep", async () => {
    const { apply } = await import("../../../src/back-to-ur/engine/index.ts");
    const { absoluteTime } = await import("../../../src/back-to-ur/engine/calendar.ts");
    const { state } = newGame(idx, 5);
    state.t = absoluteTime(0, "midday", 5);
    state.player.place = null;
    const r = apply(idx, state, { type: "wait", params: { watches: 1 } });
    const lines = r.events.filter((e) => e.type === "ambient" && e.data.watch === "afternoon").map((e) => e.text).join(" ");
    expect(lines).toMatch(/Afternoon/);
    expect(lines).toMatch(/sleep/);
    expect(lines).toMatch(/Reed Boat/);
  });
});

describe("what a person can speak of (§17.4)", () => {
  const act = (s: import("../../../src/back-to-ur/engine/types/state.ts").GameState, type: string, params: Record<string, unknown>) => apply(idx, s, { type, params } as never).state;
  it("lists his commissions, himself, people and places the player knows that are tied to him, and what his role explains; each answer says something of its own", () => {
    let s = newGame(idx, 5).state;
    s = act(s, "talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    s = act(s, "give", { person: "person.ipiq_marduk", silver_grains: 36 });
    const v = viewOf(idx, s);
    const subj = v.here.person!.subjects;
    // the errands he gave come first, then himself
    const jobs = subj.filter((x) => s.jobs[x]);
    expect(jobs.length).toBe(3);
    expect(subj.slice(0, 3)).toEqual(jobs);
    expect(subj[3]).toBe("person.ipiq_marduk");
    // the toll inspector explains money and trade: entries unlocked by asking, none unlocked yet
    const codex = subj.filter((x) => x.startsWith("codex."));
    expect(codex.length).toBeGreaterThan(0);
    expect(codex.length).toBeLessThanOrEqual(3);
    for (const c of codex) expect(["money", "trade"]).toContain(idx.set.codex.find((e) => e.id === c)!.topic);
    // the toll station, visited, is his
    expect(subj).toContain("place.toll_station");
    for (const x of subj) {
      const r = apply(idx, s, { type: "talk", params: { person: "person.ipiq_marduk", topic: "ask_about", subject: x } } as never);
      const said = r.events.filter((e) => e.type === "said").map((e) => e.text).join(" ");
      expect(said, x).not.toMatch(/ask him yourself|would know more of it than I do|I only know what everybody knows|your business with/);
      expect(said.length, x).toBeGreaterThan(20);
    }
  });
  it("a place he keeps is told with who keeps it, when it is open and what is sold there", () => {
    let s = newGame(idx, 5).state;
    s = act(s, "talk", { person: "person.ipiq_marduk", topic: "show_pass" });
    s = act(s, "give", { person: "person.ipiq_marduk", silver_grains: 36 });
    s = act(s, "leave", {});
    s = act(s, "enter", { place: "place.quay_market" });
    s = act(s, "approach", { person: "person.beltani" });
    const v = viewOf(idx, s);
    expect(v.here.person!.subjects).toContain("place.quay_market");
    const r = apply(idx, s, { type: "talk", params: { person: "person.beltani", topic: "ask_about", subject: "place.quay_market" } } as never);
    const said = r.events.filter((e) => e.type === "said").map((e) => e.text).join(" ");
    expect(said).toMatch(/Bēltāni: "The Quay Booths\? I keep it;/);
    expect(said).toMatch(/open from dawn to afternoon/);
    expect(said).toMatch(/bread/);
  });
});

describe("event readings voiced in talk (#40)", () => {
  it("an event the player saw is read for him, pious by a priest and practical by anyone else, once per person", async () => {
    const { noteEventSeen } = await import("../../../src/back-to-ur/engine/systems/talk_more.ts");
    const { state } = newGame(idx, 5);
    const ev = idx.set.events.find((e) => e.id === "event.dyke_breach")!;
    const ctx: Ctx = { idx, state, events: [] } as unknown as Ctx;
    noteEventSeen(ctx, ev.text);
    expect(state.player.events_seen?.map((x) => x.id)).toEqual(["event.dyke_breach"]);
    // nothing else new to tell: exhaust today's rumours first
    const priest = idx.set.people.find((p) => p.role === "priest")!;
    const other = idx.set.people.find((p) => p.role === "merchant")!;
    const heard = (person: string) => {
      const out: string[] = [];
      for (let i = 0; i < 12; i++) {
        ctx.events = [];
        speak(ctx, person, "news");
        for (const e of ctx.events) if ((e.data as { event?: string }).event === ev.id) out.push(`${(e.data as { reading?: string }).reading}: ${e.text}`);
      }
      return out;
    };
    const p1 = heard(priest.id);
    expect(p1).toEqual([`pious: ${priest.name}: "${ev.readings!.pious}"`]);
    const p2 = heard(other.id);
    expect(p2).toEqual([`practical: ${other.name}: "${ev.readings!.practical}"`]);
  });
  it("the events the game shows are noted when they happen (ambient, fortune, the roof)", async () => {
    const { playGame } = await import("../../../src/back-to-ur/engine/simulate.ts");
    const { state } = newGame(idx, 5);
    expect(state.player.events_seen ?? []).toEqual([]);
    // a played stretch of game notes the ambient events it shows
    let seenText = 0, noted = 0;
    playGame(idx, 3, { maxActions: 250, onStep(s: typeof state, _v: unknown, events: { type: string; text: string }[]) {
      seenText += events.filter((e) => idx.set.events.some((c) => c.readings && c.text === e.text)).length;
      noted = s.player.events_seen?.length ?? 0;
    } });
    expect(seenText).toBeGreaterThan(0);
    expect(noted).toBeGreaterThan(0);
  });
});

describe("a reading never names a hidden report (§17.5)", () => {
  it("a person's reading of a report he heard carries no report id", async () => {
    const { playGame } = await import("../../../src/back-to-ur/engine/simulate.ts");
    const { auditValue } = await import("../../../src/back-to-ur/engine/leak.ts");
    const { idx: real } = await import("../fixtures/systems-c/world.ts");
    const found: string[] = [];
    // seed 1 hears report.boat_of_light at step 44 and Lu-Ninšubura reads it
    playGame(real, 1, { variant: "standard", maxActions: 60, onStep(_s: unknown, _v: unknown, events: unknown[]) {
      found.push(...auditValue(events, {}).filter((p) => /report id/.test(p)));
    } } as never);
    expect(found).toEqual([]);
  }, 120000);
});
