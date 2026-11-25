// Renders the festival table of docs/world/calendar.md into src/back-to-ur/content/data/rites.json
// (engine §3.5). Months (months.json) are rendered by another converter.
// Rite → name; Where → places (place ids; the lamentations Machine data names → "all"; "all districts" → "all"; "chapels" → every place of kind
// chapel in places.md; other words → note); `closes` is empty for every rite (calendar.md Machine
// data); deity → the power whose name the rite's name gives first (heavens.md Powers), else null;
// Evidence → mark and source; Month and Day in game → note.
// Run: npx tsx tools/content/rites.ts

import { assertNoDomain, idOf, idsIn, markOf, prose, readWorld, rowObj, tables, tableWithHeader, writeData } from "./goods-signs-lib.ts";
import { playerSource } from "./citations.ts";

const cal = readWorld("calendar.md");
const heavens = readWorld("heavens.md");
const places = readWorld("places.md");

if (!/`closes` is empty for every rite/.test(cal)) throw new Error("calendar.md no longer says closes is empty for every rite");
// calendar.md: `public` is true for every rite of the festival table and false for the monthly moon offerings
const PRIVATE_RITES = ["rite.new_moon", "rite.full_moon"];
if (!/`public` is true for every\s+rite of the festival table and false for `rite\.new_moon` and `rite\.full_moon`/.test(cal)) throw new Error("calendar.md no longer gives the public rule");

// power names: "Nanna / Sîn" → Nanna, Sîn; "Ningublaga (perhaps …)" → Ningublaga
const powersT = tableWithHeader(heavens, "Id", "Power", "Who they are to the people of Ur", "Where", "Evidence");
const powerNames: [string, string][] = [];
for (const r of powersT.rows) {
  const id = idOf(r[0]);
  for (const n of r[1].replace(/\(.*?\)/g, "").split("/")) {
    const name = n.trim();
    if (/^[A-ZŠ][a-zšîā]+$/.test(name)) powerNames.push([name, id]);
  }
}
function deityOf(name: string): string | null {
  let best: [number, string] | null = null;
  for (const [n, id] of powerNames) {
    const i = name.search(new RegExp(`\\b${n}\\b`));
    if (i >= 0 && (!best || i < best[0])) best = [i, id];
  }
  return best ? best[1] : null;
}

const chapels: string[] = [];
for (const t of tables(places)) {
  if (t.header[0] !== "Id" || t.header[1] !== "Kind") continue;
  for (const r of t.rows) if (r[1].trim() === "chapel") chapels.push(idOf(r[0]));
}

// "The lamentations (`rite.a`, `rite.b`) are attended from any district."
const anyDistrict = (() => {
  const m = /The\s+lamentations\s+\(([^)]*)\)\s+are attended\s+from any district/.exec(cal);
  if (!m) throw new Error("calendar.md: the lamentations sentence is gone");
  return idsIn(m[1], "rite");
})();

const festT = tableWithHeader(cal, "Id", "Month", "Rite", "Day in game (invented)", "Where", "Evidence");
const rites = festT.rows.map((r) => {
  const o = rowObj(festT, r);
  const id = idOf(o["Id"]);
  const where = o["Where"];
  const notes = [`Month: ${prose(o["Month"])}`, `Day in game (invented): ${prose(o["Day in game (invented)"])}`];
  let ps: string[] | "all";
  if (/^all districts$/.test(where.trim())) ps = "all";
  else if (anyDistrict.includes(id)) {
    ps = "all";
    notes.push(`Where (festival table): ${prose(where)}; attended from any district (calendar.md Machine data)`);
  }
  else {
    ps = idsIn(where, "place", "district");
    if (/\bchapels\b/.test(where)) ps.push(...chapels.filter((c) => !(ps as string[]).includes(c)));
    const rest = where.replace(/`(place|district)\.[a-z0-9_]+`/g, "").replace(/[,\s]+/g, " ").trim();
    if (rest) notes.push(`Where: ${prose(where)}${/\bchapels\b/.test(where) ? ` (chapels: places of kind chapel in places.md)` : ""}`);
  }
  const evidence = prose(o["Evidence"]);
  const rite = {
    id,
    name: prose(o["Rite"]),
    deity: deityOf(o["Rite"]),
    places: ps,
    closes: [] as string[],
    public: !PRIVATE_RITES.includes(id),
    mark: markOf(evidence, "attested"),
    source: playerSource(evidence),
    note: notes.join(". "),
  };
  assertNoDomain(id, rite);
  return rite;
});

writeData("rites.json", rites);
console.log(`rites.json: ${rites.length} rites`);
