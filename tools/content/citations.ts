// Source lines shown to the player (docs/world/README.md "Source lines shown to the player"):
// every evidence cell of the world spec is rendered into plain words before it reaches a content
// file. File prefixes and "machine data" go; the opening mark word is not repeated (the badge shows
// it) unless it says more than the badge; a report short form with its publication in brackets
// becomes that publication; a short form standing alone becomes the topic it covers, all such
// topics in one phrase; works cited by short name are written in full the first time in a line.
// The tables are read from docs/world/README.md, so the spec decides the words.

import { readFileSync } from "node:fs";
import { join, resolve, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const README = join(resolve(dirname(fileURLToPath(import.meta.url)), "../.."), "docs/world/README.md");

interface Tables { topics: Map<string, string>; works: { cited: string; full: string; short: string }[] }
let cached: Tables | null = null;

function cells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

/** The topic and works tables of the "Source lines shown to the player" section. */
function readTables(): Tables {
  if (cached) return cached;
  const text = readFileSync(README, "utf8");
  const start = text.indexOf("### Source lines shown to the player");
  if (start < 0) throw new Error("docs/world/README.md has no 'Source lines shown to the player' section");
  const end = text.indexOf("\nThe reports' own corrections", start);
  const section = text.slice(start, end < 0 ? undefined : end);
  const topics = new Map<string, string>();
  const works: Tables["works"] = [];
  let mode: "topics" | "works" | null = null;
  for (const line of section.split("\n")) {
    if (!line.trim().startsWith("|")) { mode = null; continue; }
    const c = cells(line);
    if (c[0] === "Short form" && c[1].startsWith("Topic")) { mode = "topics"; continue; }
    if (c[0] === "Work (as cited)") { mode = "works"; continue; }
    if (/^-+$/.test(c[0].replace(/:/g, ""))) continue;
    if (mode === "topics") topics.set(c[0], c[1]);
    if (mode === "works") works.push({ cited: c[0], full: c[1], short: c[2] });
  }
  if (!topics.has("R1740") || !works.length) throw new Error("the source-line tables of docs/world/README.md have changed");
  // longest first, so "Farber 2021" is matched before "Farber"
  works.sort((a, b) => b.cited.length - a.cited.length);
  cached = { topics, works };
  return cached;
}

const CODE = /\b(R17\d\d|RFix|RFug|N:[a-z_]+)\b/;
const CODE_G = /\b(R17\d\d|RFix|RFug|N:[a-z_]+)\b/g;
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

/** The matching close bracket of the "(" at i, or -1. */
function closeOf(s: string, i: number): number {
  let d = 0;
  for (let k = i; k < s.length; k++) {
    if (s[k] === "(") d++;
    else if (s[k] === ")" && --d === 0) return k;
  }
  return -1;
}

/** Rule 2: the opening mark word in plain words, or nothing when the badge already says it. */
function openingMark(s0: string): string {
  let s = s0;
  const rest = (r: string, joiner: string) => {
    const t = r.replace(/^[\s,;:—-]+/, "");
    if (!t) return "";
    if (t.startsWith("(") && closeOf(t, 0) === t.length - 1) return `${joiner}${t.slice(1, -1)}`;
    return `${joiner}${t}`;
  };
  let m: RegExpMatchArray | null;
  if ((m = s.match(/^invented estimate\b/i))) return "An estimate made for the game" + rest(s.slice(m[0].length), s.slice(m[0].length).trim().startsWith("(") ? ", " : "; ");
  if ((m = s.match(/^invented convention\b/i))) return "A convention chosen for the game" + rest(s.slice(m[0].length), "; ");
  if ((m = s.match(/^derived from\b/i))) return "Worked out from" + s.slice(m[0].length);
  if ((m = s.match(/^law only\b/i))) return "Known only from the law collections" + rest(s.slice(m[0].length), ": ");
  if ((m = s.match(/^invented\b/i))) {
    const r = rest(s.slice(m[0].length), ", ");
    return r ? `Made for the game${r}` : "";
  }
  if ((m = s.match(/^(attested|inferred)(?: (?:text|reference|existence|ratio|minimum|name|in sense))?(?:,? (earlier|elsewhere))?\b/i))) {
    const after = s.slice(m[0].length);
    if (m[2]) return `Recorded ${m[2].toLowerCase()}${rest(after, " ").replace(/^ (?=[^(])/, /^\s*,/.test(after) ? ", " : "; ")}`;
    // "attested chapels", "attested (practice) and law only": the mark qualifies what follows
    const t = after.replace(/^\s+/, "");
    if (t && !/^[—:;,-]/.test(t) && !(t.startsWith("(") && (closeOf(t, 0) === t.length - 1 || /^\([^)]*\)\s*[—;]/.test(t)))) return cap(m[1]) + after;
    // a bracket that opens what is left says what is attested: "attested (seal designs) — R1740"
    const r = rest(after, "");
    if (r.startsWith("(")) { const k = closeOf(r, 0); if (k > 0) return r.slice(1, k) + r.slice(k + 1); }
    return r;
  }
  return s;
}

/** Render one evidence cell of the world spec as the source line a player reads; "" for none. */
export function playerSource(raw: string): string {
  const { topics, works } = readTables();
  let s = raw.trim();
  // rule 1: a file prefix, "machine data"
  s = s.replace(/^[A-Za-z_]+\.md(?: [a-z ]+table)?\s*(?:machine data)?\s*(?::\s*|$)/, "");
  s = s.replace(/^\(([^()]*)\)$/, "$1");
  if (!s || /^machine data$/i.test(s)) return "";
  s = openingMark(s).replace(/\*([^*]+)\*/g, "$1");
  if (!s) return "";
  // rule 3: a short form with its publication in brackets
  for (let guard = 0; guard < 20; guard++) {
    const m = s.match(/\b(R17\d\d|RFix|RFug|N:[a-z_]+)\s*\(/);
    if (!m || m.index === undefined) break;
    const open = m.index + m[0].length - 1, close = closeOf(s, open);
    if (close < 0) break;
    s = s.slice(0, m.index) + s.slice(open + 1, close) + s.slice(close + 1);
  }
  // rule 4: short forms standing alone become one phrase of topics
  const found: string[] = [];
  s = s.replace(CODE_G, (code) => {
    const t = topics.get(code) ?? (code.startsWith("N:") ? `research notes on ${code.slice(2).replace(/_/g, " ")}` : null);
    if (!t) throw new Error(`no topic for the short form ${code} in docs/world/README.md`);
    if (!found.includes(t)) found.push(t);
    return "\u0000";
  });
  s = s.replace(/\s*(?:[,;]\s*|—\s*|and\s+)?\u0000(?:\s*[,;:]\s*\u0000)*/g, "\u0000").replace(/\u0000/g, "");
  // rule 6
  s = s.replace(/\bnot in the reports\b/g, "not found in the published record").replace(/\b(the )?reports? (say|give)s?\b/gi, "the published record says");
  // rule 5: works cited by short name, in full the first time in a line
  const seen = new Set<string>();
  const tokens: string[] = [];
  for (const w of works) {
    const re = new RegExp(`(?<![\\w\u0001])${esc(w.cited)}(?![\\w])`, "g");
    s = s.replace(re, () => {
      const key = w.full;
      const out = seen.has(key) ? w.short : w.full;
      seen.add(key);
      tokens.push(out);
      return `\u0001${tokens.length - 1}\u0001`;
    });
  }
  s = s.replace(/\u0001(\d+)\u0001/g, (_, i) => tokens[Number(i)]);
  // tidy separators left by the removals
  s = s.replace(/\(\s*\)/g, "").replace(/\s+([,;:)])/g, "$1").replace(/([,;:])\1+/g, "$1").replace(/[,;:]\s*([,;:])/g, "$1")
    .replace(/\s*—\s*$/, "").replace(/^[\s,;:—-]+|[\s,;:—-]+$/g, "").replace(/\s{2,}/g, " ").replace(/\s—\s*;/g, ";").replace(/—\s*([,;])/g, "$1");
  if (found.length) {
    const phrase = `published studies of ${found.map((t, i) => (i === 0 ? t : `of ${t}`)).join(", ").replace(/, (of [^,]*)$/, " and $1")}, summarised for the game`;
    s = s ? `${s}; ${phrase}` : phrase;
  }
  s = s.replace(/\s—\s/g, ": ");
  if (CODE.test(s) || /\.md\b/.test(s)) throw new Error(`a source line still names a file or a report: ${s}`);
  return cap(s.trim());
}
