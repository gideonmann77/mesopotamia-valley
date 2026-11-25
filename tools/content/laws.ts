// Renders docs/world/laws.md into src/back-to-ur/content/data/laws.json (engine §3.11).
// Columns: Text or paraphrase → text; Rule (and Translation basis) → citation; Translation basis →
// translation_basis; Machine data table → consequence (null for every law not listed); Evidence →
// mark and source; Status and Game use → note.
// translation_basis takes the first of Roth, King, Westbrook, Yaron named in the Translation basis
// column; a basis naming none of them (Charpin, Moore, Reid, Wells et al., "—") is rendered as
// `edict`, the enum's only non-translator value, and the column is kept in `citation` (issue #12).
// Run: npx tsx tools/content/laws.ts

import { assertNoDomain, idOf, idsIn, markOf, prose, readWorld, rowObj, tables, tableWithHeader, writeData } from "./goods-signs-lib.ts";
import { playerSource } from "./citations.ts";

const md = readWorld("laws.md");

const machine = tableWithHeader(md, "Law", "`consequence`");
const consequence = new Map<string, string>();
for (const r of machine.rows) {
  const key = /`([a-z_]+)`/.exec(r[1]);
  if (!key) throw new Error(`no consequence key in "${r[1]}"`);
  for (const id of idsIn(r[0], "law")) consequence.set(id, key[1]);
}

const BASES = ["roth", "king", "westbrook", "yaron"] as const;
function basisOf(cell: string): string {
  const found = BASES.map((b) => ({ b, i: cell.toLowerCase().indexOf(b) })).filter((x) => x.i >= 0).sort((a, b) => a.i - b.i);
  return found.length ? found[0].b : "edict";
}

const out: Record<string, unknown>[] = [];
for (const t of tables(md)) {
  if (t.header.join("|") !== "Id|Rule|Text or paraphrase|Translation basis|Status|Game use|Evidence") continue;
  for (const r of t.rows) {
    const o = rowObj(t, r);
    const id = idOf(o["Id"]);
    const basis = prose(o["Translation basis"]);
    const evidence = prose(o["Evidence"]);
    const law = {
      id,
      text: prose(o["Text or paraphrase"]),
      citation: playerSource(basis === "—" ? prose(o["Rule"]) : `${prose(o["Rule"])} (${basis})`),
      translation_basis: basisOf(basis),
      consequence: consequence.get(id) ?? null,
      mark: markOf(evidence, "inferred"),
      source: playerSource(evidence),
      note: `Section: ${t.heading}. Status: ${prose(o["Status"])}. Game use: ${prose(o["Game use"])}`,
    };
    assertNoDomain(id, law);
    out.push(law);
  }
}
for (const id of consequence.keys()) if (!out.some((l) => l.id === id)) throw new Error(`machine data names ${id}, which is in no table`);

writeData("laws.json", out);
console.log(`laws.json: ${out.length} laws (${out.filter((l) => l.consequence).length} with a consequence key)`);
