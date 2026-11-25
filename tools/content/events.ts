// Renders docs/world/events.md (events, new fortune texts, scheduled price shocks, rumours) and the
// dream texts and ghost and monster reports of docs/world/heavens.md into
// src/back-to-ur/content/data/events.json and rumours.json (engine §§3.12–3.13).
//
// Events: the Machine data "Engine form" table gives kind, row, event_type and effect. What happens →
// text; Pious / Practical → readings (left out when either is "—", since §3.12 needs both; the one
// given is kept in note); When → months for ambient rows (Any and non-month conditions → all
// months; "Rainy months" → IX–XII, as the roof-leak row defines them; "from month XI of Si 11" →
// XI–III); Where → where for ambient rows when it is one place id or one district name, else null;
// When, Where and Effect prose → note. The Domain column is belief only ("not an engine setting")
// and is not rendered: its values include domain ids, which may appear only in remedy.domain and
// good.amulet.domain (§17.5). Evidence → source; mark: invented when Evidence is "—", the mark the
// Evidence names when it starts with one, else inferred (an attested fact the event leans on).
// Dream texts: ids event.dream_good_<n> / event.dream_bad_<n> (heavens.md gives none).
//
// Rumours: Rumour machine data rules. `true` is set only where the rule decides it (attested → true;
// false, error or unknown → false); for inferred, invented and silent statuses it is left out (issue #12).
// `about`: the person or place whose name (people.md heading, places.md "Name shown") the text gives.
// "Names a god" (heard_at temple): the pious reading names a power of heavens.md or says god/gods.
// Reports: heavens.md rules; `about` and the reporter's usual places come from REPORTS below.
// Run: npx tsx tools/content/events.ts

import { assertNoDomain, idOf, idsIn, markOf, monthRange, prose, readWorld, roman, ROMAN_RE, rowObj, tables, tableWithHeader, unquote, writeData } from "./goods-signs-lib.ts";

const ev = readWorld("events.md");
const heavens = readWorld("heavens.md");
const districtsMd = readWorld("districts.md");
const placesMd = readWorld("places.md");
const peopleMd = readWorld("people.md");

type Rec = Record<string, unknown>;
const ALL = monthRange(1, 12);

// ---------- names ----------
const districts = [...districtsMd.matchAll(/^## `(district\.[a-z_]+)` — (.+)$/gm)].map((m) => ({ id: m[1], name: m[2].trim().replace(/^The /, "").toLowerCase() }));
const people = [...peopleMd.matchAll(/^### `(person\.[a-z_]+)` — ([^,]+),/gm)].map((m) => ({ id: m[1], name: m[2].trim() }));
interface PlaceRow { id: string; kind: string; name: string; who: string }
const placeRows: PlaceRow[] = [];
for (const t of tables(placesMd)) {
  if (t.header[0] !== "Id" || t.header[1] !== "Kind") continue;
  for (const r of t.rows) {
    const o = rowObj(t, r);
    placeRows.push({ id: idOf(o["Id"]), kind: o["Kind"].trim(), name: prose(o["Name shown"]).replace(/^The /, ""), who: o["Who"] });
  }
}
const placeKind = (id: string) => {
  const p = placeRows.find((x) => x.id === id);
  if (!p) throw new Error(`${id} is not in places.md`);
  return p.kind;
};
const powersT = tableWithHeader(heavens, "Id", "Power", "Who they are to the people of Ur", "Where", "Evidence");
const godNames = powersT.rows.flatMap((r) => r[1].replace(/\(.*?\)/g, "").split("/").map((x) => x.trim())).filter((n) => /^[A-ZŠ][a-zšîā]+$/.test(n));
const namesGod = (s: string) => new RegExp(`\\b(${[...godNames, "god", "gods"].join("|")})\\b`).test(s) || /\bgod's\b|\bgods'/.test(s);

// ---------- engine forms ----------
const formT = tableWithHeader(ev, "Engine form", "Events");
interface Form { kind: string; row?: string; event_type?: string; effect: unknown }
const forms = new Map<string, Form>();
let otherAmbient = false;
for (const r of formT.rows) {
  const [form, events] = r;
  const fr = new RegExp(`^(?:fortune row )?(F\\d|N1) \\(`).exec(form);
  const sys = /^system \(`([a-z_]+)`\)/.exec(form);
  if (fr) for (const id of idsIn(events, "event")) forms.set(id, { kind: "fortune", row: fr[1], effect: "none" });
  else if (sys) for (const id of idsIn(events, "event")) forms.set(id, { kind: "system", event_type: sys[1], effect: "none" });
  else if (/^ambient, `effect: price_shock`/.test(form)) {
    for (const m of events.matchAll(/`(event\.[a-z_]+)` \(`((?:good|item)\.[a-z_]+)`, (\d+), (\d+) days?\)/g)) {
      forms.set(m[1], { kind: "ambient", effect: { price_shock: { good: m[2], permille: Number(m[3]), days: Number(m[4]) } } });
    }
  } else if (/^ambient, `effect: close_places:\{([a-z,]+)\}`/.test(form)) {
    const kinds = /close_places:\{([a-z,]+)\}/.exec(form)![1].split(",");
    for (const id of idsIn(events, "event")) forms.set(id, { kind: "ambient", effect: { close_places: kinds } });
  } else if (/^ambient, `effect: none`/.test(form) && /every other event above/.test(events)) otherAmbient = true;
  else if (/dream_good/.test(form)) { /* the dream rows: heavens.md, below */ }
  else throw new Error(`engine form not understood: ${form}`);
}
if (!otherAmbient) throw new Error("events.md: no 'every other event' ambient row");

// ---------- months of the When column ----------
const rainy = (() => {
  const m = new RegExp(`Rainy months \\(${ROMAN_RE}–${ROMAN_RE}\\)`).exec(ev);
  if (!m) throw new Error("events.md: rainy months are no longer defined");
  return monthRange(roman(m[1]), roman(m[2]));
})();
function monthsOf(when: string): { months: number[]; rule: string } {
  const w = when.trim();
  let m;
  if (/^Any$/.test(w)) return { months: ALL, rule: "Any" };
  if ((m = new RegExp(`^Months ${ROMAN_RE}–${ROMAN_RE}`).exec(w))) return { months: monthRange(roman(m[1]), roman(m[2])), rule: "range" };
  if ((m = new RegExp(`^Months ${ROMAN_RE} of Si 11 onward`).exec(w))) return { months: monthRange(roman(m[1]), 3), rule: "from a month of Si 11 to the last month of the game (III/Si 12)" };
  if (/^Rainy months$/.test(w)) return { months: rainy, rule: "rainy months, IX–XII as the roof-leak row gives them" };
  return { months: ALL, rule: "a condition, not months: ignored for ambient rows" };
}

function whereOf(cell: string): string | null {
  const ids = idsIn(cell, "place", "district");
  const words = cell.replace(/`[a-z_]+\.[a-z0-9_]+`/g, "").trim();
  if (ids.length === 1 && words === "") return ids[0];
  if (ids.length === 0) {
    const d = districts.find((x) => x.name === cell.trim().toLowerCase());
    if (d) return d.id;
  }
  return null;
}

const sentence = (s: string) => (/[.!?]$/.test(s) ? s : `${s}.`);
function readingsOf(pious: string, practical: string, notes: string[]): Rec {
  const p = prose(pious), q = prose(practical);
  if (p !== "—" && q !== "—") return { readings: { pious: sentence(p), practical: sentence(q) } };
  if (p !== "—") notes.push(`Pious reading: ${p}`);
  if (q !== "—") notes.push(`Practical reading: ${q}`);
  return {};
}
const markSource = (evidence: string): Rec => {
  const e = prose(evidence);
  if (e === "—" || e === "") return { mark: "invented" };
  return { mark: markOf(e, "inferred"), source: `events.md: ${e}` };
};

const events: Rec[] = [];
const push = (e: Rec) => {
  assertNoDomain(String(e.id), e);
  events.push(e);
};

// ---------- the events table ----------
const evT = tableWithHeader(ev, "Id", "When", "Where", "What happens", "Pious reading", "Practical reading", "Effect", "Domain", "Evidence");
for (const r of evT.rows) {
  const o = rowObj(evT, r);
  const id = idOf(o["Id"]);
  const form = forms.get(id) ?? { kind: "ambient", effect: "none" };
  const notes: string[] = [`When: ${prose(o["When"])}`, `Where: ${prose(o["Where"])}`, `Effect (events.md): ${prose(o["Effect"])}`];
  const e: Rec = { id, kind: form.kind };
  if (form.row) e.row = form.row;
  if (form.event_type) e.event_type = form.event_type;
  if (form.kind === "ambient") {
    const mo = monthsOf(o["When"]);
    e.months = mo.months;
    if (mo.rule !== "Any" && mo.rule !== "range") notes.push(`Months: ${mo.rule}`);
    e.where = whereOf(o["Where"]);
  }
  e.text = sentence(prose(o["What happens"]));
  Object.assign(e, readingsOf(o["Pious reading"], o["Practical reading"], notes));
  e.effect = form.effect;
  Object.assign(e, markSource(o["Evidence"]));
  e.note = notes.join(". ");
  push(e);
}
// ---------- new fortune texts ----------
const newT = tableWithHeader(ev, "Id", "Row", "Text", "Pious reading", "Practical reading");
for (const r of newT.rows) {
  const o = rowObj(newT, r);
  const id = idOf(o["Id"]);
  const form = forms.get(id);
  if (!form || form.row !== o["Row"].trim()) throw new Error(`${id}: row ${o["Row"]} differs from the engine form table`);
  const notes: string[] = [];
  const e: Rec = { id, kind: "fortune", row: form.row, text: prose(o["Text"]) };
  Object.assign(e, readingsOf(o["Pious reading"], o["Practical reading"], notes));
  e.effect = "none";
  e.mark = "invented";
  e.source = "events.md: new fortune texts (invented, so that every row has at least two)";
  if (notes.length) e.note = notes.join(". ");
  push(e);
}
for (const id of forms.keys()) if (!events.some((e) => e.id === id)) throw new Error(`${id} is in the engine form table but in no events table`);

// ---------- dream texts (heavens.md) ----------
const dreamT = tableWithHeader(heavens, "Row", "Texts");
for (const r of dreamT.rows) {
  const row = /`([a-z_]+)`/.exec(r[0])![1];
  [...r[1].matchAll(/"([^"]+)"/g)].forEach((m, i) => push({
    id: `event.${row}_${i + 1}`,
    kind: "fortune",
    row,
    text: m[1],
    effect: "none",
    mark: "invented",
    source: "heavens.md dream texts (invented in the style of Old Babylonian omen collections)",
  }));
}

// ---------- scheduled price shocks ----------
const LAST = { year: 12, month: 3 }; // the last month of the game calendar (calendar.md: VIII Si 10 – III Si 12)
const shockT = tableWithHeader(ev, "Id", "Date", "Effect", "Text");
for (const r of shockT.rows) {
  const o = rowObj(shockT, r);
  const id = idOf(o["Id"]);
  const d = new RegExp(`^(\\d+)/${ROMAN_RE}/Si (\\d+)$`).exec(o["Date"].trim());
  if (!d) throw new Error(`${id}: date "${o["Date"]}"`);
  const [day, month, year] = [Number(d[1]), roman(d[2]), Number(d[3])];
  const eff = /^`((?:good|item)\.[a-z_]+)` (\d+) (?:for (\d+) days|(to the end))$/.exec(o["Effect"].trim());
  if (!eff) throw new Error(`${id}: effect "${o["Effect"]}"`);
  const notes = [`Effect (events.md): ${prose(o["Effect"])}`];
  let days: number;
  if (eff[3]) days = Number(eff[3]);
  else {
    const months = (LAST.year - year) * 12 + (LAST.month - month) + 1;
    const startDay = day === 1 ? 1 : day <= 8 ? 2 : day <= 15 ? 3 : 4;
    days = months * 4 - (startDay - 1);
    notes.push(`"to the end": ${days} playable days, to the end of month III of Si 12, the last month of the calendar`);
  }
  push({
    id,
    kind: "scheduled",
    date: { yearname: `yearname.si${year}`, month, day },
    text: unquote(o["Text"]),
    effect: { price_shock: { good: eff[1], permille: Number(eff[2]), days } },
    mark: "invented",
    source: "events.md scheduled price shocks (the year-specific price rules of goods.md)",
    note: notes.join(". "),
  });
}

writeData("events.json", events);

// ---------- rumours ----------
const rumT = tableWithHeader(ev, "Id", "From month", "What people say", "Pious reading", "Practical reading", "Status in the record");
const machine = ev.slice(ev.indexOf("**Rumour machine data**")).replace(/\s+/g, " ");
const foreshadowList = (() => {
  const m = /`foreshadow` is true for[\s\S]*?:\s*([\s\S]*?)\.\s+`weight`/.exec(machine);
  if (!m) throw new Error("events.md: foreshadow list not found");
  return [...m[1].matchAll(/`([a-z_]+)`/g)].map((x) => `rumour.${x[1]}`);
})();
const baseHeard = (() => {
  const m = /`heard_at` is ((?:`[a-z]+`,? (?:and )?)+)for every rumour/.exec(machine);
  if (!m) throw new Error("events.md: heard_at rule not found");
  return [...m[1].matchAll(/`([a-z]+)`/g)].map((x) => x[1]);
})();
const fromDate = (cell: string) => {
  const m = new RegExp(`^${ROMAN_RE}/Si (\\d+)$`).exec(cell.trim());
  if (!m) throw new Error(`from month "${cell}"`);
  return { yearname: `yearname.si${m[2]}`, month: roman(m[1]), day: 1 };
};
function aboutOf(text: string): string | null {
  for (const p of people) if (text.includes(p.name)) return p.id;
  for (const p of placeRows) if (text.toLowerCase().includes(p.name.toLowerCase())) return p.id;
  return null;
}
const rumours: Rec[] = [];
const truthLeft: string[] = [];
for (const r of rumT.rows) {
  const o = rowObj(rumT, r);
  const id = idOf(o["Id"]);
  const status = prose(o["Status in the record"]);
  const text = unquote(o["What people say"]);
  const about = aboutOf(text);
  const foreshadow = foreshadowList.includes(id);
  const pious = prose(o["Pious reading"]), practical = prose(o["Practical reading"]);
  const readings: Rec = {};
  if (pious !== "—") readings.pious = sentence(pious);
  if (practical !== "—") readings.practical = sentence(practical);
  const statusWord = /^(attested|false|error|unknown|inferred|invented|silent)/.exec(status)?.[1];
  const truth = statusWord === "attested" ? true : statusWord === "false" || statusWord === "error" || statusWord === "unknown" ? false : undefined;
  if (truth === undefined) truthLeft.push(`${id} (${statusWord})`);
  const heard = [...baseHeard];
  if (pious !== "—" && namesGod(pious)) heard.push("temple");
  const ru: Rec = {
    id,
    text,
    ...(Object.keys(readings).length ? { readings } : {}),
    about,
    ...(truth === undefined ? {} : { true: truth }),
    foreshadow,
    from: fromDate(o["From month"]),
    weight: foreshadow ? 3 : about?.startsWith("person.") ? 2 : 1,
    heard_at: heard,
    mark: markOf(status, "invented"),
    source: `events.md: ${status}`,
    note: `Status in the record: ${status}`,
  };
  assertNoDomain(id, ru);
  rumours.push(ru);
}
for (const id of foreshadowList) if (!rumours.some((r) => r.id === id)) throw new Error(`foreshadow list names ${id}, which is not a rumour`);

// ---------- ghost and monster reports (heavens.md) ----------
// The reporter's usual places and the place each report names, read from heavens.md against
// places.md: each entry's `who` is a word or person id of that place's Who column, principals or the
// townspeople it lists (checked below), so the
// mapping stays tied to places.md. `about: null` where the report names no place of places.md.
const REPORTS: Record<string, { about: string | null; reporter: [string, string][] }> = {
  "report.priestess_ghosts": { about: "place.en_cemetery", reporter: [["place.en_cemetery", "person.simat_sin"]] },
  "report.vault_knocking": { about: "place.shut_villa", reporter: [] },
  "report.breach_demon": { about: "place.south_tower_rubble", reporter: [["place.south_tower_rubble", "person.lummani_ili"]] },
  "report.bull_man_eyes": { about: "place.hendursag_chapel", reporter: [["place.cook_shop", "person.ummi_tabat"]] },
  "report.child_stealer": { about: null, reporter: [["place.uruk_huts", "person.ikrub_el"]] },
  "report.marsh_lights": { about: null, reporter: [["place.fish_landing", "person.ubar_ninazu"], ["place.fishermans_hut", "person.ubar_ninazu"]] },
  "report.moon_halo": { about: null, reporter: [["place.diviners_house", "person.silli_shamash"]] },
  "report.boat_of_light": { about: null, reporter: [["place.south_tower_rubble", "person.dumqi_ishtar"]] },
  "report.eridu_voices": { about: "place.enki_temple", reporter: [["place.gate_tower_post", "person.habil_dadu"]] },
  "report.dead_soldier": { about: "place.great_gate", reporter: [["place.great_gate", "person.nergal_hazir"], ["place.gatekeepers_house", "person.nergal_hazir"]] },
};
const repSentence = /`from` VIII\/Si 10 \(`(report\.[a-z_]+)` from ([IVX]+)\/Si (\d+)\)/.exec(heavens.replace(/\s+/g, " "));
if (!repSentence) throw new Error("heavens.md: report `from` rule not found");
const repT = tableWithHeader(heavens, "Id", "Report", "Who reports it", "Pious reading", "Practical reading", "Evidence");
for (const r of repT.rows) {
  const o = rowObj(repT, r);
  const id = idOf(o["Id"]);
  const map = REPORTS[id];
  if (!map) throw new Error(`${id}: no entry in REPORTS`);
  for (const [pl, word] of map.reporter) {
    const row = placeRows.find((p) => p.id === pl);
    if (!row || !row.who.includes(word)) throw new Error(`${id}: places.md Who of ${pl} does not mention "${word}"`);
  }
  const kinds = [...new Set(map.reporter.map(([pl]) => placeKind(pl)))];
  const heard = kinds.length ? kinds : map.about ? [placeKind(map.about)] : [];
  const evidence = prose(o["Evidence"]);
  const from = id === repSentence[1] ? { yearname: `yearname.si${repSentence[3]}`, month: roman(repSentence[2]), day: 1 } : { yearname: "yearname.si10", month: 8, day: 1 };
  const rep: Rec = {
    id,
    text: sentence(prose(o["Report"])),
    readings: { pious: sentence(prose(o["Pious reading"])), practical: sentence(prose(o["Practical reading"])) },
    about: map.about,
    foreshadow: false,
    from,
    weight: 1,
    heard_at: heard,
    mark: markOf(evidence, "invented"),
    source: `heavens.md: ${evidence}`,
    note: `Who reports it: ${prose(o["Who reports it"])}${map.reporter.length ? "" : " (no usual place in places.md; heard where the report is set)"}`,
  };
  assertNoDomain(id, rep);
  rumours.push(rep);
}

writeData("rumours.json", rumours);
console.log(`events.json: ${events.length} events (${["fortune", "ambient", "system", "scheduled"].map((k) => `${k} ${events.filter((e) => e.kind === k).length}`).join(", ")})`);
console.log(`rumours.json: ${rumours.filter((r) => String(r.id).startsWith("rumour.")).length} rumours, ${rumours.filter((r) => String(r.id).startsWith("report.")).length} reports`);
if (truthLeft.length) console.log(`rumours with \`true\` left out (status not covered by the rule): ${truthLeft.join(", ")}`);
