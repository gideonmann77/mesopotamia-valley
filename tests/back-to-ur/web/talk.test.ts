// Talk with the townspeople (client §5.4): "And you?" with everyone, a request he has made as a clear
// choice in his own words with what it involves (answer_hook take / refuse, or the credit panel
// filled in for a loan), refusals in plain words, and the king's tablet shown first only to the
// officials who check passes (principals), never to a townsman who happens to be a soldier.
import { describe, expect, it } from "vitest";
import type { ActionRequest, View } from "../../../src/back-to-ur/web/src/api.ts";
import { ApiError } from "../../../src/back-to-ur/web/src/api.ts";
import { Store } from "../../../src/back-to-ur/web/src/store.ts";
import { presentHere, talkChoices, type TalkEnv } from "../../../src/back-to-ur/web/src/ui/talk.ts";
import { requestChoices, requestInvolves, requestCard } from "../../../src/back-to-ur/web/src/ui/requests.ts";
import { errorLine } from "../../../src/back-to-ur/web/src/ui/errors.ts";
import { requestLine } from "../../../src/back-to-ur/web/src/panels/people.ts";
import type { Choice } from "../../../src/back-to-ur/web/src/ui/dialogue.ts";
import { BUNDLE, realGame } from "./real.ts";

/** A real game at `place`/`watch`/`day`, the player with `person` (stepped into his place first). */
function withPerson(person: string, setup: Record<string, unknown>, ask = true) {
  // a man the town knows, so trust (engine §24.5.6) does not hold the request back
  const g = realGame(11, { standing: { ward: 25, merchants: 25, temple: 25, garrison: 25 }, ...setup });
  const pp = g.view().district.people.find((x) => x.id === person)!;
  expect(pp, person).toBeTruthy();
  if (pp.place && !pp.at_door && g.view().player.place !== pp.place) {
    try { g.act("leave", {}); } catch { /* in the street */ }
    g.act("enter", { place: pp.place });
  }
  g.act("approach", { person });
  const said = ask ? g.act("talk", { person, topic: "work" }) : [];
  return { g, said };
}

function env(v: View) {
  const store = new Store();
  store.setContent(BUNDLE);
  store.setView("g", 1, v);
  const sent: ActionRequest[] = [];
  const opened: [string, unknown][] = [];
  const shown: Choice[][] = [];
  const e: TalkEnv = { store, send: async (a) => { sent.push(a); return null; }, show: (c) => shown.push(c), open: (p, x) => opened.push([p, x]), close: () => undefined };
  return { e, sent, opened, shown, store };
}

describe("And you? (§5.4)", () => {
  it("is offered with every person, townsman or principal", () => {
    const { g } = withPerson("person.abum_waqar", { place: "place.toll_station", watch: "dawn" }, false);
    const { e } = env(g.view());
    const c = talkChoices(e, "person.abum_waqar");
    expect(c.find((x) => x.id === "talk-self")?.label).toBe("And you?");
    expect(c.length).toBeLessThanOrEqual(9);
  });
  it("sends talk with topic self", async () => {
    const { g } = withPerson("person.abum_waqar", { place: "place.toll_station", watch: "dawn" }, false);
    const { e, sent } = env(g.view());
    await talkChoices(e, "person.abum_waqar").find((x) => x.id === "talk-self")!.run();
    expect(sent[0]).toEqual({ type: "talk", params: { person: "person.abum_waqar", topic: "self" } });
  });
});

describe("the king's tablet first only to officials (§7.1)", () => {
  it("does not lead with it for a townsman soldier", () => {
    const { g } = withPerson("person.erra_qurrad", { place: "place.toll_station", watch: "dawn" }, false);
    const { e } = env(g.view());
    expect(talkChoices(e, "person.erra_qurrad")[0].id).not.toBe("talk-show_pass");
  });
});

describe("requests (§5.4, engine §24.5)", () => {
  it("puts a witness request first, in plain words, and answers it with answer_hook", async () => {
    const { g, said } = withPerson("person.abum_waqar", { place: "place.toll_station", watch: "dawn" });
    expect(said.some((x) => (x.data as { hook?: string })?.hook)).toBe(true);
    const v = g.view();
    expect(v.here.person?.hook?.kind).toBe("witness");
    const { e, sent } = env(v);
    const c = talkChoices(e, "person.abum_waqar");
    expect(c[0]).toMatchObject({ id: "talk-request-yes", label: "Yes, stand witness for him" });
    expect(c[0].hint).toMatch(/witness/);
    expect(c[1]).toMatchObject({ id: "talk-request-no", label: "Not now" });
    await c[0].run();
    expect(sent.at(-1)).toEqual({ type: "answer_hook", params: { hook: "hook.abum_waqar_1", choice: "take" } });
    await c[1].run();
    expect(sent.at(-1)).toEqual({ type: "answer_hook", params: { hook: "hook.abum_waqar_1", choice: "refuse" } });
  });
  it("names the person to be found and says what it involves", () => {
    const { g } = withPerson("person.beja", { place: "place.toll_station", watch: "dawn" });
    const { e } = env(g.view());
    const c = talkChoices(e, "person.beja");
    expect(c[0].label).toMatch(/^Yes, .*Erra-bāni/);
    expect(c[0].hint).toMatch(/find Erra-bāni.*speak with him/);
  });
  it("opens the loan filled in for a lend request, for the person he names", async () => {
    const { g } = withPerson("person.nabi_shamash", { place: "place.lane_of_booths", watch: "afternoon", start_day: 8 });
    const { e, opened } = env(g.view());
    const c = talkChoices(e, "person.nabi_shamash");
    expect(c[0].label).toMatch(/^Yes, lend Ahu-waqar .*…$/);
    await c[0].run();
    expect(opened[0]).toEqual(["credit", { person: "person.ahu_waqar", mode: "lend", amount: 180 }]);
    expect(c[1].id).toBe("talk-request-no");
  });
  it("offers to tell or keep silent on a report", () => {
    const { g } = withPerson("person.mattatum", { place: "place.lane_of_booths", watch: "morning", start_day: 12 });
    const { e } = env(g.view());
    const c = talkChoices(e, "person.mattatum");
    expect(c.slice(0, 2).map((x) => x.label)).toEqual(["Tell those who should know", "Keep it to yourself"]);
  });
  it("presents a kind it does not know generically, never with its id", () => {
    const words = requestInvolves({ id: "hook.x_1", kind: "juggle", grains: null, good: null, target: null }, "person.x", (id) => id, "m");
    expect(words.label).toBe("Yes, do what he asks");
    expect(words.hint).not.toMatch(/juggle|hook\./);
    const ch = requestChoices({ id: "hook.x_1", kind: "juggle", grains: null, good: null, target: null }, "person.x", (id) => id, "m", { send: async () => null, open: () => undefined });
    expect(ch.map((x) => x.id)).toEqual(["talk-request-yes", "talk-request-no"]);
  });
  it("each known kind has its own words", () => {
    const name = (id: string) => (id === "person.t" ? "Ṭābum" : id);
    const kinds = ["loan", "trade", "errand", "find", "witness", "quarrel", "report", "redeem", "rite",
      "give", "bring", "deliver", "read", "hire", "persuade", "cite", "shelter", "vouch", "escort", "work"];
    const labels = kinds.map((k) => requestInvolves({ id: "h", kind: k, grains: 360, good: null, target: "person.t" }, "person.p", name, "f").label);
    expect(new Set(labels).size).toBe(kinds.length);
    for (const l of labels) expect(l).not.toMatch(/person\.|hook\.|_/);
  });
});

describe("the hook's own words (engine §24.5.3)", () => {
  it("uses the hook's label for the choice when it has one, prefixed Yes", () => {
    const w = requestInvolves({ id: "h", kind: "escort", grains: null, good: null, target: null, label: "Go with him to the sealing" }, "person.p", (id) => id, "m");
    expect(w.label).toBe("Yes, go with him to the sealing");
    expect(requestInvolves({ id: "h", kind: "persuade", grains: null, good: null, target: null, label: "Yes, I will" }, "person.p", (id) => id, "m").label).toBe("Yes, I will");
  });
  it("uses the hook's goal for the goal line when it has one", () => {
    expect(requestLine({ kind: "escort", status: "taken", person: "person.p", target: null, goal: "Walk with him to Ili-ippalsam's house" }, (id) => id)).toBe("Now: walk with him to Ili-ippalsam's house.");
  });
});

describe("refusals in plain words (§10)", () => {
  it("explains cannot_read and the other refusals of answer_hook", () => {
    const line = (code: string, msg: string) => errorLine(new ApiError(409, code, msg), "answer_hook").line;
    expect(line("cannot_read", "you cannot read it well enough yet")).toMatch(/cannot yet read .*aloud/i);
    expect(line("not_enough_silver", "you need 3 shekels of silver")).toMatch(/not carry enough silver.*3 shekels/);
    expect(line("not_enough_goods", "you do not carry it")).toMatch(/not carrying/);
    expect(line("already_decided", "x")).toMatch(/already/);
    expect(line("not_here", "x")).toMatch(/no longer here/);
    for (const c of ["cannot_read", "not_enough_silver", "not_enough_goods", "already_decided", "not_here", "unknown_target"]) expect(line(c, "m")).not.toMatch(/scribe could not record|_/);
  });
});

describe("presence in the street (engine §5.4, as the engine's isPresent)", () => {
  it("counts a townsperson standing at his spot in the street as present, as the engine does", () => {
    const g = realGame(11, { place: "place.boat_landing", watch: "dawn" });
    g.act("leave", {});
    const { store: s } = env(g.view());
    // Abi-iddinam begs at the head of the bridge (a spot); Bēja is inside the landing
    expect(presentHere(s, "person.abi_iddinam")).toBe(true);
    expect(presentHere(s, "person.beja")).toBe(false);
    expect(g.act("approach", { person: "person.abi_iddinam" })).toBeDefined();
  });
});

describe("the request card (§5.4)", () => {
  const nameOf = (id: string) => ({ "person.kuni": "Kunî", "good.sesame_oil": "Sesame oil", "item.onion": "Onion", "place.cook_shop": "The Cook-Shop" } as Record<string, string>)[id] ?? id;
  const base = { id: "hook.x_1", grains: null, good: null, target: null, label: "", goal: "", place: null, qty: null } as const;
  it("says what, what it costs or risks, what is offered in return, and where", () => {
    const c = requestCard({ ...base, kind: "redeem", grains: 180, target: "person.kuni", goal: "Pay a shekel of silver to Kunî.", favour: "door" }, "person.lamassi", nameOf, "f");
    expect(c.what).toBe("Pay a shekel of silver to Kunî.");
    expect(c.cost).toMatch(/your silver: 1 shekel to Kunî/);
    expect(c.reward).toBe("she will speak for you to her people");
    expect(c.where).toBe("Kunî");
  });
  it("names a silver or goods reward, and else his thanks", () => {
    expect(requestCard({ ...base, kind: "errand", reward_grains: 6 }, "person.beja", nameOf, "m").reward).toBe("6 grains of silver");
    expect(requestCard({ ...base, kind: "bring", reward_goods: { good: "item.onion", qty: 3 } }, "person.beja", nameOf, "m").reward).toMatch(/^3 onions?$/i);
    expect(requestCard({ ...base, kind: "witness" }, "person.beja", nameOf, "m").reward).toBe("his thanks");
  });
  it("tells the risk of hiding and of carrying", () => {
    expect(requestCard({ ...base, kind: "shelter", target: "person.kuni" }, "person.beja", nameOf, "m").cost).toMatch(/found in your house, you answer for it/);
    expect(requestCard({ ...base, kind: "deliver", place: "place.cook_shop" }, "person.beja", nameOf, "m").cost).toMatch(/if you lose it, it is held against you/);
    expect(requestCard({ ...base, kind: "work", qty: 1 }, "person.beja", nameOf, "m").cost).toMatch(/a watch of your time/);
  });
});
