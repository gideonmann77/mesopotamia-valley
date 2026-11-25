// A commission resolved unlawfully (client.validation.md step 22; engine §18.3, §11.5, §12): seizing on a
// void claim is wrongful. The consequences arrive as events in plain words: the seizure, standing lost,
// a summons, then the hearing and its verdict. On the REAL content, through actions after a scripted start.
import { describe, expect, it } from "vitest";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, setup, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import type { GameEvent } from "../../../src/back-to-ur/engine/types/events.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);

describe("seizing on a void claim (#33 follow-up, client step 22)", () => {
  it("says plainly what was taken, costs standing, and brings a summons and a hearing", () => {
    let state: GameState = setup.apply(idx, newGame(idx, 11).state, {
      offer_jobs: ["job.temple_silver", "job.fish_debt"], job_truths: { "job.temple_silver": "sound", "job.fish_debt": "void" }, standing: { ward: -18 },
    });
    const all: GameEvent[] = [];
    const act = (type: string, params: Record<string, unknown> = {}) => { const r = apply(idx, state, { type, params } as never); state = r.state; all.push(...r.events); return r.events; };
    const jobs = viewOf(idx, state).jobs;
    for (const j of jobs) act("accept_job", { job: j.id });
    const fish = jobs.find((j) => j.title === "Fish for the temple")!.id;
    act("enter", { place: "place.fish_landing" });
    const ev = act("seize", { job: fish, target: "goods" });
    const took = ev.find((e) => e.type === "pledge_taken")!.text;
    expect(took).not.toMatch(/\b0 grains/);
    expect(took).toMatch(/by force/i);
    expect(ev.map((e) => e.type)).toContain("summons");
    const c = viewOf(idx, state).cases[0];
    expect(c).toMatchObject({ role: "defendant", stage: "summoned", counterparty: "person.ubar_ninazu" });
    expect(c.options).toContain("appear");
    // the summons names the day as the top strip writes it (day 8 of month viii), not a day index
    expect(ev.find((e) => e.type === "summons")!.text).toMatch(/on day 8 of month viii, in the morning\.$/);
    // to the judges at the session the summons names: the hearing, its verdict, standing lost
    const court = idx.places.get("place.ningublaga_temple")!;
    act("leave");
    for (const d of ["district.rampart", "district.old_quarter", court.district]) act("travel", { district: d });
    for (let i = 0; i < 12 && !(Math.floor(state.t / 36) === c.session_day && viewOf(idx, state).time.watch === c.session_watch); i++) act("wait", { watches: 1 });
    act("enter", { place: court.id });
    const heard = act("appear", { case: c.id, evidence: [], witnesses: [] });
    expect(heard.map((e) => e.type)).toEqual(expect.arrayContaining(["hearing"]));
    expect(heard.map((e) => e.type)).toEqual(expect.arrayContaining(["verdict", "fine"]));
    // silver in the words the player reads everywhere else: shekels, not a count of grains
    expect(heard.find((e) => e.type === "fine")!.text).toBe("You must pay 20 shekels of silver.");
    // the deed spreads from those who saw it (§12.3): within days a faction knows, and standing falls
    const before = { ...state.player.standing };
    for (let i = 0; i < 40 && JSON.stringify(state.player.standing) === JSON.stringify(before); i++) act("wait", { watches: 5 });
    const after = state.player.standing;
    expect((Object.keys(after) as (keyof typeof after)[]).some((f) => after[f] < before[f])).toBe(true);
  });
});
