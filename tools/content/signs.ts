// Renders docs/world/signs.md into src/back-to-ur/content/data/signs.json (engine §3.7):
// the six tier tables, the Machine data table (numeral, fraction, unit, unit_seq) and the
// common compounds (kept in each member sign's note; signs.json has no compound field).
// Deferred signs are not rendered. A sign whose Unicode name does not resolve, or resolves
// to a code point other than the table's Code point column, is left out and reported.
// Run: npx tsx tools/content/signs.ts

import { glyphFor, resolveSignName } from "../../src/back-to-ur/content/unicode.ts";
import { idOf, idsIn, prose, readWorld, rowObj, tables, tableWithHeader, writeData } from "./goods-signs-lib.ts";

const md = readWorld("signs.md");

interface Sign {
  id: string;
  unicode_names: string[];
  translit: string;
  reading: string;
  meaning: string;
  tier: number;
  order: number;
  numeral?: number;
  fraction?: "1/3" | "2/3" | "5/6";
  unit?: "shekel" | "grain" | "mina" | "sila" | "ban" | "gur";
  unit_seq?: string[];
  mark: "attested" | "inferred" | "invented";
  source?: string;
  note?: string;
}

// ---- machine data: numeral, fraction, unit, unit_seq ----
const machine = tableWithHeader(md, "Sign", "`numeral`", "`fraction`", "`unit`", "`unit_seq`");
const extra = new Map<string, Partial<Sign>>();
const unitNotes = new Map<string, string>();
for (const r of machine.rows) {
  const o = rowObj(machine, r);
  let ids = idsIn(o["Sign"], "sign");
  // "`sign.n1` … `sign.n9`" is the range n1..n9
  if (/…/.test(o["Sign"]) && ids.length === 2) {
    const [a, b] = ids.map((x) => Number(/^sign\.n(\d+)$/.exec(x)![1]));
    ids = Array.from({ length: b - a + 1 }, (_, i) => `sign.n${a + i}`);
  }
  const nums = o["`numeral`"] === "—" ? [] : o["`numeral`"].includes("…")
    ? (() => { const [a, b] = o["`numeral`"].split("…").map((x) => Number(x.trim())); return Array.from({ length: b - a + 1 }, (_, i) => a + i); })()
    : o["`numeral`"].split(",").map((x) => Number(x.trim()));
  const fracs = o["`fraction`"] === "—" ? [] : o["`fraction`"].split(",").map((x) => x.trim());
  const unitCell = o["`unit`"];
  const unitM = /^`([a-z]+)`(.*)$/.exec(unitCell);
  const seq = [...o["`unit_seq`"].matchAll(/sign\.[a-z0-9_]+/g)].map((m) => m[0]);
  ids.forEach((id, i) => {
    const e: Partial<Sign> = {};
    if (nums.length) e.numeral = nums[i];
    if (fracs.length) e.fraction = fracs[i] as Sign["fraction"];
    if (unitM) {
      e.unit = unitM[1] as Sign["unit"];
      if (seq.length) e.unit_seq = seq;
      if (unitM[2].trim()) unitNotes.set(id, `Unit: ${unitM[1]} ${prose(unitM[2])}`);
    }
    extra.set(id, { ...(extra.get(id) ?? {}), ...e });
  });
}

// ---- compounds ----
const compTable = tableWithHeader(md, "Compound", "Signs", "Reading", "Meaning", "Evidence");
const compounds = new Map<string, string[]>();
for (const r of compTable.rows) {
  const o = rowObj(compTable, r);
  const text = `${o["Compound"]} (${idsIn(o["Signs"], "sign").map((x) => x.slice(5)).join(" + ")}; ${prose(o["Reading"])}, ${prose(o["Meaning"])}; ${prose(o["Evidence"])})`;
  for (const id of new Set(idsIn(o["Signs"], "sign"))) compounds.set(id, [...(compounds.get(id) ?? []), text]);
}

// ---- tier tables ----
const out: Sign[] = [];
const left: string[] = [];
for (const t of tables(md)) {
  const tm = /^Tier (\d) — (.*)$/.exec(t.heading);
  if (!tm || t.header[0] !== "Id") continue;
  const tier = Number(tm[1]);
  t.rows.forEach((r, i) => {
    const o = rowObj(t, r);
    const id = idOf(o["Id"]);
    const name = o["Unicode name (exact)"].replace(/`/g, "").trim();
    const want = Number.parseInt(o["Code point"].replace(/^U\+/, ""), 16);
    const g = glyphFor([name]);
    const cp = resolveSignName(name);
    if (g.errors.length || cp !== want) {
      left.push(`${id} (${name}): ${g.errors.join("; ") || `resolves to U+${cp?.toString(16).toUpperCase()}, table says ${o["Code point"]}`}`);
      return;
    }
    const [logogram] = o["Logogram; Akkadian reading"].split(";");
    const notes = [
      `Logogram: ${prose(logogram)}`,
      `Where it appears: ${prose(o["Where it appears"])}`,
      `Taught: ${prose(tm[2])}`,
    ];
    if (unitNotes.has(id)) notes.push(unitNotes.get(id)!);
    if (compounds.has(id)) notes.push(`Compounds: ${compounds.get(id)!.join("; ")}`);
    const s: Sign = {
      id,
      unicode_names: [name],
      translit: prose(o["Transliteration"]),
      reading: prose(o["Logogram; Akkadian reading"]),
      meaning: prose(o["Meaning"]),
      tier,
      order: i + 1,
      ...(extra.get(id) ?? {}),
      mark: "inferred",
      source: "Sign names from Unicode 16.0; readings and meanings are the standard Old Babylonian values of Assyriology",
      note: notes.join(". "),
    };
    out.push(s);
  });
}

for (const id of extra.keys()) if (!out.some((s) => s.id === id) && !left.some((l) => l.startsWith(id + " "))) throw new Error(`machine data names ${id}, which is in no tier table`);

writeData("signs.json", out);
console.log(`signs.json: ${out.length} signs (${[1, 2, 3, 4, 5, 6].map((t) => `tier ${t}: ${out.filter((s) => s.tier === t).length}`).join(", ")})`);
if (left.length) console.log(`left out (name did not resolve):\n  ${left.join("\n  ")}`);
