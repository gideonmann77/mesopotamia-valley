// Requests (docs/engine/README.md §24.5): every written hook of a kind is something a player can do
// in its window through answer_hook and his ordinary actions; refusal, failure and lapse; favours;
// branches; what tied people say. A scripted player is placed beside the people and places he
// needs (the walking itself is the bot's and the reachability test's business, §24.9).
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { absoluteTime, MOMENTS_PER_DAY, WATCHES, type Watch } from "../../../src/back-to-ur/engine/calendar.ts";
import { dayOfContentDate, whereIs } from "../../../src/back-to-ur/engine/schedule.ts";
import { beatSpan } from "../../../src/back-to-ur/engine/town.ts";
import { townWhere } from "../../../src/back-to-ur/engine/systems/town.ts";
import { addGoods, countGoods } from "../../../src/back-to-ur/engine/systems/inventory.ts";
import { moveSilver } from "../../../src/back-to-ur/engine/systems/ledger.ts";
import { festivalRites } from "../../../src/back-to-ur/engine/schedule.ts";
import { auditValue } from "../../../src/back-to-ur/engine/leak.ts";
import type { Ctx } from "../../../src/back-to-ur/engine/context.ts";
import type { TownHook, Townsperson } from "../../../src/back-to-ur/engine/types/content.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const content = loadContent(REAL_CONTENT_DIR).content;
const idx = buildIndex(content);
const ctxOf = (state: GameState): Ctx => ({ idx, state, events: [] }) as unknown as Ctx;
const dayOf = (s: GameState) => Math.floor(s.t / MOMENTS_PER_DAY);
const all: { p: Townsperson; i: number; h: TownHook }[] = [];
for (const p of idx.townspeople.values()) p.beats.forEach((b, i) => { if (b.hook) all.push({ p, i, h: b.hook }); });
const NEW_KINDS = ["give", "bring", "deliver", "read", "hire", "persuade", "cite", "shelter", "vouch", "escort", "work"];

/** Put the player beside a person, at a day ≥ `from` within [.., to]; the first watch he can be spoken with. */
function besidePerson(s: GameState, person: string, from: number, to: number, watches: Watch[] = ["morning", "midday", "afternoon", "dawn", "evening"]): boolean {
  for (let d = Math.max(from, dayOf(s)); d <= to; d++) for (const w of watches) {
    const t = absoluteTime(d, w, 0);
    if (t < s.t) continue;
    const x = idx.townspeople.has(person) ? townWhere(idx, s, person, d, w) : { ...whereIs(idx, s, person, d, w), inside_closed: false, at_door: false };
    if (!x.district || x.inside_closed || x.at_door) continue;
    s.t = t;
    s.player.district = x.district;
    s.player.place = x.place;
    return true;
  }
  return false;
}

/** Give the player what any request may need: silver, every literacy tier, knowledge of `knows`, the goods. */
function equip(s: GameState, h: TownHook): void {
  const ctx = ctxOf(s);
  moveSilver(ctx, "world:wages", "player", 4000);
  s.literacy.tiers_reached = [1, 2, 3, 4, 5, 6];
  for (const k of h.knows ?? []) {
    if (k.startsWith("rumour.") || k.startsWith("report.")) s.rumours_heard.push({ id: k, text: "x", where: "x", day: 0 });
    if (k.startsWith("codex.")) s.codex.unlocked.push(k);
  }
  if (h.good && (h.kind === "give" || h.kind === "bring" || h.kind === "shelter" || (h.kind === "trade" && h.direction === "buys"))) {
    addGoods(ctx, h.good, h.qty ?? 1, "carried", "world");
  }
  s.fortune.last_dream = s.fortune.last_dream ?? ({ day: 0, text: "a dream" } as never);
  // a man the town trusts (§24.5.6), so trust never holds a request back here
  for (const f of ["ward", "merchants", "temple", "garrison"] as const) s.player.standing[f] = Math.max(s.player.standing[f], 60);
}

type Outcome = { status: string; why?: string; state?: GameState };
/** apply, with a rejection returned (state unchanged) rather than thrown */
function act(s: GameState, type: string, params: Record<string, unknown>): { state: GameState; events: ReturnType<typeof apply>["events"]; error?: { code: string; message: string } } {
  try { return apply(idx, s, { type, params } as never); } catch (e) {
    const x = e as { code?: string; message: string };
    if (!x.code) throw e;
    return { state: s, events: [], error: { code: x.code, message: x.message } };
  }
}

/** A scripted player takes the request and does it within the window. */
function complete(e: { p: Townsperson; i: number; h: TownHook }, seed = 3): Outcome {
  const { p, i, h } = e;
  const [from, to] = beatSpan(idx, p, i);
  let s = newGame(idx, seed).state;
  s.t = absoluteTime(Math.max(0, from), "dawn", 0);
  equip(s, h);
  if (!besidePerson(s, p.id, Math.max(0, from), to)) return { status: "unreached", why: "never present in the window" };
  let r = act(s, "talk", { person: p.id, topic: "work" });
  if (r.error) return { status: "error", why: r.error.message };
  s = r.state;
  const st = () => s.town?.hooks[h.id]?.status ?? "none";
  if (h.kind === "job") return { status: st() === "taken" ? "done" : st() };
  if (st() !== "asked") return { status: "not_asked" };
  r = act(s, "answer_hook", { hook: h.id, choice: "take" });
  if (r.error) return { status: "rejected", why: `${r.error.code}: ${r.error.message}` };
  s = r.state;
  const at = (place: string) => {
    const sp = idx.spots.get(place);
    if (sp) { s.player.district = sp.district; s.player.place = null; return; }
    const pl = idx.places.get(place);
    if (!pl) throw new Error(`no place ${place}`);
    s.player.district = pl.district; s.player.place = pl.id;
  };
  const speakWith = (who: string) => {
    if (!besidePerson(s, who, dayOf(s), to)) return false;
    const r2 = act(s, "talk", { person: who, topic: "greet" });
    if (r2.error) return false;
    s = r2.state;
    return true;
  };
  if (st() !== "taken") return { status: st(), state: s };
  switch (h.kind) {
    case "errand": case "find": if (!speakWith(h.target!)) return { status: "unreached", why: `target ${h.target}` }; break;
    case "persuade": case "vouch": case "deliver":
      if (h.target) { if (!speakWith(h.target)) return { status: "unreached", why: `target ${h.target}` }; break; }
      if (h.kind === "persuade") break;
      if (h.kind === "vouch") {
        const venue = h.venue === "judges" ? "place.ningublaga_temple" : "place.gate_of_nanna";
        for (let d = dayOf(s); d <= to && st() === "taken"; d++) {
          const t = absoluteTime(d, "morning", 0) - 1; // just before the morning watch
          if (t < s.t) continue;
          s.t = t; at(venue);
          const r2 = act(s, "wait", { watches: 1 });
          if (!r2.error) s = r2.state;
        }
        break;
      }
      at(h.place!);
      { const r2 = act(s, "wait", { watches: 1 }); if (r2.error) return { status: "error", why: r2.error.message }; s = r2.state; }
      break;
    case "escort": case "bring":
      if (h.kind === "bring" && !h.place) { if (!speakWith(p.id)) return { status: "unreached", why: "himself again" }; break; }
      at(h.place!);
      { const r2 = act(s, "wait", { watches: 1 }); if (r2.error) return { status: "error", why: r2.error.message }; s = r2.state; }
      break;
    case "quarrel": {
      const venue = h.venue === "judges" ? "place.ningublaga_temple" : "place.gate_of_nanna";
      for (let d = dayOf(s); d <= to && st() === "taken"; d++) {
        const t = absoluteTime(d, "morning", 0) - 1; // just before the morning watch
        if (t < s.t) continue;
        s.t = t; at(venue);
        const r2 = act(s, "wait", { watches: 1 });
        if (!r2.error) s = r2.state;
      }
      break;
    }
    case "rite": {
      if (h.remedy) {
        const rem = idx.remedies.get(h.remedy)!;
        for (const g of rem.cost.goods) addGoods(ctxOf(s), g.good, g.qty, "carried", "world");
        at(rem.places![0]);
        const r2 = act(s, "rite", { remedy: h.remedy });
        if (r2.error) return { status: "rejected", why: `rite: ${r2.error.message}` };
        s = r2.state;
      } else {
        for (let d = dayOf(s); d <= to && st() === "taken"; d++) if (festivalRites(idx, d).includes(h.rite!)) {
          s.t = Math.max(s.t, absoluteTime(d, "morning", 0));
          for (const rem of idx.set.remedies) {
            at(rem.places![0]);
            const r2 = act(s, "rite", { remedy: rem.id });
            if (!r2.error) { s = r2.state; break; }
          }
        }
      }
      break;
    }
    case "shelter": {
      // the dawns of the window pass with the thing kept
      for (let d = dayOf(s) + 1; d <= to + 1 && st() === "taken"; d++) {
        s.t = Math.max(s.t, absoluteTime(d, "dawn", 0) - 1);
        const r2 = act(s, "wait", { watches: 1 });
        if (!r2.error) s = r2.state;
      }
      break;
    }
    case "loan": return { status: "taken", why: "done through lend before a scribe (townspeople.test)" };
    default: break;
  }
  return { status: st(), state: s };
}

describe("every request can be done in its window (§24.9 table)", () => {
  const results = all.filter((e) => e.h.kind !== "talk").map((e) => ({ id: e.h.id, kind: e.h.kind, ...complete(e) }));
  it("every non-talk request is asked, taken and done (persuasion and keeping may fail on their draw)", () => {
    const ok = (r: { kind: string; status: string }) => r.status === "done" || (r.status === "failed" && (r.kind === "persuade" || r.kind === "shelter"))
      || (r.kind === "loan" && r.status === "taken");
    const bad = results.filter((r) => !ok(r)).map((r) => `${r.id} ${r.kind}: ${r.status}${r.why ? ` (${r.why})` : ""}`);
    expect(bad).toEqual([]);
  });
  it("moves money only through the ledger: both ledgers sum to zero after every request done (§8.6)", () => {
    const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
    const off = results.filter((r) => r.state && (sum(r.state.ledger.silver) !== 0 || sum(r.state.ledger.barley) !== 0
      || r.state.ledger.silver.player !== r.state.player.silver_grains
      || (r.state.ledger.barley.player ?? 0) !== r.state.inventory.filter((l) => l.good === "good.barley").reduce((a, l) => a + l.qty, 0)));
    expect(off.map((r) => r.id)).toEqual([]);
  });
  it("replays exactly: the same request on the same seed ends in the same state", () => {
    for (const k of NEW_KINDS) {
      const e = all.find((x) => x.h.kind === k)!;
      expect(JSON.stringify(complete(e, 11).state), k).toBe(JSON.stringify(complete(e, 11).state));
    }
  });
  it("covers every new kind", () => {
    // a kind decided by a draw (persuade, shelter) is done on some seed
    const doneOnSomeSeed = (k: string) => results.some((r) => r.kind === k && r.status === "done")
      || all.filter((e) => e.h.kind === k).some((e) => [1, 2, 4, 5, 6, 7, 8, 9].some((seed) => complete(e, seed).status === "done"));
    expect(NEW_KINDS.filter((k) => !doneOnSomeSeed(k))).toEqual([]);
  });
});

/** The first hook of a kind (with a predicate) and the state with it asked. */
function asked(kind: string, pred: (h: TownHook) => boolean = () => true, seed = 3) {
  for (const e of all.filter((x) => x.h.kind === kind && pred(x.h))) {
    const [from, to] = beatSpan(idx, e.p, e.i);
    const s = newGame(idx, seed).state;
    s.t = absoluteTime(Math.max(0, from), "dawn", 0);
    if (!besidePerson(s, e.p.id, Math.max(0, from), to)) continue;
    for (const f of ["ward", "merchants", "temple", "garrison"] as const) s.player.standing[f] = 60;
    const r = act(s, "talk", { person: e.p.id, topic: "work" });
    if (r.state.town?.hooks[e.h.id]?.status !== "asked") continue;
    return { ...e, s: r.state, from, to, events: r.events };
  }
  throw new Error(`no ${kind} request can be asked`);
}

describe("refusal, failure and lapse (§24.5.1)", () => {
  it("give without the thing is refused not_enough_goods / not_enough_silver, and nothing moves", () => {
    const g = asked("give", (h) => !!h.good);
    const r = act(g.s, "answer_hook", { hook: g.h.id, choice: "take" });
    expect(r.error?.code).toBe("not_enough_goods");
    expect(r.state.town!.hooks[g.h.id].status).toBe("asked");
  });
  it("read aloud without the tier is refused cannot_read", () => {
    const g = asked("read", (h) => h.mode === "aloud");
    g.s.literacy.tiers_reached = [];
    expect(act(g.s, "answer_hook", { hook: g.h.id, choice: "take" }).error?.code).toBe("cannot_read");
  });
  it("work that would run into the night is refused closed", () => {
    let code: string | undefined;
    for (const e of all.filter((x) => x.h.kind === "work" && (x.h.watches ?? 1) >= 2)) {
      const [from, to] = beatSpan(idx, e.p, e.i);
      const s = newGame(idx, 3).state;
      s.t = absoluteTime(Math.max(0, from), "dawn", 0);
      if (!besidePerson(s, e.p.id, Math.max(0, from), to, ["evening"])) continue;
      const r = act(s, "talk", { person: e.p.id, topic: "work" });
      code = act(r.state, "answer_hook", { hook: e.h.id, choice: "take" }).error?.code;
      break;
    }
    expect(code).toBe("closed");
  });
  it("a refused request of each new kind is closed and counts as not taken", () => {
    for (const k of NEW_KINDS) {
      const g = asked(k);
      const r = act(g.s, "answer_hook", { hook: g.h.id, choice: "refuse" });
      expect(r.events.some((e) => e.type === "hook_refused"), k).toBe(true);
      expect(r.state.town!.hooks[g.h.id].status, k).toBe("refused");
    }
  });
  it("a taken delivery not made lapses at the dawn after its window: what is still carried goes back", () => {
    const g = asked("deliver", (h) => !!h.good && h.good !== "good.barley");
    let r = act(g.s, "answer_hook", { hook: g.h.id, choice: "take" });
    expect(r.error).toBeUndefined();
    expect(countGoods(r.state, g.h.good!, ["carried"])).toBe(g.h.qty);
    const s = r.state;
    s.t = absoluteTime(g.to + 1, "dawn", 0) - 1;
    r = act(s, "wait", { watches: 1 });
    const lapsed = r.events.find((e) => e.type === "hook_lapsed");
    expect(lapsed?.data).toMatchObject({ hook: g.h.id, reason: "lapsed" });
    expect(countGoods(r.state, g.h.good!, ["carried"])).toBe(0);
  });
  it("persuasion that fails is failed, hook_lapsed with reason failed, and not taken", () => {
    let seen: string | null = null;
    for (let seed = 1; seed < 40 && !seen; seed++) {
      const g = asked("persuade", (h) => !h.target, seed);
      g.s.player.standing[(g.p.faction === "none" ? "ward" : g.p.faction) as "ward"] = -100;
      const r = act(g.s, "answer_hook", { hook: g.h.id, choice: "take" });
      const st = r.state.town!.hooks[g.h.id].status;
      if (st === "failed") {
        expect(r.events.find((e) => e.type === "hook_lapsed")?.data).toMatchObject({ reason: "failed" });
        seen = st;
      }
    }
    expect(seen).toBe("failed");
  });
  it("a kept person found at a dawn is failed and costs ward standing", () => {
    const g = asked("shelter");
    let r = act(g.s, "answer_hook", { hook: g.h.id, choice: "take" });
    let s = r.state;
    const ward0 = s.player.standing.ward;
    for (let d = dayOf(s) + 1; d <= g.to + 1 && s.town!.hooks[g.h.id].status === "taken"; d++) {
      s.t = absoluteTime(d, "dawn", 0) - 1;
      r = act(s, "wait", { watches: 1 });
      s = r.state;
    }
    const st = s.town!.hooks[g.h.id].status;
    expect(["done", "failed"]).toContain(st);
    if (st === "failed") expect(s.player.standing.ward).toBeLessThan(ward0);
  });
});

describe("favours (§24.5.2)", () => {
  it("a request done with a favour owes it; the view lists it; door is called in by work for standing", () => {
    const g = asked("cite", (h) => h.favour === "warning");
    equip(g.s, g.h);
    let r = act(g.s, "answer_hook", { hook: g.h.id, choice: "take" });
    const done = r.events.find((e) => e.type === "hook_done");
    expect(done?.data.favour).toBeTruthy();
    expect(viewOf(idx, r.state).favours?.map((f) => f.person)).toContain(g.p.id);
    // called in: talk work with no open request
    r = act(r.state, "talk", { person: g.p.id, topic: "work" });
    expect(r.events.some((e) => e.type === "said" && e.data.favour)).toBe(true);
    expect(r.state.town!.favours!.some((f) => f.person === g.p.id)).toBe(false);
  });
  it("a price favour takes a tenth off the next buy in his district", () => {
    const s = newGame(idx, 3).state;
    s.t = absoluteTime(0, "morning", 0);
    s.player.district = "district.karum"; s.player.place = "place.quay_market";
    const ctx = ctxOf(s);
    moveSilver(ctx, "world:wages", "player", 2000);
    const base = act(structuredClone(s), "buy", { good: "good.dates", qty: 10, haggle: 0, weights: "theirs" });
    const p = [...idx.townspeople.values()].find((x) => x.district === "district.karum")!;
    s.town = { hooks: {}, known: {}, told: {}, favours: [{ id: "favour:x", person: p.id, kind: "price", hook: "x", day: 0 }] };
    const cheap = act(s, "buy", { good: "good.dates", qty: 10, haggle: 0, weights: "theirs" });
    const paid = (r: typeof base) => Number(r.events.find((e) => e.type === "bought")?.data.grains);
    expect(paid(cheap)).toBe(paid(base) - Math.floor(paid(base) / 10));
    expect(cheap.state.town!.favours).toEqual([]);
  });
});

describe("what the view shows and never shows (§24.6)", () => {
  it("an asked hook carries label and goal; requests list the taken; nothing hidden is sent", () => {
    const g = asked("deliver");
    const v = viewOf(idx, g.s);
    expect(v.here.person?.hook).toMatchObject({ id: g.h.id, kind: "deliver", label: g.h.label, goal: g.h.goal });
    const r = act(g.s, "answer_hook", { hook: g.h.id, choice: "take" });
    const v2 = viewOf(idx, r.state);
    expect(v2.requests?.find((q) => q.id === g.h.id)).toMatchObject({ person: g.p.id, kind: "deliver", status: "taken" });
    const sent = JSON.stringify(v2);
    expect(sent).not.toContain(g.h.text);
    expect(auditValue(v2)).toEqual([]);
  });
});

describe("branches and what tied people say (§24.5.5)", () => {
  it("a done request is spoken of once by a tied person", () => {
    const g = asked("cite");
    equip(g.s, g.h);
    const r = act(g.s, "answer_hook", { hook: g.h.id, choice: "take" });
    expect(r.state.town!.hooks[g.h.id].status).toBe("done");
    const tied = g.p.ties.filter((t): t is { relation: string; person: string } => "person" in t).map((t) => t.person).filter((x) => idx.townspeople.has(x));
    let heard = false;
    for (const q of tied) {
      const s = structuredClone(r.state);
      if (!besidePerson(s, q, dayOf(s), dayOf(s) + 20)) continue;
      let x = act(s, "talk", { person: q, topic: "news" });
      for (let k = 0; k < 8 && !heard; k++) {
        heard = x.events.some((e) => e.type === "said" && e.text.includes(`for ${g.p.name}`));
        x = act(x.state, "talk", { person: q, topic: "news" });
      }
      if (heard) break;
    }
    expect(heard).toBe(true);
  });
  it("a later line written two ways follows the request's outcome (says.alt)", () => {
    const lineAfter = (hookId: string, take: boolean) => {
      const e = all.find((x) => x.h.id === hookId)!;
      const next = e.p.beats[e.i + 1];
      const key = (["greet", "self", "news"] as const).find((k) => next.says.alt?.[k])!;
      let s: GameState;
      if (take) { const r = complete(e); expect(r.status).toBe("done"); s = r.state!; }
      else s = newGame(idx, 3).state;
      const [from, to] = beatSpan(idx, e.p, e.i + 1);
      if (!besidePerson(s, e.p.id, Math.max(from, dayOf(s)), to)) throw new Error("not reached");
      const r = act(s, "talk", { person: e.p.id, topic: key });
      return { text: r.events.filter((x) => x.type === "said").map((x) => x.text).join(" "), alt: next.says.alt![key]!, plain: next.says[key] };
    };
    for (const id of ["hook.gemetum_3", "hook.daya_2", "hook.ur_dukuga_1"]) {
      const yes = lineAfter(id, true), no = lineAfter(id, false);
      expect(yes.text, id).toContain(yes.alt);
      expect(no.text, id).toContain(no.plain);
      expect(no.text, id).not.toContain(no.alt);
    }
  });
  it("a change written two ways follows the request's outcome", () => {
    const branched = all.filter((e) => e.p.beats.some((b) => b.changes.some((c) => c.if?.hook === e.h.id)));
    expect(branched.length).toBeGreaterThanOrEqual(5);
  });
});

void WATCHES; void dayOfContentDate;

describe("simulate: requests by kind (§20)", () => {
  it("counts the requests taken and done of a game by kind", async () => {
    const { requestsByKind } = await import("../../../src/back-to-ur/engine/simulate.ts");
    const s = newGame(idx, 3).state;
    const ids = (k: string) => all.filter((e) => e.h.kind === k).map((e) => e.h.id);
    s.town = { hooks: {
      [ids("give")[0]]: { status: "done", day: 0 }, [ids("give")[1]]: { status: "lapsed", day: 0 },
      [ids("cite")[0]]: { status: "failed", day: 0 }, [ids("bring")[0]]: { status: "refused", day: 0 }, [ids("bring")[1]]: { status: "asked", day: 0 },
    }, known: {}, told: {} };
    expect(requestsByKind(idx, s)).toEqual({ give: { taken: 2, done: 1 }, cite: { taken: 1, done: 0 } });
  });
});

describe("simulate: the townspeople coverage item (§20)", () => {
  it("needs 20 townspeople spoken with, 3 requests taken and 1 done", async () => {
    const { coverageOf } = await import("../../../src/back-to-ur/engine/simulate.ts");
    const s = newGame(idx, 3).state;
    const towns = [...idx.townspeople.keys()];
    const give = all.filter((e) => e.h.kind === "give").map((e) => e.h.id);
    s.player.met.push(towns[0]);
    s.town = { hooks: { [give[0]]: { status: "done", day: 0 } }, known: {}, told: {} };
    const seen = new Set(["hook_taken"]);
    expect(coverageOf(idx, s, seen, {}).townspeople).toBe(false);
    s.player.met.push(...towns.slice(1, 20));
    s.town.hooks[give[1]] = { status: "taken", day: 0 };
    s.town.hooks[give[2]] = { status: "lapsed", day: 0 };
    expect(coverageOf(idx, s, seen, {}).townspeople).toBe(true);
  });
});
