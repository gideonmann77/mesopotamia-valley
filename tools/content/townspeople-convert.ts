// Renders the three townspeople files (docs/world/townspeople-{quay-fields,old-quarter,precinct}.md)
// into src/back-to-ur/content/data/townspeople.json and spots.json (engine §3.20, §3.21).
//
//   npx tsx tools/content/townspeople-convert.ts
//
// Mechanical: every entry is read by tools/content/townspeople-lib.ts against the written forms of
// world townspeople.md ("Machine-readable forms"); an entry it cannot read stops the run with the
// person's id and the text. Run after places-people-convert.ts (it reads people.json and places.json
// for names and districts).

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { playerSource } from "./citations.ts";
import { DATA, WATCHES, citation, markOf, nameSigns, plain, readWorld, splitTop, writeData } from "./places-people-lib.ts";
import {
  type Change, type ContentDate, type Hook, type RawEntry, type Shape, classifyHook, knowsItems, trustDefaults, hookWords, looksTokens, parseAtEnd, parseBeats, parseChanges, parseEntries, parseForm, parseHours,
} from "./townspeople-lib.ts";

type Json = Record<string, unknown>;
const FILES: [string, Shape][] = [["townspeople-quay-fields.md", "quay"], ["townspeople-old-quarter.md", "old"], ["townspeople-precinct.md", "precinct"]];
const readData = (f: string) => JSON.parse(readFileSync(join(DATA, f), "utf8")) as Json[];

// ------------------------------------------------------------------ spots

const PALETTE_WORDS: Record<string, string> = { "wool-cream": "cream wool", "wool-brown": "brown wool", "reed-dry": "reed-yellow", madder: "madder-red", ochre: "ochre" };

function spots(): Json[] {
  const out: Json[] = [];
  for (const [file] of FILES) {
    const text = readWorld(file);
    const at = text.indexOf("\n## Spots");
    if (at < 0) throw new Error(`${file}: no "## Spots" section`);
    const sec = text.slice(at, text.indexOf("\n## ", at + 5) > 0 ? text.indexOf("\n## ", at + 5) : text.length);
    for (const line of sec.split("\n")) {
      if (!line.startsWith("| `spot.")) continue;
      const cells = line.split("|").slice(1, -1).map((c) => c.trim());
      const id = cells[0].replace(/`/g, "");
      const district = cells[1].includes("district.") ? cells[1].replace(/`/g, "") : `district.${cells[1].replace(/`/g, "")}`;
      const xy = cells[2].match(/^\(?(\d+),\s*(\d+)\)?$/);
      if (!xy) throw new Error(`${file}: ${id}: cannot read the column and row "${cells[2]}"`);
      let what = cells[cells.length - 1];
      const over = what.match(/^overflow standing place for `spot\.[a-z0-9_.]+` \((.*)\)$/);
      if (over) what = over[1];
      // the grid references and bracketed asides of the world's table are for the map maker, not shown
      what = stripAsides(plain(what)).replace(/\s*\b\d+(?:–\d+)?\/\d+(?:–\d+)?\b/g, "").replace(/\s+:/g, ":").trim();
      out.push({ id, district, x: Number(xy[1]), y: Number(xy[2]), what: what.charAt(0).toUpperCase() + what.slice(1) });
    }
  }
  return out;
}

// ------------------------------------------------------------------ names in text

const ROLES: [string, RegExp][] = [
  ["child", /\b(child|boy|girl|small son|small daughter|infant|baby|orphan)\b/i],
  ["student", /\b(pupil|student|schoolboy|apprentice scribe)\b/i],
  ["slave", /\b(slave|wardum|amtum|bondman|bondwoman|pledge)\b/i],
  ["midwife", /\bmidwife\b/i],
  ["barber", /\bbarber\b/i],
  ["diviner", /\b(diviner|seer|bārûm|dream)\b/i],
  ["fisherman", /\bfisher/i],
  ["boatman", /\b(boat|barge|ferry|caulker|sailor|crew|pole)/i],
  ["soldier", /\b(soldier|guard|colonel|sergeant|bowman|spearman|garrison|deserter)\b/i],
  ["toll_inspector", /\btoll\b/i],
  ["scribe", /\bscribe/i],
  ["merchant", /\b(merchant|trader|tamkārum|agent|dealer|seller|pedlar)\b/i],
  ["lender", /\b(lender|creditor|usurer|moneylender)\b/i],
  ["tavern_keeper", /\b(tavern|ale-wife|alewife|innkeeper)\b/i],
  ["brewer", /\bbrewer\b/i],
  ["baker", /\b(baker|bakery|oven)\b/i],
  ["cook", /\b(cook|caterer|feast)\b/i],
  ["weaver", /\b(weaver|spinner|fuller|dyer)\b/i],
  ["potter", /\bpotter\b/i],
  ["smith", /\b(smith|coppersmith|metal)\b/i],
  ["mason", /\b(mason|brick|bricklayer|builder)\b/i],
  ["craftsman", /\b(carpenter|leather|tanner|reed-mat|mat-maker|basket|seal-cutter|jeweller|craftsman|carver|wright|cobbler|ashgab)\b/i],
  ["shepherd", /\b(shepherd|herder|herdsman|drover)\b/i],
  ["gardener", /\b(gardener|grove|orchard|date|palm)\b/i],
  ["farmer", /\b(farmer|ploughman|tenant|field|sharecropper|reed-cutter|reeds?)\b/i],
  ["porter", /\b(porter|carrier|donkey|water-carrier)\b/i],
  ["priest", /\b(priest|gudu|anointer|lamenter|singer|exorcist|purifier|chanter|musician|pašīšum|kalûm|āšipum)\b/i],
  ["temple_official", /\b(doorkeeper|sweeper|steward|administrator|temple|prebend|store|zabardabbum|herald|guard of|keeper of the|of Ningal|of Nanna)\b/i],
  ["widow", /\bwidow\b/i],
  ["beggar", /\b(beggar|destitute|vagrant)\b/i],
  ["elder", /\b(elder|overseer|headman|retired)\b/i],
  ["labourer", /\b(labourer|worker|debtor|corvée|hireling|hired)\b/i],
];
function roleOf(e: RawEntry): string {
  const t = `${e.title}`;
  for (const [r, re] of ROLES) if (re.test(t)) return r;
  for (const [r, re] of ROLES) if (re.test(e.fields.get("Role")!)) return r;
  return e.sex === "f" ? "widow" : "labourer";
}

// ------------------------------------------------------------------ main

const principals = readData("people.json");
const places = readData("places.json");
const spotList = spots();
const raws: RawEntry[] = [];
for (const [file, shape] of FILES) raws.push(...parseEntries(readWorld(file), shape));

const nameOf = new Map<string, string>();
for (const p of principals) nameOf.set(p.id as string, p.name as string);
for (const e of raws) nameOf.set(e.id, e.name);
const placeName = new Map(places.map((p) => [p.id as string, p.name as string]));
const spotWhat = new Map(spotList.map((s) => [s.id as string, s.what as string]));

/** Player text: ids become names; ids of other kinds and empty brackets go; markdown goes. */
function words(id: string, s: string, speech = false): string {
  // brackets in the world's prose are the designer's asides ("(invented)", "(22/I)"): not shown (§3.19)
  let t = speech ? s : stripAsides(s);
  t = t.replace(/`(person\.[a-z0-9_]+)`/g, (_, p) => nameOf.get(p) ?? (() => { throw new Error(`${id}: unknown person ${p} in "${s.slice(0, 80)}"`); })());
  t = t.replace(/`(place\.[a-z0-9_]+)`/g, (_, p) => placeName.get(p) ?? (() => { throw new Error(`${id}: unknown place ${p}`); })());
  t = t.replace(/`(spot\.[a-z0-9_.]+)`/g, (_, p) => { const w = spotWhat.get(p); if (!w) throw new Error(`${id}: unknown spot ${p}`); return w.split(/[;:,(]/)[0].trim().replace(/^[A-Z]/, (c) => c.toLowerCase()); });
  for (const [k, v] of Object.entries(PALETTE_WORDS)) t = t.replaceAll("`" + k + "`", v);
  t = t.replace(/,?\s*`[a-z_]+\.[a-z0-9_.]+`(?: pattern)?/g, "");
  t = t.replace(/\(\s*[,;]?\s*\)/g, "").replace(/\(\s*[,;]\s*/g, "(").replace(/\s*[,;]\s*\)/g, ")");
  return plain(t).replace(/\*([^*]+)\*/g, "$1").replace(/\s+([,.;:])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

/** Drop top-level bracketed asides, keeping the sentence whole. */
function stripAsides(s: string): string {
  let depth = 0, out = "";
  for (const ch of s) {
    if (ch === "(") { depth++; continue; }
    if (ch === ")") { depth = Math.max(0, depth - 1); continue; }
    if (depth === 0) out += ch;
  }
  return out.replace(/\s+([,.;:!?])/g, "$1").replace(/\s{2,}/g, " ").trim();
}

/** A situation is shown to the player in the second person: "the player" is "you" (world townspeople.md). */
function situationWords(id: string, s: string): string {
  return words(id, s)
    .replace(/\bthe player's\b/g, "your").replace(/\bThe player's\b/g, "Your")
    .replace(/\bthe player\b/g, "you").replace(/\bThe player\b/g, "You")
    .replace(/\byou (has|is|was|does|persuades|lends|gives|carries|brings|pays|reads|finds|helps|buys|saves|presses|tells|asks|takes|speaks|keeps|refuses)\b((?: or (?:\w+))?)/g, (_, v: string, or: string) =>
      `you ${plainVerb(v)}${or ? " or " + plainVerb(or.slice(4)) : ""}`);
}

/** "carries" → "carry", "has" → "have": the verb after "you". */
function plainVerb(v: string): string {
  const irregular: Record<string, string> = { has: "have", is: "are", was: "were", does: "do" };
  if (irregular[v]) return irregular[v];
  if (/ies$/.test(v)) return v.slice(0, -3) + "y";
  if (/(ch|sh|ss|x)es$/.test(v)) return v.slice(0, -2);
  return v.replace(/s$/, "");
}

function slugOf(id: string) { return id.slice("person.".length); }

function tiesOf(e: RawEntry): Json[] {
  const out: Json[] = [];
  for (const seg of splitTop(e.fields.get("Kin and ties")!, ";").flatMap((x) => splitTop(x, ". ")).flatMap((x) => x.includes("`") && /:\s*`/.test(x) ? [x] : [x])) {
    const ids = [...seg.matchAll(/`(person\.[a-z0-9_]+)`/g)];
    if (ids.length) {
      const before = seg.slice(0, ids[0].index!).split(/[.:]\s+(?=[A-Za-z])/).pop()!.replace(/^(and|his|her|their)\s+/i, "").replace(/[,:]\s*$/, "").trim();
      const after = seg.slice(ids[0].index! + ids[0][0].length).match(/^\s*\(([^)]*)\)/);
      // the relation in plain words: ids as names, no dangling bracket, the first letter lower case
      const relation = words(e.id, before || after?.[1] || "tie").replace(/\s+/g, " ").replace(/[\s(:,]+$/, "").trim().replace(/^./, (c) => c.toLowerCase()) || "tie";
      for (const m of ids) if (m[1] !== e.id && !out.some((o) => o.person === m[1])) out.push({ relation, person: m[1] });
    }
    for (const nd of seg.matchAll(/((?:[a-z]+ )*?)([A-ZĀĒĪŪŠṢṬḪ][\wāēīūšṣṭḫʾ'-]+(?:[- ][A-ZĀĒĪŪŠṢṬḪ][\wāēīūšṣṭḫʾ'-]+)?) \((?:[^)]*\b)?not drawn\)/g)) {
      const rel = (nd[1] || "kin").trim().replace(/^(a|an|the|his|her|their|and)\s+/i, "") || "kin";
      out.push({ relation: rel.toLowerCase(), name: nd[2], drawn: false });
    }
  }
  return out;
}

function knowsOf(e: RawEntry): Json[] {
  const k = e.fields.get("Knows")!;
  const items = knowsItems(k);
  return items.map((t, i) => ({ fact: `fact_${i + 1}`, text: (() => { const w = words(e.id, t).replace(/;$/, ""); return w.charAt(0).toUpperCase() + w.slice(1).replace(/[^.!?]$/, (c) => c + "."); })() }));
}

const hookCounts: Record<string, number> = {};
const changeCounts: Record<string, number> = {};
const plainHooks: string[] = [];
const jobs = new Set(readData("jobs.json").map((j) => j.id as string));
const rites = new Set(readData("rites.json").map((j) => j.id as string));
const goods = new Set(readData("goods.json").map((j) => j.id as string));
const allPeople = new Set([...principals.map((p) => p.id as string), ...raws.map((r) => r.id)]);

const services = new Map(readData("services.json").map((j) => [j.id as string, j]));
const goodsById = new Map(readData("goods.json").map((j) => [j.id as string, j]));
const codex = new Map(readData("codex.json").map((j) => [j.id as string, j]));
const rumours = new Map(readData("rumours.json").map((j) => [j.id as string, j]));
const lessons = new Map(readData("lessons.json").map((j) => [j.id as string, j]));
const remedies = new Map(readData("remedies.json").map((j) => [j.id as string, j]));
const riteById = new Map(readData("rites.json").map((j) => [j.id as string, j]));
const jobById = new Map(readData("jobs.json").map((j) => [j.id as string, j]));
const sexOf = new Map<string, "m" | "f">();
for (const p of principals) sexOf.set(p.id as string, (p.sex as "m" | "f") ?? "m");
for (const e of raws) sexOf.set(e.id, e.sex);

const lower = (x: string) => x.replace(/\*/g, "").replace(/^(A|An|The) /, (m) => m.toLowerCase());
/** A good in words with its quantity: "a flat bread", "3 baskets of dried fish", "1 sila of sesame oil". */
function goodPhrase(id: string, qty: number): string {
  const g = goodsById.get(id);
  if (!g) return id;
  const name = (g.name as string).replace(/^A /, "").toLowerCase();
  if (g.unit === "count") {
    if (qty === 1) { const one = name.replace(/mats$/, "mat"); return /^(a|an) /.test(one) ? one : `${/^[aeiou]/.test(one) ? "an" : "a"} ${one}`; }
    const m = /^(\S+)( of .*)$/.exec(name);
    const pl = (w: string) => /(s|fish|sheep)$/.test(w) ? w : /[^aeiou]y$/.test(w) ? w.slice(0, -1) + "ies" : /(ch|sh|x)$/.test(w) ? w + "es" : w + "s";
    return `${qty} ${m ? pl(m[1]) + m[2] : name.replace(/(\S+)$/, (w) => pl(w))}`;
  }
  const unit = g.unit === "mina" && qty !== 1 ? "minas" : g.unit;
  return `${qty} ${unit} of ${name}`;
}

/** The months a beat spans (I–XII), for where a good is sold in it. */
function monthsOf(from: ContentDate, until: ContentDate | null): number[] {
  const out: number[] = [];
  const y0 = Number(from.yearname.replace("yearname.si", "")), end = until ?? { yearname: "yearname.si12", month: 2, day: 22 };
  const y1 = Number(end.yearname.replace("yearname.si", ""));
  for (let y = y0, m = from.month; y < y1 || (y === y1 && m <= end.month); m === 12 ? (m = 1, y++) : m++) out.push(m);
  return [...new Set(out)];
}
/** Places that sell a good in any of the months (places.json terms.goods). */
function soldAt(good: string, months: number[]): string[] {
  return places.filter((p) => ((p.terms as Json | undefined)?.goods as Json[] | undefined ?? []).some((g) => g.good === good && g.sells && (!g.months || (g.months as number[]).some((m) => months.includes(m)))))
    .map((p) => p.name as string);
}

const DEFAULT_FAVOUR_KINDS = new Set(["give", "bring", "deliver", "escort", "vouch", "persuade", "cite", "shelter"]);

function hookOf(e: RawEntry, n: number, text: string, form: string | undefined, beat: { from: ContentDate; until: ContentDate | null }): Json {
  let h: Hook = form ? { ...parseForm(form, e.id), text } : classifyHook(text, e.id);
  // a hook whose ids the content does not hold is plain talk (and said so)
  if (!form && ((h.job && !jobs.has(h.job)) || (h.rite && !rites.has(h.rite)) || (h.good && !goods.has(h.good)) || (h.target && !allPeople.has(h.target)))) h = { kind: "talk", text: h.text };
  if (form) h.text = text;
  if (h.kind === "talk" && !h.reason) h.reason = "no form written: the words fit no kind";
  // engine §24.5.3 defaults: a favour where nothing is written
  if (!h.reward_grains && !h.reward_goods && !h.favour && !h.no_reward && (DEFAULT_FAVOUR_KINDS.has(h.kind) || (h.kind === "hire" && h.for === "him"))) {
    h.favour = e.cls === "awilum" ? "door" : "warning";
  }
  // a wardum has no silver: his rewards are favours (engine §24.5.3)
  if (e.cls === "wardum" && h.reward_grains && !form) { delete h.reward_grains; h.favour ??= "warning"; }
  delete h.no_reward;
  // engine §24.5.6 trust and raising: the form's clauses, else the kind's defaults
  if (h.kind !== "talk") {
    const t = trustDefaults(h);
    if (t.needs) h.needs = t.needs; else delete h.needs;
    h.raise = t.raise;
  } else { delete h.needs; delete h.raise; }
  hookCounts[h.kind] = (hookCounts[h.kind] ?? 0) + 1;
  if (h.kind === "talk") plainHooks.push(`${e.id} ${n}: ${text} — ${h.reason}`);
  const months = monthsOf(beat.from, beat.until);
  const wctx = {
    person: (id: string) => (nameOf.has(id) ? { name: nameOf.get(id)!, sex: sexOf.get(id) ?? "m" } : undefined),
    place: (id: string) => (placeName.has(id) ? placeName.get(id)!.replace(/^House\b/, "the house") : undefined) ?? (spotWhat.get(id) ? words(e.id, "`" + id + "`") : id),
    good: goodPhrase,
    sold: (g: string) => soldAt(g, months),
    other: (id: string) => lower(String((services.get(id)?.name ?? (codex.get(id)?.title as string | undefined)?.replace(/^./, (c) => c.toLowerCase()) ?? (rumours.get(id) ? "what is being said" : undefined) ?? (lessons.get(id) ? codex.get(((lessons.get(id)!.codex as string[]) ?? [])[0])?.title : undefined) ?? remedies.get(id)?.name ?? riteById.get(id)?.name ?? jobById.get(id)?.title ?? id))),
  };
  const { text: t, ...fields } = h;
  const out: Json = { id: `hook.${slugOf(e.id)}_${n}`, ...fields, text: plain(t) };
  if (h.kind !== "talk") {
    const { label, goal } = hookWords(h, e.id, wctx);
    out.label = label;
    out.goal = goal;
  }
  return out;
}

const districtOf = (home: string): string => {
  if (home.startsWith("spot.")) { const s = spotList.find((x) => x.id === home); if (!s) throw new Error(`unknown spot ${home}`); return s.district as string; }
  const p = places.find((x) => x.id === home);
  if (!p) throw new Error(`unknown place ${home}`);
  return p.district as string;
};

const out: Json[] = [];
let beatCount = 0;
for (const e of raws) {
  const homeId = e.fields.get("Home")!.match(/`((?:place|spot)\.[a-z0-9_.]+)`/)?.[1];
  if (!homeId) throw new Error(`${e.id}: no place or spot in Home "${e.fields.get("Home")}"`);
  const { schedule, overrides } = parseHours(e.id, e.fields.get("Hours")!);
  const atEnd = parseAtEnd(e.atEnd);
  const evidence = e.fields.get("Evidence")!;
  const mark = markOf(evidence);
  const cite = citation(evidence.replace(/^\*\*(attested|inferred|invented)\*\*\s*[:—-]\s*/, "**$1** — "));
  let source: string | null = null;
  try { source = cite ? playerSource(cite) : null; } catch { source = null; }
  if (source) source = words(e.id, source.replace(/`?(person\.[a-z0-9_]+)`?/g, "`$1`"), true).replace(/^As /, "As ");
  const secret = e.fields.get("Secret")!;
  const beatsRaw = parseBeats(e);
  let lastHook: string | null = null;
  const beats = beatsRaw.map((b, i) => {
    const hook = b.hook ? hookOf(e, i + 1, b.hook, b.form, b) : null;
    if (hook) lastHook = hook.id as string;
    const changes: Change[] = b.change ? parseChanges(b.change, b, e.id, hook ? (hook.id as string) : lastHook) : [];
    for (const c of changes) changeCounts[c.kind] = (changeCounts[c.kind] ?? 0) + 1;
    beatCount++;
    return {
      from: b.from, until: b.until, situation: b.situation ? situationWords(e.id, b.situation) : null,
      says: {
        greet: words(e.id, b.says.greet, true), news: words(e.id, b.says.news, true), self: words(e.id, b.says.self, true),
        ...(b.says.alt ? { alt: { hook: lastHook ?? (() => { throw new Error(`${e.id} beat ${i + 1}: two ways to say a line but no request before it`); })(), ...Object.fromEntries(Object.entries(b.says.alt).map(([k, v]) => [k, words(e.id, v!, true)])) } } : {}),
      },
      changes: changes.map((c) => ({ ...c, text: words(e.id, c.text) })),
      hook,
    };
  });
  const display = e.name;
  const signName = display.replace(/ (?:son|daughter) of .*$/, "").replace(/ the .*$/, "");
  out.push({
    id: e.id, name: display, name_signs: nameSigns(signName, e.sex), father: e.father, sex: e.sex, class: e.cls, role: roleOf(e),
    home: homeId, faction: e.faction, leader: false,
    schedule: Object.fromEntries(WATCHES.map((w) => [w, schedule[w]])),
    schedule_overrides: overrides,
    traits: { honesty: 50, piety: 50, temper: 50 },
    household: { income_grains: 0, expenses_grains: 0, savings_grains: e.cls === "awilum" ? 1800 : e.cls === "mushkenum" ? 540 : 0, barley_sila: e.cls === "wardum" ? 0 : 300, harvest_income_grains: 0 },
    seal: null,
    secrets: [{ id: `${slugOf(e.id)}_secret`, text: ((x: string) => x.charAt(0).toUpperCase() + x.slice(1))(plain(secret.replace(/^\*\*(invented|attested|inferred)\*\*\s*[:—-]?\s*/, ""))), discover: [], mark: markOf(secret.match(/\*\*(attested|inferred|invented)\*\*/) ? secret : "invented") }],
    weapon: null,
    flight: atEnd.fate === "stays" ? "stay" : "kin",
    rebel_associate: false,
    aims: words(e.id, e.fields.get("Wants")!),
    knows: knowsOf(e),
    public: { appearance: words(e.id, e.fields.get("Looks")!), bio: words(e.id, e.fields.get("Role")!) },
    mark,
    ...(source ? { source } : {}),
    meaning: e.meaning, age: e.age, title: e.title, district: districtOf(homeId),
    looks: looksTokens(e.fields.get("Looks")!, e.sex, e.age),
    voice: plain(e.fields.get("Voice")!),
    ties: tiesOf(e), drawn: true,
    at_end: atEnd,
    beats,
    note: `Evidence: ${plain(evidence)}`,
  });
}

writeData("townspeople.json", out);
writeData("spots.json", spotList);
console.log(`townspeople.json: ${out.length} people, ${beatCount} beats; spots.json: ${spotList.length} spots`);
console.log(`hooks by kind: ${Object.entries(hookCounts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
console.log(`changes by kind: ${Object.entries(changeCounts).map(([k, v]) => `${k} ${v}`).join(", ")}`);
if (process.argv.includes("--plain")) for (const p of plainHooks) console.log(`PLAIN ${p}`);
