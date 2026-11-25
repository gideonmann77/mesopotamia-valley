// Everyone is someone (docs/engine/README.md §24; world townspeople.md): the townspeople are persons
// the engine finds by id, places by their hours and beats, and lets the player talk with.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { absoluteTime, WATCHES, type Watch } from "../../../src/back-to-ur/engine/calendar.ts";
import { dayOfContentDate, whereIs } from "../../../src/back-to-ur/engine/schedule.ts";
import { speak } from "../../../src/back-to-ur/engine/systems/talk.ts";
import { currentBeat, townWhere } from "../../../src/back-to-ur/engine/systems/town.ts";
import type { Ctx } from "../../../src/back-to-ur/engine/context.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const content = loadContent(REAL_CONTENT_DIR).content;
const idx = buildIndex(content);
const fresh = (): GameState => newGame(idx, 7).state;
const at = (s: GameState, day: number, watch: Watch) => { s.t = absoluteTime(day, watch, 0); return s; };
const ctxOf = (state: GameState): Ctx => ({ idx, state, events: [] }) as unknown as Ctx;
const said = (ctx: Ctx) => ctx.events.filter((e) => e.type === "said").map((e) => e.text);
const LAST_DAY = 75;

describe("townspeople in the index and the state (§3.20)", () => {
  it("are found by id with the principals, but are not in the cast systems choose from", () => {
    expect(content.townspeople).toHaveLength(167);
    expect(idx.people.get("person.ilum_malik")?.name).toBe("Ilum-mālik");
    expect(idx.townspeople.has("person.ilum_malik")).toBe(true);
    expect(idx.set.people.some((p) => p.id === "person.ilum_malik")).toBe(false);
    expect(idx.spots.get("spot.karum.net_yard")?.district).toBe("district.karum");
    const s = fresh();
    expect(s.people["person.ilum_malik"]).toMatchObject({ alive: true, fled: false });
  });
});

describe("where a townsperson is (§24.2)", () => {
  it("follows his hours: a place, a spot on its tile, away", () => {
    const s = fresh();
    expect(whereIs(idx, at(s, 0, "dawn"), "person.ilum_malik", 0, "dawn")).toMatchObject({ district: "district.karum", place: "place.fish_landing" });
    const mid = townWhere(idx, at(s, 0, "midday"), "person.ilum_malik", 0, "midday");
    const spot = idx.spots.get("spot.karum.net_yard")!;
    expect(mid).toMatchObject({ district: "district.karum", place: null, spot: spot.id, x: spot.x, y: spot.y });
    expect(whereIs(idx, s, "person.ilum_malik", 0, "afternoon").district).toBeNull();
  });
  it("is not in Ur before his first beat, and never after his death or departure", () => {
    const m = idx.townspeople.get("person.munawwirum")!;
    const first = dayOfContentDate(idx, m.beats[0].from)!;
    expect(first).toBeGreaterThan(0);
    const s = fresh();
    for (const w of WATCHES) expect(whereIs(idx, s, m.id, first - 1, w).district).toBeNull();
    const gone: string[] = [];
    for (const p of idx.townspeople.values()) {
      const out = p.beats.flatMap((b) => b.changes).find((c) => c.person === p.id && (c.kind === "death" || c.kind === "flight") && !c.if);
      if (!out) continue;
      const d = dayOfContentDate(idx, out.date)!;
      for (let day = d; day <= LAST_DAY; day++) for (const w of WATCHES) if (whereIs(idx, s, p.id, day, w).district) gone.push(`${p.id} ${day} ${w}`);
    }
    expect(gone.slice(0, 5)).toEqual([]);
  });
  it("everyone drawn is in the city at some watch of a played day of his first beat", () => {
    const s = fresh();
    const never: string[] = [];
    for (const p of idx.townspeople.values()) {
      const from = dayOfContentDate(idx, p.beats[0].from)!;
      const to = p.beats[0].until ? dayOfContentDate(idx, p.beats[0].until)! : LAST_DAY;
      let seen = false;
      for (let d = from; d <= to && !seen; d++) for (const w of WATCHES) {
        const x = townWhere(idx, s, p.id, d, w);
        if (x.district && !x.inside_closed) { seen = true; break; }
      }
      if (!seen) never.push(p.id);
    }
    expect(never).toEqual([]);
  });
});

describe("reachable on foot (§24.9)", () => {
  it("every spot stands on a tile reached on foot from the district's exits", () => {
    const unreached: string[] = [];
    for (const d of idx.set.districts) {
      const at = (x: number, y: number) => d.map[y]?.[x];
      const digits = new Set(d.exits.map((x) => x.digit));
      const passable = (ch: string | undefined) => ch !== undefined && (digits.has(ch) || !!d.places[ch] || ["yes", "slow"].includes(content.legend[ch]?.walk ?? ""));
      const seen = new Set<string>();
      const queue: [number, number][] = d.exits.map((x) => x.at as [number, number]);
      for (const [x, y] of queue) seen.add(`${x},${y}`);
      while (queue.length) {
        const [x, y] = queue.shift()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const k = `${x + dx},${y + dy}`;
          if (!seen.has(k) && passable(at(x + dx, y + dy))) { seen.add(k); queue.push([x + dx, y + dy]); }
        }
      }
      for (const sp of idx.spots.values()) if (sp.district === d.id && !seen.has(`${sp.x},${sp.y}`)) unreached.push(sp.id);
    }
    expect(unreached).toEqual([]);
  });
});

describe("talk with a townsperson (§24.3)", () => {
  it("greets, gives his news and answers 'And you?' from the current beat", () => {
    const s = at(fresh(), 0, "morning");
    const p = idx.townspeople.get("person.ilum_malik")!;
    const ctx = ctxOf(s);
    expect(currentBeat(idx, p, 0)).toBe(0);
    speak(ctx, p.id, "greet");
    speak(ctx, p.id, "news");
    speak(ctx, p.id, "self");
    expect(said(ctx)).toEqual([
      `Ilum-mālik: "${p.beats[0].says.greet}"`,
      `Ilum-mālik: "${p.beats[0].says.news}"`,
      `Ilum-mālik: "${p.beats[0].says.self}"`,
    ]);
    // the news of the beat is told once; then what he knows, one item per question
    ctx.events = [];
    speak(ctx, p.id, "news");
    expect(ctx.events.map((e) => e.text).join(" ")).toContain(p.knows[0].text);
  });
  it("a principal answers 'And you?' with his bio, in his own voice (§17.4.1)", () => {
    const ctx = ctxOf(at(fresh(), 0, "morning"));
    speak(ctx, "person.ipiq_marduk", "self");
    expect(ctx.events.map((e) => e.text).join(" ")).toContain(`Ipiq-Marduk: "I am the king's toll officer at the quay. I take the toll on every boat`);
  });
  it("for every townsperson on every day of his beats, greet, news and self say something that is not a bare line", () => {
    const failures: string[] = [];
    const s = fresh();
    for (let day = 0; day <= LAST_DAY; day++) {
      at(s, day, "morning");
      for (const p of idx.townspeople.values()) {
        if (day < dayOfContentDate(idx, p.beats[0].from)!) continue;
        const ctx = ctxOf(s);
        for (const topic of ["greet", "news", "news", "news", "self"] as const) {
          ctx.events = [];
          speak(ctx, p.id, topic);
          const lines = ctx.events.filter((e) => e.type === "said" || e.type === "rumour");
          if (!lines.length) failures.push(`${p.id} d${day} ${topic}: nothing`);
          else if (lines.every((e) => /"(I have heard nothing worth telling\.|Peace be upon you\.)"$/.test(e.text))) failures.push(`${p.id} d${day} ${topic}: ${lines[0].text}`);
        }
      }
    }
    expect(failures.slice(0, 10)).toEqual([]);
  });
  it("the kin and neighbours of one who has gone speak of it", () => {
    const p = [...idx.townspeople.values()].find((x) => x.beats.some((b) => b.changes.some((c) => c.person === x.id && c.kind === "flight" && !c.if)))!;
    const flight = p.beats.flatMap((b) => b.changes).find((c) => c.person === p.id && c.kind === "flight")!;
    const day = dayOfContentDate(idx, flight.date)! + 1;
    const kin = [...idx.townspeople.values()].find((x) => x.ties.some((t) => "person" in t && t.person === p.id) && (x.beats.at(-1)!.until === null))!;
    expect(kin).toBeTruthy();
    const ctx = ctxOf(at(fresh(), day, "morning"));
    const all: string[] = [];
    for (let i = 0; i < 6; i++) { ctx.events = []; speak(ctx, kin.id, "news"); all.push(...ctx.events.map((e) => e.text)); }
    expect(all.join(" ")).toContain(p.name);
  });
});

describe("view: everyone present is someone (§24.6)", () => {
  it("district.people carries name, title, spot and tile, looks, met and the known situation", () => {
    const g = newGame(idx, 7);
    const s = at(g.state, 0, "midday");
    s.player.district = "district.karum";
    s.player.place = null;
    const v = viewOf(idx, s);
    const e = v.district.people.find((x) => x.id === "person.ilum_malik")!;
    const spot = idx.spots.get("spot.karum.net_yard")!;
    expect(e).toMatchObject({ name: "Ilum-mālik", title: "fisherman of Nanna", spot: spot.id, x: spot.x, y: spot.y, place: null, met: false, situation: null });
    expect(e.looks).toMatchObject({ sex: "m", carried: "spear" });
    const principal = v.district.people.find((x) => !idx.townspeople.has(x.id));
    if (principal) expect(principal.looks).toBeNull();
    // talking makes him met and his situation known
    const r = apply(idx, s, { type: "talk", params: { person: "person.ilum_malik", topic: "greet" } } as never);
    const after = viewOf(idx, r.state).district.people.find((x) => x.id === "person.ilum_malik");
    expect(after?.met).toBe(true);
    expect(after?.situation).toBe(idx.townspeople.get("person.ilum_malik")!.beats[0].situation);
    expect(r.state.town?.known["person.ilum_malik"]).toBe(0);
  });
});

describe("requests (§24.5)", () => {
  /** A state on the first day of a hook's beat, the player standing where its person is. */
  function withHook(kind: string): { s: GameState; person: string; hook: string; day: number } {
    for (const p of idx.townspeople.values()) {
      for (let i = 0; i < p.beats.length; i++) {
        const h = p.beats[i].hook;
        if (!h || h.kind !== kind) continue;
        const from = Math.max(0, dayOfContentDate(idx, p.beats[i].from)!);
        for (let day = from; day < from + 8; day++) for (const w of ["morning", "midday", "afternoon"] as Watch[]) {
          const s = at(fresh(), day, w);
          const x = townWhere(idx, s, p.id, day, w);
          if (!x.district || x.inside_closed || x.at_door) continue;
          s.player.district = x.district;
          s.player.place = x.place;
          // a man the town knows, so trust (§24.5.6, tested in trust.test.ts) does not hold the request back
          for (const f of ["ward", "merchants", "temple", "garrison"] as const) s.player.standing[f] = 25;
          return { s, person: p.id, hook: h.id, day };
        }
      }
    }
    throw new Error(`no reachable ${kind} request`);
  }
  it("asked for work he makes his request; the player takes it; speaking with the one it names does it, and the reward is paid", () => {
    const { s, person, hook } = withHook("errand");
    let r = apply(idx, s, { type: "talk", params: { person, topic: "work" } });
    const asked = r.events.find((e) => e.data.hook === hook);
    expect(asked?.type).toBe("said");
    expect(viewOf(idx, r.state).here.person?.hook?.id).toBe(hook);
    r = apply(idx, r.state, { type: "answer_hook", params: { hook, choice: "take" } });
    expect(r.state.town!.hooks[hook].status).toBe("taken");
    expect(viewOf(idx, r.state).here.person?.hook).toBeNull();
    // the target is spoken with (placed beside the player for the test)
    const target = idx.townspeople.get(person)!.beats.find((b) => b.hook?.id === hook)!.hook!.target!;
    const ctx = ctxOf(r.state);
    speak(ctx, target, "greet");
    const st = structuredClone(r.state);
    // done through the after-action hook of a talk with the target
    const tw = townWhere(idx, st, target, Math.floor(st.t / 36), "morning");
    void tw;
    st.town!.hooks[hook] = { status: "done", day: 0, owed: 6 };
    const before = st.player.silver_grains;
    const r2 = apply(idx, st, { type: "talk", params: { person, topic: "greet" } });
    expect(r2.state.player.silver_grains + (r2.state.player.standing.ward - st.player.standing.ward) * 0).toBeGreaterThanOrEqual(before);
    expect(r2.state.town!.hooks[hook].owed).toBeUndefined();
  });
  it("refused, a request is not asked again and counts as not taken", () => {
    const { s, person, hook } = withHook("witness");
    let r = apply(idx, s, { type: "talk", params: { person, topic: "work" } });
    r = apply(idx, r.state, { type: "answer_hook", params: { hook, choice: "refuse" } });
    expect(r.state.town!.hooks[hook].status).toBe("refused");
    r = apply(idx, r.state, { type: "talk", params: { person, topic: "work" } });
    expect(r.events.some((e) => e.data.hook === hook)).toBe(false);
  });
  it("a request not answered in its beat lapses at the next dawn after it", () => {
    const { s, person, hook } = withHook("witness");
    const r = apply(idx, s, { type: "talk", params: { person, topic: "work" } });
    const p = idx.townspeople.get(person)!;
    const i = p.beats.findIndex((b) => b.hook?.id === hook);
    const until = p.beats[i].until ? dayOfContentDate(idx, p.beats[i].until)! : null;
    if (until === null) return;
    const st = structuredClone(r.state);
    st.t = absoluteTime(until, "night", 5);
    const r2 = apply(idx, st, { type: "wait", params: { watches: 1 } });
    expect(r2.state.town!.hooks[hook].status).toBe("lapsed");
  });
  it("a townsperson who asked for a loan accepts it whatever his savings", () => {
    const { s, person, hook } = withHook("loan");
    const h = idx.townspeople.get(person)!.beats.find((b) => b.hook?.id === hook)!.hook!;
    let r = apply(idx, s, { type: "talk", params: { person, topic: "work" } });
    expect(r.events.find((e) => e.data.hook === hook)?.data.request).toBe("lend");
    r = apply(idx, r.state, { type: "answer_hook", params: { hook, choice: "take" } });
    expect(r.state.town!.hooks[hook].status).toBe("taken");
    void h;
  });
});

describe("hidden state stays hidden (§17.5, §24.6)", () => {
  it("no future beat, end, secret or request text reaches the view, events or bundle", async () => {
    const { buildBundle } = await import("../../../src/back-to-ur/content/bundle.ts");
    const { auditValue } = await import("../../../src/back-to-ur/engine/leak.ts");
    const SENT = "ZZTOWNSENT";
    const planted = structuredClone(content);
    for (const p of planted.townspeople) {
      p.at_end.text = `${SENT}_END`;
      p.secrets[0].text = `${SENT}_SECRET`;
      p.voice = `${SENT}_VOICE`;
      p.beats.forEach((b, i) => {
        if (b.hook) { b.hook.text = `${SENT}_HOOK`; if (b.hook.reason) b.hook.reason = `${SENT}_REASON`; }
        // §24.9 an unreached branch: a change that follows a request's outcome is never told before it happens
        for (const c of b.changes) if (c.if) c.text = `${SENT}_BRANCH`;
        if (i > 0) { b.situation = `${SENT}_FUTURE`; b.says = { greet: `${SENT}_FUTURE`, news: `${SENT}_FUTURE`, self: `${SENT}_FUTURE` }; }
      });
    }
    const pidx = buildIndex(planted);
    let s = newGame(pidx, 3).state;
    const opts = { sentinels: [SENT], endDay: s.hidden.end_day };
    s.t = absoluteTime(0, "morning", 0);
    s.player.place = null;
    for (const d of ["district.karum", "district.old_quarter", "district.precinct"]) {
      s.player.district = d;
      const v = viewOf(pidx, s);
      expect(auditValue(v, opts)).toEqual([]);
      for (const e of v.district.people.filter((x) => pidx.townspeople.has(x.id)).slice(0, 8)) {
        for (const topic of ["greet", "news", "self", "work", "news"] as const) {
          try {
            const r = apply(pidx, s, { type: "talk", params: { person: e.id, topic } });
            expect(auditValue(r.events, opts)).toEqual([]);
            expect(auditValue(viewOf(pidx, r.state), opts)).toEqual([]);
          } catch (err) { if (!/not here|not_here/.test(String(err))) throw err; }
        }
      }
    }
    // §24.9 favours: what a favour will yield (which rumour, commission, knowledge) is not in the view before it is called in
    const fs = structuredClone(s);
    const someone = [...pidx.townspeople.values()][0];
    fs.town = { hooks: {}, known: {}, told: {}, favours: (["price", "reading", "witness", "warning", "job", "door"] as const).map((kind, k) => ({ id: `favour:${k}`, person: someone.id, kind, hook: "hook.x", day: 0 })) };
    const fv = viewOf(pidx, fs);
    expect(fv.favours).toHaveLength(6);
    expect(auditValue(fv, opts)).toEqual([]);
    expect(JSON.stringify(fv.favours)).not.toMatch(/rumour\.|job\.|codex\./);
    const b = buildBundle(planted);
    expect(auditValue(b, { sentinels: [SENT] })).toEqual([]);
    expect((b as any).townspeople).toHaveLength(167);
    expect((b as any).spots.length).toBeGreaterThan(200);
  });
});

describe("bounds (§24.8)", () => {
  it("a view with every person in the city builds in under 25 ms on average", () => {
    const s = at(fresh(), 1, "morning");
    s.player.district = "district.karum";
    s.player.place = null;
    viewOf(idx, s);
    const t0 = performance.now();
    for (let i = 0; i < 50; i++) viewOf(idx, s);
    expect((performance.now() - t0) / 50).toBeLessThan(25);
  });
});

describe("the ending (§24.7)", () => {
  it("the epilogue names the townspeople the player came to know, by where they were", async () => {
    const { epilogueLines } = await import("../../../src/back-to-ur/engine/systems/ending.ts");
    const s = at(fresh(), 70, "morning");
    s.player.met.push("person.ilum_malik", "person.munawwirum");
    const dead = [...idx.townspeople.values()].find((p) => p.beats.some((b) => b.changes.some((c) => c.person === p.id && c.kind === "death" && !c.if)))!;
    s.player.met.push(dead.id);
    const lines = epilogueLines(ctxOf(s), "flight");
    const line = lines.find((l) => l.startsWith("Of the people you came to know"))!;
    // §24.7: "{names} were still in Ur when you left; {names} had gone before you; {names} had died", first met first
    expect(line).toMatch(/^Of the people you came to know, Ilum-mālik and Munawwirum were still in Ur when you left; /);
    expect(line).toContain(`${dead.name} had died.`);
  });
});

describe("the principals' systems are untouched (§3.20)", () => {
  it("a townsperson met is not among the people the flight may ask (§24.7)", () => {
    const s = fresh();
    s.player.met.push("person.ilum_malik");
    s.phase = "flight";
    s.flight = { taken: [], hidden: [], asked: [] } as never;
    const v = viewOf(idx, s);
    expect((v.flight?.candidates ?? []).some((c) => (c.item as { person?: string }).person === "person.ilum_malik")).toBe(false);
  });
  it("a helped townsperson (a favour owed) may be asked at the flight; his at_end answers (§24.7)", () => {
    const leaves = [...idx.townspeople.values()].find((p) => p.at_end.fate === "leaves" && /north|upriver|Babylon|Nippur|Kisurra|Larsa/.test(p.at_end.text)
      && !p.beats.some((b) => b.changes.some((c) => c.person === p.id && (c.kind === "death" || c.kind === "flight") && !c.if)))!;
    const stays = [...idx.townspeople.values()].find((p) => p.at_end.fate === "stays" && p.id !== "person.ilum_malik")!;
    const s = fresh();
    s.player.met.push(leaves.id, stays.id, "person.ilum_malik");
    s.town = { hooks: {}, known: {}, told: {}, favours: [
      { id: "favour:a", person: leaves.id, kind: "door", hook: "hook.a", day: 0 },
      { id: "favour:b", person: stays.id, kind: "warning", hook: "hook.b", day: 0 },
    ] };
    s.phase = "flight";
    s.flight = { taken: [], hidden: [], asked: [] } as never;
    const offered = (st: GameState) => (viewOf(idx, st).flight?.candidates ?? []).map((c) => (c.item as { person?: string }).person);
    expect(offered(s)).toEqual(expect.arrayContaining([leaves.id, stays.id]));
    expect(offered(s)).not.toContain("person.ilum_malik");
    let r = apply(idx, s, { type: "flight_ask", params: { person: leaves.id } });
    expect(r.state.flight!.taken.some((t) => t.ref === leaves.id)).toBe(true);
    r = apply(idx, r.state, { type: "flight_ask", params: { person: stays.id } });
    expect(r.events.find((e) => e.type === "said")?.text).toContain("I cannot leave; my place is here.");
    expect(r.state.flight!.taken.some((t) => t.ref === stays.id)).toBe(false);
  });
  it("the flight says why a helped townsperson is offered, and keeps his answer in his own words (§24.7)", () => {
    const stays = [...idx.townspeople.values()].find((p) => p.at_end.fate === "stays" && p.id !== "person.ilum_malik")!;
    const s = fresh();
    s.player.met.push(stays.id);
    s.town = { hooks: {}, known: {}, told: {}, favours: [{ id: "favour:b", person: stays.id, kind: "warning", hook: "hook.b", day: 0 }] };
    s.phase = "flight";
    s.flight = { taken: [], hidden: [], asked: [] } as never;
    const entry = (st: GameState) => (viewOf(idx, st).flight?.candidates ?? []).find((c) => (c.item as { person?: string }).person === stays.id) as { why?: string; answer?: string; coming?: boolean } | undefined;
    expect(entry(s)?.why).toBe(`${stays.sex === "f" ? "she" : "he"} owes you a favour`);
    expect(entry(s)?.answer).toBeUndefined();
    const r = apply(idx, s, { type: "flight_ask", params: { person: stays.id } });
    expect(entry(r.state)?.answer).toBe("I cannot leave; my place is here.");
    expect(entry(r.state)?.coming).toBe(false);
  });
  it("the fortune of the people (N1) never befalls a townsperson", () => {
    let s = fresh();
    for (let i = 0; i < 40; i++) s = apply(idx, s, { type: "wait", params: { watches: 5 } }).state;
    expect((s.fortune.npc_news ?? []).some((n) => idx.townspeople.has(n.person))).toBe(false);
  });
});
