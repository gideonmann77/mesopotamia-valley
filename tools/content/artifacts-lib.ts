// Parsing helpers for artifacts-convert.ts (docs/world/artifacts.md "How the notes are read").
// Everything here reads the two research notes of research_notes/Original artifacts/ and the
// rights.txt files of var/artifacts-staging/ by their structure — tables, headings, labelled
// fields, code blocks and quotations — and moves their texts unchanged. Nothing is retyped. Each
// parser throws a ParseError naming the identifier it could not read.

export class ParseError extends Error {}

// ---------- markdown ----------

export function cells(line: string): string[] {
  return line.trim().replace(/^\|/, "").replace(/\|$/, "").split("|").map((c) => c.trim());
}

export interface MdTable { header: string[]; rows: string[][]; start: number }

/** Every pipe table of a text (a header row, a separator row, then rows), with its line number. */
export function mdTables(text: string): MdTable[] {
  const lines = text.split("\n");
  const out: MdTable[] = [];
  for (let i = 0; i < lines.length - 1; i++) {
    if (!lines[i].trim().startsWith("|") || !/^\s*\|[\s:|-]+\|\s*$/.test(lines[i + 1])) continue;
    const header = cells(lines[i]);
    const rows: string[][] = [];
    let j = i + 2;
    for (; j < lines.length && lines[j].trim().startsWith("|"); j++) rows.push(cells(lines[j]));
    out.push({ header, rows, start: i + 1 });
    i = j;
  }
  return out;
}

export interface Link { label: string; url: string }

/** The markdown links of a text, and bare URLs, in order. */
export function mdLinks(s: string): Link[] {
  const out: Link[] = [];
  const re = /\[([^\]]+)\]\((https?:\/\/[^)\s]+(?:\([^)\s]*\)[^)\s]*)*)\)|(?<![(\w])(https?:\/\/[^\s)\]>]+)/g;
  for (const m of s.matchAll(re)) {
    if (m[2]) out.push({ label: stripMd(m[1]), url: m[2] });
    else if (m[3]) out.push({ label: "", url: m[3].replace(/[.,;:]+$/, "") });
  }
  return out;
}

/** Plain text: links become their label, bold, italic and code markers go. */
export function stripMd(s: string): string {
  return s
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+(?:\([^)\s]*\)[^)\s]*)*)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/(^|[\s(])\*([^*\s][^*]*?)\*(?=[\s).,;:]|$)/g, "$1$2")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

/** ASCII slug: diacritics folded, words joined by "_", at most `max` characters, cut at a word. */
export function slugify(s: string, max = 40): string {
  const ascii = s.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[ʾʿ']/g, "").toLowerCase();
  const words = ascii.replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter(Boolean);
  let out = "";
  for (const w of words) {
    const next = out ? `${out}_${w}` : w;
    if (next.length > max) break;
    out = next;
  }
  return out || words[0]?.slice(0, max) || "x";
}

// ---------- tablets.md ----------

export interface MasterRow {
  rank: number | null;
  /** the citation as the game writes it ("AbB 12 21") */
  citation: string;
  /** the corrected citation the note gives ("AbB 13 21"), when the game's is wrong */
  corrected: string | null;
  cdli: Link | null;
  museum: string | null;
  excavation: string | null;
  holder: string;
  photo: boolean;
  copy: boolean;
  atfLines: number | null;
  translation: boolean;
  rights: string;
  /** game element ids the note says cite it */
  citedBy: string[];
}

const ID_RE = /\b(?:district|place|person|good|item|service|month|rite|yearname|sign|tablet|job|codex|law|power|remedy|event|rumour|lesson)\.[a-z0-9_]+/g;
export const gameIds = (s: string): string[] => [...new Set(s.match(ID_RE) ?? [])];

/** §2 Master table of tablets.md: one row per cited tablet. */
export function parseMasterTable(text: string): MasterRow[] {
  const t = mdTables(text).find((x) => x.header[1] === "Citation" && x.header[2] === "CDLI");
  if (!t) throw new ParseError("tablets.md: no master table (columns Rank | Citation | CDLI | …)");
  const want = ["Rank", "Citation", "CDLI", "Museum no. / excavation no.", "Holder", "Photo", "Copy", "ATF", "Transl.", "Rights class", "Game elements citing it"];
  if (want.some((w, i) => t.header[i] !== w)) throw new ParseError(`tablets.md: master table columns changed: ${t.header.join(" | ")}`);
  return t.rows.map((r, i) => {
    if (r.length !== want.length) throw new ParseError(`tablets.md master table row ${i + 1} (${r[1] ?? "?"}): ${r.length} cells, expected ${want.length}`);
    const cm = /^(.+?)\s*\(=\s*(.+?)\)\s*$/.exec(r[1]);
    const [mus, exc] = r[3].split(" / ").map((x) => x.trim());
    const clean = (x: string | undefined) => (!x || /^[—–-]+$/.test(x) ? null : x);
    const links = mdLinks(r[2]);
    return {
      rank: /^\d+$/.test(r[0]) ? Number(r[0]) : null,
      citation: (cm ? cm[1] : r[1]).trim(),
      corrected: cm ? cm[2].trim() : null,
      cdli: links[0] ?? null,
      museum: clean(mus),
      excavation: clean(exc),
      holder: r[4],
      photo: r[5] === "Y",
      copy: r[6] === "Y",
      atfLines: /^\d+$/.test(r[7]) ? Number(r[7]) : null,
      translation: r[8] === "Y",
      rights: r[9],
      citedBy: gameIds(r[10]),
    };
  });
}

export interface TabletEntry {
  n: number;
  /** the heading's citation ("AbB 12 21 (correctly AbB 13 21)" gives citation and corrected) */
  citation: string;
  corrected: string | null;
  /** "- **Label:** value" fields, by label (a line holding several "**a:** x; **b:** y" pairs gives each) */
  fields: Record<string, string>;
  /** labelled paragraphs ("**What it says (summary, not a translation):** …"), by the label's first words */
  paras: { label: string; text: string }[];
  /** the ATF lines of the transliteration block */
  atf: string[] | null;
  /** the label line of the transliteration */
  atfLabel: string | null;
  /** a quoted translation: its label and the quoted text */
  quoted: { label: string; text: string } | null;
}

/** §3 of tablets.md: "### n. CITATION" entries up to the next "## ". */
export function parseTabletEntries(text: string): TabletEntry[] {
  const start = text.indexOf("\n## 3.");
  const end = text.indexOf("\n## 4.", start);
  if (start < 0 || end < 0) throw new ParseError("tablets.md: sections 3 and 4 not found");
  const body = text.slice(start, end);
  const parts = body.split(/\n(?=### \d+\. )/).slice(1);
  return parts.map((p) => {
    const lines = p.split("\n");
    const hm = /^### (\d+)\. (.+?)\s*$/.exec(lines[0]);
    if (!hm) throw new ParseError(`tablets.md: cannot read the heading "${lines[0]}"`);
    const cm = /^(.+?)\s*\(correctly (.+?)\)$/.exec(hm[2]);
    const e: TabletEntry = { n: Number(hm[1]), citation: (cm ? cm[1] : hm[2]).trim(), corrected: cm ? cm[2].trim() : null, fields: {}, paras: [], atf: null, atfLabel: null, quoted: null };
    for (let i = 1; i < lines.length; i++) {
      const l = lines[i];
      if (l.startsWith("- **")) {
        for (const m of l.slice(2).matchAll(/\*\*([^*]+?):\*\*\s*(.*?)(?=;\s*\*\*[^*]+?:\*\*|$)/g)) e.fields[m[1].trim()] = m[2].trim();
        continue;
      }
      if (l.startsWith("```")) {
        const atf: string[] = [];
        for (i++; i < lines.length && !lines[i].startsWith("```"); i++) atf.push(lines[i].replace(/\s+$/, ""));
        if (e.atf) throw new ParseError(`tablets.md ${e.citation}: two transliteration blocks`);
        e.atf = atf;
        continue;
      }
      const lm = /^\*\*([^*]+?)\*\*\s*(.*)$/.exec(l);
      if (lm) {
        const label = lm[1].replace(/:$/, "").trim();
        let rest = lm[2].replace(/^:\s*/, "").trim();
        if (/^Transliteration/.test(label)) { e.atfLabel = `${label}${rest ? ` ${rest}` : ""}`.replace(/:$/, ""); continue; }
        // a quoted translation follows its label line
        if (/^Translation/.test(label) && !rest.replace(/^\([^)]*\):?/, "").trim()) {
          const q: string[] = [];
          let k = i + 1;
          while (k < lines.length && !lines[k].startsWith(">")) k++;
          for (; k < lines.length && lines[k].startsWith(">"); k++) q.push(lines[k].replace(/^>\s?/, ""));
          if (!q.length) throw new ParseError(`tablets.md ${e.citation}: a translation label with no quotation`);
          e.quoted = { label: `${label} ${rest}`.trim().replace(/:$/, ""), text: q.join(" ").replace(/\s+/g, " ").trim() };
          i = k - 1;
          continue;
        }
        // a paragraph may run over several lines until a blank line
        for (let k = i + 1; k < lines.length && lines[k].trim() && !lines[k].startsWith("**") && !lines[k].startsWith("- ") && !lines[k].startsWith("```"); k++, i++) rest += ` ${lines[k].trim()}`;
        e.paras.push({ label, text: rest });
      }
    }
    return e;
  });
}

/** §1 of tablets.md, the citation errors bullet: wrong → right. */
export function parseCitationErrors(text: string): { wrong: string; right: string }[] {
  const line = text.split("\n").find((l) => l.startsWith("- Citation errors found"));
  if (!line) throw new ParseError("tablets.md: the 'Citation errors found' bullet is missing");
  const out: { wrong: string; right: string }[] = [];
  const am = /cited as '([^']+)' \(and '([^']+)' in the notes\) are in fact \*\*(AbB \d+)\*\* ([\d, ]+)/.exec(line);
  if (!am) throw new ParseError("tablets.md: cannot read the AbB 12 / AbB 13 sentence of the citation errors");
  const wrongs = [...am[1].split(/,\s*/), ...am[2].split(/,\s*/)].map((w) => w.trim());
  const rights = am[4].split(/,\s*/).map((n) => `${am[3]} ${n.trim()}`);
  // "AbB 12 21, 12 46" → each wrong one names its own number; the right one has the same number
  let series = "";
  for (const w of wrongs) {
    const m = /^(?:(AbB)\s+)?(\d+)\s+(\d+)$/.exec(w);
    if (!m) throw new ParseError(`tablets.md citation errors: cannot read "${w}"`);
    if (m[1]) series = m[1];
    const right = rights.find((r) => r.endsWith(` ${m[3]}`));
    if (!right) throw new ParseError(`tablets.md citation errors: no right reference for "${w}"`);
    out.push({ wrong: `${series} ${m[2]} ${m[3]}`, right });
  }
  const ym = /'([^']+?) = (YBC \d+)' should be (YBC \d+)/.exec(line);
  if (ym) out.push({ wrong: `${ym[1]} = ${ym[2]}`, right: `${ym[1]} = ${ym[3]}` });
  return out;
}

/** "- **X:** …" bullets of a "## n. Title" section (Not found, Rights). */
export function sectionBullets(text: string, heading: RegExp): { lead: string; text: string }[] {
  const lines = text.split("\n");
  const i = lines.findIndex((l) => heading.test(l));
  if (i < 0) throw new ParseError(`no section matching ${heading}`);
  const out: { lead: string; text: string }[] = [];
  for (let k = i + 1; k < lines.length && !/^##? /.test(lines[k]); k++) {
    const m = /^- \*\*(.+?)\*\*:?\s*(.*)$/.exec(lines[k]);
    if (m) out.push({ lead: m[1].replace(/:$/, "").trim(), text: m[2].trim() });
  }
  return out;
}

// ---------- laws_objects_sites.md ----------

export interface GroupRow {
  group: number;
  item: string;
  uses: string;
  holder: string;
  record: string;
  images: string;
  licence: string;
  texts: string;
  local: string;
}

/** The group tables (§1–§6) of laws_objects_sites.md, each row with its group number. */
export function parseGroupTables(text: string): GroupRow[] {
  const want = ["Item", "What the game uses it for", "Holder and number", "Record URL", "Image URL(s)", "Licence and rights class", "Text and translation availability", "Local path"];
  const lines = text.split("\n");
  const out: GroupRow[] = [];
  for (const t of mdTables(text)) {
    if (t.header[0] !== "Item") continue;
    if (want.some((w, i) => t.header[i] !== w)) throw new ParseError(`laws_objects_sites.md line ${t.start}: group table columns changed`);
    let g = 0;
    for (let k = t.start - 1; k >= 0; k--) { const m = /^## (\d)\. /.exec(lines[k]); if (m) { g = Number(m[1]); break; } }
    if (!g) throw new ParseError(`laws_objects_sites.md line ${t.start}: a group table outside a numbered section`);
    for (const r of t.rows) {
      if (r.length !== want.length) throw new ParseError(`laws_objects_sites.md §${g} row "${r[0]}": ${r.length} cells, expected ${want.length}`);
      out.push({ group: g, item: r[0], uses: r[1], holder: r[2], record: r[3], images: r[4], licence: r[5], texts: r[6], local: r[7] });
    }
  }
  return out;
}

export interface LawParagraph {
  /** "LH", "LE", "LI" */
  law: string;
  n: number;
  translit: string;
  translitLabel: string;
  /** labelled renderings in order: King, Harper, Plain summary */
  renderings: { label: string; text: string }[];
  /** CORRECTION NOTE or NOTE text, without its lead word */
  correction: { kind: "correction" | "note"; text: string } | null;
}

/** The "#### LH §n" sections of laws_objects_sites.md §1.A and §1.B. */
export function parseLawParagraphs(text: string): LawParagraph[] {
  const lines = text.split("\n");
  const out: LawParagraph[] = [];
  for (let i = 0; i < lines.length; i++) {
    const hm = /^#### (LH|LE|LI) §(\d+)\s*$/.exec(lines[i]);
    if (!hm) continue;
    const p: LawParagraph = { law: hm[1], n: Number(hm[2]), translit: "", translitLabel: "", renderings: [], correction: null };
    for (i++; i < lines.length && !/^#{2,4} /.test(lines[i]) && !lines[i].startsWith("**"); i++) {
      const l = lines[i].trim();
      const nm = /^\*(CORRECTION NOTE|NOTE)\.\s*(.+)\*$/.exec(l);
      if (nm) { p.correction = { kind: nm[1] === "NOTE" ? "note" : "correction", text: nm[2].trim() }; continue; }
      const pm = /^\*([^*]+?)\*\s*\(([^)]*)\)\s*:\s*(.+)$/.exec(l);
      const m = pm ? [l, `${pm[1]} (${pm[2]})`, pm[3]] : /^\*([^*]+?)\*\s*:\s*(.+)$/.exec(l) ?? /^\*([^*]+?)\.?\*\s*(.+)$/.exec(l);
      if (!m) { if (l) throw new ParseError(`laws_objects_sites.md ${hm[1]} §${hm[2]}: cannot read the line "${l.slice(0, 60)}"`); continue; }
      const label = m[1].replace(/[.:]$/, "").trim();
      if (/^Transliteration/.test(label)) { p.translit = m[2].trim(); p.translitLabel = label; }
      else p.renderings.push({ label, text: m[2].trim() });
    }
    i--;
    if (!p.translit) throw new ParseError(`laws_objects_sites.md ${p.law} §${p.n}: no transliteration`);
    out.push(p);
  }
  return out;
}

/** The plain summaries of the Laws of Ur-Namma (one paragraph, "LU §n …; §§a–b …"). */
export function parseUrNammaSummaries(text: string): { n: number[]; text: string }[] {
  const line = text.split("\n").find((l) => l.startsWith("**Laws of Ur-Namma**"));
  if (!line) throw new ParseError("laws_objects_sites.md: the Laws of Ur-Namma paragraph is missing");
  const i = line.indexOf("Plain summaries (not translations):");
  if (i < 0) throw new ParseError("laws_objects_sites.md: Laws of Ur-Namma: no 'Plain summaries (not translations):'");
  const body = line.slice(i + "Plain summaries (not translations):".length).trim().replace(/\.$/, "");
  return body.split(/;\s*/).map((part) => {
    const m = /^(?:LU\s*)?§§?(\d+)(?:[–-](\d+))?\s+(.+)$/.exec(part.trim());
    if (!m) throw new ParseError(`laws_objects_sites.md Laws of Ur-Namma: cannot read "${part}"`);
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    return { n: Array.from({ length: b - a + 1 }, (_, k) => a + k), text: m[3].trim() };
  });
}

export interface YearName { key: string; translit: string; english: string; list: Link | null }

/** §2.A year names: "- **Si 10**: transliteration — "English"". */
export function parseYearNames(text: string): YearName[] {
  const lines = text.split("\n");
  const i = lines.findIndex((l) => l.startsWith("### 2.A Year names"));
  if (i < 0) throw new ParseError("laws_objects_sites.md: §2.A Year names is missing");
  const out: YearName[] = [];
  let list: Link | null = null;
  for (let k = i + 1; k < lines.length && !/^##/.test(lines[k]); k++) {
    const l = lines[k];
    if (l.startsWith("From [")) { list = mdLinks(l)[0] ?? null; continue; }
    if (!l.startsWith("- **")) continue;
    const m = /^- \*\*(.+?)\*\*:\s*(.+?)\s+—\s+"(.+?)"\.?(?:\s+\((.+)\))?\s*$/.exec(l);
    if (!m) throw new ParseError(`laws_objects_sites.md year names: cannot read "${l.slice(0, 50)}"`);
    out.push({ key: m[1].trim(), translit: m[2].trim(), english: m[3].trim(), list });
  }
  return out;
}

export interface LetterText {
  /** the bold lead line, without its bold markers */
  lead: string;
  atf: string[] | null;
  quoted: string | null;
  /** the sentence after the lead (its source and licence) */
  sourceLine: string;
  summary: string | null;
  notes: string[];
}

/** §3.A: each "**LIH 33 = …**" or "**Nanni to …**" block up to the next bold lead or heading. */
export function parseLetterTexts(text: string): LetterText[] {
  const lines = text.split("\n");
  const i = lines.findIndex((l) => l.startsWith("### 3.A"));
  if (i < 0) throw new ParseError("laws_objects_sites.md: §3.A is missing");
  const out: LetterText[] = [];
  let cur: LetterText | null = null;
  for (let k = i + 1; k < lines.length && !/^## /.test(lines[k]); k++) {
    const l = lines[k];
    const lm = /^\*\*(.+?)\*\*\s*(.*)$/.exec(l);
    if (lm) { cur = { lead: stripMd(lm[1]).replace(/\.$/, ""), atf: null, quoted: null, sourceLine: lm[2].trim(), summary: null, notes: [] }; out.push(cur); continue; }
    if (!cur) continue;
    if (l.startsWith("```")) {
      const a: string[] = [];
      for (k++; k < lines.length && !lines[k].startsWith("```"); k++) a.push(lines[k].replace(/\s+$/, ""));
      cur.atf = a;
      continue;
    }
    if (l.startsWith(">")) { cur.quoted = `${cur.quoted ? `${cur.quoted} ` : ""}${l.replace(/^>\s?/, "").trim()}`; continue; }
    const sm = /^\*Plain summary[^*]*\*\s*(.+)$/.exec(l);
    if (sm) { cur.summary = sm[1].trim(); continue; }
    if (l.trim()) cur.notes.push(l.trim());
  }
  if (!out.length) throw new ParseError("laws_objects_sites.md §3.A: no letters read");
  return out;
}

// ---------- rights.txt ----------

export interface Rights {
  /** "key: value" fields by lower-cased key; continuation lines are joined */
  f: Record<string, string>;
  /** the files the record lists, with their size when it gives one */
  files: { name: string; w: number | null; h: number | null }[];
}

export function parseRights(text: string, where: string): Rights {
  const f: Record<string, string> = {};
  const files: Rights["files"] = [];
  let last = "";
  let inFiles = false;
  for (const raw of text.split("\n")) {
    if (!raw.trim()) continue;
    if (/^\s/.test(raw)) {
      const fm = /^\s+(\S.*?\.(?:jpe?g|png|JPE?G|PNG))\s+(\d+)x(\d+) px/.exec(raw);
      if (inFiles && fm) { files.push({ name: fm[1], w: Number(fm[2]), h: Number(fm[3]) }); continue; }
      if (last) f[last] += ` ${raw.trim()}`;
      continue;
    }
    const m = /^([^:]{1,80}?):\s*(.*)$/.exec(raw);
    if (!m) throw new ParseError(`${where}: cannot read the line "${raw.slice(0, 60)}"`);
    last = m[1].trim().toLowerCase();
    f[last] = m[2].trim();
    inFiles = last === "files";
  }
  return { f, files };
}

/** The allowed classes of docs/world/artifacts.md "Rights": which an image may be copied under. */
export type RightsClass = "commons" | "met" | "yale" | "bm" | "paper" | "penn" | "other";
export const COPYABLE: RightsClass[] = ["commons", "met", "yale", "bm", "paper"];

export interface ImageRights {
  cls: RightsClass;
  holder: string;
  creator: string;
  licence: string;
  licence_url: string | null;
  credit: string;
  source_url: string;
  /** the record's own description of the picture (Commons "item", Met "object") */
  item: string | null;
  /** files of the record, with sizes */
  files: Rights["files"];
}

const field = (r: Rights, ...keys: string[]): string => {
  for (const k of keys) for (const [kk, v] of Object.entries(r.f)) if (kk === k || kk.startsWith(`${k} (`)) return v;
  return "";
};

/** Classify one staged folder's rights record (docs/world/artifacts.md "Rights"). */
export function imageRights(r: Rights, where: string): ImageRights {
  const licence = field(r, "licence");
  const holder = field(r, "holder", "holder (object)");
  const filePage = field(r, "file page");
  const urlOf = (s: string) => /(https?:\/\/\S+)/.exec(s)?.[1]?.replace(/[)."]+$/, "") ?? null;
  const licenceName = licence.replace(/\s*https?:\/\/\S+/, "").replace(/\s*\(.*$/, "").trim();
  let cls: RightsClass = "other";
  let credit = "";
  let source = "";
  if (/Penn Museum terms/i.test(licence)) {
    cls = "penn";
    credit = (/Required credit:\s*"([^"]+)"/.exec(Object.entries(r.f).map(([k, v]) => `${k}: ${v}`).join("\n"))?.[1]) ?? "";
    source = urlOf(field(r, "object page")) ?? "";
  } else if (/British Museum/i.test(holder) && /CC BY-NC-SA 4\.0/.test(licence) && !filePage) {
    cls = "bm";
    credit = (/"([^"]+)"/.exec(field(r, "required credit"))?.[1]) ?? "";
    source = urlOf(field(r, "object page")) ?? "";
  } else if (/^CC0/.test(licence) && /Yale/.test(holder) && !filePage) {
    cls = "yale";
    credit = (/"([^"]+)"/.exec(field(r, "courtesy credit"))?.[1]) ?? "";
    source = urlOf(field(r, "source page")) ?? "";
  } else if (/Open Access, CC0/.test(licence)) {
    cls = "met";
    credit = (/suggested:\s*"([^"]+)"/.exec(field(r, "required attribution line"))?.[1]) ?? "";
    source = urlOf(field(r, "object record")) ?? "";
  } else if (/Attribution-ShareAlike 4\.0/.test(licence) && /ICAANE|Otto/.test(`${holder} ${field(r, "source pdf")}`)) {
    cls = "paper";
    credit = field(r, "required attribution line");
    source = urlOf(field(r, "source pdf")) ?? "";
  } else if (/^https:\/\/commons\.wikimedia\.org\//.test(filePage) && /^(Public domain|CC0|CC BY(-SA)? \d(\.\d)?)(\s|$)/.test(licenceName)) {
    cls = "commons";
    credit = field(r, "required attribution line");
    source = filePage;
  }
  const creator = field(r, "creator of photograph", "creator (photograph/file)", "creator (photograph)", "creator");
  if (!licence) throw new ParseError(`${where}: no licence line`);
  if (cls !== "other" && cls !== "penn" && (!credit || !source || !creator || !holder)) {
    throw new ParseError(`${where}: incomplete rights record (holder "${holder}", creator "${creator}", credit "${credit.slice(0, 30)}", source "${source}")`);
  }
  const licUrl = urlOf(field(r, "licence terms")) ?? urlOf(licence) ?? (cls === "met" ? "https://creativecommons.org/publicdomain/zero/1.0/" : null);
  const shortLicence = cls === "bm" ? "CC BY-NC-SA 4.0" : cls === "yale" ? "CC0 1.0" : cls === "met" ? "CC0 1.0 (Met Open Access)" : cls === "paper" ? "CC BY-SA 4.0" : cls === "penn" ? "Penn Museum terms (non-commercial, educational)" : licenceName;
  return { cls, holder, creator, licence: shortLicence, licence_url: licUrl, credit, source_url: source, item: field(r, "item") || null, files: r.files };
}

// ---------- ATF and dates ----------

/** The display lines of an ATF block: the "&P…" and "#atf" header lines go, everything else stays. */
export function atfLines(atf: string[]): string[] {
  return atf.filter((l) => !/^&P\d+/.test(l) && !/^#atf:/.test(l)).map((l) => l.replace(/\s+$/, ""));
}

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII"];
const KING: Record<string, string> = {
  "Samsu-iluna": "Si", "Hammurapi": "Ha", "Rim-Sin1": "Rīm-Sîn I", "Rim-Sin2": "Rīm-Sîn II", "Rim-Sin": "Rīm-Sîn",
  "Warad-Sin": "Warad-Sîn", "Sin-iddinam": "Sîn-iddinam", "Sumu-el": "Sumu-El", "Abi-esuh": "Abī-ešuḫ", "Ammi-ditana": "Ammī-ditāna",
};
const KING_FULL: Record<string, string> = { "Samsu-iluna": "Samsu-iluna", "Hammurapi": "Hammurabi" };

/** CDLI's "Samsu-iluna.12.08.03" written as the world writes dates: "3/VIII/Si 12". */
export function cdliDate(code: string): string | null {
  const m = /^([A-Za-z-]+\d?)\.(\d+)\.(\d+)\.(\d+)/.exec(code.trim());
  if (!m) return null;
  const king = KING[m[1]] ?? m[1];
  const y = Number(m[2]), mo = Number(m[3]), d = Number(m[4]);
  const month = mo >= 1 && mo <= 13 ? ROMAN[mo] : "";
  if (!y) return `the reign of ${KING_FULL[m[1]] ?? king}`;
  const year = `${king} ${y}`;
  if (!month) return year;
  return d ? `${d}/${month}/${year}` : `${month}/${year}`;
}
