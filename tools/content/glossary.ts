// Renders the glossary (engine §3, client §9) into src/back-to-ur/content/data/glossary.json:
// one plain-English gloss per Akkadian or Sumerian term, taken only from what the world spec
// already says, in this order (the first gloss found for a term wins):
//   1. the units table of docs/world/README.md ("*šiqlum* / GÍN" → "shekel");
//   2. the compounds table of signs.md (a Reading that is one term → its Meaning's first sense);
//   3. prose anywhere in docs/world/*.md that writes a term followed by a parenthesised gloss,
//      "*kārum* (the merchants' harbour)" or "*kārum* ("the harbour")", when the gloss is plain
//      words (no source key, no digits);
//   4. the "Akkadian / Sumerian" column of the goods and items tables of goods.md (→ English);
//   5. the sign tables of signs.md: a reading cell with one term → the sense in its position.
// Terms with no gloss in the world spec are listed with `WARN` and stay unglossed (italic only).
// Run: npx tsx tools/content/glossary.ts

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DATA, readWorld, rowObj, tables, WORLD, writeData } from "./goods-signs-lib.ts";

interface Gloss { term: string; gloss: string; source: string }

const out = new Map<string, Gloss>();
const add = (term: string, gloss: string, source: string) => {
  const t = term.trim(), g = gloss.trim().replace(/^"|"$/g, "").replace(/[.;,]+$/, "").trim();
  if (!t || !g || out.has(t) || g.length > 60) return;
  out.set(t, { term: t, gloss: g, source });
};
/** every *term* in a cell */
const termsIn = (cell: string) => [...cell.matchAll(/\*([^*]+)\*/g)].map((m) => m[1].trim());
const plain = (s: string) => s.replace(/\*([^*]+)\*/g, "$1").replace(/\s*\([^)]*\)\s*/g, " ").replace(/\s+/g, " ").trim().toLowerCase();

// 1. units: the Akkadian term → the English unit; the English unit (grain, shekel, mina, sila,
// bán, gur) → its value in the game, which the client shows on hover and focus wherever a sum or a
// measure is written (client §5.2, §9)
const readme = readWorld("README.md");
for (const t of tables(readme).filter((x) => x.header[0] === "Unit" && x.header[1] === "Akkadian / Sumerian")) {
  for (const r of t.rows) {
    const o = rowObj(t, r);
    for (const term of termsIn(o["Akkadian / Sumerian"])) add(term, plain(o["Unit"]), "README.md units");
    const unit = o["Unit"].replace(/\s*\([^)]*\)/g, "").trim();
    if (!/field/.test(o["Unit"])) add(unit, o["Value used in the game"].replace(/;.*$/, ""), "README.md units");
  }
}

// 2. the compounds and formulas of signs.md: a Reading that is one term, glossed by its Meaning
const signs = readWorld("signs.md");
const firstSense = (m: string) => plain(m.split(/;| — /)[0].replace(/'/g, ""));
for (const t of tables(signs).filter((x) => x.header[0] === "Compound" && x.header.includes("Reading"))) {
  for (const r of t.rows) {
    const o = rowObj(t, r);
    const ts = termsIn(o["Reading"]);
    if (ts.length === 1 && o["Reading"].trim() === `*${ts[0]}*`) add(ts[0], firstSense(o["Meaning"]), "signs.md compounds");
  }
}

// 3. prose: *term* (gloss) or *term* ("gloss"); a term in plain ASCII letters is English emphasis
const PLAIN = /^"?[a-z][a-z' ,-]*"?$/i;
const SOURCEY = /\b(R17\d\d|N:|ARCHIBAB|ETCSL|UET|conv\.|written|composed|attested|inferred|invented|p\.)\b/;
for (const f of readdirSync(WORLD).filter((x) => x.endsWith(".md") && !x.endsWith(".validation.md")).sort()) {
  const s = readWorld(f);
  for (const m of s.matchAll(/\*([^*\n]{1,30})\*,? \(([^()\n]{2,60})\)/g)) {
    const g = m[2].trim();
    if (/^[A-Za-z ]+$/.test(m[1])) continue;
    if (PLAIN.test(g) && !SOURCEY.test(g)) add(m[1], g, f);
  }
}

// 3b. prose: "the ward (*bābtum*)": the English words just before the bracketed term, back to the
// first article or preposition (at most three words)
const STOP = new Set(["the", "a", "an", "of", "and", "or", "his", "her", "their", "its", "in", "by", "to", "at", "for", "with", "from", "on", "under", "as", "is", "was", "are", "were", "every", "each", "one"]);
for (const f of readdirSync(WORLD).filter((x) => x.endsWith(".md") && !x.endsWith(".validation.md")).sort()) {
  const s = readWorld(f);
  for (const m of s.matchAll(/([A-Za-z][A-Za-z' -]{0,60}) \(\*([^*\n]{1,30})\*\)/g)) {
    if (/^[A-Za-z .]+$/.test(m[2])) continue;
    const words = m[1].trim().split(/\s+/);
    const keep: string[] = [];
    let i = words.length - 1;
    for (; i >= 0 && keep.length < 3; i--) {
      if (STOP.has(words[i].toLowerCase())) break;
      keep.unshift(words[i]);
    }
    // only a noun phrase opened by an article: "the ward (*bābtum*)", "a travelling agent (*šamallûm*)"
    if (!(keep.length && keep.length <= 2 && i >= 0 && /^(the|a|an)$/i.test(words[i]) && keep.every((w) => /^[a-z][a-z'-]*$/.test(w)))) continue;
    // "a keeper of the great gate (*awīl abullim*)": an agent noun before "of the" heads the phrase
    if (i >= 2 && words[i - 1] === "of" && /^[A-Za-z]+(er|or)$/.test(words[i - 2]) && (i === 2 || /^(the|a|an)$/i.test(words[i - 3]))) keep.unshift(words[i - 2].toLowerCase(), "of", words[i].toLowerCase());
    add(m[2], keep.join(" "), f);
  }
}

// 4. goods and items: the "Akkadian / Sumerian" column, glossed by "English" (goods and items
// tables only, where the English names the thing itself)
const goods = readWorld("goods.md");
for (const t of tables(goods).filter((x) => x.header[0] === "Id" && x.header.includes("Akkadian / Sumerian") && x.header.includes("English"))) {
  for (const r of t.rows) {
    const o = rowObj(t, r);
    if (!/^`(good|item)\./.test(o["Id"]) || /^having /i.test(o["English"])) continue;
    for (const term of termsIn(o["Akkadian / Sumerian"])) add(term, plain(o["English"]), "goods.md");
  }
}

// 5. the sign tables: a reading cell that holds one term (with or without a logogram before it),
// glossed by the first sense of its Meaning
for (const t of tables(signs)) {
  const rc = t.header.find((h) => /Akkadian reading/.test(h));
  if (!rc || !t.header.includes("Meaning")) continue;
  for (const r of t.rows) {
    const o = rowObj(t, r);
    const ts = termsIn(o[rc]);
    if (ts.length !== 1) continue;
    const senses = o["Meaning"].split(";");
    // "IGI; *maḫar*" with "eye; 'before'": the term's sense is the one in the term's position
    const parts = o[rc].split(";");
    const pos = parts.length === senses.length ? parts.findIndex((c) => c.includes(`*${ts[0]}*`)) : 0;
    add(ts[0], firstSense(senses[pos] ?? senses[0]), "signs.md");
  }
}

// every term marked in the content files, to report those the world spec never glosses
for (const f of readdirSync(DATA).filter((x) => x.endsWith(".json") && x !== "glossary.json").sort()) {
  const seen = new Set<string>();
  for (const m of readFileSync(join(DATA, f), "utf8").matchAll(/\*([^*\\\n"]+)\*/g)) {
    const t = m[1].trim();
    if (!out.has(t) && !seen.has(t) && !/^[A-Za-z ,.:]+$/.test(t)) { seen.add(t); console.log(`WARN ${f}: *${t}* has no gloss in docs/world`); }
  }
}
const glossary = [...out.values()].sort((a, b) => a.term.localeCompare(b.term));
writeData("glossary.json", glossary);
console.log(`glossary.json: ${glossary.length} terms`);
