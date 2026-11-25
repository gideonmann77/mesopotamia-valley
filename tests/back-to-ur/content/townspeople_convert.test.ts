// The townspeople converter (tools/content/townspeople-convert.ts; engine §3.20, §3.21; world
// townspeople.md "Machine-readable forms"): the three district files' entry shapes, hours,
// beats, changes, hooks and looks are read mechanically, and anything it cannot read stops it.
import { describe, expect, it } from "vitest";
import {
  classifyHook, dateOf, knowsItems, looksTokens, parseAtEnd, parseBeats, parseChanges, parseEntries, parseHours, says3,
} from "../../../tools/content/townspeople-lib.ts";

const TABLE_ENTRY = `## \`district.karum\` — The Quay

### \`person.ilum_malik\` — Ilum-mālik, fisherman of Nanna

| Field | Value |
|---|---|
| Name and meaning | Ilum-mālik, "the god is counsellor" (N:attested_people_of_ur gloss) |
| Sex, age, class | Man, about 28; muškēnum |
| Role | ŠU.HA₆, fisherman of Nanna: owes the temple a share of every catch |
| Faction | temple |
| Kin and ties | Father \`person.ubar_ninazu\`; sister \`person.huzalatum\`; his widowed daughter lives in the old quarter (not drawn); a son Iballuṭ (not drawn) |
| Home | \`place.fishermans_hut\` |
| Hours | dawn: \`place.fish_landing\`; morning: \`place.fish_landing\`; midday: \`spot.karum.net_yard\`; afternoon: away (the marsh); evening: \`spot.fields.east_grove\` (his orchard); night: home. Days 15: the afternoon at \`place.ganunmah\` (delivering the god's fish). |
| Looks | Lean and long-armed, a loincloth of \`reed-dry\` and a \`wool-brown\` shawl; a cylinder seal on a cord at his neck; a bundle of fish-spears. |
| Voice | Slow and exact |
| Wants | His seal taken off his father's debt |
| Knows | 1) Fish is 30 grains. 2) Soldiers camp at the bend. |
| Secret | **invented**: it is he who poles the second boat. |
| Evidence | **attested** — N:attested_people_of_ur: Ilum-mālik son of Ubar-Ninazu (UET 5 411). **invented**: the rest. |

**Storyline**

1. **1/VIII/Si 10 – 22/IX/Si 10.** Back at the fish steps. *Says:* "Health to you." / "My father owes the Big House." / "I fish for Nanna." *Hook:* bring \`person.ana_sin_emid\` to the orchard to witness the boundary.
2. **1/X/Si 10 – the end.** The winter catch is good. *Says:* "Fat fish." / "The steward pays silver." / "I am saving." *Change:* he leaves for Larsa (22/X/Si 11).

**At the end.** He takes his father into the marsh channels and keeps fishing. **invented**.
`;

const BULLET_ENTRY = `## The ward

### \`person.nabi_shamash\` — Nabi-Šamaš, collector of the lanes' barley

- **Name:** Nabi-Šamaš, "called by Šamaš" (*conv.*). **Sex, age, class:** man, about 55;
  awīlum. **Role:** collects the barley. **Faction:** ward.
- **Kin and ties:** works under \`person.eriba_sin\`.
- **Home:** \`spot.old_quarter.house_of_nabi_shamash\`. **Hours:** dawn: home; morning:
  \`spot.old_quarter.five_ways_d\`; midday: \`place.cook_shop\`; afternoon:
  \`place.lane_of_booths\` (days 1, 15) or \`spot.old_quarter.five_ways_d\`; evening:
  \`place.hendursag_chapel\`; night: home.
- **Looks:** lean, grey-bearded, a measuring bowl under one arm; \`wool-brown\` cloak with an \`ochre\` fringe; a staff.
- **Voice:** careful.
- **Wants:** the barley in full.
- **Knows:** (1) what each house pours; (2) the corvée list.
- **Secret:** **invented** — he keeps back one sūtu.
- **Evidence:** **attested** — N:attested_people_of_ur (UET 5 485).

**Storyline**

1. **1/VIII/Si 10 – 22/II/Si 12.** The ward is counting. *Says:* "Your father poured full." / "The wall comes down." / "My knees are bad." *Change:* his wife dies (15/V/Si 11, \`event.funeral\`).

**At the end:** he stays, buries the ward's tallies.
`;

const PRECINCT_ENTRY = `## The last guard of Ningal

### \`person.apil_ilisu\` — Apil-ilišu son of Ku-Ningal, doorkeeper of Ningal

- **Id** \`person.apil_ilisu\` · **Name** Apil-ilišu, "heir of his god" (conv.) · **Sex** man · **Age** about 64 · **Class** awīlum · **Role** a doorkeeper · **Faction** temple
- **Kin and ties:** brothers \`person.enamtisud\` (eldest living), \`person.sin_uselli_kn\`.
- **Home** \`place.purification_priests_house\` (No. 7 Quiet Street). **Hours:** dawn: \`place.ningal_temple\`; morning: \`place.ningal_temple\`; midday: \`place.purification_priests_house\`; afternoon: \`place.ningal_temple\`; evening: \`place.purification_priests_house\`; night: home.
- **Looks:** a long, stooped man with a shaven head and a plain \`wool-cream\` tunic; a wooden door-pin on a cord.
- **Voice:** quiet.
- **Wants:** peace.
- **Knows:** (1) a duty day earns two loaves; (2) the oath of 1761.
- **Secret:** **invented**: he took the barley.
- **Evidence:** **attested** — among the sons of Ku-Ningal (UET 5 191).
- **Storyline:**
  1. **1/VIII/Si 10 – 22/XII/Si 10.** *Situation:* back at the Ningal door. *Says:* "Come in from the sun." / "The court is dirty." / "Me? I keep a door." *Hook:* he asks the player to tell \`person.daqqiya\` that the middle turn needs a second man.
  2. **1/I/Si 11 – the end.** *Situation:* the great lamentation. *Says:* "Walk with me." / "Everyone weeps." / "I took the barley." *Change:* if the player carries the confession, Enamtisud sends for Uṣelli; if not, Apil-ilišu says it himself on 15/IV. *Hook:* carry the confession to \`person.enamtisud\`, or keep it.
- **At the end:** he stays. When the city empties he keeps the Ningal door.
`;

describe("townspeople entries in the three shapes", () => {
  it("reads a table entry", () => {
    const [e] = parseEntries(TABLE_ENTRY, "quay");
    expect(e.id).toBe("person.ilum_malik");
    expect(e.name).toBe("Ilum-mālik");
    expect(e.title).toBe("fisherman of Nanna");
    expect(e.meaning).toBe("the god is counsellor");
    expect(e.sex).toBe("m");
    expect(e.age).toBe(28);
    expect(e.cls).toBe("mushkenum");
    expect(e.faction).toBe("temple");
    expect(e.fields.get("Hours")).toMatch(/^dawn:/);
    expect(e.beats).toHaveLength(2);
    expect(e.atEnd).toMatch(/keeps fishing/);
  });
  it("reads a bullet entry (old quarter)", () => {
    const [e] = parseEntries(BULLET_ENTRY, "old");
    expect(e.id).toBe("person.nabi_shamash");
    expect(e.meaning).toBe("called by Šamaš");
    expect(e.age).toBe(55);
    expect(e.cls).toBe("awilum");
    expect(e.faction).toBe("ward");
    expect(e.fields.get("Home")).toContain("spot.old_quarter.house_of_nabi_shamash");
    expect(e.fields.get("Hours")).toMatch(/^dawn: home; morning:/);
    expect(e.beats).toHaveLength(1);
    expect(e.atEnd).toMatch(/^he stays/);
  });
  it("reads a precinct entry with Situation markers and a father", () => {
    const [e] = parseEntries(PRECINCT_ENTRY, "precinct");
    expect(e.id).toBe("person.apil_ilisu");
    expect(e.name).toBe("Apil-ilišu son of Ku-Ningal");
    expect(e.father).toBe("Ku-Ningal");
    expect(e.title).toBe("doorkeeper of Ningal");
    expect(e.age).toBe(64);
    const beats = parseBeats(e);
    expect(beats[0].situation).toBe("Back at the Ningal door.");
    expect(beats[0].says.self).toBe("Me? I keep a door.");
    expect(beats[1].until).toBeNull();
  });
  it("stops on an entry it cannot read", () => {
    expect(() => parseEntries(TABLE_ENTRY.replace("| Sex, age, class | Man, about 28; muškēnum |\n", ""), "quay")).toThrow(/Sex/);
  });
});

describe("hours", () => {
  it("reads the six watches, spots, away and day exceptions", () => {
    const h = parseHours("x", "dawn: `place.fish_landing`; morning: `place.fish_landing`; midday: `spot.karum.net_yard`; afternoon: away (the marsh); evening: `spot.fields.east_grove` (his orchard); night: home. Days 15: the afternoon at `place.ganunmah` (delivering the god's fish).");
    expect(h.schedule).toEqual({ dawn: "place.fish_landing", morning: "place.fish_landing", midday: "spot.karum.net_yard", afternoon: "away", evening: "spot.fields.east_grove", night: "home" });
    expect(h.overrides).toEqual([{ days: [3], watch: "afternoon", place: "place.ganunmah" }]);
  });
  it("reads 'X (days 1, 15) or Y' as an override and a default", () => {
    const h = parseHours("x", "dawn: home; morning: home; midday: home; afternoon: `place.lane_of_booths` (days 1, 15) or `spot.old_quarter.five_ways_d`; evening: home; night: home.");
    expect(h.schedule.afternoon).toBe("spot.old_quarter.five_ways_d");
    expect(h.overrides).toEqual([{ days: [1, 3], watch: "afternoon", place: "place.lane_of_booths" }]);
  });
  it("reads dated spans, months and festival days", () => {
    const h = parseHours("x", "dawn: home; morning: home; midday: home; afternoon: home; evening: home; night: home. From 8/VIII/Si 11: morning at `place.gate_well`, evening at home. 1/I/Si 11 – 22/III/Si 11: away. Months I–III: morning to afternoon at `place.threshing_floor`. Festival days: morning at `place.nanna_great_court`.");
    const from = { yearname: "yearname.si11", month: 8, day: 8 };
    expect(h.overrides).toContainEqual({ from, watch: "morning", place: "place.gate_well" });
    expect(h.overrides).toContainEqual({ from, watch: "evening", place: "home" });
    expect(h.overrides).toContainEqual({ from: { yearname: "yearname.si11", month: 1, day: 1 }, until: { yearname: "yearname.si11", month: 3, day: 22 }, watch: "night", place: "away" });
    expect(h.overrides).toContainEqual({ months: [1, 2, 3], watch: "midday", place: "place.threshing_floor" });
    expect(h.overrides).toContainEqual({ festival: true, watch: "morning", place: "place.nanna_great_court" });
  });
  it("stops on a sentence it cannot read", () => {
    expect(() => parseHours("x", "dawn: home; morning: home; midday: home; afternoon: home; evening: home; night: home. From 1/III/Si 11: the fields with his father.")).toThrow(/cannot read/);
  });
});

describe("beats, changes, hooks and looks", () => {
  it("dates and lines", () => {
    expect(dateOf("15/V/Si 11")).toEqual({ yearname: "yearname.si11", month: 5, day: 15 });
    expect(says3('"A, she said." / "B / not a split" / "C?"')).toEqual({ greet: "A, she said.", news: "B / not a split", self: "C?" });
    expect(() => says3('"A" / "B"')).toThrow(/three/);
  });
  it("classifies changes and their dates and persons", () => {
    const beat = { from: dateOf("1/X/Si 10"), until: null };
    expect(parseChanges("he leaves for Larsa (22/X/Si 11).", beat, "person.x", null)[0]).toMatchObject({ kind: "flight", date: dateOf("22/X/Si 11"), to: "Larsa", person: "person.x" });
    expect(parseChanges("his wife dies (15/V/Si 11, `event.funeral`).", beat, "person.x", null)[0]).toMatchObject({ kind: "event" });
    expect(parseChanges("death (`event.funeral`); Muhaditum is widowed.", beat, "person.x", null)[0]).toMatchObject({ kind: "death", date: beat.from });
    expect(parseChanges("`person.warad_marduk` leaves; he loses his soldiers.", beat, "person.x", null)[0]).toMatchObject({ kind: "flight", person: "person.warad_marduk" });
    const two = parseChanges("if the player carries the confession, Enamtisud sends for Uṣelli; if not, Apil-ilišu says it himself on 15/IV.", beat, "person.x", "hook.x_2");
    expect(two.map((c) => c.if)).toEqual([{ hook: "hook.x_2", outcome: "taken" }, { hook: "hook.x_2", outcome: "not_taken" }]);
  });
  it("classifies hooks onto existing systems", () => {
    expect(classifyHook("lend `person.annum_pi_shamash` 2 shekels toward the bride-price (repaid at 20%).", "person.x")).toMatchObject({ kind: "loan", grains: 360 });
    expect(classifyHook("`job.fish_debt` (he will stand as witness).", "person.x")).toMatchObject({ kind: "job", job: "job.fish_debt" });
    expect(classifyHook("carry a gift of bread to `person.sin_uselli_kn`.", "person.x")).toMatchObject({ kind: "errand", target: "person.sin_uselli_kn" });
    expect(classifyHook("find `person.erra_bani`, who boiled the bitumen, and bring him to the merchants.", "person.x")).toMatchObject({ kind: "find", target: "person.erra_bani" });
    expect(classifyHook("stand witness to the marriage tablet at `place.toll_station`.", "person.x")).toMatchObject({ kind: "witness", read: false });
    expect(classifyHook("compare his sūtu against the standard; report him or keep silent for a share.", "person.x")).toMatchObject({ kind: "report" });
    expect(classifyHook("pay the barley (about 3 shekels) to free the boy, or prove the seams were open.", "person.abum_waqar")).toMatchObject({ kind: "redeem", grains: 540, target: "person.abum_waqar" });
  });
  it("reads looks into the client's tokens", () => {
    const l = looksTokens("Lean and long-armed, a loincloth of `reed-dry` and a `wool-brown` shawl; a cylinder seal on a cord; a bundle of fish-spears.", "m", 28);
    expect(l).toMatchObject({ build: "lean", age: "adult", sex: "m", garment: "loincloth", colour: "reed-dry", trim: "wool-brown", carried: "spear" });
  });
  it("reads the end", () => {
    expect(parseAtEnd("He stays. When the city empties he keeps the door.").fate).toBe("stays");
    expect(parseAtEnd("He leaves early, in month I of Si 12, upriver with both boats.")).toMatchObject({ fate: "leaves", date: { yearname: "yearname.si12", month: 1, day: 1 } });
  });
});

describe("hook forms (world townspeople.md, Machine-readable forms; engine §24.5.1)", () => {
  it("a beat's *Form:* is read with its hook", async () => {
    const { parseBeats: pb } = await import("../../../tools/content/townspeople-lib.ts");
    const e = parseEntries(TABLE_ENTRY.replace("to witness the boundary.", "to witness the boundary. *Form:* escort to `place.sesame_field`."), "quay")[0];
    expect(pb(e)[0]).toMatchObject({ hook: "bring `person.ana_sin_emid` to the orchard to witness the boundary.", form: "escort to `place.sesame_field`." });
  });
  it("reads every new kind with its fields", async () => {
    const { parseForm } = await import("../../../tools/content/townspeople-lib.ts");
    const f = (s: string) => parseForm(s, "person.x");
    expect(f("give 30 grains to `person.ili_ippalsam`; as payment.")).toMatchObject({ kind: "give", grains: 30, target: "person.ili_ippalsam", as: "payment" });
    expect(f("give 1 `good.sesame_oil`; as gift; favour door.")).toMatchObject({ kind: "give", good: "good.sesame_oil", qty: 1, as: "gift", favour: "door" });
    expect(f("give a shekel; as alms")).toMatchObject({ kind: "give", grains: 180, as: "alms" });
    expect(f("bring 2 `item.bread`; favour warning.")).toMatchObject({ kind: "bring", good: "item.bread", qty: 2, favour: "warning" });
    expect(f("bring 5 `good.wool` to `place.widows_house`.")).toMatchObject({ kind: "bring", good: "good.wool", qty: 5, place: "place.widows_house" });
    expect(f("deliver 3 `good.dried_fish` to `place.house_of_abisum`; reward 12 grains.")).toMatchObject({ kind: "deliver", good: "good.dried_fish", qty: 3, place: "place.house_of_abisum", reward_grains: 12 });
    expect(f("deliver word to `person.annum_pi_shamash`.")).toMatchObject({ kind: "deliver", target: "person.annum_pi_shamash" });
    expect(f("deliver 4 shekels to `person.nepeset_sin`.")).toMatchObject({ kind: "deliver", grains: 720, target: "person.nepeset_sin" });
    expect(f("read aloud, tier 5; favour witness.")).toMatchObject({ kind: "read", mode: "aloud", tier: 5, favour: "witness" });
    expect(f("read aloud.")).toMatchObject({ kind: "read", mode: "aloud", tier: 2 });
    expect(f("read write `service.scribe_letter`.")).toMatchObject({ kind: "read", mode: "write", service: "service.scribe_letter", tier: 5 });
    expect(f("hire `service.porter_day` for you from him.")).toMatchObject({ kind: "hire", service: "service.porter_day", units: 1, for: "you", by: "him" });
    expect(f("hire `service.labour_day` × 2 for him.")).toMatchObject({ kind: "hire", service: "service.labour_day", units: 2, for: "him", by: "other" });
    expect(f("hire from him for 30 grains; label \"Hire him to cook a feast\".")).toMatchObject({ kind: "hire", grains: 30, by: "him", for: "you", label: "Hire him to cook a feast" });
    expect(f("persuade `person.sin_abushu`; knows `codex.prebends`.")).toMatchObject({ kind: "persuade", target: "person.sin_abushu", knows: ["codex.prebends"] });
    expect(f("persuade him.")).toMatchObject({ kind: "persuade" });
    expect(f("cite `rumour.sin_mustal_chains` or `rumour.sin_mustal_eshnunna`; favour warning.")).toMatchObject({ kind: "cite", knows: ["rumour.sin_mustal_chains", "rumour.sin_mustal_eshnunna"] });
    expect(f("shelter 3 `good.dried_fish`; risk 1500; law `law.lh_9_11`.")).toMatchObject({ kind: "shelter", good: "good.dried_fish", qty: 3, risk: 1500, law: "law.lh_9_11" });
    expect(f("shelter `person.belanum`; risk 800; law `law.lh_16`.")).toMatchObject({ kind: "shelter", target: "person.belanum", risk: 800 });
    expect(f("vouch before `person.ipiq_marduk`; favour price.")).toMatchObject({ kind: "vouch", target: "person.ipiq_marduk", favour: "price" });
    expect(f("vouch at the judges.")).toMatchObject({ kind: "vouch", venue: "judges" });
    expect(f("escort to `place.sesame_field`; pay 10 grains.")).toMatchObject({ kind: "escort", place: "place.sesame_field", grains: 10 });
    expect(f("work 2 watches; pay 3 grains.")).toMatchObject({ kind: "work", watches: 2, grains: 3 });
    expect(f("work 2 watches; reward 2 `item.bread`.")).toMatchObject({ kind: "work", watches: 2, reward_goods: { good: "item.bread", qty: 2 } });
    expect(f("trade sells 1 `good.dates` at market.")).toMatchObject({ kind: "trade", direction: "sells", good: "good.dates", qty: 1 });
    expect(f("trade sells 1 `item.cylinder_seal_cutting` for 360 grains.")).toMatchObject({ kind: "trade", grains: 360 });
    expect(f("errand to `person.ningal_ummi`.")).toMatchObject({ kind: "errand", target: "person.ningal_ummi" });
    expect(f("report to the temple.")).toMatchObject({ kind: "report", faction: "temple" });
    expect(f("rite `remedy.chapel_offering`; favour warning.")).toMatchObject({ kind: "rite", remedy: "remedy.chapel_offering" });
    expect(f("loan 540 grains to `person.daqqiya`.")).toMatchObject({ kind: "loan", grains: 540, target: "person.daqqiya" });
    expect(f("give 1 `good.sesame_oil`; favour goods 2 `item.jar`.")).toMatchObject({ favour: "goods", favour_goods: { good: "item.jar", qty: 2 } });
    expect(f("talk: the share is paid by his earlier request.")).toMatchObject({ kind: "talk", reason: "the share is paid by his earlier request" });
    expect(f("cite `codex.road_north`; invented.")).toMatchObject({ kind: "cite", invented: true });
  });
  it("stops on a form it cannot read", async () => {
    const { parseForm } = await import("../../../tools/content/townspeople-lib.ts");
    expect(() => parseForm("juggle three `item.jar`.", "person.x")).toThrow(/cannot read the form/);
    expect(() => parseForm("give 2 grains; favour cake.", "person.x")).toThrow(/favour/);
  });
  it("writes a label and a goal in the world's voice", async () => {
    const { hookWords } = await import("../../../tools/content/townspeople-lib.ts");
    const names = { person: (id: string) => ({ "person.x": { name: "Damu-ēribam", sex: "m" as const }, "person.kuni": { name: "Kunî", sex: "m" as const } } as Record<string, { name: string; sex: "m" | "f" }>)[id], place: (id: string) => ({ "place.cook_shop": "the cook-shop" } as Record<string, string>)[id] ?? id, good: (id: string, qty: number) => qty === 1 ? "a loaf of bread" : `${qty} loaves of bread`, sold: () => ["the cook-shop"], other: (id: string) => id };
    const w = hookWords({ kind: "bring", good: "item.bread", qty: 2 } as never, "person.x", names);
    expect(w.label).toBe("Bring him 2 loaves of bread");
    expect(w.goal).toMatch(/the cook-shop/);
    expect(w.label.length).toBeLessThanOrEqual(60);
    const d = hookWords({ kind: "deliver", target: "person.kuni" } as never, "person.x", names);
    expect(d.label).toBe("Carry his word to Kunî");
    const o = hookWords({ kind: "give", grains: 30, label: "Pay for a shave" } as never, "person.x", names);
    expect(o.label).toBe("Pay for a shave");
  });
});

describe("trust and pacing (engine §24.5.6; world townspeople.md, Machine-readable forms)", () => {
  it("reads needs and asks first clauses", async () => {
    const { parseForm } = await import("../../../tools/content/townspeople-lib.ts");
    const f = (s: string) => parseForm(s, "person.x");
    expect(f("witness; needs met 2 days.")).toMatchObject({ kind: "witness", needs: { days: 2 } });
    expect(f("vouch at the elders; needs band trusted.")).toMatchObject({ needs: { band: "trusted" } });
    expect(f("loan 180 grains; needs introduced by `person.beja`; needs met 1 days.")).toMatchObject({ needs: { by: ["person.beja"], days: 1 } });
    expect(f("witness; needs none.")).toMatchObject({ needs: null });
    expect(f("give a shekel; as alms; asks first.")).toMatchObject({ raise: "first" });
  });
  it("gives each kind its default trust and raising", async () => {
    const { trustDefaults } = await import("../../../tools/content/townspeople-lib.ts");
    const d = (h: Record<string, unknown>) => trustDefaults(h as never);
    for (const kind of ["witness", "quarrel", "vouch", "loan", "redeem", "persuade"]) expect(d({ kind })).toEqual({ needs: { days: 1 }, raise: "asked" });
    expect(d({ kind: "shelter" })).toEqual({ needs: { days: 2 }, raise: "asked" });
    expect(d({ kind: "deliver", grains: 180 })).toEqual({ needs: { days: 1 }, raise: "asked" });
    expect(d({ kind: "deliver", good: "good.wool" })).toEqual({ needs: null, raise: "asked" });
    expect(d({ kind: "give", as: "bribe" })).toEqual({ needs: { days: 1 }, raise: "asked" });
    expect(d({ kind: "give", as: "alms" })).toEqual({ needs: null, raise: "first" });
    expect(d({ kind: "trade" })).toEqual({ needs: null, raise: "first" });
    expect(d({ kind: "hire", by: "him" })).toEqual({ needs: null, raise: "first" });
    expect(d({ kind: "hire", by: "other" })).toEqual({ needs: null, raise: "asked" });
    expect(d({ kind: "errand" })).toEqual({ needs: null, raise: "asked" });
    expect(d({ kind: "job" })).toEqual({ needs: null, raise: "asked" });
    // a form's own clauses win over the defaults
    expect(d({ kind: "witness", needs: null })).toEqual({ needs: null, raise: "asked" });
    expect(d({ kind: "errand", raise: "first" })).toEqual({ needs: null, raise: "first" });
  });
  it("draws the slave's lock where the Looks line names it, and not where it is denied", () => {
    expect(looksTokens("tall, the slave's lock at the back of her shorn head, a water-jar", "f", 30).head).toBe("hair_lock");
    expect(looksTokens("his head shorn except for the single lock at the back that marks him", "m", 30).head).toBe("hair_lock");
    expect(looksTokens("hair cropped and a slave's lock; a small bag", "f", 30).head).toBe("hair_lock");
    expect(looksTokens("hair cut short with a single lock at the back.", "f", 28).head).toBe("hair_lock");
    expect(looksTokens("tall and broad, shaved head with no hair-lock, a gap in his teeth", "m", 26).head).toBe("shaven");
  });
});

describe("knows items (world townspeople.md \"Knows\")", () => {
  it("numbers count only in order, so a bracketed date inside an item stays in it", () => {
    expect(knowsItems("1) Eggs in month II. 2) A boat hides in the reeds. 3) Men come at night (from month XI of Si 11).")).toEqual([
      "Eggs in month II.", "A boat hides in the reeds.", "Men come at night (from month XI of Si 11).",
    ]);
    expect(knowsItems("1) Who sells days (days 1, 8) 2) and who buys them.")).toEqual(["Who sells days (days 1, 8)", "and who buys them."]);
    expect(knowsItems("Only one thing.")).toEqual(["Only one thing."]);
  });
});
