// Renders docs/world/tablets.md into src/back-to-ur/content/data/tablet_templates.json (engine §3.8),
// following the "Machine rule for lines", the `fact` rule and the `kind` rule of tablets.md
// Conventions. Sign readings come from docs/world/signs.md (tier tables and compounds).
// Run: npx tsx tools/content/tablet_templates.ts
//
// Rendering decisions (see tools/content/README.md):
// - A layout row becomes one line. "rev. | witnesses; date" (and "IGI …; date", "date") expands to
//   the witness line ("rev. 3–n") and the date line ("rev. last") of tablet.silver_loan.
// - `signs`: the transliteration is cut into words (slots split out) and logogram words into their
//   dot-separated components (ᵈ is its own component). A component becomes a sign id when it reads as
//   the next sign of the Learnable signs column (in writing order); everything else is an unlisted
//   token. Every sign of the column must be placed, or the script stops.
// - "(optional)" lines are not rendered (§3.8 has no optional line and a slot without a value is a
//   render error); they are kept in the template's note.
// - An envelope row with an empty Translation gets one built from the words' translations elsewhere
//   in tablets.md ("KIŠIB X" → "Seal of X", "KIŠIB IGI.MEŠ" → "seal of the witnesses", …).
// - tablet.school_exercise has no layout table and is not rendered (lines need at least one line).

import { idsIn, markOf, prose, readWorld, rowObj, tables, tableWithHeader, writeData, type Table } from "./goods-signs-lib.ts";

const md = readWorld("tablets.md");
const signsMd = readWorld("signs.md");

type Fact = "kind" | "party" | "sum" | "date" | "due" | "clause" | "witness" | "seal" | null;
type Tok = string | { unlisted: string };
interface Line { side: "obverse" | "reverse" | "envelope"; translit: string; signs: Tok[]; translation: string; fact: Fact }
interface Template { id: string; kind: string; loan_type?: string; slots: Record<string, string>; text_defaults?: Record<string, { translit: string; gloss: string }>; lines: Line[]; mark: string; source?: string; note?: string }

// ---------- sign readings from signs.md ----------
const readings = new Map<string, Set<string>>(); // sign id -> uppercase readings
const add = (id: string, r: string) => {
  const k = r.trim().toUpperCase();
  if (!k || k === "—") return;
  if (!readings.has(id)) readings.set(id, new Set());
  readings.get(id)!.add(k);
};
for (const t of tables(signsMd)) {
  if (!/^Tier \d/.test(t.heading) || t.header[0] !== "Id") continue;
  for (const r of t.rows) {
    const o = rowObj(t, r);
    const id = o["Id"].replace(/`/g, "");
    for (const x of o["Transliteration"].split("/")) add(id, x.replace(/\(.*?\)/g, ""));
    for (const seg of o["Logogram; Akkadian reading"].split(/[;=]/)) {
      const w = seg.trim();
      if (/^ᵈ?[A-ZÀ-ÚŠṢṬḪ₀-₉]+$/u.test(w)) add(id, w.replace(/^ᵈ/, ""));
    }
  }
}
const compounds = tableWithHeader(signsMd, "Compound", "Signs", "Reading", "Meaning", "Evidence");
const LIGATURES = new Map<string, string[]>(); // one written component -> several sign ids (GÉME)
for (const r of compounds.rows) {
  const o = rowObj(compounds, r);
  const ids = idsIn(o["Signs"], "sign");
  if (/\.\.\./.test(o["Compound"])) continue;
  const parts = o["Compound"].split(/[.\s]+/).flatMap((p) => (p.startsWith("ᵈ") ? ["ᵈ", p.slice(1)] : [p]));
  if (parts.length === ids.length) parts.forEach((p, i) => add(ids[i], p));
  else if (parts.length === 1) LIGATURES.set(parts[0].toUpperCase(), ids);
}
add("sign.an", "ᵈ");
// fractions are written 1/3, 2/3, 5/6 in transliteration and ⅓, ⅔, ⅚ in signs.md
const FRACTION_ALIAS: Record<string, string> = { "1/3": "⅓", "2/3": "⅔", "5/6": "⅚" };

// ---------- tokenising a transliteration ----------
interface Comp { text: string; slot?: string }
function components(translit: string): Comp[] {
  const out: Comp[] = [];
  for (const raw of translit.split(/\s+/)) {
    const word = raw.replace(/^[(]+|[),;:]+$/g, "").replace(/[)]+$/, "");
    if (!word || word === "/") continue;
    for (const piece of word.split(/(\{[a-z0-9_]+\})/)) {
      if (!piece) continue;
      const slot = /^\{([a-z0-9_]+)\}$/.exec(piece);
      if (slot) { out.push({ text: piece, slot: slot[1] }); continue; }
      let rest = piece;
      if (rest.startsWith("ᵈ")) { out.push({ text: "ᵈ" }); rest = rest.slice(1); }
      if (!rest) continue;
      const isLogogram = /[A-ZÀ-ÞŠṢṬḪ]/.test(rest) && !/[a-zà-ÿšṣṭḫ]/.test(rest);
      if (!isLogogram || !/[\p{L}\d]/u.test(rest)) { out.push({ text: rest }); continue; }
      for (const p of rest.split(".")) {
        if (p.startsWith("ᵈ") && p.length > 1) { out.push({ text: "ᵈ" }); out.push({ text: p.slice(1) }); }
        else if (p) out.push({ text: p });
      }
    }
  }
  return out;
}

/** Signs of a line: the column's signs placed in writing order; other words unlisted. */
function lineSigns(where: string, translit: string, expected: string[]): Tok[] {
  const out: Tok[] = [];
  let k = 0;
  let pending: string[] = []; // unlisted components of the current word run
  const flush = () => { if (pending.length) out.push({ unlisted: pending.reduce((a, x) => (a === "" || a.endsWith("ᵈ") ? a + x : `${a}.${x}`), "") }); pending = []; };
  // rebuild word boundaries so unlisted tokens are whole words or the unlisted parts of a word
  for (const raw of translit.split(/\s+/)) {
    const comps = components(raw);
    for (const c of comps) {
      if (c.slot) { flush(); out.push(`{${c.slot}}`); continue; }
      const up = c.text.toUpperCase();
      const lig = LIGATURES.get(up);
      if (lig && lig.every((id, i) => expected[k + i] === id)) { flush(); out.push(...lig); k += lig.length; continue; }
      const want = expected[k];
      const norm = FRACTION_ALIAS[up] ?? up;
      if (want && readings.get(want)?.has(norm)) { flush(); out.push(want); k++; continue; }
      pending.push(c.text);
    }
    flush();
  }
  if (k !== expected.length) throw new Error(`${where}: placed ${k} of ${expected.length} learnable signs (${expected.join(", ")}) in "${translit}"`);
  // merge "ᵈ" left unlisted with the following unlisted name (ᵈNin-ub-la-ga) as written
  const merged: Tok[] = [];
  for (const t of out) {
    const prev = merged[merged.length - 1];
    if (typeof t === "object" && typeof prev === "object" && prev.unlisted === "ᵈ") prev.unlisted += t.unlisted;
    else merged.push(t);
  }
  return merged;
}

// ---------- kinds (tablets.md Conventions, `kind` bullet) ----------
// "`silver_loan`, `barley_loan`, `qiptum_loan` → `loan` (…); `sale_goods`, `sale_person` → `sale`; …
// `tablet.barley_loan` is `loan_type` `qiptum` …"; the two derived templates follow the same bullet.
const KIND: Record<string, [string, string?]> = {
  silver_loan: ["loan", "hubullum"],
  barley_loan: ["loan", "qiptum"],
  qiptum_loan: ["loan", "qiptum"],
  barley_loan_interest: ["loan", "hubullum"],
  simple_loan: ["loan", "simple"],
  sale_goods: ["sale"],
  sale_person: ["sale"],
  house_rental: ["lease"],
  pledge_person: ["pledge"],
  partnership: ["partnership"],
  court_verdict: ["verdict"],
  no_claim: ["no_claim"],
  lost_tablet: ["lost_certificate"],
  receipt: ["receipt"],
  letter: ["letter"],
  school_exercise: ["exercise"],
  kings_tablet: ["royal_pass"],
};
{
  // guard: every kind named in the bullet is the one used here
  const bullet = md.slice(md.indexOf("- **`kind`** per template"), md.indexOf("\n---\n"));
  for (const m of bullet.matchAll(/`([a-z_]+)` → `([a-z_]+)`/g)) if (KIND[m[1]]?.[0] !== m[2]) throw new Error(`kind of ${m[1]} is ${m[2]} in tablets.md`);
  if (!/`tablet\.barley_loan`\s+is `loan_type` `qiptum`/.test(bullet)) throw new Error("tablets.md no longer says barley_loan is qiptum");
}

// ---------- slot types ----------
const PERSON = new Set(["party_a", "party_b", "buyer", "seller", "tenant", "owner", "debtor", "creditor", "holder", "pledge", "giver", "receiver", "recipient", "sender", "witness_n", "guarantor", "person", "protected_person"]);
const GOOD = new Set(["good", "cargo"]);
function slotType(tpl: string, slot: string): string {
  if (PERSON.has(slot)) return "person";
  if (GOOD.has(slot)) return "good";
  if (slot === "due_month") return "month";
  if (slot === "amount") {
    if (tpl.startsWith("barley_loan") || tpl === "simple_loan") return "sum_barley";
    if (tpl === "sale_goods" || tpl === "receipt") return "text"; // a quantity of any good: no slot type fits (issue #11)
    return "sum_silver";
  }
  if (slot === "price" || slot === "rent") return "sum_silver";
  return "text"; // fathers' names, official, matter, property, house, destination, message
}

// ---------- text slot defaults (Conventions, "Text slots") ----------
const textSlotsT = tableWithHeader(md, "Slot", "Written", "Read as");
const TEXT_DEFAULTS = new Map<string, { translit: string; gloss: string }>();
for (const r of textSlotsT.rows) {
  const o = rowObj(textSlotsT, r);
  const name = /`\{([a-z_]+)\}`/.exec(o["Slot"])?.[1];
  if (!name) throw new Error(`Text slots: bad slot ${o["Slot"]}`);
  TEXT_DEFAULTS.set(name, { translit: o["Written"].trim(), gloss: o["Read as"].trim() });
}
const NAME_SLOT = /^(father|father_[ab]|witness_father_n)$/;

// ---------- facts (tablets.md Conventions, `fact` bullet) ----------
const SUM_SLOTS = /\{(amount|price|rent|cargo)\}/;
const PARTY_SLOTS = /\{(party_a|party_b|buyer|seller|tenant|owner|debtor|creditor|holder|pledge|giver|receiver)\}/;
// rows where the rule's categories overlap; the choice is recorded here
const FACT_OVERRIDE: Record<string, Fact> = {
  "sale_person obv. 1": "sum", // the goods line (the person sold)
  "sale_person obv. 3": "party", // the buyer (the price is on the same line)
  "sale_person obv. 4": "clause", // the claim warranty, naming the seller
  "partnership obv. 5": "clause", // profit-sharing clause naming party_a
  "court_verdict obv. 7": "clause", // the outcome, naming party_b
};
function factOf(tpl: string, label: string, side: Line["side"], translit: string, translation: string): Fact {
  const o = FACT_OVERRIDE[`${tpl} ${label}`];
  if (o !== undefined) return o;
  if (side === "envelope") return "seal";
  if (/^ITI \{month\}/.test(translit)) return "date";
  if (/^IGI\b/.test(translit)) return "witness";
  if (tpl === "letter" && /^(a-na|qí-bí-ma|um-ma)/.test(translit)) return "kind";
  if (SUM_SLOTS.test(translit)) return "sum";
  if (/\{due_month\}/.test(translit) || /shall (weigh|measure out) the (silver|barley)|^At the harvest|weighs the silver/i.test(translation)) return "due";
  if (/swore|oath/.test(translation)) return "clause";
  if (PARTY_SLOTS.test(translit) || /^KI \{/.test(translit)) return "party";
  return "clause";
}

// ---------- envelope translations ----------
function envTranslation(translit: string): string {
  const parts = translit.split(";").map((p) => p.trim()).map((p) => {
    let m;
    if ((m = /^KIŠIB IGI\.MEŠ$/.exec(p))) return "seal of the witnesses";
    if ((m = /^KIŠIB DI\.KU₅\.MEŠ$/.exec(p))) return "seal of the judges";
    if ((m = /^KIŠIB (\{[a-z_]+\})$/.exec(p))) return `seal of ${m[1]}`;
    if ((m = /^a-na (\{[a-z_]+\})$/.exec(p))) return `to ${m[1]}`;
    throw new Error(`no translation rule for envelope words "${p}"`);
  });
  const s = parts.join("; ") + ".";
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// ---------- sections ----------
interface Section { id: string; slug: string; title: string; fields: Record<string, string>; layout?: Table }
const sections: Section[] = [];
for (const m of md.matchAll(/^## `(tablet\.([a-z_]+))` — (.+)$/gm)) {
  const start = m.index!;
  const next = md.indexOf("\n## ", start + 1);
  const body = md.slice(start, next < 0 ? undefined : next);
  const ts = tables(body);
  const fieldT = ts.find((t) => t.header[0] === "Field");
  const layout = ts.find((t) => t.header[0] === "Line");
  const fields: Record<string, string> = {};
  for (const r of fieldT?.rows ?? []) fields[r[0]] = r[1];
  sections.push({ id: m[1], slug: m[2], title: m[3].trim(), fields, layout });
}
const silver = sections.find((s) => s.slug === "silver_loan")!;
const silverRow = (label: string) => {
  const r = silver.layout!.rows.find((x) => x[0] === label);
  if (!r) throw new Error(`tablet.silver_loan has no row "${label}"`);
  return r;
};

const SIDE: Record<string, Line["side"]> = { obv: "obverse", rev: "reverse", env: "envelope" };
interface Built { line: Line; label: string }
let lineEvidence: string[] = []; // evidence parentheticals cut from translations, kept in the note
function rowLines(tpl: string, row: string[]): Built[] {
  const [label, translitCell, signsCell, translationCell] = row;
  const translit = translitCell.trim();
  // "rev." shorthands
  if (/^rev\.$/.test(label.trim())) {
    const wantsWitness = /witnesses|IGI/.test(translit);
    const wantsDate = /date/.test(translit);
    if (wantsWitness || wantsDate) {
      const out: Built[] = [];
      if (wantsWitness) out.push(...rowLines(tpl, silverRow("rev. 3–n")));
      if (wantsDate) out.push(...rowLines(tpl, silverRow("rev. last")));
      return out;
    }
  }
  const side = SIDE[label.trim().split(".")[0]];
  if (/ or /.test(label)) lineEvidence.push(`${label.trim()}: rendered on the ${side}`);
  if (!side) throw new Error(`${tpl}: unknown side in "${label}"`);
  const expected = /^\(deferred\)|^—|^any$|^as above$/.test(signsCell.trim()) ? [] : idsOutsideNotes(signsCell);
  let translation = prose(translationCell);
  if (!translation && side === "envelope") translation = envTranslation(translit);
  // drop the evidence parentheses of a translation ("(attested phrase: …)", "(repayment … attested — …)")
  const ev = /\s*\(([^()]*?(?:attested|invented|R17|R1738|ARCHIBAB)[^()]*?)\)\s*$/.exec(translation);
  if (ev) {
    lineEvidence.push(`${label.trim()}: ${ev[1].trim()}`);
    translation = translation.slice(0, ev.index).trim();
  }
  const signs = lineSigns(`${tpl} ${label}`, translit, expected);
  return [{ label: label.trim(), line: { side, translit, signs, translation, fact: factOf(tpl, label.trim(), side, translit, translation) } }];
}
/** Sign ids of a Learnable signs cell, in order, ignoring ids inside a parenthetical note. */
function idsOutsideNotes(cell: string): string[] {
  return idsIn(cell.replace(/\([^)]*\)/g, ""), "sign");
}

const out: Template[] = [];
const skipped: string[] = [];
function build(sec: Section, rows: string[][], id = sec.id, slug = sec.slug, extraNote: string[] = []): Template {
  const lines: Line[] = [];
  const optional: string[] = [];
  lineEvidence = [];
  for (const r of rows) {
    if (/\(optional\)/.test(r[0])) {
      optional.push(`${r[0].trim()}: ${r[1].trim()} — ${prose(r[3])}`);
      continue;
    }
    for (const b of rowLines(slug, r)) lines.push(b.line);
  }
  const slots: Record<string, string> = {};
  const builtin = new Set(["day", "month", "yearname"]);
  for (const l of lines) {
    for (const m of `${l.translit} ${l.translation}`.matchAll(/\{([a-z0-9_]+)\}/g)) {
      if (!builtin.has(m[1]) && !slots[m[1]]) slots[m[1]] = slotType(slug, m[1]);
    }
  }
  const [kind, loan_type] = KIND[slug] ?? [];
  if (!kind) throw new Error(`no kind for ${slug}`);
  const evidence = prose(sec.fields["Evidence"] ?? "");
  const note = [
    `${sec.title}`,
    ...Object.entries(sec.fields).filter(([k]) => k !== "Evidence").map(([k, v]) => `${k}: ${prose(v)}`),
    ...(lineEvidence.length ? [`Line evidence: ${lineEvidence.join(" | ")}`] : []),
    ...(optional.length ? [`Optional lines (not rendered; §3.8 has no optional line): ${optional.join(" | ")}`] : []),
    ...extraNote,
  ];
  const text_defaults: Record<string, { translit: string; gloss: string }> = {};
  for (const [slot, type] of Object.entries(slots)) {
    if (type !== "text" || NAME_SLOT.test(slot)) continue;
    text_defaults[slot] = TEXT_DEFAULTS.get(slot) ?? (() => { throw new Error(`${id}: text slot {${slot}} has no default in "Text slots"`); })();
  }
  const t: Template = { id, kind, ...(loan_type ? { loan_type } : {}), slots, ...(Object.keys(text_defaults).length ? { text_defaults } : {}), lines, mark: markOf(evidence, "invented"), source: `tablets.md: ${evidence}`, note: note.map((x) => x.replace(/\.$/, "")).join(". ") };
  return t;
}

for (const sec of sections) {
  if (!sec.layout) { skipped.push(`${sec.id}: no layout table in tablets.md`); continue; }
  out.push(build(sec, sec.layout.rows));
  if (sec.slug === "barley_loan") {
    const rows = sec.layout.rows;
    const penalty = rows.findIndex((r) => r[0].trim() === "obv. 6");
    if (penalty < 0) throw new Error("barley_loan has no obv. 6 penalty line");
    const interest = silverRow("obv. 3");
    out.push(build(sec, rows.map((r, i) => (i === penalty ? interest : r)), "tablet.barley_loan_interest", "barley_loan_interest",
      ["Rendered per tablets.md: the barley loan at 33⅓% interest (hubullum) uses the barley layout with its penalty line replaced by the silver loan's interest line (obv. 3)"]));
    out.push(build(sec, rows.filter((_, i) => i !== penalty), "tablet.simple_loan", "simple_loan",
      ["Rendered per tablets.md: a plain loan with no penalty line (simple) uses \"the barley or silver layout without that line\"; the barley layout without its penalty line (obv. 6) is used here (the choice is not stated)"]));
  }
}

writeData("tablet_templates.json", out);
console.log(`tablet_templates.json: ${out.length} templates`);
if (skipped.length) console.log(`not rendered:\n  ${skipped.join("\n  ")}`);
