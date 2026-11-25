// The first day, for real (plans/first-day-for-real): what the operator's two recorded sessions of
// 2026-11-24 showed going wrong, replayed from the saves on the real content.
import { describe, expect, it } from "vitest";
import { act, idx, replay, S1, S2 } from "./recorded.ts";
import { viewOf } from "../../../src/back-to-ur/engine/index.ts";
import { splitTime } from "../../../src/back-to-ur/engine/calendar.ts";

describe("every Buy ends in a result (engine §16 refused attempts, §17.4 buy)", () => {
  it("S2: buying straw and clay at the quay booths while carrying the tin is refused with its reason, never accepted with nothing bought", () => {
    const r = replay(S2, 9); // up to the recorded buy of good.straw_clay
    const before = r.state;
    expect(() => act(before, "buy", { good: "good.straw_clay", qty: 1, haggle: 0, weights: "theirs" })).toThrowError(/carry/);
  });

  it("an accepted buy always carries a bought event (or a refused haggle, a caught weight)", () => {
    const r = replay(S2, 9);
    const res = act(r.state, "buy", { good: "item.bread", qty: 1, haggle: 0, weights: "theirs" });
    expect(res.events.some((e) => e.type === "bought")).toBe(true);
  });
});

type Said = { type: string; text: string; data?: { person?: string; task?: string; job?: string; spoken?: boolean; greeted_by?: string; lesson?: string } };

describe("errands are spoken (engine §16)", () => {
  it("S1: paying the toll, Ipiq-Marduk says each of his three errands in his own words, each line naming its task, before its job_offered", () => {
    const r = replay(S1, 5);
    const evs = r.steps[4].events as unknown as Said[];
    const said = evs.filter((e) => e.type === "said" && e.data?.task);
    expect(said.map((e) => e.data!.task)).toEqual(["Something to eat", "Sell some of your tin", "Your father's house"]);
    for (const e of said) {
      expect(e.data!.person).toBe("person.ipiq_marduk");
      expect(e.text).toMatch(/^Ipiq-Marduk: "/);
      const offered = evs.findIndex((x) => x.type === "job_offered" && x.data && (x.data as { job?: string }).job === e.data!.job);
      expect(offered).toBeGreaterThan(evs.indexOf(e));
      expect((evs[offered].data as { spoken?: boolean }).spoken).toBe(true);
    }
  });

  it("S1: first entering his father's house is a conversation with Amat-Ninsun: she knows him, then the homecoming, then what the house needs", () => {
    const r = replay(S1, 26);
    const evs = r.steps[25].events as unknown as Said[];
    const entered = evs.find((e) => e.type === "entered")!;
    expect(entered.data!.greeted_by).toBe("person.amat_ninsun");
    expect(r.state.player.with_person).toBe("person.amat_ninsun");
    const greet = evs.findIndex((e) => e.type === "said" && e.data?.person === "person.amat_ninsun" && !e.data?.task);
    const lesson = evs.findIndex((e) => e.type === "lesson" && (e.data as { lesson?: string }).lesson === "lesson.homecoming");
    const tasks = evs.filter((e) => e.type === "said" && e.data?.task && e.data.person === "person.amat_ninsun").map((e) => e.data!.task);
    expect(greet).toBeGreaterThanOrEqual(0);
    expect(evs[greet].text).toMatch(/father/);
    expect(lesson).toBeGreaterThan(greet);
    expect(tasks).toEqual(["Bread and beer for the house", "Present yourself to the ward overseer"]);
  });
});

const jobOf = (state: { jobs: Record<string, { job: string; status: string; outcome: string | null }> }, id: string) => Object.values(state.jobs).find((j) => j.job === id);

describe("goals that count what is carried, and the hand-over at home (engine §16)", () => {
  it("S1: the eat errand is met by bread carried (have)", () => {
    const r = replay(S1, 17);
    expect(jobOf(r.state, "job.errand_eat")?.outcome).toBe("recovered");
  });

  it("S1: home in the evening with two loaves and beer, the here view offers 'Give Amat-Ninsun the bread and beer', and it closes her errand", () => {
    const r = replay(S1, 47);
    const verbs = (viewOf(idx, r.state, { verbs: true }) as unknown as { here: { verbs: { verb: string; label: string; ok: boolean; action: { type: string; params: Record<string, unknown> } }[] } }).here.verbs;
    const give = verbs.find((x) => x.verb === "give_errand");
    expect(give?.label).toBe("Give Amat-Ninsun the bread and beer");
    expect(give?.ok).toBe(true);
    const res = act(r.state, give!.action.type, give!.action.params);
    expect(jobOf(res.state, "job.errand_bread_beer")?.outcome).toBe("recovered");
    // she sets a loaf and the beer before him: supper, eaten at once (world jobs.md, Errand returns)
    expect(res.events.filter((e) => e.type === "ate").map((e) => e.text)).toEqual(["You eat a flat bread and drink a bowl of beer with Amat-Ninsun."]);
    expect(res.events.find((e) => e.type === "said")?.text).toMatch(/^You give Amat-Ninsun 2 flat breads and (a bowl|1 sila) of beer\.$/);
    expect(res.state.player.needs.satiety).toBeGreaterThan(r.state.player.needs.satiety);
  });
});

describe("Amat-Ninsun's confession opens 'Your father's tablets' (engine §16, world jobs.md)", () => {
  it("S1: asked of herself, she confesses and asks him to redeem the pledge; paying Ili-ippalsam hands back two of his father's tablets", () => {
    const r = replay(S1, 29);
    const evs = r.steps[28].events as unknown as Said[];
    expect(evs.some((e) => e.type === "said" && e.data?.task === "Your father's tablets" && e.data.person === "person.amat_ninsun")).toBe(true);
    expect(jobOf(r.state, "job.errand_redeem_tablets")?.status).toBe("accepted");
    let s = act(r.state, "leave").state;
    s = act(s, "enter", { place: "place.house_of_ili_ippalsam" }).state;
    s = act(s, "approach", { person: "person.ili_ippalsam" }).state;
    const res = act(s, "give", { person: "person.ili_ippalsam", silver_grains: 216 });
    expect(jobOf(res.state, "job.errand_redeem_tablets")?.outcome).toBe("recovered");
    const got = res.events.filter((e) => e.type === "tablet_received");
    expect(got.length).toBe(2);
    const mine = Object.values(res.state.tablets).filter((t) => t.holder === "player" && (t.template === "tablet.silver_loan" || t.template === "tablet.qiptum_loan"));
    expect(mine.length).toBe(2);
  });
});

describe("the evening at home (engine §16, §17.2 here.verbs)", () => {
  it("S1 after the household offering, evening at home: the here view leads with 'Sleep until dawn'", () => {
    const r = replay(S1, 48);
    expect(splitTime(r.state.t).watch).toBe("evening");
    const verbs = (viewOf(idx, r.state, { verbs: true }) as unknown as { here: { verbs: { verb: string; ok: boolean; primary: boolean }[] } }).here.verbs;
    expect(verbs[0]).toMatchObject({ verb: "sleep", ok: true, primary: true });
  });
});

describe("A5: the bread-and-beer lesson's prices are the trade view's", () => {
  it("S1's first purchase: the lesson says the asked prices of a loaf and a bowl of beer, as the trade view shows them", () => {
    const r = replay(S1, 17);
    const step = r.steps[16]; // the recorded buy of bread at the quay booths
    const lesson = step.events.find((e) => e.type === "lesson" && (e.data as { lesson?: string }).lesson === "lesson.buy_bread_beer")!;
    const market = viewOf(idx, step.before).here.market;
    const words = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"];
    const ask = (g: string) => { const m = market.find((x) => x.good === g)!; return m.ask[0] / m.per_qty; };
    const say = (n: number) => `${words[n] ?? n} grain${n === 1 ? "" : "s"}`;
    expect(lesson.text).toContain(`A loaf, ${say(ask("item.bread"))} of silver`);
    expect(lesson.text).toContain(`Beer, ${say(ask("item.beer_bowl"))} a bowl`);
  });
});

describe("C19: the first day opens everyday things in the codex", () => {
  it("S1's day unlocks entries on food, the calendar and the gods", () => {
    const r = replay(S1);
    const topics = new Set(viewOf(idx, r.state).codex.unlocked.map((c) => idx.codex.get(c)?.topic));
    for (const t of ["food", "calendar", "gods"]) expect(topics.has(t as never), t).toBe(true);
  });
});

describe("C16: the here view never says nothing can be done when something can", () => {
  it("at every step of both sessions and every watch of the day after", () => {
    let bad = 0;
    for (const id of [S1, S2]) {
      const r = replay(id);
      const states = r.steps.map((x) => x.after);
      for (const s0 of states.slice(-1)) for (let k = 0; k < 36; k++) states.push({ ...s0, t: s0.t + k });
      for (const s of states) {
        const v = viewOf(idx, s, { verbs: true });
        if (v.here.empty && /nothing can be done/.test(v.here.empty) && v.here.verbs.some((x) => x.ok)) bad++;
      }
    }
    expect(bad).toBe(0);
  });
});

describe("B14: a stranger asks nothing that needs trust in his first words", () => {
  it("S2: Sîn-erībam, met for the first time and asked 'And you?', makes no request of the player", () => {
    const r = replay(S2, 30);
    const evs = r.steps[29].events as unknown as { type: string; data?: { request?: string; hook?: string } }[];
    expect(evs.filter((e) => e.data?.hook && e.data.request).map((e) => e.data!.request)).toEqual([]);
  });
});

describe("\"And you?\" asked twice (engine §17.4.1, analysis B12)", () => {
  it("the second answer is \"As I said\" and the first sentence, not the same words again", () => {
    const r = replay(S2, 3);
    const who = "person.ipiq_marduk";
    const a = act(r.state, "talk", { person: who, topic: "self" });
    const b = act(a.state, "talk", { person: who, topic: "self" });
    const said = (evs: { type: string; text: string }[]) => evs.filter((e) => e.type === "said").map((e) => e.text);
    expect(said(b.events)[0]).toMatch(/: "As I said: /);
    expect(said(b.events)[0]).not.toBe(said(a.events)[0]);
  });
});

describe("one role word per person (analysis B15, engine §24.6)", async () => {
  const { roleWordOf } = await import("../../../src/back-to-ur/engine/systems/talk_more.ts");
  it("a principal with a short title goes by it in what people say; a long one by his role", () => {
    expect(roleWordOf(idx.people.get("person.ummi_tabat")!)).toBe("cook-shop keeper");
    expect(roleWordOf(idx.people.get("person.sin_mudammiq")!)).toBe("courier and agent");
    expect(roleWordOf(idx.people.get("person.ipiq_marduk")!)).toBe("toll inspector");
  });
});
