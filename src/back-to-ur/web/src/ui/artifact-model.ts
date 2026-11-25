// The originals in the client, pure (docs/client/README.md §5.14, §5.9 "The originals", §5.6):
// ATF lines written as Assyriologists write them with the player's known signs picked out, the
// view's plain lines, the codex's grouping and search, and the tablet viewer's real example.

import type { Artifact, ArtifactKind, ArtifactTexts } from "../../../engine/types/artifact.ts";
import { fold } from "./codex-filter.ts";

/** A sign value in one index form: "u₄" → "u4", "kù" → "ku3", "šum" → "szum", "ṣi₂" → "s,i2". */
export function normValue(v: string): string {
  let s = v.normalize("NFC").trim().toLowerCase();
  s = s.replace(/[₀-₉]/g, (d) => String(d.charCodeAt(0) - 0x2080)).replace(/ₓ/g, "x");
  let index = "";
  s = s.replace(/[áéíú]/g, (c) => { index = "2"; return "aeiu"["áéíú".indexOf(c)]; })
    .replace(/[àèìù]/g, (c) => { index = "3"; return "aeiu"["àèìù".indexOf(c)]; });
  s = s.replace(/š/g, "sz").replace(/ṣ/g, "s,").replace(/ṭ/g, "t,").replace(/ḫ/g, "h").replace(/ŋ/g, "g");
  return index && !/\d$/.test(s) ? s + index : s;
}

/** value → sign id, for the signs the player knows ("ud / u₄ / babbar / utu"). */
export function knownValues(signs: readonly { id: string; translit: string }[]): Map<string, string> {
  const m = new Map<string, string>();
  for (const s of signs) for (const v of s.translit.split(/\s*[/,;]\s*/)) {
    const n = normValue(v);
    if (n && !m.has(n)) m.set(n, s.id);
  }
  return m;
}

export interface AtfPart { text: string; sep: string; det: boolean; sum: boolean; sign: string | null }
export type AtfLine =
  | { kind: "head"; text: string }
  | { kind: "note"; text: string }
  | { kind: "line"; n: string | null; words: AtfPart[][] };

const SUB = "₀₁₂₃₄₅₆₇₈₉";
/** One ATF sign value written out: sz → š, s, → ṣ, t, → ṭ, h → ḫ, index digits subscript. */
function pretty(v: string): string {
  return v
    .replace(/sz/g, "š").replace(/SZ/g, "Š").replace(/s,/g, "ṣ").replace(/S,/g, "Ṣ").replace(/t,/g, "ṭ").replace(/T,/g, "Ṭ")
    .replace(/h/g, "ḫ").replace(/H/g, "Ḫ")
    .replace(/([a-zA-Zšṣṭḫ])(\d+)(?=$|[^\d(])/g, (_m, c: string, d: string) => c + [...d].map((x) => SUB[Number(x)]).join(""));
}

/** One line of a transliteration (null for a line the view does not show: `#` comments, `&` headers). */
export function atfLine(line: string, known: ReadonlyMap<string, string>): AtfLine | null {
  const l = line.trim();
  if (!l || l.startsWith("#") || l.startsWith("&")) return null;
  if (l.startsWith("@")) return { kind: "head", text: l.slice(1).trim() };
  if (l.startsWith("$")) return { kind: "note", text: l.slice(1).trim() };
  let n: string | null = null;
  let rest = l;
  const num = /^(\d+'?\.|[a-z]?\d+'?[a-z]?\.)\s+/.exec(l);
  const label = !num ? /^([^:\s][^:]{0,11}):\s+/.exec(l) : null;
  if (num) { n = num[1]; rest = l.slice(num[0].length); }
  else if (label && /\d/.test(label[1])) { n = label[1]; rest = l.slice(label[0].length); }
  let sum = false;
  const words: AtfPart[][] = [];
  for (const w of rest.split(/\s+/)) {
    const parts: AtfPart[] = [];
    // split into determinatives {…}, values and separators (- . +), toggling Sumerian at "_"
    const re = /\{([^}]*)\}|([-.+:]+)|(_)|([^-.+:{}_]+)/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(w))) {
      if (m[3]) { sum = !sum; continue; }
      if (m[2]) { if (parts.length) parts[parts.length - 1].sep += m[2] === "." ? "." : m[2]; continue; }
      const raw = m[1] ?? m[4];
      const bare = raw.replace(/[[\]⸢⸣#!?*<>]/g, "");
      const norm = normValue(bare.replace(/,/g, ",").toLowerCase());
      parts.push({ text: pretty(raw), sep: "", det: m[1] !== undefined, sum, sign: known.get(norm) ?? null });
    }
    if (parts.length) words.push(parts);
  }
  return { kind: "line", n, words };
}

export function statusLine(r: NonNullable<ArtifactTexts["rendering"]>): string {
  if (r.status === "published") return `Published translation: ${r.source.replace(/\.$/, "")}.`;
  if (r.status === "working") return "Working translation made for the game; not a scholarly edition.";
  return "Summary, not a translation.";
}

export function factsOf(a: Pick<Artifact, "date" | "findspot" | "holder" | "museum_no" | "physical">): [string, string][] {
  const out: [string, string][] = [];
  if (a.date) out.push(["When", a.date]);
  if (a.findspot) out.push(["Found", a.findspot]);
  const now = [a.holder, a.museum_no].filter(Boolean).join(", ");
  if (now) out.push(["Now", now]);
  if (a.physical) out.push(["Physical", a.physical]);
  return out;
}

export const firstSentence = (s: string) => (/^.*?[.!?](?=\s|$)/.exec(s)?.[0] ?? s).trim();

export const KIND_HEADINGS: [ArtifactKind, string, string][] = [
  ["tablet", "Tablets", "Tablet"], ["letter", "Letters", "Letter"], ["law", "Laws", "Law"], ["inscription", "Inscriptions", "Inscription"],
  ["object", "Objects", "Object"], ["site", "Excavation records", "Excavation record"], ["sign", "Sign forms", "Sign forms"],
];
export const kindWord = (k: ArtifactKind) => KIND_HEADINGS.find((x) => x[0] === k)?.[2] ?? k;

export interface OriginalGroup<T> { kind: ArtifactKind; heading: string; items: { a: T; children: T[] }[] }

/** "The originals" (client §5.9): by kind in the headings' order, content order within, paragraphs under their collection. */
export function groupOriginals<T extends Pick<Artifact, "id" | "kind" | "part_of" | "spoiler">>(arts: readonly T[], opts: { spoilers?: boolean } = {}): OriginalGroup<T>[] {
  const shown = arts.filter((a) => opts.spoilers || !a.spoiler);
  const ids = new Set(shown.map((a) => a.id));
  const out: OriginalGroup<T>[] = [];
  for (const [kind, heading] of KIND_HEADINGS) {
    const items = shown.filter((a) => a.kind === kind && !(a.part_of && ids.has(a.part_of)))
      .map((a) => ({ a, children: shown.filter((c) => c.part_of === a.id) }));
    if (items.length) out.push({ kind, heading, items });
  }
  return out;
}

export function searchOriginals<T extends Pick<Artifact, "title" | "about">>(arts: readonly T[], q: string): T[] {
  const f = fold(q.trim());
  if (!f) return [];
  return arts.filter((a) => fold(a.title).includes(f) || fold(a.about).includes(f));
}

/** The tablet viewer's line (client §5.6): " A real tablet of this kind: UET 5 411." or "". */
export function realExampleLine(arts: readonly Pick<Artifact, "title" | "cites" | "examples" | "spoiler">[], kind: string | null | undefined): string {
  if (!kind) return "";
  const a = arts.find((x) => !x.spoiler && x.examples.includes(kind));
  return a ? ` A real tablet of this kind: ${a.cites[0] ?? a.title}.` : "";
}
