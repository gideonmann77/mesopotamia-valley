// Markdown helpers for the converter of districts, places, people, services, months, year names
// and the scenario (places-people-convert.ts). They read docs/world/*.md; docs/ is the source of
// truth and these scripts only render it.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const WORLD = join(ROOT, "docs/world");
export const DATA = join(ROOT, "src/back-to-ur/content/data");

export const WATCHES = ["dawn", "morning", "midday", "afternoon", "evening", "night"] as const;
export type Watch = (typeof WATCHES)[number];

export function readWorld(file: string): string {
  return readFileSync(join(WORLD, file), "utf8");
}

/** Write a content file in the repository's JSON style (one-space indent, trailing newline). */
export function writeData(file: string, value: unknown): void {
  writeFileSync(join(DATA, file), JSON.stringify(value, null, 1) + "\n");
}

/** The lines of a section: from the heading matching `re` to the next heading of the same or a higher level. */
export function section(text: string, re: RegExp): string {
  const lines = text.split("\n");
  const start = lines.findIndex((l) => /^#+ /.test(l) && re.test(l));
  if (start < 0) throw new Error(`section not found: ${re}`);
  const level = lines[start].match(/^#+/)![0].length;
  let end = lines.length;
  for (let i = start + 1; i < lines.length; i++) {
    const m = lines[i].match(/^(#+) /);
    if (m && m[1].length <= level && !inFence(lines, i)) { end = i; break; }
  }
  return lines.slice(start, end).join("\n");
}

function inFence(lines: string[], i: number): boolean {
  let n = 0;
  for (let k = 0; k < i; k++) if (lines[k].startsWith("```")) n++;
  return n % 2 === 1;
}

export interface Table { header: string[]; rows: string[][] }

export function splitRow(line: string): string[] {
  const t = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return t.split("|").map((c) => c.trim());
}

/** Every pipe table in a text, outside code fences. */
export function tables(text: string): Table[] {
  const lines = text.split("\n");
  const out: Table[] = [];
  let fence = false;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith("```")) { fence = !fence; continue; }
    if (fence) continue;
    if (lines[i].startsWith("|") && lines[i + 1]?.match(/^\|[-| :]+\|$/)) {
      const t: Table = { header: splitRow(lines[i]), rows: [] };
      let j = i + 2;
      while (j < lines.length && lines[j].startsWith("|")) t.rows.push(splitRow(lines[j++]));
      out.push(t);
      i = j - 1;
    }
  }
  return out;
}

/** The first table whose header starts with the given column names. */
export function tableWith(text: string, ...cols: string[]): Table {
  const t = tables(text).find((x) => cols.every((c, i) => x.header[i] === c));
  if (!t) throw new Error(`table not found: ${cols.join(" | ")}`);
  return t;
}

/** A two-column "| Field | Value |" table as a map. */
export function fieldTable(text: string): Map<string, string> {
  const t = tableWith(text, "Field", "Value");
  return new Map(t.rows.map((r) => [r[0], r[1]]));
}

/** The contents of the first ``` fence in a text. */
export function fence(text: string): string[] {
  const m = text.match(/```\n([\s\S]*?)\n```/);
  if (!m) throw new Error("no code fence");
  return m[1].split("\n");
}

/** Split at `sep` where not inside parentheses, brackets or double quotes. */
export function splitTop(s: string, sep: string): string[] {
  const out: string[] = [];
  let depth = 0, quote = false, cur = "";
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === '"' || ch === "“" || ch === "”") quote = !quote;
    if (!quote && (ch === "(" || ch === "[")) depth++;
    if (!quote && (ch === ")" || ch === "]")) depth = Math.max(0, depth - 1);
    if (depth === 0 && !quote && s.startsWith(sep, i)) { out.push(cur); cur = ""; i += sep.length - 1; continue; }
    cur += ch;
  }
  out.push(cur);
  return out.map((x) => x.trim()).filter((x) => x.length > 0);
}

/** Remove top-level parenthetical groups. */
export function stripParens(s: string): string {
  let depth = 0, out = "";
  for (const ch of s) {
    if (ch === "(") { depth++; continue; }
    if (ch === ")") { depth = Math.max(0, depth - 1); continue; }
    if (depth === 0) out += ch;
  }
  return out.replace(/\s+/g, " ").trim();
}

/** Every backticked id with the given prefixes, in order. */
export function ids(s: string, prefix: string): string[] {
  const re = new RegExp("`((?:" + prefix + ")\\.[a-z0-9_]+)`", "g");
  return [...s.matchAll(re)].map((m) => m[1]);
}

export function firstId(s: string, prefix: string): string | null {
  return ids(s, prefix)[0] ?? null;
}

/** Plain text for the player: drop bold markers and backticks, keep *italic* term markup. */
export function plain(s: string): string {
  return s.replace(/\*\*([^*]+)\*\*/g, "$1").replace(/`/g, "").trim();
}

/** Text for `note`: as written, minus markdown bold and backticks, without doubled full stops. */
export function noteText(s: string): string {
  return plain(s).replace(/([.!?])\.(?=\s|$)/g, "$1");
}

/** The evidence mark a world evidence text starts with. */
export function markOf(evidence: string): "attested" | "inferred" | "invented" {
  const m = plain(evidence).toLowerCase().match(/\b(attested|inferred|invented)\b/);
  if (!m) throw new Error(`no mark in: ${evidence}`);
  return m[1] as "attested" | "inferred" | "invented";
}

/**
 * A short citation from an evidence text: what follows the first " — " up to the first
 * top-level ": " or ". " (the longer text goes to `note`).
 */
export function citation(evidence: string): string | null {
  const e = firstSentence(plain(evidence));
  const k = e.indexOf(" — ");
  if (k < 0) {
    const p = e.match(/\(((?:R1740|R1738|RFix|RFug|N:)[^)]*)\)/);
    return p ? p[1] : null;
  }
  const rest = e.slice(k + 3);
  let depth = 0;
  for (let i = 0; i < rest.length; i++) {
    const ch = rest[i];
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (depth < 0) return rest.slice(0, i).trim();
    if (depth === 0 && (rest.startsWith(": ", i) || (rest.startsWith(". ", i) && !/(?:\bNo|\bp|\bpp|\bcf)$/.test(rest.slice(0, i))) || rest.startsWith("; ", i) && !/^; (?:R1740|R1738|RFix|RFug|N:|UE|ARCHIBAB)/.test(rest.slice(i)))) {
      return rest.slice(0, i).trim();
    }
  }
  return rest.replace(/\.$/, "").trim();
}

/** Watches from a world opening text ("dawn–afternoon", "dawn, evening", "all watches"). */
export function watchesOf(text: string): Watch[] {
  const t = stripParens(text).toLowerCase();
  if (/^(never|closed)/.test(t)) return [];
  if (/all watches|^always/.test(t)) return [...WATCHES];
  const out = new Set<Watch>();
  const w = WATCHES.join("|");
  for (const m of t.matchAll(new RegExp(`(${w})(?:\\s*[–-]\\s*(${w}))?`, "g"))) {
    const a = WATCHES.indexOf(m[1] as Watch);
    const b = m[2] ? WATCHES.indexOf(m[2] as Watch) : a;
    for (let i = a; i <= b; i++) out.add(WATCHES[i]);
  }
  return WATCHES.filter((x) => out.has(x));
}

/** A written day of the month (1–30) to the playable day 1–4 (engine §3). */
export function playDay(w: number): number {
  return w === 1 ? 1 : w <= 8 ? 2 : w <= 15 ? 3 : 4;
}

const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
export function roman(s: string): number {
  const n = ROMAN[s.toUpperCase()];
  if (!n) throw new Error(`not a month numeral: ${s}`);
  return n;
}

/** The first sentence of a text (". " at parenthesis depth 0, not after "No", "p" or "pp"). */
export function firstSentence(s: string): string {
  let depth = 0;
  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (ch === "(") depth++;
    if (ch === ")") depth--;
    if (depth === 0 && s.startsWith(". ", i) && !/(?:\bNo|\bp|\bpp|\bcf)$/.test(s.slice(0, i))) return s.slice(0, i + 1);
  }
  return s;
}

// ---------------------------------------------------------------- names in signs

export type Token = string | { unlisted: string };
export const DIVINE: [string, Token[]][] = [];
export function loadDivine(): void {
  if (DIVINE.length) return;
  const t = tableWith(readWorld("people.md"), "Divine element", "Signs (in order)");
  for (const r of t.rows) {
    const signs: Token[] = [];
    for (const m of r[1].matchAll(/`(sign\.[a-z0-9_]+)`|`\{"unlisted": "([^"]+)"\}`/g)) signs.push(m[1] ? m[1] : { unlisted: m[2] });
    for (const n of r[0].split(",")) DIVINE.push([n.trim(), signs]);
  }
  DIVINE.sort((a, b) => b[0].length - a[0].length);
}

/** people.md "Name written": DIŠ or MUNUS, the divine element's signs, the rest as one unlisted token. */
export function nameSigns(name: string, sex: "m" | "f"): Token[] {
  loadDivine();
  const parts = name.split("-");
  let divine: Token[] = [];
  let k = -1;
  for (let i = 0; i < parts.length && k < 0; i++) {
    for (const [d, signs] of DIVINE) {
      if (parts[i] === d || (d.length >= 4 && parts[i].startsWith(d))) { divine = signs; k = i; break; }
    }
  }
  const rest = parts.filter((_, i) => i !== k).join("-").toLowerCase();
  const out: Token[] = [sex === "m" ? "sign.n1" : "sign.sal", ...divine];
  if (rest) out.push({ unlisted: rest });
  return out;
}

