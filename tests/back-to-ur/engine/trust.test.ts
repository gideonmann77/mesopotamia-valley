// Who is asked what, and how often (docs/engine/README.md §24.5.6), letting a request go (§24.5
// "drop"), and what the view tells of the people met, the requests and the favours (§24.6).
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, setup, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { absoluteTime, MOMENTS_PER_DAY, type Watch } from "../../../src/back-to-ur/engine/calendar.ts";
import { beatSpan } from "../../../src/back-to-ur/engine/town.ts";
import { townWhere } from "../../../src/back-to-ur/engine/systems/town.ts";
import type { TownHook, Townsperson } from "../../../src/back-to-ur/engine/types/content.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const content = loadContent(REAL_CONTENT_DIR).content;
const idx = buildIndex(content);
const all: { p: Townsperson; i: number; h: TownHook }[] = [];
for (const p of idx.townspeople.values()) p.beats.forEach((b, i) => { if (b.hook) all.push({ p, i, h: b.hook }); });

/** The first day ≥ from (≤ to) and watch at which he can be spoken with; moves the player there. */
function beside(s: GameState, person: string, from: number, to: number): boolean {
  for (let d = Math.max(from, Math.floor(s.t / MOMENTS_PER_DAY)); d <= to; d++) for (const w of ["morning", "midday", "afternoon", "dawn"] as Watch[]) {
    const t = absoluteTime(d, w, 0);
    if (t < s.t) continue;
    const x = townWhere(idx, s, person, d, w);
    if (!x.district || x.inside_closed || x.at_door) continue;
    s.t = t; s.player.district = x.district; s.player.place = x.place;
    return true;
  }
  return false;
}
function act(s: GameState, type: string, params: Record<string, unknown>): { state: GameState; events: ReturnType<typeof apply>["events"]; error?: { code: string; message: string } } {
  try { return apply(idx, s, { type, params } as never); } catch (e) {
    const x = e as { code?: string; message: string };
    if (!x.code) throw e;
    return { state: s, events: [] as ReturnType<typeof apply>["events"], error: { code: x.code, message: x.message } };
  }
}
const asked = (events: { type: string; data?: unknown }[], hook: string) => events.some((e) => e.type === "said" && (e.data as { hook?: string })?.hook === hook);

/** A hook of the given filter whose beat spans at least two playable days the person can be met on. */
function pick(f: (e: { p: Townsperson; i: number; h: TownHook }) => boolean): { p: Townsperson; i: number; h: TownHook; first: number; second: number } {
  for (const e of all) {
    if (!f(e)) continue;
    const [from, to] = beatSpan(idx, e.p, e.i);
    const s = newGame(idx, 1).state;
    if (!beside(s, e.p.id, Math.max(0, from), to)) continue;
    const first = Math.floor(s.t / MOMENTS_PER_DAY);
    s.t = absoluteTime(first + 1, "dawn", 0);
    if (!beside(s, e.p.id, first + 1, to)) continue;
    return { ...e, first, second: Math.floor(s.t / MOMENTS_PER_DAY) };
  }
  throw new Error("no such hook");
}

describe("trust (§24.5.6)", () => {
  it("a stranger is not asked to stand witness on the day they meet; on a later day he is", () => {
    const e = pick((x) => x.h.kind === "witness" && x.h.needs?.days === 1 && !x.h.read);
    let s = newGame(idx, 1).state;
    s.t = absoluteTime(e.first, "dawn", 0);
    beside(s, e.p.id, e.first, e.first);
    let r = act(s, "talk", { person: e.p.id, topic: "work" });
    expect(asked(r.events, e.h.id)).toBe(false);
    expect(r.state.town?.hooks[e.h.id]).toBeUndefined();
    s = r.state;
    s.t = absoluteTime(e.second, "dawn", 0);
    beside(s, e.p.id, e.second, e.second);
    r = act(s, "talk", { person: e.p.id, topic: "work" });
    expect(asked(r.events, e.h.id)).toBe(true);
  });

  it("standing at the band, a request done for him before, or one done for a person tied to him, is reason enough", () => {
    const e = pick((x) => x.h.kind === "witness" && x.h.needs?.days === 1 && !x.h.read);
    const fresh = () => { const s = newGame(idx, 1).state; s.t = absoluteTime(e.first, "dawn", 0); beside(s, e.p.id, e.first, e.first); return s; };
    const fac = (e.p.faction === "none" ? "ward" : e.p.faction) as "ward";
    let s = fresh(); s.player.standing[fac] = 25;
    expect(asked(act(s, "talk", { person: e.p.id, topic: "work" }).events, e.h.id)).toBe(true);
    const tied = e.p.ties.find((t) => "person" in t && idx.townspeople.has((t as { person: string }).person)) as { person: string } | undefined;
    if (tied) {
      const q = idx.townspeople.get(tied.person)!;
      const qh = q.beats.find((b) => b.hook && b.hook.kind !== "talk")?.hook;
      if (qh) {
        s = fresh();
        s.town = { hooks: { [qh.id]: { status: "done", day: 0 } }, known: {}, told: {} };
        expect(asked(act(s, "talk", { person: e.p.id, topic: "work" }).events, e.h.id)).toBe(true);
      }
    }
  });

  it("the converter's defaults hold in the real content: trust kinds need a day, sellers and beggars ask first", () => {
    for (const { h } of all) {
      if (["witness", "quarrel", "vouch", "loan", "redeem", "persuade"].includes(h.kind)) expect(h.needs === undefined || h.needs === null || (h.needs.days ?? 0) >= 1 || !!h.needs.band || !!h.needs.by, h.id).toBe(true);
      if (h.kind === "shelter" && h.needs) expect(h.needs.days ?? 2, h.id).toBeGreaterThanOrEqual(2);
      if (h.kind === "talk") expect(h.raise, h.id).toBeUndefined();
    }
    expect(all.some(({ h }) => h.raise === "first")).toBe(true);
  });
});

describe("raising (§24.5.6)", () => {
  const e = pick((x) => !x.h.needs && x.h.raise === "asked" && ["errand", "find", "bring"].includes(x.h.kind));
  const start = () => { const s = newGame(idx, 1).state; s.t = absoluteTime(e.first, "dawn", 0); beside(s, e.p.id, e.first, e.first); return s; };

  it("a greeting of a first meeting does not carry a request", () => {
    const r = act(start(), "talk", { person: e.p.id, topic: "greet" });
    expect(asked(r.events, e.h.id)).toBe(false);
  });

  it("\"And you?\" gives his own line and then the request", () => {
    const r = act(start(), "talk", { person: e.p.id, topic: "self" });
    const said = r.events.filter((x) => x.type === "said");
    expect(said.length).toBeGreaterThanOrEqual(2);
    expect((said[said.length - 1].data as { hook?: string }).hook).toBe(e.h.id);
    expect((said[0].data as { hook?: string }).hook).toBeUndefined();
    expect(viewOf(idx, r.state).here.person?.hook?.id).toBe(e.h.id);
  });

  it("unprompted, after the third talk", () => {
    let s = start();
    for (const [n, topic] of (["greet", "news", "news"] as const).entries()) {
      const r = act(s, "talk", { person: e.p.id, topic });
      expect(asked(r.events, e.h.id), `talk ${n + 1}`).toBe(n === 2);
      s = r.state;
    }
  });

  it("a seller asks on approach, with no time passing; nobody else does", () => {
    const f = pick((x) => x.h.raise === "first" && !x.h.needs);
    const s = newGame(idx, 1).state; s.t = absoluteTime(f.first, "dawn", 0); beside(s, f.p.id, f.first, f.first);
    const t0 = s.t;
    const r = act(s, "approach", { person: f.p.id });
    expect(asked(r.events, f.h.id)).toBe(true);
    expect(r.state.t).toBe(t0);
    expect(viewOf(idx, r.state).here.person?.hook?.id).toBe(f.h.id);
    expect(viewOf(idx, r.state).here.person?.says).not.toBe("");
    // §17.4.1 approach greets everyone, but only the seller asks
    const g = act(start(), "approach", { person: e.p.id });
    expect(asked(g.events, e.h.id)).toBe(false);
    expect(g.events.some((x) => x.type === "said" && (x.data as { hook?: string }).hook)).toBe(false);
  });

  it("with three requests taken and open, no new one is raised; he says why", () => {
    const s = start();
    const others = all.filter((x) => x.h.kind === "errand" && x.p.id !== e.p.id).slice(0, 3);
    s.town = { hooks: Object.fromEntries(others.map((o) => [o.h.id, { status: "taken", day: e.first }])), known: {}, told: {} };
    const r = act(s, "talk", { person: e.p.id, topic: "work" });
    expect(asked(r.events, e.h.id)).toBe(false);
    expect(r.events.some((x) => x.type === "said" && /promises\s+enough to keep/.test(x.text))).toBe(true);
    // asked and unanswered requests do not count
    const s2 = start();
    s2.town = { hooks: Object.fromEntries(others.map((o) => [o.h.id, { status: "asked", day: e.first }])), known: {}, told: {} };
    expect(asked(act(s2, "talk", { person: e.p.id, topic: "work" }).events, e.h.id)).toBe(true);
  });
});

describe("letting a request go (§24.5 drop)", () => {
  it("a taken request is dropped anywhere, with no time passing; an asked one cannot be", () => {
    const e = pick((x) => !x.h.needs && x.h.kind === "errand");
    let s = newGame(idx, 1).state; s.t = absoluteTime(e.first, "dawn", 0); beside(s, e.p.id, e.first, e.first);
    s = act(s, "talk", { person: e.p.id, topic: "work" }).state;
    expect(act(s, "answer_hook", { hook: e.h.id, choice: "drop" }).error?.code).toBe("already_decided");
    s = act(s, "answer_hook", { hook: e.h.id, choice: "take" }).state;
    s.player.district = "district.precinct"; s.player.place = null; s.player.with_person = null;
    const t0 = s.t;
    const r = act(s, "answer_hook", { hook: e.h.id, choice: "drop" });
    expect(r.error).toBeUndefined();
    expect(r.state.t).toBe(t0);
    const ev = r.events.find((x) => x.type === "hook_lapsed");
    expect((ev?.data as { reason?: string }).reason).toBe("dropped");
    expect(r.state.town!.hooks[e.h.id].status).toBe("lapsed");
    const v = viewOf(idx, r.state).requests!.find((q) => q.id === e.h.id)!;
    expect(v.status).toBe("lapsed");
    expect(v.reason).toBe("dropped");
  });
});

describe("the view (§24.6)", () => {
  const e = pick((x) => !x.h.needs && x.h.kind === "errand");
  it("requests: asked ones with his words, the day asked and the window's end in writing", () => {
    let s = newGame(idx, 1).state; s.t = absoluteTime(e.first, "dawn", 0); beside(s, e.p.id, e.first, e.first);
    s = act(s, "talk", { person: e.p.id, topic: "work" }).state;
    const r = viewOf(idx, s).requests!.find((q) => q.id === e.h.id)!;
    expect(r.status).toBe("asked");
    expect(r.words.length).toBeGreaterThan(5);
    expect(r.words.startsWith(e.p.name)).toBe(false);
    expect(r.asked_day).toBe(e.first);
    expect(r.until_day).toBe(beatSpan(idx, e.p, e.i)[1]);
    expect(r.until_label).toMatch(/^\d+\/[IVX]+\/Si 1\d$/);
  });

  it("people_met: first day, where last spoken with, the last words, who he spoke of; fate only when told", () => {
    let s = newGame(idx, 1).state; s.t = absoluteTime(e.first, "dawn", 0); beside(s, e.p.id, e.first, e.first);
    const where = { district: s.player.district, place: s.player.place };
    s = act(s, "talk", { person: e.p.id, topic: "greet" }).state;
    const m = viewOf(idx, s).people_met.find((x) => x.id === e.p.id)!;
    expect(m.name).toBe(e.p.name);
    expect(m.first_day).toBe(e.first);
    expect(m.last).toMatchObject({ day: e.first, district: where.district, place: where.place });
    expect(m.said).toBeTruthy();
    expect(m.fate).toBeNull();
    expect(Array.isArray(m.spoke_of)).toBe(true);
    // a principal's title is his people.json title
    const v = viewOf(idx, s);
    expect(v.people_met.every((x) => typeof x.title === "string")).toBe(true);
  });

  it("favours say how they are used", () => {
    const s = newGame(idx, 1).state;
    const p = [...idx.townspeople.values()][0];
    s.town = { hooks: {}, known: {}, told: {}, favours: [
      { id: "favour:a", person: p.id, kind: "price", hook: "hook.a", day: 0 },
      { id: "favour:b", person: p.id, kind: "warning", hook: "hook.b", day: 0 },
      { id: "favour:c", person: p.id, kind: "witness", hook: "hook.c", day: 0 },
      { id: "favour:d", person: p.id, kind: "reading", hook: "hook.d", day: 0 },
    ] };
    const f = viewOf(idx, s).favours!;
    expect(f.find((x) => x.kind === "price")!.how).toMatch(/^Used by itself at your next purchase in /);
    expect(f.find((x) => x.kind === "warning")!.how).toMatch(/^Ask (him|her) about work to call it in\.$/);
    expect(f.find((x) => x.kind === "witness")!.how).toMatch(/^Name (him|her) as your witness at a hearing\.$/);
    expect(f.find((x) => x.kind === "reading")!.how).toBe("Used by itself the next time you have a tablet read.");
  });
});

describe("favours used (§24.5.2 favour_used)", () => {
  it("a price favour is used by itself at the next purchase in his district, said before the purchase", async () => {
    const setup = await import("../../../src/back-to-ur/engine/setup.ts");
    const st = setup.apply(idx, newGame(idx, 11).state, { place: "place.quay_market", watch: "dawn" });
    const p = [...idx.townspeople.values()].find((x) => x.district === "district.karum")!;
    st.town = { hooks: {}, known: {}, told: {}, favours: [{ id: "favour:x", person: p.id, kind: "price", hook: "hook.x", day: 0 }] };
    const r = apply(idx, st, { type: "buy", params: { good: "item.bread", qty: 2, haggle: 0, weights: "theirs" } } as never);
    const i = r.events.findIndex((e) => e.type === "favour_used");
    expect(i).toBeGreaterThanOrEqual(0);
    expect(r.events[i].text).toMatch(new RegExp(`^${p.name}'s word goes before you: a tenth comes off, .+ less\\.$`));
    expect(r.events[i].data).toMatchObject({ favour: "favour:x", person: p.id, kind: "price" });
    expect(i).toBeLessThan(r.events.findIndex((e) => e.type === "bought"));
    expect(r.state.town!.favours).toEqual([]);
  });
});

describe("request words (#54)", () => {
  it("a redeem names who is paid, himself included", () => {
    const e = pick((x) => x.h.kind === "redeem" && x.h.target === x.p.id);
    const s = newGame(idx, 1).state; s.t = absoluteTime(e.first, "dawn", 0); beside(s, e.p.id, e.first, e.first);
    for (const f of ["ward", "merchants", "temple", "garrison"] as const) s.player.standing[f] = 60;
    const r = act(s, "talk", { person: e.p.id, topic: "work" });
    const said = r.events.find((x) => (x.data as { hook?: string }).hook === e.h.id)!;
    expect(said.text).not.toMatch(/the one who holds it/);
    expect(said.text).toMatch(/pay me /);
  });
});

describe("request words in his own voice (§24.5.3)", () => {
  it("a label spoken by the man it names becomes his own: him → me, his → my", async () => {
    const { voiced } = await import("../../../src/back-to-ur/engine/systems/town.ts");
    expect(voiced("Tell him what you know of it", "m")).toBe("Will you tell me what you know of it?");
    expect(voiced("Hire him to mend your roof", "m")).toBe("Will you hire me to mend your roof?");
    expect(voiced("Read his father's register aloud", "m")).toBe("Will you read my father's register aloud?");
    expect(voiced("Give her alms", "f")).toBe("Will you give me alms?");
    expect(voiced("Read her tablet aloud", "f")).toBe("Will you read my tablet aloud?");
    expect(voiced("Take a duty turn for bread", "m")).toBe("Will you take a duty turn for bread?");
    expect(voiced("Vouch for him to Ipiq-Marduk", "m")).toBe("Will you vouch for me to Ipiq-Marduk?");
  });
  it("goods are named as goods are, never a count of one before a plural", () => {
    const e = all.find((x) => x.h.kind === "trade" && x.h.good === "item.sandals");
    if (!e) return;
    const s = newGame(idx, 1).state;
    const [from, to] = beatSpan(idx, e.p, e.i);
    s.t = absoluteTime(Math.max(0, from), "dawn", 0);
    if (!beside(s, e.p.id, Math.max(0, from), to)) return;
    const r = act(s, "approach", { person: e.p.id });
    const said = r.events.find((x) => (x.data as { hook?: string }).hook === e.h.id);
    expect(said?.text).not.toMatch(/\b1 sandals\b/);
  });
});

describe("a cite request names what he wants to hear of (§24.5.3)", () => {
  it("speaks the rumour itself, not 'it'", () => {
    const e = all.find((x) => x.h.id === "hook.shamash_liwwir_1")!;
    const s = newGame(idx, 1).state;
    s.t = absoluteTime(0, "morning", 0);
    if (!beside(s, e.p.id, 0, 3)) throw new Error("not placed");
    s.town = { hooks: {}, known: {}, told: {} };
    const r = act(s, "talk", { person: e.p.id, topic: "work" });
    const said = r.events.find((x) => (x.data as { hook?: string }).hook === e.h.id);
    expect(said?.text).toMatch(/list of everyone who sealed for Rim-Sin/);
    expect(said?.text).not.toMatch(/what you know of it\?/);
  });
});

describe("work, when he has nothing (§17.4)", () => {
  it("never sends the merchant to his own household, and names a place mid-sentence in lower case", () => {
    const s = setup.apply(idx, newGame(idx, 11).state, { place: "place.boat_landing", watch: "morning" });
    const r = act(s, "talk", { person: "person.abum_waqar", topic: "work" });
    const t = r.events.map((e) => e.text).join(" ");
    expect(t).not.toMatch(/Amat-Ninsun/);
    expect(t).not.toMatch(/at Your /);
  });
});
