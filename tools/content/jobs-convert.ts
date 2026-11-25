// Renders docs/world/jobs.md into src/back-to-ur/content/data/jobs.json (engine §3.9, §18).
// Run from the repository root: npx tsx tools/content/jobs-convert.ts
//
// Reads: docs/world/jobs.md (commissions, Machine data tables, errands), docs/world/places.md
// (which district each place is in), docs/world/laws.md (law ids, their citations and their
// "Game use" column). Follows jobs.md "Machine data"; where a cell needs judgment the choice
// is in jobs.md itself (the Clues and Job tablets tables), never in the JSON by hand.
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "../..");
const W = (f: string) => readFileSync(resolve(ROOT, "docs/world", f), "utf8");
const OUT = resolve(ROOT, "src/back-to-ur/content/data/jobs.json");


type Variant = "sound" | "void" | "false";
type Texts = Partial<Record<Variant | "all", string>>;
type Method = "read" | "consult_scribe" | "ask_witness" | "check_date" | "visit_debtor" | "check_seal" | "examine";
interface Clue { method: Method; target: string | null; texts: Texts }
interface Date_ { yearname: string; month: number; day: number }
type Json = Record<string, unknown>;

const VARIANTS: Variant[] = ["sound", "void", "false"];
const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };

// ---------- helpers ----------
const fail = (m: string): never => { throw new Error(m); };
function tableRows(block: string): string[][] {
  return block.split("\n").filter((l) => l.startsWith("|") && !/^\|[-| ]+\|$/.test(l))
    .map((l) => splitCells(l));
}
function splitCells(line: string): string[] {
  // split on | outside backticks
  const cells: string[] = [];
  let cur = "", tick = false;
  for (const ch of line.trim().slice(1, -1)) {
    if (ch === "`") tick = !tick;
    if (ch === "|" && !tick) { cells.push(cur.trim()); cur = ""; } else cur += ch;
  }
  cells.push(cur.trim());
  return cells;
}
function splitTop(s: string, sep = ";"): string[] {
  const out: string[] = [];
  let depth = 0, quote = false, cur = "";
  for (const ch of s) {
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (ch === "\"") quote = !quote;
    if (ch === sep && depth === 0 && !quote) { out.push(cur.trim()); cur = ""; } else cur += ch;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}
function parseDate(s: string, defaultYear?: number): Date_ {
  const m = s.match(/(\d+)\/([IVX]+)(?:\/Si (\d+))?/) ?? fail(`bad date ${s}`);
  const year = m[3] ? Number(m[3]) : defaultYear ?? fail(`no year in ${s}`);
  return { yearname: `yearname.si${year}`, month: ROMAN[m[2]] ?? fail(`bad month ${m[2]}`), day: Number(m[1]) };
}
function gameDay(d: Date_): number {
  const y = Number(d.yearname.replace("yearname.si", ""));
  const pd = d.day === 1 ? 1 : d.day <= 8 ? 2 : d.day <= 15 ? 3 : 4;
  return (y * 12 + d.month - 1) * 4 + pd;
}
const ids = (s: string, kind: string) => [...s.matchAll(new RegExp("`(" + kind + "\\.[a-z0-9_]+)`", "g"))].map((m) => m[1]);
const stripQuotes = (s: string) => s.replace(/^"(.*)"$/s, "$1");

// ---------- places.md: place → district ----------
const placeDistrict: Record<string, string> = {};
{
  let district = "";
  for (const l of W("places.md").split("\n")) {
    const d = l.match(/^## `(district\.[a-z0-9_]+)`/);
    if (d) district = d[1];
    const p = l.match(/^\| `(place\.[a-z0-9_]+)` \| [a-z]+ \| \*\*/);
    if (p && district) placeDistrict[p[1]] = district;
  }
}

// ---------- laws.md: citations and game use ----------
interface LawRef { id: string; code: string | null; from: number; to: number; uses: string[]; title: string }
const laws: LawRef[] = [];
for (const l of W("laws.md").split("\n")) {
  if (!l.startsWith("| `law.")) continue;
  const c = splitCells(l);
  if (c.length < 6) continue; // the consequence-key table
  const id = c[0].replace(/`/g, "");
  const title = c[1];
  const sec = title.match(/^(LH|LE|AṢ|LU) §§?(\d+)(?:–(\d+))?/);
  laws.push({ id, code: sec?.[1] ?? null, from: sec ? Number(sec[2]) : 0, to: sec ? Number(sec[3] ?? sec[2]) : 0, uses: ids(c[5], "job"), title });
}
// Named rules cited in words rather than by paragraph (laws.md titles and texts).
const LAW_PHRASES: [RegExp, string][] = [
  [/year-8 edict/, "law.edict_si8"],
  [/accession edict/, "law.edict_accession"],
  [/AṢ capital clause/, "law.as_capital"],
  [/after the decree of the king/, "law.after_decree"],
  [/to be broken when found/, "law.lost_tablet"],
  [/content of the stela/, "law.stela_penalty"],
  [/distraint/i, "law.distraint"],
];
function lawsCited(jobId: string, text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/(LH|LE|AṢ|LU) §§?(\d+)(?:–(\d+))?/g)) {
    const from = Number(m[2]), to = Number(m[3] ?? m[2]);
    for (const lw of laws) if (lw.code === m[1] && lw.from <= to && lw.to >= from) out.add(lw.id);
  }
  for (const id of ids(text, "law")) out.add(id);
  for (const [re, id] of LAW_PHRASES) if (re.test(text)) out.add(id);
  for (const lw of laws) if (lw.uses.includes(jobId)) out.add(lw.id);
  return [...out].sort();
}

// ---------- jobs.md ----------
const md = W("jobs.md");
const machineStart = md.indexOf("## Machine data");
const commissionsMd = md.slice(md.indexOf("## Commissions"), machineStart);
const machineMd = md.slice(machineStart, md.indexOf("## Tutorial errands"));
const errandsMd = md.slice(md.indexOf("## Tutorial errands"));

// Machine data: commissions table
const machineRows: Record<string, string[]> = {};
for (const r of tableRows(machineMd.slice(machineMd.indexOf("| Job |"), machineMd.indexOf("`job.temple_silver` is a debt job")))) {
  if (r[0].startsWith("`job.")) machineRows[r[0].replace(/`/g, "")] = r;
}
const debtClaimText = (machineMd.match(/its claim text becomes "([^"]+)"/)?.[1] ?? fail("debt claim text not found")).replace(/\s+/g, " ");
const errandMachine: Record<string, string[]> = {};
{
  const errandsMachine = machineMd.slice(machineMd.indexOf("| Errand |"));
  const end = errandsMachine.indexOf("**Errand returns**");
  for (const r of tableRows(end >= 0 ? errandsMachine.slice(0, end) : errandsMachine)) if (r[0].startsWith("`job.")) errandMachine[r[0].replace(/`/g, "")] = r;
}

// Machine data: the Clues table (one row per clue) and the Job tablets table.
const cluesMd = md.slice(md.indexOf("### Clues"), md.indexOf("### Job tablets"));
const tabletsMd = md.slice(md.indexOf("### Job tablets"), md.indexOf("**Errands**"));
const unquote = (t: string) => t.replace(/^"(.*)"$/s, "$1");
const clueRows: Record<string, Clue[]> = {};
for (const r of tableRows(cluesMd.slice(cluesMd.indexOf("| Job |")))) {
  if (!r[0].startsWith("`job.")) continue;
  const id = r[0].replace(/`/g, "");
  const method = r[1] as Method;
  if (!["read", "consult_scribe", "ask_witness", "check_date", "visit_debtor", "check_seal", "examine"].includes(method)) fail(`${id}: bad clue method ${method}`);
  const target = r[2] === "—" ? null : (r[2].match(/^`((?:person|place|tablet)\.[a-z0-9_]+)`$/)?.[1] ?? fail(`${id}: bad clue target ${r[2]}`));
  const texts: Texts = {};
  (["all", "sound", "void", "false"] as const).forEach((k, i) => { if (r[3 + i] !== "—") texts[k] = unquote(r[3 + i]); });
  (clueRows[id] ??= []).push({ method, target, texts });
}
const tabletRows: Record<string, { slots: Record<string, Json>; dates: Record<string, Date_> }> = {};
function slotValue(v: string): unknown {
  const written = v.match(/^`([^`]+)` = "([^"]+)"$/);
  if (written) return { translit: written[1], gloss: written[2] };
  const id = v.match(/^`([a-z]+\.[a-z0-9_]+)`$/);
  if (id) return id[1];
  if (/^\d+$/.test(v)) return Number(v);
  return unquote(v);
}
for (const r of tableRows(tabletsMd.slice(tabletsMd.indexOf("| Job |")))) {
  if (!r[0].startsWith("`job.")) continue;
  const id = r[0].replace(/`/g, "");
  const e = (tabletRows[id] ??= { slots: {}, dates: {} });
  const variants = r[1].split(",").map((x) => x.trim());
  for (const v of variants) if (!["all", "sound", "void", "false"].includes(v)) fail(`${id}: bad tablet variant ${v}`);
  if (r[2] !== "—") {
    const m = r[2].match(/^(\d+)\/([IVX]+)\/`(yearname\.[a-z0-9_]+)`$/) ?? fail(`${id}: bad tablet date ${r[2]}`);
    for (const v of variants) e.dates[v] = { yearname: m[3], month: ROMAN[m[2]], day: Number(m[1]) };
  }
  if (r[3] !== "—") for (const part of r[3].split(";")) {
    const m = part.trim().match(/^`([a-z_]+)` (.+)$/) ?? fail(`${id}: bad slot ${part}`);
    for (const v of variants) (e.slots[v] ??= {})[m[1]] = slotValue(m[2].trim()) as Json;
  }
}
// people.md: display names for the success beat
const personName: Record<string, string> = {};
for (const m of W("people.md").matchAll(/^### `(person\.[a-z0-9_]+)` — ([^,\n]+)/gm)) personName[m[1]] = m[2].trim();

function parseClaim(cell: string, notes: string[]): Json {
  const [kind, against, subject, amount] = cell.split(";").map((s) => s.trim());
  const claim: Json = { kind };
  const person = against.match(/^`(person\.[a-z0-9_]+)`$/);
  const role = against.match(/^role `([a-z0-9_]+)`$/);
  if (person) claim.against = person[1];
  else if (role) claim.against = `role:${role[1]}`;
  else { claim.against = null; if (against !== "—") notes.push(`Claim against: ${against.replace(/^— \((.*)\)$/, "$1")}.`); }
  claim.subject = subject === "—" ? null : (subject.match(/^`([a-z]+\.[a-z0-9_]+)`$/)?.[1] ?? fail(`bad subject ${subject}`));
  if (amount !== "—") {
    const a = amount.match(/^(\d+)(?:–(\d+))?$/) ?? fail(`bad amount ${amount}`);
    claim.amount = { min: Number(a[1]), max: Number(a[2] ?? a[1]) };
  }
  return claim;
}
function parseReward(cell: string, notes: string[]): Json {
  const g = cell.match(/^grains (\d+)(.*)$/);
  const p = cell.match(/^percent (\d+)(.*)$/);
  const gd = cell.match(/^goods `((?:good|item)\.[a-z0-9_]+)` ×(\d+)(.*)$/);
  const rest = (g?.[2] ?? p?.[2] ?? gd?.[3] ?? "").trim();
  if (rest) notes.push(`Reward (machine data): ${cell}.`);
  if (g) return { grains: Number(g[1]) };
  if (p) return { percent: Number(p[1]) };
  if (gd) return { goods: [{ good: gd[1], qty: Number(gd[2]) }] };
  return fail(`bad reward ${cell}`);
}

const jobs: Json[] = [];
const sections = commissionsMd.split(/\n### /).slice(1);
for (const sec of sections) {
  const head = sec.match(/^`(job\.[a-z0-9_]+)` — (.+)$/m) ?? fail(`bad heading ${sec.slice(0, 40)}`);
  const [, id, title] = head;
  const f: Record<string, string> = {};
  for (const r of tableRows(sec)) if (r[0] !== "Field") f[r[0]] = r[1];
  const m = machineRows[id] ?? fail(`${id}: no machine data row`);
  const notes: string[] = [];
  const mode = m[1] as "scripted" | "debt";

  // giver
  const giver = id === "job.partnership_dissolved" ? "person.amat_ninsun" : ids(f.Giver, "person")[0] ?? fail(`${id}: no giver`);
  if (f.Giver !== `\`${giver}\``) notes.push(`Giver: ${f.Giver}.`);

  // where and when
  const ww = f["Where and when"];
  const place = ids(ww, "place")[0] ?? fail(`${id}: no place`);
  const from = parseDate(ww.match(/from ([^ ,]+\/Si \d+)/)?.[1] ?? fail(`${id}: no from`));
  const untilS = ww.match(/(?:until|to) (\d+\/[IVX]+\/Si \d+)/)?.[1];
  const available: Json = { from };
  if (untilS) available.until = parseDate(untilS);
  available.district = placeDistrict[place] ?? fail(`${id}: no district for ${place}`);
  const extra = ww.replace(/^`place\.[a-z0-9_]+`; /, "").replace(/from \S+\/Si \d+/, "").replace(/(?:until|to) \S+\/Si \d+/, "").replace(/^[\s,]+|[\s,]+$/g, "");
  const recur = ww.match(/recurs once in Si (\d+)/);
  if (recur) available.again = { ...from, yearname: `yearname.si${recur[1]}` };
  const extraLeft = extra.replace(/recurs once in Si \d+/, "").replace(/^[\s,]+|[\s,]+$/g, "");
  if (extraLeft) notes.push(`Where and when: ${ww}.`);
  let deadline = 16;
  if (available.until) deadline = Math.max(16, gameDay(available.until as Date_) - gameDay(from));

  // variants and weights
  const vText: Partial<Record<Variant, string>> = {};
  const vWeight: Partial<Record<Variant, number>> = {};
  for (const vm of f.Variants.matchAll(/\*\*(sound|void|false)\*\* \(([\d.]+)\): (.*?)(?= \*\*(?:sound|void|false)\*\* \(|$)/gs)) {
    vText[vm[1] as Variant] = vm[3].trim();
    vWeight[vm[1] as Variant] = Math.round(Number(vm[2]) * 1000);
  }
  const [ws, wv, wf] = m[3].split("/").map((s) => Number(s.trim()));
  // Machine data: "truth_weights are the Variants' weights ×1000 (listed below)". The Variants
  // cell is the source; a table that disagrees is reported (issue WEIGHTS_ISSUE) and noted.
  const table = { sound: ws, void: wv, false: wf };
  const truth_weights = { sound: vWeight.sound ?? fail(`${id}: no sound weight`), void: vWeight.void ?? fail(`${id}: no void weight`), false: vWeight.false ?? fail(`${id}: no false weight`) };
  if (VARIANTS.some((v) => table[v] !== truth_weights[v])) {
    fail(`${id}: Machine data weights ${m[3]} differ from Variants ${truth_weights.sound} / ${truth_weights.void} / ${truth_weights.false} (jobs.md says they agree)`);
  }

  // template cell
  const tcell = m[4];
  const template = ids(tcell, "tablet")[0] ?? null;
  const tRest = tcell.replace(/^`tablet\.[a-z0-9_]+`/, "").replace(/^—/, "").trim();

  const job: Json = { id, title: title.trim(), claim_text: mode === "debt" ? debtClaimText : stripQuotes(f.Claim), giver, mode };
  job.claim = parseClaim(m[2], notes);
  job.truth_weights = truth_weights;
  if (mode === "debt") {
    const lt = tRest.match(/`loan_types` ((?:`[a-z_]+`(?:, )?)+)/);
    const vr = tRest.match(/`void_reasons` ((?:`[a-z_]+`(?:, )?)+)/);
    const fk = tRest.match(/`false_kinds` ((?:`[a-z_]+`(?:, )?)+)/);
    const list = (x: RegExpMatchArray | null) => x ? [...x[1].matchAll(/`([a-z_]+)`/g)].map((y) => y[1]) : [];
    job.loan_types = list(lt);
    job.void_reasons = list(vr);
    job.false_kinds = list(fk);
    const dated = tRest.split(";")[0].replace(/^,\s*/, "").trim();
    if (dated) notes.push(`Tablet: ${dated}.`);
    notes.push(`Original claim: ${f.Claim}`);
    notes.push(`Variants (the record's case, kept as a note): ${f.Variants.replace(/\*\*/g, "")}`);
    notes.push(`Investigate: ${f.Investigate}`);
  } else {
    job.variants = { sound: vText.sound, void: vText.void, false: vText.false };
    if (tRest) notes.push(`Tablet (machine data): ${tRest.replace(/^\((.*)\)$/, "$1")}.`);
    job.clues = clueRows[id] ?? fail(`${id}: no rows in the Clues table`);
  }
  job.template = template;
  const tb = tabletRows[id];
  if (tb && Object.keys(tb.slots).length) job.tablet = tb.slots;
  if (tb && Object.keys(tb.dates).length) job.tablet_date = tb.dates;
  if (tb && !template) fail(`${id}: Job tablets row but no template`);
  const lawList = lawsCited(id, `${f["Historical basis"]} ${f.Consequences}`);
  if (lawList.length) job.laws = lawList;
  job.reward = parseReward(m[5], notes);
  job.beats = { success: stripQuotes(f["When it is done"] ?? fail(`${id}: no "When it is done" row`)) };
  job.available = available;
  job.deadline_days = deadline;
  job.mark = "inferred";
  job.source = `jobs.md: ${f["Historical basis"]}`;
  notes.push(`Lawful resolutions: ${f["Lawful resolutions"]}`);
  notes.push(`Unlawful resolutions: ${f["Unlawful resolutions"]}`);
  notes.push(`Consequences: ${f.Consequences}`);
  notes.push(`Reward: ${f.Reward}`);
  job.note = notes.join(" ");
  jobs.push(job);
}
function cap(s: string): string { return s.charAt(0).toUpperCase() + s.slice(1); }

// ---------- errands ----------
function parseGoal(cell: string): Json {
  const action = cell.match(/^`([a-z_]+)`/)?.[1] ?? fail(`bad goal ${cell}`);
  const params: Json = {};
  const body = cell.replace(/^`[a-z_]+`/, "").replace(/\([^)]*\)/g, "");
  // goods handed over: "`item.bread` ×2, `item.beer_bowl` or `good.beer` ×1" (engine §16; "a or b" accepts either)
  const listed = [...body.matchAll(/((?:`(?:good|item)\.[a-z0-9_]+`(?: or )?)+) ×(\d+)/g)];
  if (listed.length) {
    params.goods = listed.map((m) => ({ good: [...m[1].matchAll(/`((?:good|item)\.[a-z0-9_]+)`/g)].map((x) => x[1]).join("|"), qty: Number(m[2]) }));
    for (const x of body.matchAll(/`(person\.[a-z0-9_]+)`/g)) params.person = x[1];
    return { action, params };
  }
  for (const x of body.matchAll(/`(person\.[a-z0-9_]+)`/g)) params.person = x[1];
  for (const x of body.matchAll(/`((?:good|item)\.[a-z0-9_]+)`/g)) params.good = x[1];
  for (const x of body.matchAll(/`(remedy\.[a-z0-9_]+)`/g)) params.remedy = x[1];
  for (const x of body.matchAll(/`(place\.[a-z0-9_]+)`/g)) params.place = x[1];
  for (const x of body.matchAll(/`([a-z_]+)` ≥ (\d+)/g)) params[x[1]] = Number(x[2]);
  for (const x of body.matchAll(/`([a-z_]+): ([a-z0-9_.]+)`/g)) params[x[1]] = x[2];
  return { action, params };
}
// Errand returns: goods and tablets handed back when the errand is done (engine §16)
const returnsMd = machineMd.slice(machineMd.indexOf("**Errand returns**"));
const returnRows: { errand: string; goods: { good: string; qty: number }[]; tablet: Json | null }[] = [];
if (machineMd.includes("**Errand returns**")) for (const r of tableRows(returnsMd.slice(returnsMd.indexOf("| Errand |")))) {
  if (!r[0].startsWith("`job.")) continue;
  const goods = r[1] === "—" ? [] : [...r[1].matchAll(/`((?:good|item)\.[a-z0-9_]+)` ×(\d+)( eaten)?/g)].map((m) => ({ good: m[1], qty: Number(m[2]), ...(m[3] ? { eaten: true } : {}) }));
  let tablet: Json | null = null;
  if (r[2] !== "—" && r[2] !== "") {
    const template = r[2].match(/`(tablet\.[a-z0-9_]+)`/)?.[1] ?? fail(`${r[0]}: bad returned tablet ${r[2]}`);
    const m = r[3].match(/^(\d+)\/([IVX]+)\/`(yearname\.[a-z0-9_]+)`$/) ?? fail(`${r[0]}: bad returned tablet date ${r[3]}`);
    const slots: Json = {};
    for (const part of r[4].split(";")) {
      const x = part.trim().match(/^`([a-z_]+)` (.+)$/) ?? fail(`${r[0]}: bad slot ${part}`);
      slots[x[1]] = slotValue(x[2].trim()) as Json;
    }
    tablet = { template, date: { yearname: m[3], month: ROMAN[m[2]], day: Number(m[1]) }, slots };
  }
  returnRows.push({ errand: r[0].replace(/`/g, ""), goods, tablet });
}
const errandTable = tableRows(errandsMd.slice(errandsMd.indexOf("| Id |")));
const header = errandTable[0];
const col = (name: string) => header.indexOf(name);
for (const r of errandTable.slice(1)) {
  const id = r[0].replace(/`/g, "");
  const mrow = errandMachine[id] ?? fail(`${id}: no errand machine row`);
  const giver = ids(r[col("Giver")], "person")[0] ?? fail(`${id}: no giver`);
  const notes: string[] = [];
  if (r[col("Giver")] !== `\`${giver}\``) notes.push(`Giver: ${r[col("Giver")]}.`);
  notes.push(`Where and when: ${r[col("Where and when")]}.`);
  notes.push(`What the player does: ${r[col("What the player does")]}.`, `Teaches: ${r[col("Teaches")]}.`);
  const rewardCell = r[col("Reward")];
  const reward = /^\d+$/.test(rewardCell) ? { grains: Number(rewardCell) } : { grains: 0 };
  // a reward written as someone's words is the success beat, said as it is done (engine §16)
  const beat = /^[^":]+: "/.test(rewardCell) ? rewardCell : null;
  if (!/^\d+$/.test(rewardCell) && !beat) notes.push(`Reward: ${rewardCell}.`);
  const goalNote = mrow[2].match(/\(([^)]*)\)/)?.[1];
  if (goalNote) notes.push(`Goal: ${goalNote}.`);
  const basis = r[col("Basis")];
  const mark = /^invented/.test(basis) ? "invented" : "inferred";
  const job: Json = {
    id, title: r[col("Errand")], claim_text: stripQuotes(r[col("What the giver says")]), giver, mode: "errand",
    goal: parseGoal(mrow[2]), offer_on: mrow[1].replace(/`/g, ""), reward, mark,
  };
  // marks: where the goal can be done when the goal names no place or person (§16)
  const marks = [...(mrow[3] ?? "").matchAll(/`((?:place|person)\.[a-z0-9_]+)`/g)].map((x) => x[1]);
  if (marks.length) job.marks = marks;
  const call = (mrow[4] ?? "—").trim();
  if (call !== "—" && call) job.call = stripQuotes(call);
  if (beat) job.beats = { success: beat };
  const ret = returnRows.filter((x) => x.errand === id);
  if (ret.length) job.returns = { goods: ret.flatMap((x) => x.goods), tablets: ret.filter((x) => x.tablet).map((x) => x.tablet!) };
  if (mark !== "invented") job.source = `jobs.md: ${basis}`;
  job.note = notes.join(" ");
  jobs.push(job);
}

writeFileSync(OUT, JSON.stringify(jobs, null, 1) + "\n");
const count = (k: string) => jobs.filter((j) => j.mode === k).length;
console.log(`jobs.json: ${jobs.length} jobs (${count("scripted")} scripted, ${count("debt")} debt, ${count("errand")} errands)`);
for (const j of jobs) if (j.mode === "scripted") {
  const cl = j.clues as Clue[];
  const missing = VARIANTS.filter((v) => (j.truth_weights as Record<Variant, number>)[v] > 0 && !cl.some((c) => c.texts[v] || c.texts.all));
  if (missing.length) console.log(`  ${j.id}: no clue for ${missing.join(", ")}`);
}
