import { describe, expect, it } from "vitest";
import { checkContent, formatProblem, summaryLine } from "../../../src/back-to-ur/content/check.ts";
import { FIXTURE_DIR, brokenFixture } from "../helpers.ts";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const errorsOf = (dir: string) => checkContent(dir).errors.map(formatProblem);
const expectError = (dir: string, re: RegExp) => {
  const errs = errorsOf(dir);
  expect(errs.some((e) => re.test(e)), `expected an error matching ${re}, got:\n${errs.join("\n")}`).toBe(true);
};

describe("content/check: check-content (§3.18)", () => {
  it("passes the fixture world with no errors and reports every check", () => {
    const r = checkContent(FIXTURE_DIR);
    expect(r.errors.map(formatProblem)).toEqual([]);
    expect(r.files).toBe(23);
    expect(r.entities).toBeGreaterThan(50);
    expect(Object.keys(r.checks)).toEqual(["schema", "references", "unicode", "maps", "schedules", "marks", "goods", "templates", "jobs", "coverage", "townspeople", "artifacts"]);
    expect(r.checks.townspeople.checked).toBe(2);
    expect(r.checks.unicode.checked).toBeGreaterThan(30);
    expect(r.checks.maps.checked).toBe(2);
    expect(r.checks.schedules.checked).toBe(3);
    expect(r.checks.templates.checked).toBe(1);
    expect(r.checks.jobs.checked).toBe(2);
    // triggers with no lesson are listed as one warning (silent by operator ruling)
    expect(r.warnings.some((w) => /triggers without a lesson/.test(w.message))).toBe(true);
  });

  it("formats problems and the summary line as the spec says", () => {
    expect(formatProblem({ level: "ERROR", file: "signs.json", id: "sign.x", field: "unicode_names", message: "bad", check: "unicode" }))
      .toBe("ERROR signs.json sign.x unicode_names: bad");
    expect(summaryLine({ files: 20, entities: 100, errors: [], warnings: [{} as never] } as never)).toBe("checked 20 files, 100 entities: 0 errors, 1 warnings");
  });

  it("townspeople (check 11): ids, references, beats, spots, crowding, names and hours", () => {
    const T = "townspeople.json";
    expectError(brokenFixture(T, (t) => { t[0].id = "person.beltani"; }), /^ERROR townspeople\.json person\.beltani id: duplicate id "person\.beltani"/);
    expectError(brokenFixture(T, (t) => { t[0].home = "spot.karum.nowhere"; }), /ERROR townspeople\.json person\.ilum_malik home: unknown place or spot "spot\.karum\.nowhere"/);
    expectError(brokenFixture(T, (t) => { t[0].ties[0].person = "person.nobody"; }), /person\.ilum_malik ties: unknown person "person\.nobody"/);
    expectError(brokenFixture(T, (t) => { t[0].beats[0].hook.target = "person.nobody"; }), /person\.ilum_malik beats\[0\]\.hook: unknown person "person\.nobody"/);
    expectError(brokenFixture(T, (t) => { t[0].beats[1].from = { yearname: "yearname.si10", month: 12, day: 15 }; }), /person\.ilum_malik beats: beat 2 begins before beat 1 ends/);
    expectError(brokenFixture(T, (t) => { t[0].beats[1].from = { yearname: "yearname.si11", month: 2, day: 1 }; }), /person\.ilum_malik beats: a gap before beat 2/);
    expectError(brokenFixture(T, (t) => { t[0].beats[0].from = { yearname: "yearname.si10", month: 7, day: 1 }; }), /person\.ilum_malik beats: the first beat begins before 1\/VIII\/Si 10/);
    expectError(brokenFixture(T, (t) => { t[0].beats[1].until = { yearname: "yearname.si11", month: 6, day: 22 }; }), /person\.ilum_malik beats: the beats end before the game ends and he is not gone/);
    expectError(brokenFixture(T, (t) => { t[1].name = "Ilum-malik"; }), /person\.huzalatum name: "Ilum-malik" is also the name of person\.ilum_malik/);
    expectError(brokenFixture(T, (t) => { t[1].schedule.morning = "spot.karum.net_yard"; t[0].schedule.morning = "spot.karum.net_yard"; }), /spot\.karum\.net_yard at morning: person\.ilum_malik and person\.huzalatum/);
    expectError(brokenFixture(T, (t) => { t[0].schedule.evening = "place.quay_market"; }), /person\.ilum_malik schedule\.evening: place\.quay_market is closed at evening/);
    expectError(brokenFixture("spots.json", (s) => { s[0].x = 0; }), /^ERROR spots\.json spot\.karum\.net_yard x: \(0, 5\) is not a street tile/);
    expectError(brokenFixture("spots.json", (s) => { s[0].x = 5; s[0].y = 3; }), /spot\.karum\.net_yard x: \(5, 3\) is not a street tile/);
    expectError(brokenFixture("spots.json", (s) => { s[1].x = 8; s[1].y = 5; }), /spot\.karum\.steps x: \(8, 5\) is also spot\.karum\.net_yard/);
  });

  it("townspeople (check 11): the classes of #54 cannot recur (floors, door fronts, shared spots on any day, twins, prices, redeem, needs)", () => {
    const T = "townspeople.json";
    // a spot on a place's floor, or on the street tile its door opens onto
    // (a yard's floor is walkable ground, as the mason's yard's `_` is)
    const floorDir = brokenFixture("spots.json", (s) => { s[0].x = 3; s[0].y = 3; });
    const legendPath = join(floorDir, "legend.json");
    writeFileSync(legendPath, JSON.stringify({ ...JSON.parse(readFileSync(legendPath, "utf8")), "-": { tile: "roof", walk: "yes", mark: "invented" } }));
    expectError(floorDir, /^ERROR spots\.json spot\.karum\.net_yard x: \(3, 3\) is on the floor of place\.toll_station/);
    expectError(brokenFixture("spots.json", (s) => { s[0].x = 6; s[0].y = 3; }), /^ERROR spots\.json spot\.karum\.net_yard x: \(6, 3\) is in front of the door of place\.toll_station/);
    // two people on one spot under a day rule (a festival, a day of the month), not only the plain hours
    expectError(brokenFixture(T, (t) => { t[1].schedule_overrides = [{ days: [2], watch: "dawn", place: "spot.karum.net_yard" }]; }), /spot\.karum\.net_yard at dawn on \d+\/[IVX]+\/Si 1\d: person\.huzalatum and person\.ilum_malik stand on one spot/);
    // twins: two drawn people of one district with the same looks
    expectError(brokenFixture(T, (t) => { t[1].looks = { ...t[0].looks }; }), /person\.huzalatum looks: the same looks as person\.ilum_malik/);
    // the slave's lock named in the Looks line is drawn
    expectError(brokenFixture(T, (t) => { t[0].public.appearance = "A lean man, his head shorn but for the slave's lock; a net."; }), /person\.ilum_malik looks: the Looks line names the slave's lock but head is "bare_hair"/);
    // a trade at no price, a redeem with nobody to pay
    const hook = (t: any, h: Record<string, unknown>) => { t[0].beats[0].hook = { id: "hook.ilum_malik_1", text: "x", label: "Do it", goal: "Do it now.", ...h }; };
    // (a written price of 0 is refused by the schema's minimum; an unwritten price is the market's)
    expectError(brokenFixture(T, (t) => hook(t, { kind: "trade", good: "good.barley", qty: 1, direction: "buys", grains: 0 })), /person\.ilum_malik beats\[0\]\.hook/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "redeem", grains: 180 })), /hook: a redeem names nobody to pay/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "witness", needs: { by: ["person.nobody"] } })), /hook: needs\.by names unknown person "person\.nobody"/);
  });

  it("townspeople (check 11): the requests of §24.5.1 (labels, ids, obtainable, reachable, means, reasons) and the player's names", () => {
    const T = "townspeople.json";
    const hook = (t: any, h: Record<string, unknown>) => { t[0].beats[0].hook = { id: "hook.ilum_malik_1", text: "x", label: "Do it", goal: "Do it now.", ...h }; };
    expectError(brokenFixture(T, (t) => { delete t[0].beats[0].hook.label; }), /person\.ilum_malik beats\[0\]\.hook: no label/);
    expectError(brokenFixture(T, (t) => { t[0].beats[0].hook.label = "x".repeat(61); }), /hook: the label is longer than 60 characters/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "bring", good: "good.tin", qty: 1 })), /hook: good\.tin is not obtainable in the hook's window/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "bring", good: "good.nothing", qty: 1 })), /hook: unknown good "good\.nothing"/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "give", good: "item.bread", qty: 1, reward_grains: 600 })), /hook: reward_grains 600 exceeds his savings \(540\)/);
    expectError(brokenFixture(T, (t) => { t[0].class = "wardum"; hook(t, { kind: "work", watches: 1, reward_grains: 3 }); }), /hook: a wardum pays in favours or goods, not silver/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "cite", knows: ["codex.coda"] })), /hook: codex\.coda is a spoiler and cannot be known/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "cite", knows: ["rumour.nothing"] })), /hook: unknown rumour "rumour\.nothing"/);
    expectError(brokenFixture(T, (t) => { t[1].beats[0].changes[0].date = { yearname: "yearname.si10", month: 8, day: 1 }; hook(t, { kind: "deliver", target: "person.huzalatum", good: "item.bread", qty: 1 }); }), /hook: the target person\.huzalatum is not in the city in the hook's window/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "escort", place: "place.nowhere" })), /hook: unknown place or spot "place\.nowhere"/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "hire", service: "service.nothing", units: 1, for: "you", by: "him" })), /hook: unknown service "service\.nothing"/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "rite", remedy: "remedy.nothing" })), /hook: unknown remedy "remedy\.nothing"/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "shelter", good: "item.bread", qty: 1, law: "law.nothing", risk: 100 })), /hook: unknown law "law\.nothing"/);
    expectError(brokenFixture(T, (t) => hook(t, { kind: "give" })), /hook: give needs grains or a good/);
    expectError(brokenFixture(T, (t) => { t[0].beats[0].hook = { id: "hook.ilum_malik_1", kind: "talk", text: "x" }; }), /hook: a talk hook has no reason/);
    // a person with no request the player can do is a warning (§3.18 check 11)
    const warned = checkContent(brokenFixture(T, (t) => { t[0].beats[0].hook = { id: "hook.ilum_malik_1", kind: "talk", text: "x", reason: "colour" }; })).warnings.map(formatProblem);
    expect(warned.some((w) => /person\.ilum_malik beats: no request the player can do/.test(w))).toBe(true);
    expectError(brokenFixture("scenario.json", (s) => { s.player.names_allowed.push("Ilum-mālik"); }), /player\.names_allowed: "Ilum-mālik" is the name of person\.ilum_malik/);
    expectError(brokenFixture(T, (t) => { t[1].father = "Uselli"; }), /player\.names_allowed: "Uselli" is the name of person\.huzalatum's father/);
    expectError(brokenFixture(T, (t) => { t[1].name = "Uṣelli son of Ilum-malik"; }), /player\.names_allowed: "Uselli" is the name of person\.huzalatum/);
    expectError(brokenFixture("scenario.json", (s) => { s.player.names_allowed.push("Ilum-malik"); }), /^ERROR scenario\.json - player\.names_allowed: "Ilum-malik" is the name of person\.ilum_malik/);
  });

  it("schema: a malformed file is an error", () => {
    expectError(brokenFixture("goods.json", () => "{not json"), /^ERROR goods\.json - -: cannot read or parse/);
    expectError(brokenFixture("goods.json", (g) => { g[0].colour = "gold"; }), /^ERROR goods\.json good\.barley colour: unknown property/);
  });

  it("unicode: a bad sign name is an error", () => {
    expectError(brokenFixture("signs.json", (s) => { s[0].unicode_names = ["CUNEIFORM SIGN KISHIB"]; }), /^ERROR signs\.json sign\.n1 unicode_names: .*does not resolve/);
    expectError(brokenFixture("signs.json", (s) => { s[0].unicode_names = ["LATIN SMALL LETTER A"]; }), /outside U\+12000/);
  });

  it("maps: a ragged map is an error", () => {
    expectError(brokenFixture("districts.json", (d) => { d[0].map[3] = d[0].map[3] + "."; }), /^ERROR districts\.json district\.karum map: row 3 has width 17/);
  });

  it("maps: unknown characters, unused letters, wrong exit tiles, unreachable places and asymmetric exits are errors", () => {
    expectError(brokenFixture("districts.json", (d) => { d[0].map[1] = "#.....?........#"; }), /character "\?" at \(6, 1\) is not in the legend/);
    expectError(brokenFixture("districts.json", (d) => { d[0].places.Z = "place.quay_market"; }), /place letter Z is not on the map/);
    expectError(brokenFixture("districts.json", (d) => { d[0].exits[0].at = [1, 6]; }), /exit 1 at \(1, 6\) does not hold its digit/);
    expectError(brokenFixture("districts.json", (d) => { d[0].map[5] = "################"; d[0].map[7] = "################"; }), /unreachable/);
    expectError(brokenFixture("districts.json", (d) => { d[1].exits[0].moments = 4; }), /not symmetric/);
  });

  it("references: a dangling reference is an error", () => {
    expectError(brokenFixture("places.json", (p) => { p[0].who = ["person.nobody"]; }), /^ERROR places\.json place\.toll_station who: unknown person "person\.nobody"/);
    expectError(brokenFixture("people.json", (p) => { p[0].schedule.dawn = "place.nowhere"; }), /unknown place "place\.nowhere"/);
    expectError(brokenFixture("scenario.json", (s) => { s.known_signs.push("sign.kishib"); }), /unknown sign "sign\.kishib"/);
    expectError(brokenFixture("months.json", (m) => { m[0].festivals = [{ rite: "rite.none", day: 1 }]; }), /unknown rite "rite\.none"/);
  });

  it("references: duplicate ids are errors", () => {
    expectError(brokenFixture("goods.json", (g) => { g.push({ ...g[1] }); }), /duplicate id "good\.tin"/);
  });

  it("marks: attested or inferred without a source is an error", () => {
    expectError(brokenFixture("codex.json", (c) => { delete c[1].source; }), /^ERROR codex\.json codex\.tablet_of_the_king source: required for mark attested/);
  });

  it("goods: the barley anchor is a warning", () => {
    const r = checkContent(brokenFixture("goods.json", (g) => { g[0].base_price_grains = 200; }));
    expect(r.errors).toEqual([]);
    expect(r.warnings.map(formatProblem).some((w) => /barley anchor/.test(w))).toBe(true);
  });

  it("templates: undeclared slots and deferred words with sign ids are errors", () => {
    expectError(brokenFixture("tablet_templates.json", (t) => { t[0].lines[0].translation = "{nobody} son of {father}"; }), /slot \{nobody\} is not declared/);
    expectError(brokenFixture("tablet_templates.json", (t) => { t[0].lines[4].signs[0] = "sign.dam"; }), /deferred word KIŠIB has no unlisted token/);
  });

  it("jobs: weights must sum to 1000; scripted jobs need texts and clues; errands need a goal", () => {
    expectError(brokenFixture("jobs.json", (j) => { j[1].truth_weights.sound = 500; }), /^ERROR jobs\.json job\.stolen_sheep truth_weights: weights sum to 1100, not 1000/);
    expectError(brokenFixture("jobs.json", (j) => { delete j[1].variants.void; }), /no variant text for void/);
    expectError(brokenFixture("jobs.json", (j) => { j[1].clues = []; }), /no clue for sound/);
    expectError(brokenFixture("jobs.json", (j) => { delete j[0].goal; }), /errand has no goal/);
  });

  it("jobs: clues must tell every pair of variants apart; the giver must be meetable where the job is offered; tablet dates need a template", () => {
    expectError(brokenFixture("jobs.json", (j) => { j[1].clues = [{ method: "ask_witness", target: "person.amat_ninsun", texts: { sound: "A", void: "A", false: "B" } }]; }),
      /^ERROR jobs\.json job\.stolen_sheep clues: no clue tells sound from void/);
    expectError(brokenFixture("jobs.json", (j) => { j[1].clues = [{ method: "ask_witness", target: "person.amat_ninsun", texts: { all: "A" } }]; }), /no clue tells sound from void/);
    expectError(brokenFixture("jobs.json", (j) => { j[1].available.district = "district.precinct"; }),
      /^ERROR jobs\.json job\.stolen_sheep available\.district: the giver person\.beltani is never where he can be met in district\.precinct/);
    expectError(brokenFixture("jobs.json", (j) => { j[1].template = null; j[1].tablet_date = { all: { yearname: "yearname.si10", month: 8, day: 1 } }; }), /tablet_date: no template/);
  });

  it("coverage: fortune texts, lesson triggers, the coda, months, year names and remedy domains", () => {
    expectError(brokenFixture("events.json", (e) => e.filter((x: { id: string }) => x.id !== "event.f3_2")), /fortune row F3 has 1 text/);
    expectError(brokenFixture("lessons.json", (l) => { l[0].trigger = "first_flying"; }), /not a §16 trigger/);
    expectError(brokenFixture("codex.json", (c) => c.filter((x: { id: string }) => x.id !== "codex.coda")), /codex\.coda is missing/);
    expectError(brokenFixture("months.json", (m) => m.slice(0, 19)), /month\.si12_03 is missing/);
    expectError(brokenFixture("year_names.json", (y) => y.filter((x: { king: string }) => x.king !== "iluni")), /Iluni year/);
    expectError(brokenFixture("remedies.json", (r) => { r[0].domain = "personal_god"; }), /domain personal_god does not match §14\.4 \(family_dead\)/);
    expectError(brokenFixture("codex.json", (c) => { c[0].body = "Under oath_nanna the oath bites."; }), /domain id oath_nanna/);
  });

  it("coverage: the scenario's tablets render", () => {
    expectError(brokenFixture("scenario.json", (s) => { delete s.tablets[0].slots.cargo; }), /slot cargo has no value/);
  });
});
