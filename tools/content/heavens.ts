// Renders docs/world/heavens.md into src/back-to-ur/content/data/powers.json and remedies.json
// (engine §3.14). The ghost and monster reports and the dream texts of heavens.md are rendered by
// tools/content/events.ts (into rumours.json and events.json).
//
// powers: Power → name; "Who they are …" → spheres; Where → places (place ids; other words → note);
// kind from the sentence under the remedies Machine data; Evidence → mark and source.
// remedies: the Machine data table gives kind, deity, domain, cost and moments; the "Names and words"
// table gives name and words (what the player reads); the main table gives places (Where), mark and
// source (Evidence); What it is, Who provides it and the rest go to note.
// Divination answers and their valence come from "Divination answers and dream texts".
// Run: npx tsx tools/content/heavens.ts

import { DOMAIN_IDS, assertNoDomain, idOf, idsIn, markOf, prose, readWorld, rowObj, tableWithHeader, writeData } from "./goods-signs-lib.ts";
import { playerSource } from "./citations.ts";

const md = readWorld("heavens.md");

// ---------- powers ----------
const kindSentence = /Powers' `kind`: `god` for every power except `(power\.[a-z_]+)` \(`([a-z]+)`\)/.exec(md);
if (!kindSentence) throw new Error("heavens.md: powers' kind sentence not found");
const powersT = tableWithHeader(md, "Id", "Power", "Who they are to the people of Ur", "Where", "Evidence");
const powers = powersT.rows.map((r) => {
  const o = rowObj(powersT, r);
  const id = idOf(o["Id"]);
  const places = idsIn(o["Where"], "place");
  const whereRest = prose(o["Where"].replace(/`place\.[a-z0-9_]+`,?\s*/g, "")).replace(/^(and|,)\s*/, "");
  const evidence = prose(o["Evidence"]);
  const p = {
    id,
    name: prose(o["Power"]),
    kind: id === kindSentence[1] ? kindSentence[2] : "god",
    spheres: prose(o["Who they are to the people of Ur"]),
    places,
    mark: markOf(evidence, "inferred"),
    source: playerSource(evidence),
    ...(whereRest ? { note: `Where: ${prose(o["Where"])}` } : {}),
  };
  assertNoDomain(id, p);
  return p;
});
writeData("powers.json", powers);

// ---------- divination answers ----------
const answersT = tableWithHeader(md, "Kind", "Answers (the diviner speaks in \"If ... then ...\" form)");
const answerTexts = new Map<string, string[]>();
for (const r of answersT.rows) answerTexts.set(r[0].trim(), [...r[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]));
const valencePara = /\*\*Valence\*\*([\s\S]*?)\n\n/.exec(md)?.[1].replace(/\s+/g, " ");
if (!valencePara) throw new Error("heavens.md: Valence paragraph not found");
const ANSWER_KIND: Record<string, string> = {};
// "These answers are the `answers` of `remedy.extispicy`, `remedy.oil_omen` and `remedy.dream_reading`."
{
  const m = /These answers are the `answers` of `(remedy\.[a-z_]+)`, `(remedy\.[a-z_]+)` and `(remedy\.[a-z_]+)`/.exec(valencePara);
  if (!m) throw new Error("heavens.md: answers sentence not found");
  const kinds = [...answerTexts.keys()];
  [m[1], m[2], m[3]].forEach((rid, i) => (ANSWER_KIND[rid] = kinds[i]));
}
function valences(kind: string, texts: string[]): ("favourable" | "unfavourable")[] {
  const seg = new RegExp(`${kind}(?: \\([^)]*\\))? — (.*?)(?=(?:Liver|Oil|Dreams)(?: \\([^)]*\\))? — |These answers|$)`).exec(valencePara!);
  if (!seg) throw new Error(`no valence for ${kind}`);
  const out: (("favourable" | "unfavourable") | undefined)[] = texts.map(() => undefined);
  const s = seg[1];
  if (/the first answer/.test(s)) {
    const m = /the first answer[^.;]*? is (favourable|unfavourable)/.exec(s);
    if (m) out[0] = m[1] as "favourable";
  }
  for (const m of s.matchAll(/((?:"[^"]+"(?:,| and)?\s*)+)(favourable|unfavourable)/g)) {
    for (const q of m[1].matchAll(/"([^"]+)"/g)) {
      const i = texts.findIndex((t) => t.includes(q[1]));
      if (i < 0) throw new Error(`${kind}: no answer contains "${q[1]}"`);
      out[i] = m[2] as "favourable";
    }
  }
  const rest = /the other (?:two|three|four) (favourable|unfavourable)/.exec(s);
  if (rest) out.forEach((v, i) => { if (!v) out[i] = rest[1] as "favourable"; });
  if (out.some((v) => !v)) throw new Error(`${kind}: valence not stated for every answer`);
  return out as ("favourable" | "unfavourable")[];
}

// ---------- remedies ----------
const mainT = tableWithHeader(md, "Id", "What it is", "Who provides it", "Where", "Cost", "Evidence");
const machineT = tableWithHeader(md, "Remedy", "`kind`", "`deity`", "`domain`", "`cost`", "`moments`");
const wordsTable = tableWithHeader(md, "Remedy", "Name shown", "Words");
const wordsT = new Map(wordsTable.rows.map((r) => { const o = rowObj(wordsTable, r); return [idOf(o["Remedy"]), { name: prose(o["Name shown"]), words: prose(o["Words"]) }] as const; }));
const main = new Map<string, Record<string, string>>();
const notRemedies: string[] = [];
for (const r of mainT.rows) {
  const o = rowObj(mainT, r);
  if (!/^`remedy\./.test(o["Id"])) { notRemedies.push(prose(o["Id"])); continue; }
  main.set(idOf(o["Id"]), o);
}
const remedies = machineT.rows.map((r) => {
  const m = rowObj(machineT, r);
  const id = idOf(m["Remedy"]);
  const o = main.get(id);
  if (!o) throw new Error(`${id}: in machine data but not in the remedies table`);
  const what = prose(o["What it is"]);
  const shown = wordsT.get(id);
  if (!shown) throw new Error(`${id}: no row in the "Names and words" table`);
  const name = shown.name;
  const deityIds = idsIn(m["`deity`"], "power");
  const domainM = /^`([a-z_]+)`$/.exec(m["`domain`"].trim());
  const domain = domainM ? domainM[1] : m["`domain`"].trim() === "null" ? null : (() => { throw new Error(`${id}: domain "${m["`domain`"]}"`); })();
  if (domain && !DOMAIN_IDS.includes(domain)) throw new Error(`${id}: unknown domain ${domain}`);
  // cost: "grains N", "goods `good.x` ×N [unit]" joined by commas
  const cost = { grains: 0, goods: [] as { good: string; qty: number }[] };
  for (const part of m["`cost`"].split(",")) {
    const g = /grains (\d+)/.exec(part);
    const gd = /goods `((?:good|item)\.[a-z_]+)` ×(\d+)/.exec(part);
    if (g) cost.grains = Number(g[1]);
    else if (gd) cost.goods.push({ good: gd[1], qty: Number(gd[2]) });
    else throw new Error(`${id}: cost part "${part}"`);
  }
  const momentsCell = m["`moments`"].trim();
  const notes: string[] = [];
  let moments: number;
  if (/^\d+$/.test(momentsCell)) moments = Number(momentsCell);
  else {
    moments = 0;
    notes.push(`Moments: ${prose(momentsCell)} — §3.14 moments is an integer; 0 is stored and the night's sleep is the engine's (issue #7)`);
  }
  if (deityIds.length > 1 || /\(/.test(m["`deity`"])) notes.push(`Deity: ${prose(m["`deity`"])}`);
  const whereRest = prose(o["Where"].replace(/`place\.[a-z0-9_]+`,?\s*/g, "")).replace(/^(and|,)\s*/, "");
  notes.push(`What it is: ${what}`, `Who provides it: ${prose(o["Who provides it"])}`, `Cost (heavens.md): ${prose(o["Cost"])}`);
  if (whereRest) notes.push(`Where: ${prose(o["Where"])}`);
  const evidence = prose(o["Evidence"]);
  const rem: Record<string, unknown> = {
    id,
    name,
    deity: deityIds[0],
    kind: m["`kind`"].replace(/`/g, "").trim(),
    places: idsIn(o["Where"], "place"),
    cost,
    moments,
    domain,
    words: shown.words,
  };
  const ak = ANSWER_KIND[id];
  if (ak) {
    const texts = answerTexts.get(ak)!;
    const v = valences(ak, texts);
    rem.answers = texts.map((text, i) => ({ text, valence: v[i] }));
  }
  rem.mark = markOf(evidence, "inferred");
  rem.source = playerSource(evidence);
  rem.note = notes.join(". ");
  const { domain: _d, ...rest } = rem;
  assertNoDomain(id, rest);
  return rem;
});
for (const id of main.keys()) if (!remedies.some((r) => r.id === id)) throw new Error(`${id}: in the remedies table but not in machine data`);
writeData("remedies.json", remedies);

console.log(`powers.json: ${powers.length} powers`);
console.log(`remedies.json: ${remedies.length} remedies`);
console.log(`rows of the remedies table that are not remedies (heavens.md says so): ${notRemedies.join("; ")}`);
