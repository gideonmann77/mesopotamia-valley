// The engine side of the calm interface (docs/engine/README.md §17.4.1, §17.2 here verbs, §7.1
// meals and warnings, §5.1 watch lines, §2.1 past the toll, §3.11 errand goals, §16
// first_evening_home), on the real content.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, viewOf, ActionRejected } from "../../../src/back-to-ur/engine/index.ts";
import { absoluteTime, MOMENTS_PER_WATCH } from "../../../src/back-to-ur/engine/calendar.ts";
import { registerOddsModifier } from "../../../src/back-to-ur/engine/odds.ts";
import type { GameEvent } from "../../../src/back-to-ur/engine/types/events.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";
import type { Ctx } from "../../../src/back-to-ur/engine/context.ts";
import { speak } from "../../../src/back-to-ur/engine/systems/talk.ts";
import { topicsOf, voicedBio } from "../../../src/back-to-ur/engine/systems/talk_more.ts";
import { apply as applySetup } from "../../../src/back-to-ur/engine/setup.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);
let forceRefusal = false;
registerOddsModifier("test.force_refusal", (_ctx, key, v) => (forceRefusal && key === "trade.haggle_refused" ? 10000 : v));

const run = (s: GameState, type: string, params: Record<string, unknown>) => apply(idx, s, { type, params } as never);
const act = (s: GameState, type: string, params: Record<string, unknown>) => run(s, type, params).state;
const said = (evs: GameEvent[]) => evs.filter((e) => e.type === "said").map((e) => e.text);

function tollPaid(seed = 5): GameState {
  let s = newGame(idx, seed).state;
  s = act(s, "talk", { person: "person.ipiq_marduk", topic: "show_pass" });
  s = act(s, "give", { person: "person.ipiq_marduk", silver_grains: 36 });
  return s;
}
const jobOf = (s: GameState, job: string) => Object.values(s.jobs).find((j) => j.job === job);

describe("errand goals count only what was done (§3.11)", () => {
  it("a refused haggle for bread does not close 'Something to eat'", () => {
    let s = tollPaid();
    s = act(s, "enter", { place: "place.quay_market" });
    expect(jobOf(s, "job.errand_eat")?.status).not.toBe("closed");
    forceRefusal = true;
    try {
      const r = run(s, "buy", { good: "item.bread", qty: 1, haggle: 2, weights: "theirs" });
      expect(r.events.map((e) => e.type)).toContain("haggle_refused");
      expect(jobOf(r.state, "job.errand_eat")?.status).not.toBe("closed");
    } finally { forceRefusal = false; }
  });
});

describe("one conversation (§17.4.1)", () => {
  it("approach greets: the greeting is said, he is met, and no time passes", () => {
    const s = newGame(idx, 5).state;
    const r = run(s, "approach", { person: "person.ipiq_marduk" });
    expect(r.state.t).toBe(s.t);
    expect(r.state.player.met).toContain("person.ipiq_marduk");
    expect(said(r.events).join(" ")).toMatch(/Ipiq-Marduk: ".*tablet of the king/);
  });
  it("And you?, showing the tablet and the first three questions in a watch take no time; the fourth takes a moment", () => {
    let s = tollPaid();
    const t0 = s.t;
    s = act(s, "talk", { person: "person.ipiq_marduk", topic: "self" });
    expect(s.t).toBe(t0);
    for (let i = 0; i < 3; i++) s = act(s, "talk", { person: "person.ipiq_marduk", topic: "news" });
    expect(s.t).toBe(t0);
    expect(viewOf(idx, s).here.person?.free).toBe(0);
    s = act(s, "talk", { person: "person.ipiq_marduk", topic: "news" });
    expect(s.t).toBe(t0 + 1);
  });
  it("the free questions are counted per person and come back when the watch turns", () => {
    let s = tollPaid();
    s = act(s, "approach", { person: "person.ipiq_marduk" });
    expect(viewOf(idx, s).here.person?.free).toBe(3);
    s = act(s, "talk", { person: "person.ipiq_marduk", topic: "news" });
    expect(viewOf(idx, s).here.person?.free).toBe(2);
    s = act(s, "wait", { watches: 1 });
    s.player.with_person = null;
    const p = viewOf(idx, s).district.people.find((x) => x.place === s.player.place || x.spot)!;
    s = act(s, "approach", { person: p.id });
    expect(viewOf(idx, s).here.person?.free).toBe(3);
  });
});

describe("And you? (§17.4 self)", () => {
  it("every principal speaks of himself in the first person, his verbs agreeing", () => {
    const ctx = { idx } as unknown as Ctx;
    const bad: string[] = [];
    for (const p of idx.set.people) {
      const v = voicedBio(ctx, p.id);
      if (!/^(I|My)\b/.test(v) || /\bI \w+ [^.;]*, (fetches|keeps|guards|makes|carries)\b|\b(and|,) guards\b|since (she|he) was\b|which (he|she) lets\b/.test(v)) bad.push(`${p.id}: ${v.slice(0, 100)}`);
    }
    expect(bad).toEqual([]);
    expect(voicedBio(ctx, "person.beltani")).toMatch(/^I am the sābītum who keeps the Reed Boat/);
    expect(voicedBio(ctx, "person.ahassunu")).toMatch(/I grind grain, fetch water and keep the storeroom/);
    expect(voicedBio(ctx, "person.amat_ninsun")).toMatch(/^I have served your family since I was a girl, and kept the house/);
  });
});

describe("ask about (§17.4.1)", () => {
  const STUB = /Listen, then|Ask a scribe or a priest|I only know what everybody knows|tells you:|\battested\b|\binferred\b|\binvented\b/;
  it("topics are labelled in the world's terms and every answer is in the person's voice, for every person (principals and townspeople) on day 1", () => {
    const failures: string[] = [];
    const base = tollPaid();
    for (const p of idx.set.people) {
      if (p.role === "child") continue;
      const state = structuredClone(base);
      const ctx = { idx, state, events: [] as GameEvent[] } as unknown as Ctx;
      const topics = topicsOf(ctx, p.id);
      if (!topics.length) failures.push(`${p.id}: no topics`);
      for (const t of topics) {
        if (/^codex\.|^person\.|^place\.|^job\./.test(t.label) || /\?$/.test(t.label)) failures.push(`${p.id}: label ${t.label}`);
        ctx.events = [];
        speak(ctx, p.id, "ask_about", t.subject);
        const words = said(ctx.events).join(" ");
        if (!words.startsWith(`${p.name}: "`)) failures.push(`${p.id} ${t.subject}: not his voice: ${ctx.events.map((e) => e.text).join(" | ")}`);
        if (STUB.test(words)) failures.push(`${p.id} ${t.subject}: ${words}`);
      }
    }
    expect(failures.slice(0, 12)).toEqual([]);
  });
  it("asked again, he says 'As I said'", () => {
    let s = tollPaid();
    s = act(s, "approach", { person: "person.ipiq_marduk" });
    const t = viewOf(idx, s).here.person!.topics[0];
    s = act(s, "talk", { person: "person.ipiq_marduk", topic: "ask_about", subject: t.subject });
    const again = said(run(s, "talk", { person: "person.ipiq_marduk", topic: "ask_about", subject: t.subject }).events).join(" ");
    expect(again).toMatch(/As I said: /);
  });
  it("a custom asked of someone whose trade knows it is told in his words and adds the codex entry quietly", () => {
    let s = tollPaid();
    s = act(s, "approach", { person: "person.ipiq_marduk" });
    const custom = viewOf(idx, s).here.person!.topics.find((t) => t.subject.startsWith("codex."));
    expect(custom).toBeTruthy();
    const r = run(s, "talk", { person: "person.ipiq_marduk", topic: "ask_about", subject: custom!.subject });
    expect(r.state.codex.unlocked).toContain(custom!.subject);
    const entry = idx.set.codex.find((c) => c.id === custom!.subject)!;
    expect(said(r.events).join(" ")).toContain(entry.ask!.heard.slice(0, 20));
  });
});

describe("the voicing rule (world townspeople.md 'Knows, spoken')", async () => {
  const { voiceKnows } = await import("../../../src/back-to-ur/engine/voice.ts");
  it("drops 'That', turns the prices and the law into speech, and speaks of himself in the first person", () => {
    expect(voiceKnows("That the sluice-keeper favours whoever pays him more.", "Amrī-ilišu", "m")).toBe("The sluice-keeper favours whoever pays him more.");
    expect(voiceKnows("The price of a jar: six grains, and a big storage jar much more.", "Ilum-nāṣir", "m")).toBe("A jar? Six grains, and a big storage jar much more.");
    expect(voiceKnows("The law: an artisan who adopts a boy cannot have him reclaimed.", "X", "m")).toBe("The law says it: an artisan who adopts a boy cannot have him reclaimed.");
    expect(voiceKnows("A bundle of five reed mats is 15 grains; he cuts reed for the weavers.", "Awīlatum", "m")).toBe("A bundle of five reed mats is 15 grains; I cut reed for the weavers.");
    expect(voiceKnows("Her husband dines with the Sippar agent and the colonel.", "Erišti-Aya", "f")).toBe("My husband dines with the Sippar agent and the colonel.");
    expect(voiceKnows("He has witnessed thirty years of hires at the quay.", "Damiq-Ea", "m")).toBe("I have witnessed thirty years of hires at the quay.");
    expect(voiceKnows("The small girl came in the revolt; Amat-Mamu has fed her since.", "Amat-Mamu", "f")).toBe("The small girl came in the revolt; I have fed her since.");
    expect(voiceKnows("Which men in the huts are from Uruk and which, like him, are not.", "Ikrub-El", "m")).toBe("Which men in the huts are from Uruk and which, like me, are not? I can tell you that.");
    expect(voiceKnows("What Ištar-muballiṭat cost: he sold her and can swear to it.", "Muzuše", "m")).toBe("What Ištar-muballiṭat cost? I sold her and can swear to it.");
    expect(voiceKnows("Grilled fish is 2 grains at the steps; Bēltāni buys her father's catch at midday.", "Ḫuzālatum", "f")).toBe("Grilled fish is 2 grains at the steps; Bēltāni buys her father's catch at midday.");
  });
});

describe("the here verbs (§17.2)", () => {
  it("at home in the evening: Sleep is first and primary, Rest says it is not sleep, the roof repair says what it needs", () => {
    let s = tollPaid();
    s.t = absoluteTime(0, "evening", 0);
    s.player.district = idx.places.get("place.family_house")!.district;
    s.player.place = "place.family_house";
    const verbs = viewOf(idx, s, { verbs: true }).here.verbs;
    expect(verbs[0]).toMatchObject({ verb: "sleep", ok: true, primary: true });
    expect(verbs.find((v) => v.verb === "rest")?.label).toMatch(/without sleeping/);
    const repair = verbs.find((v) => v.verb === "repair_house");
    expect(repair).toBeTruthy();
    if (!repair!.ok) expect(repair!.why).toMatch(/straw|clay/);
    expect(verbs.some((v) => v.verb === "drink" && v.action?.params && (v.action.params as { source?: string }).source === "water")).toBe(false);
  });
  it("at the cook-shop a meal is offered with its price, and buying it eats it", () => {
    let s = tollPaid();
    s.t = absoluteTime(0, "midday", 0);
    s.player.district = idx.places.get("place.cook_shop")!.district;
    s = act(s, "enter", { place: "place.cook_shop" });
    s.player.needs.satiety = 30;
    const meal = viewOf(idx, s, { verbs: true }).here.verbs.find((v) => v.verb === "eat_meal");
    expect(meal).toMatchObject({ ok: true });
    expect(meal!.grains).toBeGreaterThan(0);
    const r = run(s, meal!.action!.type, meal!.action!.params as Record<string, unknown>);
    expect(r.state.player.needs.satiety).toBeGreaterThan(30);
    expect(r.events.map((e) => e.type)).toEqual(expect.arrayContaining(["bought", "ate"]));
    expect(r.state.t - s.t).toBe(1);
  });
});

describe("needs guide (§7.1)", () => {
  it("rest stops at the end of the watch in which food first runs low, and the warning says where to eat", () => {
    let s = tollPaid();
    s.player.needs.satiety = 27;
    const r = run(s, "rest", { watches: 3 });
    const low = r.events.find((e) => e.type === "need_low");
    expect(low?.text).toMatch(/hungry/i);
    expect(low?.text).toMatch(/cook-shop|Reed Boat|booths|you carry/i);
    expect(r.state.t - s.t).toBe(MOMENTS_PER_WATCH);
  });
  it("a watch's line is said once in one action", () => {
    let s = tollPaid();
    s.t = absoluteTime(0, "afternoon", 0);
    s.player.needs.satiety = 1; s.player.needs.thirst = 1;
    const r = run(s, "wait", { watches: 2 });
    const lines = r.events.filter((e) => e.type === "ambient").map((e) => e.text);
    expect(new Set(lines).size).toBe(lines.length);
  });
});

describe("the household and the first evening (§17.2, §16)", () => {
  it("the household is known from the start", () => {
    expect(newGame(idx, 5).state.player.met).toContain("person.amat_ninsun");
  });
  it("the first evening at home, someone of the house says where he sleeps", () => {
    let s = tollPaid();
    s.t = absoluteTime(0, "afternoon", 5);
    s.player.district = idx.places.get("place.family_house")!.district;
    const e = run(s, "enter", { place: "place.family_house" });
    const r = run(e.state, "wait", { watches: 1 });
    expect([...e.events, ...r.events].filter((x) => x.type === "lesson").map((x) => (x.data as { lesson: string }).lesson)).toContain("lesson.bedtime");
  });
});

describe("past the toll (#60)", () => {
  it("a game that starts past the toll is offered no errand, whatever it does", () => {
    let s = applySetup(idx, newGame(idx, 5).state, { place: "place.masons_yard", watch: "midday", start_day: 28, grant: { donkey: true } });
    s = act(s, "buy", { good: "good.straw_clay", qty: idx.goods.get("good.straw_clay")!.lot, haggle: 0, weights: "theirs" });
    const offered = Object.values(s.jobs).filter((j) => idx.jobs.get(j.job)?.mode === "errand");
    expect(offered).toEqual([]);
  });
});

describe("rest never runs into a faint (§7.1 warnings before a faint)", () => {
  it("a rest begun with food below 15 and food in hand is refused with what to do; with nothing to eat it runs", () => {
    const s = tollPaid();
    s.inventory = s.inventory.filter((l) => !idx.goods.get(l.good)?.food);
    s.player.needs.satiety = 10;
    expect(() => run(s, "rest", { watches: 1 })).not.toThrow();
    s.inventory.push({ lot: "lot_x", good: "item.bread", qty: 1, where: "carried" } as never);
    s.player.needs.satiety = 10;
    expect(() => run(s, "rest", { watches: 2 })).toThrow(/too hungry to rest; eat first/);
    s.player.needs.satiety = 60;
    s.player.needs.thirst = 12;
    s.inventory.push({ lot: "lot_y", good: "item.beer_bowl", qty: 1, where: "carried" } as never);
    expect(() => run(s, "wait", { watches: 1 })).toThrow(/too thirsty to wait; drink first/);
  });
});

describe("a find or errand is done by the greeting (§24.5 hook table: approach greets as talk greet)", () => {
  it("approaching the one to find gives him the word", () => {
    let s = newGame(idx, 11).state;
    s = applySetup(idx, s, { place: "place.boat_landing", watch: "dawn", standing: { ward: 25, merchants: 25, temple: 25, garrison: 25 } } as never);
    s = act(s, "talk", { person: "person.beja", topic: "work" });
    s = act(s, "answer_hook", { hook: "hook.beja_1", choice: "take" });
    s = act(s, "travel", { district: "district.rampart" });
    const r = run(s, "approach", { person: "person.erra_bani" });
    expect(r.events.map((e) => e.text)).toContain("You give Erra-bāni the word from Bēja.");
  });
});

describe("an errand to speak with someone is done by the greeting (§3.11 errand goals; approach greets, §17.4.1)", () => {
  it("approaching the ward overseer presents you to him", () => {
    // a real first day (a game set up past the toll is offered no errand, #60)
    let s = act(act(tollPaid(), "travel", { district: "district.rampart" }), "travel", { district: "district.old_quarter" });
    s = act(s, "enter", { place: "place.family_house" });
    expect(Object.values(s.jobs).some((j) => j.job === "job.errand_present_to_elder" && j.status === "accepted")).toBe(true);
    s = act(s, "leave", {});
    // he stands in the lane in the morning and the afternoon (at the cook-shop at midday)
    const where = () => viewOf(idx, s).district.people.find((p) => p.id === "person.eriba_sin");
    for (let i = 0; i < 4 && !where(); i++) s = act(s, "wait", { watches: 1 });
    if (where()?.place) s = act(s, "enter", { place: where()!.place });
    s = act(s, "approach", { person: "person.eriba_sin" });
    expect(Object.values(s.jobs).find((j) => j.job === "job.errand_present_to_elder")?.status).not.toBe("accepted");
  });
});
