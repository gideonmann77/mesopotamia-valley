// Shared helpers for the converters of goods, signs, tablet templates, laws, lessons, heavens
// (powers, remedies, reports), rites, events and rumours: they read docs/world/*.md and write
// src/back-to-ur/content/data/*.json. docs/ is the source of truth; these scripts only render it.

import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

export const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "../..");
export const WORLD = join(ROOT, "docs/world");
export const DATA = join(ROOT, "src/back-to-ur/content/data");

export function readWorld(file: string): string {
  return readFileSync(join(WORLD, file), "utf8");
}

/** Write a content file in the repository's JSON style (one-space indent, trailing newline). */
export function writeData(file: string, value: unknown): void {
  writeFileSync(join(DATA, file), JSON.stringify(value, null, 1) + "\n");
}

export interface Table {
  /** line number (1-based) of the header row */
  line: number;
  /** the nearest heading above the table */
  heading: string;
  header: string[];
  rows: string[][];
}

function splitRow(line: string): string[] {
  const t = line.trim().replace(/^\|/, "").replace(/\|$/, "");
  return t.split("|").map((c) => c.trim());
}

/** Every pipe table in a markdown text, with the heading it sits under. */
export function tables(text: string): Table[] {
  const lines = text.split("\n");
  const out: Table[] = [];
  let heading = "";
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    if (/^#{1,6} /.test(l)) heading = l.replace(/^#+ /, "").trim();
    if (l.trim().startsWith("|") && i + 1 < lines.length && /^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) {
      const t: Table = { line: i + 1, heading, header: splitRow(l), rows: [] };
      let j = i + 2;
      while (j < lines.length && lines[j].trim().startsWith("|")) t.rows.push(splitRow(lines[j++]));
      out.push(t);
      i = j - 1;
    }
  }
  return out;
}

/** The first table whose header starts with the given cells. */
export function tableWithHeader(text: string, ...first: string[]): Table {
  const t = tables(text).find((x) => first.every((h, i) => x.header[i] === h));
  if (!t) throw new Error(`no table with header ${first.join(" | ")}`);
  return t;
}

/** A row as an object keyed by header cells. */
export function rowObj(t: Table, r: string[]): Record<string, string> {
  const o: Record<string, string> = {};
  t.header.forEach((h, i) => (o[h] = r[i] ?? ""));
  return o;
}

/** Backticked ids with the given prefixes, in order. */
export function idsIn(cell: string, ...prefixes: string[]): string[] {
  const re = /`([a-z_]+\.[a-z0-9_]+)`/g;
  return [...cell.matchAll(re)].map((m) => m[1]).filter((id) => prefixes.some((p) => id.startsWith(p + ".")));
}

/** The single backticked id of a cell. */
export function idOf(cell: string): string {
  const m = /^`([a-z_]+\.[a-z0-9_]+)`$/.exec(cell.trim());
  if (!m) throw new Error(`not an id cell: ${cell}`);
  return m[1];
}

const ROMAN: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };
export function roman(s: string): number {
  const n = ROMAN[s.trim()];
  if (!n) throw new Error(`not a month numeral: ${s}`);
  return n;
}
export const ROMAN_RE = "(XII|XI|X|IX|VIII|VII|VI|V|IV|III|II|I)";

/** Months a to b inclusive, wrapping past XII. */
export function monthRange(a: number, b: number): number[] {
  const out: number[] = [];
  for (let m = a; ; m = (m % 12) + 1) {
    out.push(m);
    if (m === b) break;
  }
  return out;
}

/** The evidence mark a cell starts with (attested | inferred | invented), else the fallback. */
export function markOf(evidence: string, fallback: "attested" | "inferred" | "invented"): "attested" | "inferred" | "invented" {
  const m = /^\**\s*(attested|inferred|invented)/i.exec(evidence.trim());
  return m ? (m[1].toLowerCase() as "attested" | "inferred" | "invented") : fallback;
}

/** Prose for a content text field: drop bold markers and code backticks; keep *italic* term markup. */
export function prose(s: string): string {
  return s.replace(/\*\*/g, "").replace(/`/g, "").trim();
}

/** A quoted cell ("...") without its outer quotation marks. */
export function unquote(s: string): string {
  const t = s.trim();
  return t.startsWith('"') && t.endsWith('"') ? t.slice(1, -1) : t;
}

/** The domain ids of engine §14.1: they may appear only in remedy.domain and good.amulet.domain (§17.5). */
export const DOMAIN_IDS = ["oath_nanna", "justice_shamash", "dreams_ningal", "sickness_enki", "personal_god", "family_dead"];
const DOMAIN_RE = new RegExp(`(?<![.\\w])(${DOMAIN_IDS.join("|")})(?!\\w)`);
/** Throw if a text that will be stored outside a domain field contains a domain id. */
export function assertNoDomain(where: string, value: unknown): void {
  const m = DOMAIN_RE.exec(JSON.stringify(value));
  if (m) throw new Error(`${where}: domain id ${m[1]} would leak into content`);
}

/** Days written in content → playable day (engine §3, "Days written in content"). */
export function playableDay(w: number): number {
  return w === 1 ? 1 : w <= 8 ? 2 : w <= 15 ? 3 : 4;
}
