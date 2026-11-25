// Readers for the townspeople files (docs/world/townspeople-*.md; world townspeople.md, "What each
// person has" and "Machine-readable forms"; engine §3.20, §3.21). Pure functions: the converter
// (townspeople-convert.ts) reads the files and writes the JSON. Every reader stops with an error
// naming the person and the text it could not read; it never guesses past the written forms.

import { WATCHES, type Watch, playDay, roman, splitTop } from "./places-people-lib.ts";

export type Shape = "quay" | "old" | "precinct";
export interface ContentDate { yearname: string; month: number; day: number }

export interface RawEntry {
  id: string;
  /** the name as the heading writes it ("Apil-ilišu son of Ku-Ningal") */
  name: string;
  father: string | null;
  title: string;
  meaning: string;
  sex: "m" | "f";
  age: number;
  cls: "awilum" | "mushkenum" | "wardum";
  faction: string;
  fields: Map<string, string>;
  /** each beat's raw text, from its date header on */
  beats: string[];
  atEnd: string;
}

const fail = (id: string, what: string): never => { throw new Error(`${id}: ${what}`); };
const squash = (s: string) => s.replace(/\s+/g, " ").trim();

// ------------------------------------------------------------------ entries

const LABELS = ["Id", "Name and meaning", "Name", "Sex, age, class", "Sex", "Age", "Class", "Role", "Faction", "Kin and ties", "Home", "Hours", "Looks", "Voice", "Wants", "Knows", "Secret", "Evidence", "Storyline", "At the end"];
const LABEL_RE = new RegExp(`\\*\\*(${LABELS.map((l) => l.replace(/[,]/g, ",")).join("|")}):?\\*\\*:?`, "g");

/** Split a district file into its full entries (one-line cross-references are not entries). */
export function parseEntries(text: string, shape: Shape): RawEntry[] {
  const chunks = text.split(/\n(?=### `person\.)/).slice(1);
  // the file's summary table (quay: Id | Name | District | Role; old quarter: Id | Name | Role), for headings with no ", title"
  const summary = new Map<string, { name: string; role: string }>();
  for (const l of text.split("\n")) {
    const m = l.match(/^\| `(person\.[a-z0-9_]+)` \| ([^|]+) \| (?:`district|Quay|Broken Wall|Fields)?[^|]*\|/);
    const cells = l.split("|").map((c) => c.trim());
    if (m && cells.length >= 6) summary.set(m[1], { name: cells[2], role: cells[shape === "quay" ? 4 : 3] });
  }
  return chunks.map((c) => {
    // the entry ends at the next section heading, cross-reference or rule
    const end = c.search(/\n(?:## |> \*\*|---\s*\n)/);
    return parseEntry(end >= 0 ? c.slice(0, end) : c, shape, summary);
  });
}

function parseEntry(chunk: string, shape: Shape, summary = new Map<string, { name: string; role: string }>()): RawEntry {
  const lines = chunk.split("\n");
  const h = lines[0].match(/^### `(person\.[a-z0-9_]+)` — (.+)$/);
  if (!h) throw new Error(`cannot read the heading "${lines[0]}"`);
  const id = h[1];
  const comma = h[2].indexOf(", ");
  let name: string, title: string;
  if (comma >= 0) { name = h[2].slice(0, comma).trim(); title = h[2].slice(comma + 2).trim(); }
  else if (summary.get(id)) { name = h[2].trim(); title = summary.get(id)!.role; }
  else if (/ the /.test(h[2])) { name = h[2].trim(); title = h[2].replace(/^.*? the /, ""); }
  else if (/ (?:son|daughter) of /.test(h[2])) { name = h[2].trim(); title = ""; }
  else return fail(id, `heading has no ", title" and no summary row: "${h[2]}"`);
  const fm = name.match(/ (?:son|daughter) of (.+)$/);
  const fields = new Map<string, string>();
  let story = "";
  let atEnd = "";
  if (shape === "quay") {
    for (const l of lines) {
      const m = l.match(/^\| ([^|]+?) \| (.*) \|$/);
      if (m && m[1] !== "Field" && !/^-+$/.test(m[1])) fields.set(m[1], m[2].trim());
    }
    const s = chunk.indexOf("**Storyline**");
    const e = chunk.indexOf("**At the end.**");
    if (s < 0) fail(id, "no **Storyline**");
    if (e < 0) fail(id, "no **At the end.**");
    story = chunk.slice(s + 13, e);
    atEnd = chunk.slice(e + 15);
  } else {
    // top-level bullets with their continuation lines; the storyline of the old quarter follows them
    const bullets: string[] = [];
    let i = 1;
    for (; i < lines.length; i++) {
      const l = lines[i];
      if (l.startsWith("- ")) bullets.push(l.slice(2));
      else if (/^\s+\S/.test(l) && bullets.length && !/^\s*\d+\. \*\*/.test(l)) bullets[bullets.length - 1] += " " + l.trim();
      else if (/^\s*\d+\. \*\*/.test(l) && bullets.length && /^\*\*Storyline:?\*\*/.test(bullets[bullets.length - 1])) bullets[bullets.length - 1] += "\n" + l;
      else if (/^\s+/.test(l) && bullets.length && /^\*\*Storyline:?\*\*/.test(bullets[bullets.length - 1])) bullets[bullets.length - 1] += " " + l.trim();
    }
    for (const b of bullets) {
      if (/^\*\*Storyline:?\*\*/.test(b)) { story = b.replace(/^\*\*Storyline:?\*\*:?/, ""); continue; }
      if (/^\*\*At the end:?\*\*/.test(b)) { atEnd = b.replace(/^\*\*At the end:?\*\*:?/, ""); continue; }
      const marks = [...b.matchAll(LABEL_RE)];
      if (!marks.length) fail(id, `a bullet with no field label: "${b.slice(0, 60)}"`);
      marks.forEach((m, k) => {
        const from = m.index! + m[0].length;
        const to = k + 1 < marks.length ? marks[k + 1].index! : b.length;
        fields.set(m[1], b.slice(from, to).trim().replace(/\s*·\s*$/, "").trim());
      });
    }
    if (shape === "old") {
      const s = chunk.indexOf("**Storyline**");
      const e = chunk.search(/\*\*At the end[:.]\*\*/);
      if (s < 0) fail(id, "no **Storyline**");
      if (e < 0) fail(id, "no **At the end:**");
      story = chunk.slice(s + 13, e);
      atEnd = chunk.slice(e).replace(/^\*\*At the end[:.]\*\*:?/, "");
    }
    if (!story) fail(id, "no storyline");
    if (!atEnd) fail(id, "no At the end");
  }
  const need = (k: string) => fields.get(k) ?? fail(id, `no ${k} field`);
  // a heading with no title takes the Role's first phrase
  if (!title) title = squash(need("Role")).replace(/\*/g, "").split(/[:;,(]/)[0].replace(/\.$/, "").trim();
  // name, meaning, sex, age, class
  const nameField = fields.get("Name and meaning") ?? fields.get("Name") ?? fail(id, "no Name field");
  // the meaning: the first quoted gloss, else the words that say why there is none ("a short name")
  const q = nameField.match(/["“]([^"”]+)["”]/) ?? (() => {
    const rest = nameField.replace(/\*/g, "").replace(/^[^,(]+[,(]\s*/, "").replace(/\(.*$/, "").split(/[;)]/)[0].replace(/\.$/, "").trim();
    return rest ? ["", rest] : null;
  })();
  if (!q) fail(id, `no meaning in "${nameField}"`);
  let sexAgeClass: string;
  if (fields.has("Sex, age, class")) sexAgeClass = fields.get("Sex, age, class")!;
  else if (fields.has("Sex") && fields.has("Age") && fields.has("Class")) sexAgeClass = `${fields.get("Sex")}, ${fields.get("Age")}; ${fields.get("Class")}`;
  else fail(id, "no Sex, age, class field");
  const sm = sexAgeClass!.match(/^\s*(man|boy|woman|girl)\b/i) ?? fail(id, `cannot read the sex in "${sexAgeClass!}"`);
  const sex = /^(man|boy)$/i.test(sm[1]) ? "m" : "f";
  const am = sexAgeClass!.match(/(\d+)/) ?? fail(id, `cannot read the age in "${sexAgeClass!}"`);
  const c = sexAgeClass!.toLowerCase();
  const cls = /wardum|amtum|slave/.test(c) ? "wardum" : /muškēnum|muskenum/.test(c) ? "mushkenum" : /awīlum|awilum/.test(c) ? "awilum" : fail(id, `cannot read the class in "${sexAgeClass!}"`);
  const fac = squash(need("Faction")).toLowerCase().match(/^(ward|merchants|temple|garrison|none)\b/) ?? fail(id, `cannot read the faction "${need("Faction")}"`);
  for (const k of ["Role", "Kin and ties", "Home", "Hours", "Looks", "Voice", "Wants", "Knows", "Secret", "Evidence"]) need(k);
  for (const [k, v] of fields) fields.set(k, squash(v));
  const beats = story.split(/\n\s*\d+\. (?=\*\*)/).slice(1).map(squash);
  if (beats.length < 1) fail(id, "no numbered beats");
  return {
    id, name, father: fm ? fm[1] : null, title, meaning: q![1], sex, age: Number(am[1]), cls, faction: fac[1],
    fields, beats, atEnd: squash(atEnd),
  };
}

// ------------------------------------------------------------------ dates

/** "15/V/Si 11" → a content date (engine §3: year name, month, written day). */
export function dateOf(s: string): ContentDate {
  const m = s.trim().match(/^(\d{1,2})\/([IVX]+)\/Si (\d+)$/);
  if (!m) throw new Error(`not a date: "${s}"`);
  return { yearname: `yearname.si${m[3]}`, month: roman(m[2]), day: Number(m[1]) };
}
const DATE_SRC = "(\\d{1,2})\\/([IVX]+)\\/Si (\\d+)";

/** Days from 1/VIII/Si 10 as an ordinal for comparisons (months VIII–XII of a year come before I of the next). */
export function ordinal(d: ContentDate): number {
  const y = Number(d.yearname.replace("yearname.si", ""));
  return (y * 12 + d.month) * 4 + playDay(d.day);
}

// ------------------------------------------------------------------ hours

export interface Override {
  months?: number[]; days?: number[]; festival?: boolean; from?: ContentDate; until?: ContentDate; watch: Watch; place: string;
}

function loc(id: string, v: string): string {
  const t = v.trim();
  const m = t.match(/^`((?:place|spot)\.[a-z0-9_.]+)`/);
  if (m) return m[1];
  if (/^(at )?home\b/.test(t)) return "home";
  if (/^`?away`?\b/.test(t)) return "away";
  // prose before the place ("the roofs above `spot.x`", "walking the lanes, from `spot.a` to …"): the first place named
  const any = t.match(/`((?:place|spot)\.[a-z0-9_.]+)`/);
  if (any) return any[1];
  if (/\belse home\b/.test(t)) return "home";
  return fail(id, `cannot read a place, spot, home or away from "${v}"`);
}
function tryLoc(v: string): string | null { try { return loc("", v); } catch { return null; } }

/** "(VIII–X Si 10)", "(VI–VIII)", "(months I–III)": a parenthesis that is only a month span. */
function parenMonths(s: string): number[] | null {
  const m = s.trim().match(/^(?:months? )?([IVX]+)\s*[–-]\s*([IVX]+)(?: Si \d+)?$/);
  return m ? monthsList(`months ${m[1]}–${m[2]}`) : monthsList(s);
}

function daysList(s: string): number[] | null {
  const m = s.match(/\bdays? (\d+(?:(?:,\s*|,? and )\d+)*)/i);
  if (!m) return null;
  return [...new Set(m[1].split(/,\s*|,? and /).map((x) => playDay(Number(x))))].sort((a, b) => a - b);
}
function monthsList(s: string): number[] | null {
  const m = s.match(/\bmonths? ([IVX]+)(?:\s*[–-]\s*([IVX]+))?/);
  if (!m) return null;
  const a = roman(m[1]), b = m[2] ? roman(m[2]) : a;
  const out: number[] = [];
  for (let k = a; ; k = (k % 12) + 1) { out.push(k); if (k === b) break; }
  return out;
}

const W = WATCHES.join("|");
/** "every watch", "all day", "from dawn to evening", "morning to afternoon", "the afternoon", "morning and evening". */
function watchSpec(id: string, s: string): Watch[] {
  const t = s.trim().replace(/^the /, "");
  if (/^every watch$/.test(t)) return [...WATCHES];
  if (/^all day$/.test(t)) return WATCHES.slice(0, 5) as Watch[];
  let m = t.match(new RegExp(`^(?:from )?(${W}) to (${W})$`));
  if (m) return WATCHES.slice(WATCHES.indexOf(m[1] as Watch), WATCHES.indexOf(m[2] as Watch) + 1) as Watch[];
  m = t.match(new RegExp(`^(${W})((?:,? (?:and )?(?:${W}))*)$`));
  if (m) return [m[1], ...(m[2].match(new RegExp(W, "g")) ?? [])] as Watch[];
  return fail(id, `cannot read the watches "${s}"`);
}

/** One clause of an exception: "morning at `x`", "every watch away", "away", "the afternoon at home". */
function clause(id: string, c: string): { watches: Watch[]; place: string } {
  const t = c.trim().replace(/\s*\([^)]*\)\s*$/, "");
  if (/^`?away`?$/.test(t)) return { watches: [...WATCHES], place: "away" };
  let m = t.match(/^(.*?) at (.+)$/);
  if (m) return { watches: watchSpec(id, m[1]), place: loc(id, m[2]) };
  m = t.match(/^(.*?) ((?:`(?:place|spot)\.[a-z0-9_.]+`)|home)$/);
  if (m) return { watches: watchSpec(id, m[1]), place: loc(id, m[2]) };
  m = t.match(/^(.*?) `?away`?$/);
  if (m) return { watches: watchSpec(id, m[1]), place: "away" };
  return fail(id, `cannot read the clause "${c}"`);
}

/** The Hours line (world townspeople.md "Machine-readable forms"): the six watches, then exception sentences. */
export function parseHours(id: string, text: string): { schedule: Record<Watch, string>; overrides: Override[] } {
  const t = squash(text);
  const ni = t.search(/\bnight: /);
  if (ni < 0) fail(id, `hours: no night watch in "${t}"`);
  // the night value ends at the first ". " at depth 0
  let depth = 0, end = t.length;
  for (let i = ni; i < t.length; i++) {
    if (t[i] === "(") depth++;
    if (t[i] === ")") depth--;
    if (depth === 0 && t[i] === "." && (i + 1 === t.length || t[i + 1] === " ")) { end = i; break; }
  }
  const main = t.slice(0, end);
  const trailing = t.slice(end + 1).trim();
  const schedule = {} as Record<Watch, string>;
  const inline: Override[] = [];
  for (const part of splitTop(main, ";")) {
    const m = part.match(new RegExp(`^(${W}): (.*)$`));
    if (!m) fail(id, `hours: cannot read "${part}"`);
    const w = m![1] as Watch;
    // "as morning", "the work": the same as the morning (the watch where the work was named)
    const same = m![2].trim().match(new RegExp(`^(?:as (${W})|the work)$`));
    if (same) {
      const src = (same[1] ?? "morning") as Watch;
      if (!schedule[src]) fail(id, `hours: ${w} is "${m![2]}" before ${src} is given`);
      schedule[w] = schedule[src];
      for (const o of inline.filter((o) => o.watch === src)) inline.push({ ...o, watch: w });
      continue;
    }
    // alternatives: one with days or months in its parenthesis is an override; of the rest the first named is where he is
    const alts = splitTop(m![2], " or ").flatMap((a) => splitTop(a, ", else "));
    const conds = alts.map((a) => { const p = a.match(/\(([^)]*)\)/); const s = p ? p[1] : ""; return { place: tryLoc(a), days: daysList(s), months: parenMonths(s) }; })
      .filter((c): c is { place: string; days: number[] | null; months: number[] | null } => c.place !== null);
    if (!conds.length) fail(id, `hours: cannot read a place, spot, home or away from "${m![2]}"`);
    const plain = conds.filter((c) => !c.days && !c.months);
    schedule[w] = plain[0]?.place ?? "home";
    for (const c of conds) if (c.days || c.months) inline.push({ ...(c.months ? { months: c.months } : {}), ...(c.days ? { days: c.days } : {}), watch: w, place: c.place });
  }
  for (const w of WATCHES) if (!schedule[w]) fail(id, `hours: no ${w}`);
  const overrides: Override[] = [];
  for (const sentence of splitTop(trailing, ". ").map((s) => s.replace(/\.$/, ""))) {
    const colon = (() => { let d = 0; for (let i = 0; i < sentence.length; i++) { if (sentence[i] === "(") d++; if (sentence[i] === ")") d--; if (d === 0 && sentence[i] === ":") return i; } return -1; })();
    if (colon < 0) fail(id, `hours: cannot read "${sentence}"`);
    const head = sentence.slice(0, colon).trim();
    const body = sentence.slice(colon + 1).trim();
    const cond: Omit<Override, "watch" | "place"> = {};
    let m: RegExpMatchArray | null;
    if ((m = head.match(new RegExp(`^(?:From|from) ${DATE_SRC} (?:to|–) ${DATE_SRC}$`))) || (m = head.match(new RegExp(`^${DATE_SRC} – ${DATE_SRC}$`)))) {
      cond.from = dateOf(`${m[1]}/${m[2]}/Si ${m[3]}`); cond.until = dateOf(`${m[4]}/${m[5]}/Si ${m[6]}`);
    } else if ((m = head.match(new RegExp(`^From ${DATE_SRC}$`)))) {
      cond.from = dateOf(`${m[1]}/${m[2]}/Si ${m[3]}`);
    } else if ((m = head.match(new RegExp(`^(?:Until|To) ${DATE_SRC}$`)))) {
      cond.until = dateOf(`${m[1]}/${m[2]}/Si ${m[3]}`);
    } else if ((m = head.match(new RegExp(`^On ${DATE_SRC}$`)))) {
      cond.from = dateOf(`${m[1]}/${m[2]}/Si ${m[3]}`); cond.until = cond.from;
    } else if ((m = head.match(/^(?:On )?[Dd]ays? (.+)$/))) {
      const rest = m[1];
      cond.days = daysList("days " + rest) ?? fail(id, `hours: cannot read the days in "${head}"`);
      const span = rest.match(new RegExp(`from ${DATE_SRC}(?: to ${DATE_SRC})?`));
      if (span) {
        cond.from = dateOf(`${span[1]}/${span[2]}/Si ${span[3]}`);
        if (span[4]) cond.until = dateOf(`${span[4]}/${span[5]}/Si ${span[6]}`);
      }
      const mo = rest.match(/of months? [IVX]+(?:\s*[–-]\s*[IVX]+)?/);
      if (mo) cond.months = monthsList(mo[0].replace(/^of /, ""))!;
      const rem = rest.replace(/^\d+(?:(?:,\s*|,? and )\d+)*/, "").replace(new RegExp(`from ${DATE_SRC}(?: to ${DATE_SRC})?`), "").replace(/of months? [IVX]+(?:\s*[–-]\s*[IVX]+)?/, "").trim();
      if (rem) fail(id, `hours: cannot read "${head}"`);
    } else if ((m = head.match(/^Months ([IVX]+)(?:\s*[–-]\s*([IVX]+))?$/))) {
      cond.months = monthsList(`months ${m[1]}${m[2] ? "–" + m[2] : ""}`)!;
    } else if (/^Festival days$/.test(head)) {
      cond.festival = true;
    } else fail(id, `hours: cannot read "${sentence}"`);
    for (const c of splitTop(body, ",")) {
      const { watches, place } = clause(id, c.replace(/^and /, ""));
      for (const w of watches) overrides.push({ ...cond, watch: w, place });
    }
  }
  return { schedule, overrides: [...overrides, ...inline] };
}

// ------------------------------------------------------------------ beats

export interface Says { greet: string; news: string; self: string }

/** The three spoken lines: `"greeting" / "news" / "and you?"`. */
export function says3(s: string): Says & { alt?: Partial<Says> } {
  const t = s.trim().replace(/\.$/, (x) => (/"\.$/.test(s.trim()) ? "" : x));
  const parts = t.split(/["”](?: \([^)]*\))? \/ (?:\([^)]*\) )?["“]/);
  if (parts.length !== 3) throw new Error(`not three spoken lines: ${s.slice(0, 120)}`);
  // a leading or trailing "(if caught)", "(to 8/X)", "(if freed)" is a designer's note, not speech
  const strip = (x: string) => x.trim().replace(/^\([^)]*\)\s*/, "").replace(/^["“]/, "").replace(/["”](?: \([^)]*\))?\.?$/, "").trim();
  // "A" (or) "B": two ways the line can go; the first when the beat's request was taken, else the second
  const alt: Partial<Says> = {};
  const lines = parts.map((x, i) => {
    const two = x.split(/["”] \(or\) ["“]/);
    if (two.length === 2) { alt[(["greet", "news", "self"] as const)[i]] = strip(two[0]); return strip(two[1]); }
    return strip(x);
  });
  const [greet, news, self] = lines;
  if (!greet || !news || !self) throw new Error(`an empty spoken line: ${s.slice(0, 120)}`);
  return Object.keys(alt).length ? { greet, news, self, alt } : { greet, news, self };
}

export interface Change {
  kind: "death" | "flight" | "away" | "move" | "marriage" | "birth" | "illness" | "debt" | "sale" | "pledge" | "quarrel" | "lawsuit" | "event";
  date: ContentDate;
  person: string;
  text: string;
  to?: string;
  with?: string;
  home?: string;
  until?: ContentDate | null;
  if?: { hook: string; outcome: "taken" | "not_taken" };
}

const KIND_RES: [Change["kind"], RegExp][] = [
  ["death", /\b(dies|death|died)\b/i],
  ["flight", /\b(leaves|goes north|goes upriver|runs off|flees|carried north|marches out|leave the city)\b/i],
  ["away", /^(?:is |goes |went )?away\b/i],
  ["move", /\b(goes to (?:his|her|their) house|goes to live)\b/i],
  ["marriage", /\b(marri|wedding)/i],
  ["birth", /\b(birth|is born|with child)\b/i],
  ["illness", /\b(ill|illness|sick|cough|fever)\b/i],
  ["move", /\bmoves?\b/i],
  ["pledge", /\b(distrain|pledge)/i],
  ["sale", /\b(sells?|sold|sale)\b/i],
  ["debt", /\b(pays?|paid|debt|owes?|lends?|borrows?)\b/i],
  ["lawsuit", /\b(suit|sues|judges|elders|oath|swears?)\b/i],
  ["quarrel", /\bquarrel/i],
];

function dateIn(s: string, beat: { from: ContentDate }): ContentDate | null {
  let m = s.match(new RegExp(DATE_SRC));
  if (m) return dateOf(m[0]);
  const fromYear = Number(beat.from.yearname.replace("yearname.si", ""));
  m = s.match(/\b(\d{1,2})\/([IVX]+)\b(?!\/)/);
  if (m) { const mo = roman(m[2]); return { yearname: `yearname.si${fromYear + (mo < beat.from.month ? 1 : 0)}`, month: mo, day: Number(m[1]) }; }
  m = s.match(/\(([IVX]+)\/Si (\d+)\)/) ?? s.match(/\b([IVX]+)\/Si (\d+)\b/);
  if (m) return { yearname: `yearname.si${m[2]}`, month: roman(m[1]), day: 1 };
  return null;
}

/** A beat's Change text → structured changes (engine §3.20); the person befallen, the date, the branch. */
export function parseChanges(text: string, beat: { from: ContentDate; until: ContentDate | null }, self: string, hook: string | null): Change[] {
  const out: Change[] = [];
  const clauses = splitTop(text.trim().replace(/\.$/, ""), ";");
  let lastIf: Change["if"] | undefined;
  for (const raw of clauses) {
    let c = raw.trim();
    let cond: Change["if"] | undefined;
    if (hook && /^(if not|otherwise)\b/i.test(c)) { cond = { hook, outcome: "not_taken" }; c = c.replace(/^(if not|otherwise),?\s*/i, ""); }
    else if (hook && /^if (the player|he is|she is|it is|you)\b/i.test(c)) { cond = { hook, outcome: "taken" }; c = c.replace(/^if [^,]*,\s*/i, ""); }
    else if (hook && /\(if (redeemed|paid|found|settled|exposed|the player[^)]*)\)/i.test(c)) cond = { hook, outcome: "taken" };
    lastIf = cond ?? lastIf;
    const ids = [...c.matchAll(/`(person\.[a-z0-9_]+)`/g)].map((m) => m[1]);
    // whom it befalls: a clause opening on another person (an id, a name, "his wife …") is a mention only
    let person = self;
    if (/^`person\./.test(c)) person = ids[0];
    else if (/^(his|her|their)\s/i.test(c) || /^[A-ZĀĒĪŪŠṢṬḪ][^\s]*\s+(?!\()/.test(c) && !/^(Death|Dies|Leaves|Marriage|Illness|Ill|Moves|Sells|Pays|Falls)\b/.test(c)) person = "";
    const kind = KIND_RES.find(([, re]) => re.test(c))?.[0] ?? "event";
    const date = dateIn(c, beat) ?? beat.from;
    const ch: Change = { kind: person ? kind : "event", date, person: person || self, text: c };
    if (!person) ch.person = ids.find((x) => x !== self) ?? self;
    if (!person && ch.person === self) ch.kind = "event";
    if (!person && ch.person !== self) ch.kind = kind;
    if (ch.kind === "flight") {
      const to = c.match(/\b(?:for|to) (the north|the marshes?|[A-Z][\wāēīūšṣṭḫ'-]+)/) ?? (/\bnorth\b/.test(c) ? ["", "the north"] : null);
      if (to) ch.to = to[1];
    }
    if (ch.kind === "marriage") { const w = ids.find((x) => x !== ch.person); if (w) ch.with = w; }
    if (ch.kind === "move") { const h = c.match(/`((?:place|spot)\.[a-z0-9_.]+)`/); if (h) ch.home = h[1]; }
    if (ch.kind === "away" || ch.kind === "illness") ch.until = beat.until;
    if (cond) ch.if = cond;
    out.push(ch);
  }
  void lastIf;
  return out;
}

// ------------------------------------------------------------------ hooks

export type HookKind = "loan" | "job" | "trade" | "errand" | "find" | "witness" | "quarrel" | "report" | "redeem" | "rite"
  | "give" | "bring" | "deliver" | "read" | "hire" | "persuade" | "cite" | "shelter" | "vouch" | "escort" | "work" | "talk";
export const FAVOURS = ["price", "reading", "witness", "warning", "job", "door", "goods"] as const;
export type Favour = (typeof FAVOURS)[number];
export interface Hook {
  kind: HookKind; text: string;
  grains?: number; job?: string; good?: string; qty?: number; direction?: "buys" | "sells";
  target?: string; read?: boolean; venue?: "elders" | "judges" | "oath"; faction?: string; rite?: string; reward_grains?: number;
  // engine §24.5.1 (the new kinds)
  remedy?: string; place?: string; as?: "gift" | "alms" | "bribe" | "payment"; mode?: "aloud" | "write"; tier?: number;
  service?: string; units?: number; for?: "him" | "you"; by?: "him" | "other"; knows?: string[]; risk?: number; law?: string;
  watches?: number; reward_goods?: { good: string; qty: number }; favour?: Favour; favour_goods?: { good: string; qty: number };
  label?: string; goal?: string; reason?: string; invented?: boolean; no_reward?: boolean;
  /** engine §24.5.6: who may be asked (null: anyone) and when it is raised */
  needs?: Needs | null; raise?: "first" | "asked";
}
export interface Needs { days?: number; band?: "known" | "trusted"; by?: string[] }

/**
 * Engine §24.5.6 defaults by kind, the form's own clauses kept: trust for witness, quarrel, vouch,
 * loan, redeem, persuade, silver to deliver and a bribe (met on an earlier day), shelter (two days);
 * raised on approach for sellers (trade, hire from him) and beggars (alms).
 */
export function trustDefaults(h: Pick<Hook, "kind" | "grains" | "good" | "as" | "by" | "needs" | "raise">): { needs: Needs | null; raise: "first" | "asked" } {
  const day1 = ["witness", "quarrel", "vouch", "loan", "redeem", "persuade"].includes(h.kind)
    || (h.kind === "deliver" && !!h.grains && !h.good) || (h.kind === "give" && h.as === "bribe");
  const needs = h.needs !== undefined ? h.needs : h.kind === "shelter" ? { days: 2 } : day1 ? { days: 1 } : null;
  const seller = h.kind === "trade" || (h.kind === "hire" && h.by === "him") || (h.kind === "give" && h.as === "alms");
  return { needs, raise: h.raise ?? (seller ? "first" : "asked") };
}

const NUM: Record<string, number> = { a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twenty: 20, thirty: 30, half: 0.5 };
/** A sum of silver in grains from "2 shekels", "half a shekel", "30 grains", "a shekel"; null if none. */
export function grainsIn(s: string): number | null {
  let m = s.match(/\b(\d+(?:\.\d+)?|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty|half a) shekels?\b/i);
  if (m) { const k = m[1].toLowerCase(); const n = k === "half a" ? 0.5 : NUM[k] ?? Number(k); return Math.round(n * 180); }
  m = s.match(/\b(\d+) grains\b/);
  if (m) return Number(m[1]);
  return null;
}

/** A written hook → one kind mapped onto an existing system (engine §24.5), or `talk`. */
export function classifyHook(text: string, self: string): Hook {
  const t = text.trim();
  const people = [...t.matchAll(/`(person\.[a-z0-9_]+)`/g)].map((m) => m[1]).filter((p) => p !== self);
  const goods = [...t.matchAll(/`((?:good|item)\.[a-z0-9_]+)`/g)].map((m) => m[1]);
  const job = t.match(/`(job\.[a-z0-9_]+)`/);
  const rite = t.match(/`(rite\.[a-z0-9_]+)`/);
  const g = grainsIn(t);
  if (job) return { kind: "job", text: t, job: job[1] };
  if (/\blend\b/i.test(t)) return { kind: "loan", text: t, grains: g ?? 180, target: people[0] ?? self };
  if (/\b(buy|sell|buys|sells)\b/i.test(t) && goods.length && g) {
    const q = t.match(new RegExp(`\\b(\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten) (?:[a-z-]+ ){0,3}(?:of )?\`${goods[0].replace(".", "\\.")}\``, "i"));
    const qty = q ? (NUM[q[1].toLowerCase()] ?? Number(q[1])) : 1;
    return { kind: "trade", text: t, good: goods[0], qty, grains: g, direction: /\b(sell him|sell her|sell them|sells? to him|buys)\b/i.test(t) ? "buys" : "sells" };
  }
  if (/\b(redeem|ransom|to free|buy (?:back|out|her freedom|his freedom)|her price|his price)\b/i.test(t) && g) return { kind: "redeem", text: t, grains: g, target: people[0] ?? self };
  if (/\bwitness|\bread\b[^.;]*\baloud|\bread (?:it|the|a|his|her) /i.test(t)) return { kind: "witness", text: t, read: /\bread\b/i.test(t) };
  if (people.length && /\b(carry|take|deliver|tell|warn|a message|a word|word to|the news to)\b/i.test(t) && !/\b(find|bring `)/i.test(t)) return { kind: "errand", text: t, target: people[0], reward_grains: 6 };
  if (people.length && /\b(find|bring|fetch|look for|search for)\b/i.test(t)) return { kind: "find", text: t, target: people[0], reward_grains: 6 };
  if (/\b(elders|settle|quarrel|reconcile|judges)\b/i.test(t)) return { kind: "quarrel", text: t, venue: /\bjudges\b/i.test(t) ? "judges" : "elders" };
  if (/\b(report|keep (?:it )?(?:silent|quiet)|say nothing|keep silent|denounce|inform)\b/i.test(t)) {
    const faction = /temple|Ganunmah|priest|god's/i.test(t) ? "temple" : /soldier|garrison|colonel|general|toll/i.test(t) ? "garrison" : /merchant|kārum|quay|assembly/i.test(t) ? "merchants" : "ward";
    return { kind: "report", text: t, faction };
  }
  if (rite) return { kind: "rite", text: t, rite: rite[1] };
  return { kind: "talk", text: t };
}

// ------------------------------------------------------------------ hook forms (world "Machine-readable forms")

const ID = (pfx: string) => new RegExp("`(" + pfx + "\\.[a-z0-9_.]+)`");
const NUMW = "(\\d+|a|an|one|two|three|four|five|six|seven|eight|nine|ten|twenty|thirty)";
const num = (w: string) => NUM[w.toLowerCase()] ?? Number(w);

/** A THING: `N grains`, `N shekels`, `a shekel`, `N GOOD` or `GOOD`; null if none of these. */
function thingOf(s: string): { grains?: number; good?: string; qty?: number } | null {
  let m = s.match(new RegExp(`^${NUMW} grains?\\b`, "i"));
  if (m) return { grains: num(m[1]) };
  m = s.match(new RegExp(`^(half a|${NUMW}) shekels?\\b`, "i"));
  if (m) return { grains: m[1].toLowerCase() === "half a" ? 90 : num(m[1]) * 180 };
  m = s.match(new RegExp(`^${NUMW} \`((?:good|item)\\.[a-z0-9_]+)\``, "i"));
  if (m) return { good: m[2], qty: num(m[1]) };
  m = s.match(/^`((?:good|item)\.[a-z0-9_]+)`/);
  if (m) return { good: m[1], qty: 1 };
  return null;
}

/** A hook's form (`*Form:*`, world townspeople.md) → its kind and fields; stops on anything it cannot read. */
export function parseForm(form: string, self: string): Hook {
  const text = form.trim().replace(/\.$/, "");
  const [head, ...rest] = splitTop(text, ";").map((x) => x.trim());
  const bad = (): never => { throw new Error(`${self}: cannot read the form "${form}"`); };
  const kind = head.split(/[\s:]/)[0] as HookKind;
  const arg = head.slice(kind.length).trim();
  const h: Hook = { kind, text: "" };
  const person = (s: string) => s.match(ID("person"))?.[1];
  const where = (s: string) => s.match(/`((?:place|spot)\.[a-z0-9_.]+)`/)?.[1];
  switch (kind) {
    case "talk": { const r = head.match(/^talk:\s*(.+)$/); if (!r) bad(); h.reason = r![1].trim(); return h; }
    case "give": {
      const t = thingOf(arg) ?? bad(); Object.assign(h, t);
      const to = arg.match(/\bto `(person\.[a-z0-9_]+)`/); if (to) h.target = to[1];
      break;
    }
    case "bring": {
      const t = thingOf(arg); if (!t?.good) bad(); Object.assign(h, t);
      const p = arg.match(/\bto (`(?:place|spot)\.[^`]+`)/); if (p) h.place = where(p[1]);
      break;
    }
    case "deliver": {
      const m = arg.match(/^(.*?)\s+to\s+(`[^`]+`)$/); if (!m) bad();
      if (!/^(word|a letter)$/.test(m![1])) Object.assign(h, thingOf(m![1]) ?? bad());
      if (person(m![2])) h.target = person(m![2]); else h.place = where(m![2]) ?? bad();
      break;
    }
    case "read": {
      const m = arg.match(/^(aloud|write)\b(?:,?\s*tier (\d))?\s*(`service\.[a-z0-9_]+`)?$/); if (!m) bad();
      h.mode = m![1] as "aloud" | "write";
      h.tier = m![2] ? Number(m![2]) : h.mode === "write" ? 5 : 2;
      if (m![3]) h.service = m![3].slice(1, -1);
      break;
    }
    case "hire": {
      const m = arg.match(/^(?:`(service\.[a-z0-9_]+)`(?:\s*×\s*(\d+))?)?\s*(for him|for her|for you)?\s*(from him|from her)?\s*(?:for (\d+) grains)?$/);
      if (!m || (!m[1] && !m[5])) bad();
      if (m![1]) h.service = m![1];
      h.units = m![2] ? Number(m![2]) : 1;
      if (m![5]) h.grains = Number(m![5]);
      h.for = m![3] === "for you" || (!m![3] && !!m![5]) ? "you" : m![3] ? "him" : "you";
      h.by = m![4] || (!m![1] && m![5]) ? "him" : "other";
      break;
    }
    case "persuade": { const p = person(arg); if (p) h.target = p; else if (!/^(him|her)$/.test(arg)) bad(); break; }
    case "cite": { h.knows = [...arg.matchAll(/`((?:rumour|codex|lesson|report)\.[a-z0-9_]+)`/g)].map((x) => x[1]); if (!h.knows.length) bad(); break; }
    case "shelter": { const p = person(arg); if (p) h.target = p; else Object.assign(h, thingOf(arg) ?? bad()); break; }
    case "vouch": {
      const p = arg.match(/^before (`person\.[^`]+`)$/); const v = arg.match(/^at the (elders|judges)$/);
      if (p) h.target = person(p[1]); else if (v) h.venue = v[1] as "elders" | "judges"; else bad();
      break;
    }
    case "escort": { const p = arg.match(/^to (`(?:place|spot)\.[^`]+`)$/); if (!p) bad(); h.place = where(p![1]); break; }
    case "work": { const m = arg.match(/^(\d+) watch(?:es)?$/); if (!m) bad(); h.watches = Number(m![1]); break; }
    case "trade": {
      const m = arg.match(new RegExp(`^(sells|buys) ${NUMW} \`((?:good|item)\\.[a-z0-9_]+)\`(?: (?:for (\\d+) grains|at market))?$`)); if (!m) bad();
      h.direction = m![1] as "buys" | "sells"; h.qty = num(m![2]); h.good = m![3]; if (m![4]) h.grains = Number(m![4]);
      break;
    }
    case "errand": case "find": { const p = person(arg); if (!p) bad(); h.target = p; h.reward_grains = 6; break; }
    case "witness": h.read = /aloud/.test(arg); break;
    case "quarrel": { const v = arg.match(/^at the (elders|judges|oath)$/); if (!v) bad(); h.venue = v![1] as "elders"; break; }
    case "report": { const v = arg.match(/^to the (ward|merchants|temple|garrison)$/); if (!v) bad(); h.faction = v![1]; break; }
    case "redeem": { const t = thingOf(arg); const p = person(arg); if (!t?.grains || !p) bad(); h.grains = t!.grains; h.target = p; break; }
    case "rite": { const r = arg.match(/^`((rite|remedy)\.[a-z0-9_]+)`$/); if (!r) bad(); if (r![2] === "rite") h.rite = r![1]; else h.remedy = r![1]; break; }
    case "loan": { const t = thingOf(arg); if (!t?.grains) bad(); h.grains = t!.grains; h.target = person(arg) ?? self; break; }
    case "job": { const j = arg.match(/^`(job\.[a-z0-9_]+)`$/); if (!j) bad(); h.job = j![1]; break; }
    default: bad();
  }
  for (const c of rest) {
    let m: RegExpMatchArray | null;
    if ((m = c.match(/^as (gift|alms|bribe|payment)$/))) h.as = m[1] as Hook["as"];
    else if ((m = c.match(/^reward (\d+) grains$/))) h.reward_grains = Number(m[1]);
    else if ((m = c.match(new RegExp(`^reward ${NUMW} \`((?:good|item)\\.[a-z0-9_]+)\`$`)))) h.reward_goods = { good: m[2], qty: num(m[1]) };
    else if (c === "no reward") h.no_reward = true;
    else if ((m = c.match(new RegExp(`^favour goods ${NUMW} \`((?:good|item)\\.[a-z0-9_]+)\`$`)))) { h.favour = "goods"; h.favour_goods = { good: m[2], qty: num(m[1]) }; }
    else if ((m = c.match(/^favour (\w+)$/))) { if (!(FAVOURS as readonly string[]).includes(m[1]) || m[1] === "goods") throw new Error(`${self}: unknown favour "${m[1]}" in "${form}"`); h.favour = m[1] as Favour; }
    else if ((m = c.match(/^pay (\d+) grains$/))) h.grains = Number(m[1]);
    else if ((m = c.match(/^risk (\d+)$/))) h.risk = Number(m[1]);
    else if ((m = c.match(/^law `(law\.[a-z0-9_]+)`$/))) h.law = m[1];
    else if ((m = c.match(/^knows (.+)$/))) h.knows = [...m[1].matchAll(/`((?:rumour|codex|lesson)\.[a-z0-9_]+)`/g)].map((x) => x[1]);
    else if ((m = c.match(/^label "(.+)"$/))) h.label = m[1];
    else if ((m = c.match(/^goal "(.+)"$/))) h.goal = m[1];
    else if (c === "invented") h.invented = true;
    else if (c === "needs none") h.needs = null;
    else if ((m = c.match(/^needs met (\d+) days?$/))) h.needs = { ...(h.needs ?? {}), days: Number(m[1]) };
    else if ((m = c.match(/^needs band (known|trusted)$/))) h.needs = { ...(h.needs ?? {}), band: m[1] as "known" | "trusted" };
    else if ((m = c.match(/^needs introduced by `(person\.[a-z0-9_]+)`$/))) h.needs = { ...(h.needs ?? {}), by: [...(h.needs?.by ?? []), m[1]] };
    else if (c === "asks first") h.raise = "first";
    else bad();
  }
  return h;
}

export interface WordsCtx {
  person: (id: string) => { name: string; sex: "m" | "f" } | undefined;
  place: (id: string) => string;
  /** a good in words, with its quantity ("a loaf of bread", "3 baskets of dried fish") */
  good: (id: string, qty: number) => string;
  /** where a good is sold in the hook's window (place names) */
  sold: (good: string) => string[];
  /** another id in words: a service, rite, remedy, job, codex entry, rumour, lesson */
  other: (id: string) => string;
}

const silver = (g: number) => g % 180 === 0 ? (g === 180 ? "a shekel of silver" : `${g / 180} shekels of silver`) : g === 90 ? "half a shekel of silver" : `${g} grains of silver`;
const list = (xs: string[]) => xs.length <= 1 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`;

/** The player-facing label and goal of a hook (engine §24.5.3): the form's own, else written from its kind and fields. */
export function hookWords(h: Hook, self: string, w: WordsCtx): { label: string; goal: string } {
  const me = w.person(self) ?? { name: "them", sex: "m" as const };
  const him = me.sex === "f" ? "her" : "him", his = me.sex === "f" ? "her" : "his", he = me.sex === "f" ? "she" : "he";
  const who = (id?: string) => (id ? w.person(id)?.name ?? w.other(id) : "");
  const thing = h.grains !== undefined && !h.good ? silver(h.grains) : h.good ? w.good(h.good, h.qty ?? 1) : `${his} word`;
  const at = (id?: string) => (id ? w.place(id) : "");
  const sold = (g?: string) => { const s = g ? w.sold(g) : []; return s.length ? ` It is sold at ${list(s)}.` : ""; };
  let label = "", goal = "";
  switch (h.kind) {
    case "loan": label = `Lend ${h.target && h.target !== self ? who(h.target) : him} ${silver(h.grains ?? 180)}`; goal = `Lend ${h.target && h.target !== self ? who(h.target) : me.name} at least ${silver(h.grains ?? 180)}, on a tablet before witnesses.`; break;
    case "job": label = `Hear ${him} out about the work`; goal = `${me.name} speaks of a commission: ${w.other(h.job!)}. Take it up if you will.`; break;
    case "trade": label = h.direction === "buys" ? `Sell ${him} ${thing}` : `Buy ${thing} from ${him}`;
      goal = h.direction === "buys" ? `Bring ${thing} and sell it to ${me.name}; ${he} pays ${h.grains ? silver(h.grains) : "the market price"}.` : `Pay ${me.name} ${h.grains ? silver(h.grains) : "the market price"} for it.`; break;
    case "errand": label = `Carry ${his} word to ${who(h.target)}`; goal = `Find ${who(h.target)} and speak with ${w.person(h.target!)?.sex === "f" ? "her" : "him"} for ${me.name}.`; break;
    case "find": label = `Find ${who(h.target)} for ${him}`; goal = `Seek out ${who(h.target)} and speak with ${w.person(h.target!)?.sex === "f" ? "her" : "him"}; ${me.name} will hear of it.`; break;
    case "witness": label = h.read ? `Read the tablet aloud as ${his} witness` : `Stand witness for ${him}`; goal = h.read ? `Say yes, and read it aloud before the others: you must read numbers and sums.` : `Say yes, and stand witness for ${me.name}.`; break;
    case "quarrel": label = `Speak for ${him} before the ${h.venue === "judges" ? "judges" : "elders"}`; goal = `Be at ${h.venue === "judges" ? "the temple of Ningublaga when the judges sit" : "the gate of Nanna when the elders sit"}.`; break;
    case "report": label = `Tell what you know, or keep silent`; goal = `Say yes to tell it to those who should hear it; say no to keep it to yourself.`; break;
    case "redeem": label = `Pay ${silver(h.grains ?? 0)} to set it free`; goal = `Pay ${silver(h.grains ?? 0)} to ${who(h.target)}.`; break;
    case "rite": label = h.remedy ? `Make ${w.other(h.remedy)}` : `Come to ${w.other(h.rite!)}`; goal = h.remedy ? `Make ${w.other(h.remedy)} where it is made.` : `Be at ${w.other(h.rite!)} on its day and take part in the rite.`; break;
    case "give":
      label = h.target ? `Pay ${thing} to ${who(h.target)} for ${him}` : h.as === "alms" ? `Give ${him} alms` : `Give ${him} ${thing}`;
      goal = `${h.target ? `Hand ${thing} to ${who(h.target)} on ${me.name}'s behalf` : `Hand ${me.name} ${thing}${h.as === "alms" ? " as alms" : ""}`}, now.${sold(h.good)}`; break;
    case "bring": label = h.place ? `Bring ${thing} to ${at(h.place)}` : `Bring ${him} ${thing}`;
      goal = `Get ${thing} and ${h.place ? `take ${(h.qty ?? 1) > 1 ? "them" : "it"} to ${at(h.place)}` : `give ${(h.qty ?? 1) > 1 ? "them" : "it"} to ${me.name}`}.${sold(h.good)}`; break;
    case "deliver": label = `Carry ${thing} to ${h.target ? who(h.target) : at(h.place)}`;
      goal = `Take ${thing} from ${me.name} and bring ${h.good && (h.qty ?? 1) > 1 ? "them" : "it"} to ${h.target ? who(h.target) : at(h.place)} before long.`; break;
    case "read": label = h.mode === "write" ? `Write a letter for ${him}` : `Read it aloud to ${him}`;
      goal = h.mode === "write" ? `Write it yourself if you can write; else pay a scribe's fee for it.` : h.tier! >= 5 ? `Read it to ${me.name} yourself: you must read the words of contracts.` : `Read it to ${me.name} yourself: you must read numbers and sums.`; break;
    case "hire": {
      const svc = h.service ? w.other(h.service) : "the work";
      label = h.for === "him" ? `Pay for ${svc} for ${him}` : h.by === "him" ? `Hire ${him}: ${svc}` : `Hire ${svc} through ${him}`;
      goal = `Pay ${h.grains ? silver(h.grains) : "the fee"}${h.by === "him" ? ` to ${me.name}` : ""}${h.units && h.units > 1 ? ` for ${h.units} days` : ""}.`; break;
    }
    case "persuade": label = h.target ? `Speak to ${who(h.target)} for ${him}` : `Win ${him} over`;
      goal = h.target ? `Find ${who(h.target)} and speak with ${w.person(h.target)?.sex === "f" ? "her" : "him"} for ${me.name}. Your good name with ${w.person(h.target)?.sex === "f" ? "her" : "his"} people counts, and so does what you know.` : `Say yes and put it to ${me.name}. Your good name with ${his} people counts.`; break;
    case "cite": {
      label = `Tell ${him} what you know of it`;
      const ways = [...new Set(h.knows!.map((k) => (/^(rumour|report)\./.test(k) ? "hear what is being said in the town" : `learn about ${w.other(k)}`)))];
      goal = `${list(ways)} first, then tell ${me.name}.`; break;
    }
    case "shelter": label = h.target ? `Keep ${who(h.target)} in your house` : `Keep ${thing} in your house for ${him}`;
      goal = h.target && who(h.target) === me.name ? `Keep ${me.name} hidden in your house while ${me.sex === "f" ? "she" : "he"} asks it; ${me.sex === "f" ? "she" : "he"} may be found.` : `Keep ${h.target ? who(h.target) : "it"} in your house while ${me.name} asks it; it may be found.`; break;
    case "vouch": label = h.target ? `Speak for ${him} to ${who(h.target)}` : `Speak for ${him} before the ${h.venue}`;
      goal = h.target ? `Find ${who(h.target)} and speak for ${me.name}.` : `Be at ${h.venue === "judges" ? "the temple of Ningublaga when the judges sit" : "the gate of Nanna when the elders sit"}.`; break;
    case "escort": label = `Walk with ${him} to ${at(h.place)}`; goal = `Go with ${me.name} to ${at(h.place)}${h.grains ? `, and pay ${him} ${silver(h.grains)}` : ""}.`; break;
    case "work": label = `Work ${h.watches} watches for ${him}`; goal = `Say yes by day and work for ${me.name}${h.grains ? ` for ${silver(h.grains)}` : ""}.`; break;
    case "talk": label = ""; goal = ""; break;
  }
  label = (h.label ?? label).replace(/^./, (c) => c.toUpperCase());
  goal = (h.goal ?? goal).replace(/^./, (c) => c.toUpperCase());
  return { label, goal };
}

// ------------------------------------------------------------------ looks and the end

export interface Looks {
  build: string; age: string; sex: "m" | "f"; garment: string; colour: string; trim: string | null; head: string; beard: boolean; carried: string;
}
const earliest = (s: string, table: [string, RegExp][], last = false): string | null => {
  let best: { at: number; v: string } | null = null;
  for (const [v, re] of table) {
    const g = new RegExp(re.source, "gi");
    for (const m of s.matchAll(g)) {
      const at = m.index!;
      if (!best || (last ? at > best.at : at < best.at)) best = { at, v };
    }
  }
  return best?.v ?? null;
};
const BUILD: [string, RegExp][] = [["lean", /\b(lean|thin|wiry|bony|gaunt|skinny)\b/], ["stout", /\b(stout|round|fat|plump|thick|heavy|big-bellied|paunch)/], ["small", /\b(small|little|slight|short|tiny)\b/], ["tall", /\b(tall|long-legged|lanky)\b/], ["broad", /\b(broad|burly|strong|thick-armed|big)\b/], ["stooped", /\b(stooped|stooping|bent|hunched|stoops)\b/]];
const GARMENT: [string, RegExp][] = [["loincloth", /\bloincloth/], ["kilt", /\bkilt/], ["flounced_robe", /\bflounced/], ["fringed_tunic", /\bfringed (?:\S+ )?tunic/], ["tunic", /\btunic|\bshirt/], ["robe", /\brobe|\bdress\b|\bgown/], ["cloak", /\bcloak|\bshawl|\bmantle|\bwrap\b/]];
/** world townspeople.md: a person drawn with the slave's lock says so under Looks (not "no hair-lock") */
const LOCK = /\b(abbuttum|slave'?s lock|slave lock|single lock at the back|lock at the back)\b/i;
const NO_LOCK = /\bno (?:hair-?)?lock\b|\bgrown (?:long )?over\b/i;
const HEAD: [string, RegExp][] = [ ["shaven", /\b(shaven|shaved|bald|shorn)\b/], ["turban", /\bturban/], ["headband", /\bheadband|\bfillet/], ["cloth", /\b(head-?cloth|cloth on (?:her|his) head|scarf|veil|hair tied up in a cloth)\b/], ["long_hair", /\b(long hair|curls|braid|plait|long-haired)\b/], ["bare_hair", /\bhair\b/]];
const CARRIED: [string, RegExp][] = [["spear", /\b(spears?|harpoons?)\b/], ["staff", /\b(staff|rod|stick|cane|crook)\b/], ["basket", /\bbaskets?\b/], ["jar", /\b(jars?|pots?|jugs?|pitchers?|water-skin)\b/], ["seal", /\bseals?\b/], ["net", /\bnets?\b/], ["pole", /\b(pole|punting)\b/], ["rope", /\b(ropes?|coil)\b/], ["tablet", /\b(tablets?|tally|tallies|sherd|stylus)\b/], ["tools", /\b(tools?|chisel|hammer|adze|awl|drill|razor|knife|measure|sūtu|bowl|scales?|balance|sickle|hoe|mallet|needle|spindle|whetstone|tongs|trowel|brick-mould)\b/], ["bread", /\b(bread|loaf|loaves)\b/], ["axe", /\baxe\b/], ["toy", /\b(toy|knucklebones|rattle|ball|doll)\b/]];
const PALETTE = ["wool-cream", "wool-brown", "reed-dry", "madder", "ochre"];

/** The Looks line → the client's figure tokens (client §2.8 "Figure from looks"). */
export function looksTokens(text: string, sex: "m" | "f", age: number): Looks {
  const s = text.replace(/`/g, "");
  const colours = [...s.matchAll(new RegExp(`\\b(${PALETTE.join("|")})\\b`, "g"))].map((m) => m[1]);
  const uniq = [...new Set(colours)];
  const a = age < 13 ? "child" : age < 20 ? "youth" : age >= 55 ? "old" : "adult";
  const head = LOCK.test(s) && !NO_LOCK.test(s) ? "hair_lock" : earliest(s, HEAD) ?? (sex === "m" ? "bare_hair" : "long_hair");
  const beard = sex === "m" && age >= 18 && head !== "shaven" && !/\b(beardless|no beard|clean-shaven|smooth-faced)\b/i.test(s);
  return {
    build: earliest(s, BUILD) ?? "medium", age: a, sex,
    garment: earliest(s, GARMENT.filter(([g]) => g !== "cloak")) ?? earliest(s, GARMENT) ?? (sex === "m" ? "tunic" : "robe"),
    colour: uniq[0] ?? (sex === "m" ? "wool-cream" : "wool-cream"), trim: uniq[1] ?? null, head, beard,
    carried: earliest(s, CARRIED, true) ?? "none",
  };
}

export interface AtEnd { fate: "stays" | "leaves" | "dead"; date: ContentDate | null; text: string }
/** "At the end" → fate and, for one who leaves before the city empties, the month he goes. */
export function parseAtEnd(text: string): AtEnd {
  const t = squash(text.replace(/\*\*(invented|attested|inferred)\*\*[^.]*\.?\s*$/i, ""));
  let date: ContentDate | null = null;
  const d = t.match(new RegExp(DATE_SRC));
  if (d) date = dateOf(d[0]);
  else {
    const m = t.match(/\bmonth ([IVX]+) of (?:Si|year) (\d+)/);
    if (m) date = { yearname: `yearname.si${m[2]}`, month: roman(m[1]), day: 1 };
  }
  if (/\b(already dead|is dead|has died|dies before|died in|dead by|is buried|dies on the|dies in)\b/i.test(t) && /before the city empties|already|\bdies (?:on|in) (?:the|his|her) (?!way)/i.test(t)) return { fate: "dead", date, text: t };
  const leaves = /\b(leaves?|goes|went|takes [^.]*\bnorth|carries (?:him|her|them) north|drives|carries|returns|poles|takes [^.;]*\binto the marsh|flees|sails|is carried|walks|gone|rides|marches|sent (?:upriver|north)|follows|moves the household)\b/i.test(t);
  const stays = /\b(stays?|remains?|keeps|stay behind|does not leave|will not leave|hides|the last living|last to go)\b/i.test(t);
  if (leaves && date) return { fate: "leaves", date, text: t };
  if (stays && !/\bthen (?:takes|goes|leaves)\b/i.test(t)) return { fate: "stays", date: null, text: t };
  if (leaves) return { fate: "leaves", date: null, text: t };
  throw new Error(`cannot read the end: "${t}"`);
}

/** Each raw beat → its dates, situation, three lines, change text and hook text. */
export interface Beat { from: ContentDate; until: ContentDate | null; situation: string | null; says: Says & { alt?: Partial<Says> }; change: string | null; hook: string | null; form?: string }
export function parseBeats(e: RawEntry): Beat[] {
  return e.beats.map((raw, k) => {
    const h = raw.match(/^\*\*(.+?)\.\*\*\s*/);
    if (!h) fail(e.id, `beat ${k + 1}: no date header`);
    const span = h![1];
    let from: ContentDate, until: ContentDate | null;
    let m: RegExpMatchArray | null;
    if ((m = span.match(new RegExp(`^${DATE_SRC} – the end$`)))) { from = dateOf(`${m[1]}/${m[2]}/Si ${m[3]}`); until = null; }
    else if ((m = span.match(new RegExp(`^${DATE_SRC} – ${DATE_SRC}$`)))) { from = dateOf(`${m[1]}/${m[2]}/Si ${m[3]}`); until = dateOf(`${m[4]}/${m[5]}/Si ${m[6]}`); }
    else if ((m = span.match(new RegExp(`^${DATE_SRC}$`)))) { from = dateOf(span); until = from; }
    else return fail(e.id, `beat ${k + 1}: cannot read the dates "${span}"`);
    const rest = raw.slice(h![0].length);
    const parts = new Map<string, string>();
    const marks = [...rest.matchAll(/\*(Situation|Says|Change|Hook|Form):\*/g)];
    const first = marks[0]?.index ?? rest.length;
    if (first > 0) parts.set("Situation", rest.slice(0, first));
    marks.forEach((mk, i) => parts.set(mk[1], rest.slice(mk.index! + mk[0].length, i + 1 < marks.length ? marks[i + 1].index! : rest.length)));
    const sit = (parts.get("Situation") ?? "").trim();
    // a beat that opens on its lines has no situation of its own (engine §3.20: situation may be null)
    const saysText = parts.get("Says") ?? fail(e.id, `beat ${k + 1}: no *Says:*`);
    let says: Says;
    try { says = says3(saysText); } catch (err) { return fail(e.id, `beat ${k + 1}: ${(err as Error).message}`); }
    const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
    return {
      from, until, situation: sit ? cap(sit.replace(/\s+/g, " ").trim()) : null, says,
      change: parts.get("Change")?.trim().replace(/\s+/g, " ") || null,
      hook: parts.get("Hook")?.trim().replace(/\s+/g, " ") || null,
      ...(parts.get("Form") ? { form: parts.get("Form")!.trim().replace(/\s+/g, " ") } : {}),
    };
  });
}

/**
 * The numbered items of a Knows field (world townspeople.md "Knows"): a number counts only when it is
 * the next in order, at the start or after whitespace, before ")"; "(from month XI of Si 11)" stays inside
 * its item. A field with no "1)" is one item.
 */
export function knowsItems(k: string): string[] {
  const t = k.trim();
  if (!/^\(?1\)/.test(t)) return [t];
  const out: string[] = [];
  let n = 1;
  let rest = t.replace(/^\(?1\)\s*/, "");
  for (;;) {
    const m = new RegExp(`(^|\\s)\\(?${n + 1}\\)\\s*`).exec(rest);
    if (!m) { out.push(rest.trim().replace(/;$/, "").trim()); break; }
    out.push(rest.slice(0, m.index).trim().replace(/;$/, "").trim());
    rest = rest.slice(m.index + m[0].length);
    n++;
  }
  return out.filter(Boolean);
}
