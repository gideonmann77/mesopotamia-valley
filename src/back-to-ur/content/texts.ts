// Player-visible text (docs/engine/README.md §2 `texts`, §3.19): every string of the content
// bundle and of the engine that can reach the player, each with its source id, and the
// designer-note check run over them by `bin/ur texts --check` and by the tests.
//
// Content strings are listed field by field from the content set. Engine strings are the prose
// string and template literals of the engine's source (events, spoken lines, refusals); a
// template's `${…}` parts are written `‹…›`, since they are filled at run time.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";
import type { ContentSet } from "../engine/types/content.ts";
import { voiceKnows } from "../engine/voice.ts";

/**
 * How a text is read, which decides the rules it must keep (§3.19):
 * - `scene`: what a person in Ur says or what the merchant sees (events, readings, rumours,
 *   lessons, commissions, clues, words of rites, answers, month notes, descriptions);
 * - `name`: a name or a short label (places, people, goods, rites, remedies);
 * - `reference`: the codex, the laws, glosses and sign meanings, read as a book is read;
 * - `source`: the source line under a codex entry, a citation by design;
 * - `tablet`: a tablet line's translation, with its declared `{slots}`;
 * - `engine`: a line written by the engine (event, spoken line, refusal);
 * - `api`: the engine's answer to a malformed request (an unknown id, a missing parameter, a bad
 *   setup), which the client never sends: checked only for the rules every text keeps;
 * - `transliteration`: an original's transliteration (§3.22), not English: checked only for
 *   "unfinished".
 */
export type TextClass = "scene" | "name" | "reference" | "source" | "tablet" | "engine" | "api" | "transliteration";

export interface PlayerText {
  /** where the text comes from: "<entity id>#<field>" for content, "engine/<file>:<line>" for the engine */
  source: string;
  cls: TextClass;
  text: string;
  /** slots the text may contain as `{name}` (tablet lines, commission claims) */
  slots?: string[];
  /** a townsperson's line or a spot's description (§3.19): it keeps the townspeople's rules too */
  town?: true;
}

/** Every player-visible string of a content set (§3.19), in file order. */
export function contentTexts(c: ContentSet): PlayerText[] {
  const out: PlayerText[] = [];
  const add = (source: string, cls: TextClass, text: string | undefined | null, slots?: string[]) => {
    if (typeof text === "string" && text.trim() !== "") out.push(slots ? { source, cls, text, slots } : { source, cls, text });
  };
  // source lines are shown with the badge on panels, cards and glosses (client §5.9), so each is a text
  const src = (e: { id: string; source?: string | null }) => add(`${e.id}#source`, "source", e.source);
  for (const d of c.districts) { add(`${d.id}#name`, "name", d.name); src(d as never); }
  for (const p of c.places) { add(`${p.id}#name`, "name", p.name); src(p as never); }
  for (const p of c.people) {
    add(`${p.id}#name`, "name", p.name);
    src(p as never);
    add(`${p.id}#public.appearance`, "scene", p.public.appearance);
    add(`${p.id}#public.bio`, "scene", p.public.bio);
    add(`${p.id}#seal.formula`, "scene", p.seal?.formula);
    for (const s of p.secrets) add(`${p.id}#secrets.${s.id}`, "scene", s.text);
  }
  for (const g of c.goods) { add(`${g.id}#name`, "name", g.name); src(g as never); }
  for (const s of c.services) { add(`${s.id}#name`, "name", s.name); src(s as never); }
  for (const m of c.months) {
    add(`${m.id}#name`, "name", m.name);
    add(`${m.id}#farm_work`, "scene", m.farm_work);
    add(`${m.id}#weather_text`, "scene", m.weather_text);
    src(m as never);
    m.documented.forEach((d, i) => add(`${m.id}#documented.${i}`, d.spoiler ? "reference" : "scene", d.text));
  }
  for (const r of c.rites) { add(`${r.id}#name`, "name", r.name); src(r as never); }
  for (const y of c.year_names) { add(`${y.id}#text`, "reference", y.text); src(y as never); }
  for (const s of c.signs) {
    src(s as never);
    add(`${s.id}#reading`, "reference", s.reading);
    add(`${s.id}#meaning`, "reference", s.meaning);
  }
  for (const t of c.tablet_templates) {
    const slots = [...Object.keys(t.slots), "day", "month", "yearname"];
    t.lines.forEach((l, i) => add(`${t.id}#lines.${i}.translation`, "tablet", l.translation, slots));
  }
  for (const j of c.jobs) {
    add(`${j.id}#title`, "scene", j.title);
    add(`${j.id}#claim_text`, "scene", j.claim_text, ["debtor", "amount"]);
    for (const [k, v] of Object.entries(j.beats ?? {})) add(`${j.id}#beats.${k}`, "scene", v);
    (j.clues ?? []).forEach((cl, i) => {
      for (const [k, v] of Object.entries(cl.texts)) add(`${j.id}#clues.${i}.${cl.method}.${k}`, "scene", v);
    });
  }
  for (const e of c.codex) {
    add(`${e.id}#title`, "name", e.title);
    add(`${e.id}#body`, "reference", e.body);
    add(`${e.id}#source`, "source", e.source);
    // engine §17.4.1: the words a topic is asked by, and the line a townsperson answers it with
    add(`${e.id}#ask.label`, "name", e.ask?.label);
    add(`${e.id}#ask.heard`, "scene", e.ask?.heard);
  }
  for (const l of c.laws) {
    add(`${l.id}#text`, "reference", l.text);
    add(`${l.id}#citation`, "source", l.citation);
  }
  for (const p of c.powers) {
    add(`${p.id}#name`, "name", p.name);
    add(`${p.id}#spheres`, "reference", p.spheres);
    src(p as never);
  }
  for (const r of c.remedies) {
    add(`${r.id}#name`, "name", r.name);
    add(`${r.id}#words`, "scene", r.words);
    src(r as never);
    (r.answers ?? []).forEach((a, i) => add(`${r.id}#answers.${i}`, "scene", a.text));
  }
  for (const e of c.events) {
    add(`${e.id}#text`, "scene", e.text);
    add(`${e.id}#readings.pious`, "scene", e.readings?.pious);
    add(`${e.id}#readings.practical`, "scene", e.readings?.practical);
  }
  for (const r of c.rumours) {
    add(`${r.id}#text`, "scene", r.text);
    add(`${r.id}#readings.pious`, "scene", r.readings?.pious);
    add(`${r.id}#readings.practical`, "scene", r.readings?.practical);
  }
  for (const l of c.lessons) {
    add(`${l.id}#text`, "scene", l.text);
    add(`${l.id}#reminder`, "scene", l.reminder);
  }
  // §3.22 the originals (not spoilers: those are shown only after the ending, and checked the same way)
  for (const a of c.artifacts ?? []) {
    add(`${a.id}#title`, "name", a.title);
    add(`${a.id}#about`, "reference", a.about);
    for (const k of ["date", "findspot", "holder", "museum_no", "physical"] as const) add(`${a.id}#${k}`, "reference", a[k]);
    add(`${a.id}#rendering`, "reference", a.texts.rendering?.text);
    add(`${a.id}#correction`, "reference", a.texts.correction);
    add(`${a.id}#corrected`, "reference", a.corrected);
    a.unknown.forEach((u, i) => add(`${a.id}#unknown.${i}`, "reference", u));
    add(`${a.id}#rights`, "source", a.rights);
    (a.texts.translit?.lines ?? []).forEach((l, i) => add(`${a.id}#translit.${i}`, "transliteration", l));
    a.images.forEach((im, i) => { add(`${a.id}#images.${i}.alt`, "reference", im.alt); add(`${a.id}#images.${i}.credit`, "source", im.credit); });
  }
  // §3.19, §3.20: the townspeople's visible lines; the secret, the end, the voice and the hooks' designer lines are never shown
  const town = (source: string, cls: TextClass, text: string | null | undefined) => {
    if (typeof text === "string" && text.trim() !== "") out.push({ source, cls, text, town: true });
  };
  for (const p of c.townspeople ?? []) {
    town(`${p.id}#name`, "name", p.name);
    town(`${p.id}#title`, "name", p.title);
    town(`${p.id}#meaning`, "reference", p.meaning);
    if (p.source) town(`${p.id}#source`, "source", p.source);
    town(`${p.id}#public.appearance`, "scene", p.public.appearance);
    town(`${p.id}#public.bio`, "scene", p.public.bio);
    for (const k of p.knows) {
      town(`${p.id}#knows.${k.fact}`, "scene", k.text);
      // engine §17.4.1: as he says it (world townspeople.md "Knows, spoken"); an empty item is still listed
      out.push({ source: `${p.id}#knows.${k.fact}.spoken`, cls: "scene", text: voiceKnows(k.text, p.name, p.sex), town: true });
    }
    p.beats.forEach((b, i) => {
      town(`${p.id}#beats.${i}.situation`, "scene", b.situation);
      town(`${p.id}#beats.${i}.says.greet`, "scene", b.says.greet);
      town(`${p.id}#beats.${i}.says.news`, "scene", b.says.news);
      town(`${p.id}#beats.${i}.says.self`, "scene", b.says.self);
      for (const k of ["greet", "news", "self"] as const) town(`${p.id}#beats.${i}.says.alt.${k}`, "scene", b.says.alt?.[k]);
      // §3.19: a request's label and goal are shown to the player (its designer line is not)
      town(`${p.id}#beats.${i}.hook.label`, "scene", b.hook?.label);
      town(`${p.id}#beats.${i}.hook.goal`, "scene", b.hook?.goal);
    });
  }
  for (const s of c.spots ?? []) town(`${s.id}#what`, "scene", s.what);
  const pl = c.scenario.player;
  add("scenario#player.seal.formula", "scene", pl.seal.formula);
  for (const [n, m] of Object.entries(pl.names_allowed_meanings ?? {})) add(`scenario#player.names_allowed_meanings.${n}`, "reference", m);
  for (const g of c.glossary) add(`glossary.${g.term}#gloss`, "reference", g.gloss);
  return out;
}

// ---------- engine strings ----------

const here = dirname(fileURLToPath(import.meta.url));
export const ENGINE_DIR = join(here, "..", "engine");

/** Engine files that never write player text: the bot, the simulator, the trial, types, the leak check. */
const ENGINE_SKIP = /(^|\/)(bot|simulate|heavens_trial|leak|hash|canonical|rng|odds)\.ts$|(^|\/)types\//;

function tsFiles(dir: string): string[] {
  const out: string[] = [];
  for (const f of readdirSync(dir).sort()) {
    const p = join(dir, f);
    if (statSync(p).isDirectory()) out.push(...tsFiles(p));
    else if (f.endsWith(".ts")) out.push(p);
  }
  return out;
}

interface Literal { text: string; line: number; before: string }

/** The string and template literals of TypeScript source, outside comments; `${…}` written `‹…›`. */
export function stringLiterals(src: string): Literal[] {
  const out: Literal[] = [];
  let i = 0;
  let line = 1;
  const n = src.length;
  // scan one literal opened by q at src[i]; returns its text and moves i past it
  const scan = (q: string): string => {
    let text = "";
    i++;
    while (i < n && src[i] !== q) {
      const c = src[i];
      if (c === "\n") line++;
      if (c === "\\") {
        const e = src[i + 1];
        text += e === "n" ? "\n" : e === "t" ? "\t" : e;
        i += 2;
        continue;
      }
      if (q === "`" && c === "$" && src[i + 1] === "{") {
        // a placeholder: skip to its matching brace, minding nested literals and braces
        let depth = 1;
        let expr = "";
        i += 2;
        while (i < n && depth > 0) {
          const d = src[i];
          if (d === "{") depth++;
          else if (d === "}") { depth--; if (depth === 0) break; }
          else if (d === "\n") line++;
          if (d === '"' || d === "'" || d === "`") {
            const start = i;
            scan(d);
            expr += src.slice(start, i + 1);
            i++;
            continue;
          }
          expr += d;
          i++;
        }
        text += `‹${expr.trim()}›`;
        i++;
        continue;
      }
      text += c;
      i++;
    }
    return text;
  };
  while (i < n) {
    const c = src[i];
    if (c === "\n") { line++; i++; continue; }
    if (c === "/" && src[i + 1] === "/") { while (i < n && src[i] !== "\n") i++; continue; }
    if (c === "/" && src[i + 1] === "*") {
      i += 2;
      while (i < n && !(src[i] === "*" && src[i + 1] === "/")) { if (src[i] === "\n") line++; i++; }
      i += 2;
      continue;
    }
    // a regular expression literal after an operator or bracket: skip it
    if (c === "/") {
      const prev = src.slice(Math.max(0, i - 30), i).replace(/\s+$/, "");
      if (/[(,=:[&|?{};]$|(^|[^\w)\]])!$|\breturn$/.test(prev)) {
        // a regular expression ends on its own line; if no end is found, the slash was a division
        let j = i + 1;
        let cls = false;
        while (j < n && (cls || src[j] !== "/") && src[j] !== "\n") {
          if (src[j] === "\\") j++;
          else if (src[j] === "[") cls = true;
          else if (src[j] === "]") cls = false;
          j++;
        }
        if (src[j] === "/") {
          i = j + 1;
          continue;
        }
      }
    }
    if (c === '"' || c === "'" || c === "`") {
      const startLine = line;
      const before = src.slice(Math.max(0, i - 60), i);
      const text = scan(c);
      i++;
      out.push({ text, line: startLine, before });
      continue;
    }
    i++;
  }
  return out;
}

/** A literal that is English prose the player may read: at least two words, not an internal error or key. */
function isProse(l: Literal): boolean {
  const t = l.text.replace(/‹[^›]*›/g, "x");
  if (!/[A-Za-z]{2,}[,;:]? +[A-Za-z‹]/.test(l.text) && !/[A-Za-z]{2,}[,;:]? +[a-z]{2,}/.test(t)) return false;
  if (/new Error\(\s*$|throw new TypeError\(\s*$|console\.\w+\(\s*$|log\.\w+\(\s*$/.test(l.before)) return false;
  if (/^[a-z_]+(:[a-z_.]+)?$/.test(t)) return false;
  return true;
}

/** Files that only validate requests and setups the client builds (§3.19 `api`). */
const API_FILES = /^(setup|params|registry|tablet_render)\.ts$/;
/** Refusals of a malformed request: an id the client never offers, a missing parameter, an action out of phase. */
const API_REJECTION = /ActionRejected\(\s*"(unknown_target|bad_params|unknown_action|not_implemented|wrong_phase)",\s*$/;

/** The prose literals of the engine's source files, each with "engine/<file>:<line>". */
export function engineTexts(dir: string = ENGINE_DIR): PlayerText[] {
  const out: PlayerText[] = [];
  for (const f of tsFiles(dir)) {
    const rel = relative(dir, f).split("\\").join("/");
    if (ENGINE_SKIP.test(rel)) continue;
    for (const l of stringLiterals(readFileSync(f, "utf8"))) {
      if (isProse(l)) out.push({ source: `engine/${rel}:${l.line}`, cls: API_FILES.test(rel) || API_REJECTION.test(l.before) ? "api" : "engine", text: l.text });
    }
  }
  return out;
}

// ---------- the designer-note check ----------

export interface TextFinding { source: string; rule: string; text: string; match: string }

const ID_PREFIXES = "district|place|person|good|item|service|month|rite|yearname|sign|tablet|job|codex|law|power|remedy|event|rumour|report|lesson";

/** Rules every player-visible text keeps (§3.19). Each is [name, pattern, classes it applies to]. */
const RULES: [string, RegExp, TextClass[] | "all"][] = [
  ["speaks of the player", /\bplayers?'?s?\b/i, "all"],
  ["speaks of the engine", /\bthe engine\b|\bthe game engine\b/i, "all"],
  ["unfinished", /\bTODO\b|\bTBD\b|\bFIXME\b|\bXXX\b|\?\?\?/, "all"],
  ["research note", /\b(month|day|date|year) unknown\b|\bunknown in Si\b|\bnot in the reports\b|\breports? (say|give|mark)/i, "all"],
  ["raw id", new RegExp(`\\b(${ID_PREFIXES})\\.[a-z0-9_]+`), "all"],
  ["citation outside a source line", /\bR17(40|38)\b|\bRFix\b|\bRFug\b|\bN:[a-z_]+/, ["scene", "name", "engine", "tablet"]],
  // a source line cites the evidence in plain words: never a project file or an internal report code
  ["file name", /\.md\b|\bdocs\/|\breports\/|\bresearch_notes\b|\bmachine data\b/i, "all"],
  ["internal code", /\bR17\d\d\b|\bRFix\b|\bRFug\b|\bN:[a-z_]+/, ["source", "reference"]],
  ["stage direction in brackets", /\([^)]*\)|\[[^\]]*\]/, ["scene", "name", "engine"]],
  ["schema word", /\b(variant|slot|schema|trigger|truth|valence|domain|fortune row|heaven|bp|permille|grains? per|mark(ed)? (as )?(attested|inferred|invented)|attested|inferred|invented|composed for the game|for the game)\b/i, ["scene", "name", "engine"]],
  ["hidden truth named", /\b(claim|debt|tablet|loan|it) (is|was) (sound|void|false)\b|\b(sound|void|false) (claim|variant|debt)\b|\bthe truth\b/i, ["scene", "engine"]],
  // (C19) the codex is read as a book of the city: never the makers' process
  ["designer wording", /\bthe operator\b|\ba game choice\b|\bthe (designer|developer)s?\b|\bplaytest/i, "all"],
  ["probability or mechanics", /\d+ ?%|\bper ?cent\b|\bpercent\b|\bprobabilit|\bchance of\b|\bodds\b|\brandom\b|\bpoints?\b|\bscore\b|\bstat(s|istics)?\b|\blevel up\b|\b(XP|HP)\b|\bbonus\b|\bmodifier\b/i, ["scene", "name", "engine"]],
];

/**
 * An engine placeholder that writes an id, a key or a bare number of grains rather than words: a
 * plain variable or member whose last name is one of these.
 */
const RAW_ID_EXPR = /^[\w.!?]*\b(id|lot|tablet|good|place|district|remedy|hire|slot|t|ref|outcome|kind|level|method|move|source|lesson|type|template|c\.kind)$/;

/** §3.19 townspeople: client §2.12's never-appear list, and lines that foresee the abandonment. */
const TOWN_RULES: [string, RegExp][] = [
  ["never appears", /\b(camels?|coins?|iron|horse-?back|riding a horse|rides? a horse|chariots?|glazed bricks?|glass|papyrus|scrolls?|ink|paper|chickens?|hens?|cats?)\b/i],
  ["foresees the abandonment", /\b(abandon(ed|ment|s)?|the city (is )?(empties|emptying|will empty|falls|will fall)|the last days|for good|deserted city|empty city)\b/i],
];

/** Engine §17.4.1: answers that say nothing (the old stubs), and a knows item not yet in a person's voice. */
// (B9) a reply never ends in a lead-in with nothing after it ("Listen, then.", "Hear this:")
const STUB = /\? Listen, then\.|\bI only know what everybody knows\b|^[^"]{2,60} tells you: |\b(Listen, then|Listen|Hear this|Hear me)[.:]"?$/;

/** Placeholders a content text may hold: its declared slots only. */
const SLOT = /\{([a-z_]+)\}/g;

/** Findings of the designer-note check over a list of texts. */
export function checkTexts(texts: PlayerText[]): TextFinding[] {
  const out: TextFinding[] = [];
  for (const t of texts) {
    // an engine template is checked on its words; its placeholders are checked for ids below
    // a lesson's price slot ({price:<good>}, world lessons.md) is said as a price ("two grains")
    const priced = t.text.replace(/\{price:[a-z]+\.[a-z0-9_]+\}/g, "two grains");
    const words = t.cls === "engine" || t.cls === "api" ? priced.replace(/‹[^›]*›/g, "‹›") : priced;
    if (t.cls === "transliteration") {
      const m = RULES.find(([r]) => r === "unfinished")![1].exec(t.text);
      if (m) out.push({ source: t.source, rule: "unfinished", text: t.text, match: m[0] });
      continue;
    }
    for (const [rule, re, classes] of RULES) {
      if (classes !== "all" && !classes.includes(t.cls)) continue;
      const m = re.exec(words);
      if (m) out.push({ source: t.source, rule, text: t.text, match: m[0] });
    }
    if (t.cls === "scene" || t.cls === "engine") {
      const m = STUB.exec(t.text);
      if (m) out.push({ source: t.source, rule: "stub answer", text: t.text, match: m[0] });
    }
    if (t.source.endsWith(".spoken")) {
      if (/^That\b/.test(t.text)) out.push({ source: t.source, rule: "knows not spoken", text: t.text, match: "That" });
      if (!/[A-Za-zÀ-ž]{2}/.test(t.text)) out.push({ source: t.source, rule: "empty item", text: t.text, match: t.text });
    }
    if (t.town) {
      for (const [rule, re] of TOWN_RULES) {
        const m = re.exec(t.text);
        if (m) out.push({ source: t.source, rule, text: t.text, match: m[0] });
      }
    }
    if (t.cls === "engine") {
      for (const m of t.text.matchAll(/‹([^›]*)›/g)) {
        if (RAW_ID_EXPR.test(m[1].trim())) out.push({ source: t.source, rule: "raw id", text: t.text, match: m[0] });
      }
    }
    if (t.cls !== "engine") {
      for (const m of priced.matchAll(SLOT)) {
        if (!t.slots?.includes(m[1])) out.push({ source: t.source, rule: "unfilled slot", text: t.text, match: m[0] });
      }
      if (/\{[^}]*$|^[^{]*\}/.test(priced)) out.push({ source: t.source, rule: "unfilled slot", text: t.text, match: "{" });
    }
  }
  return out;
}

/** All player-visible texts: the content's, then the engine's. */
export const allTexts = (c: ContentSet, engineDir?: string): PlayerText[] => [...contentTexts(c), ...engineTexts(engineDir)];
