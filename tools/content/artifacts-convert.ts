// Renders the originals (docs/world/artifacts.md; engine §3.22) into
// src/back-to-ur/content/data/artifacts.json, the images under src/back-to-ur/web/artifacts/ and
// src/back-to-ur/web/artifacts/CREDITS.md.
//
//   npx tsx tools/content/artifacts-convert.ts              # data, images (only those missing), credits
//   npx tsx tools/content/artifacts-convert.ts --images     # also re-make every image
//   npx tsx tools/content/artifacts-convert.ts --coverage   # also print the coverage of the game's citations
//   npx tsx tools/content/artifacts-convert.ts --dry-run    # parse and report; write nothing
//
// It reads the two research notes of research_notes/Original artifacts/ and the staged folders of
// var/artifacts-staging/ by their structure (artifacts-lib.ts) and the tables of
// docs/world/artifacts.md, and moves every text unchanged. It stops on anything it cannot read,
// naming the identifier.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { citeKeys, normKey } from "../../src/back-to-ur/content/cite-keys.ts";
import type { Artifact, ArtifactImage, ArtifactKind, ImageRightsClass } from "../../src/back-to-ur/engine/types/artifact.ts";
import * as L from "./artifacts-lib.ts";

const ROOT = resolve(import.meta.dirname, "../..");
const NOTES = join(ROOT, "research_notes/Original artifacts");
const STAGING = join(ROOT, "var/artifacts-staging");
const SPEC = join(ROOT, "docs/world/artifacts.md");
const OUT = join(ROOT, "src/back-to-ur/content/data/artifacts.json");
const WEB_ART = join(ROOT, "src/back-to-ur/web/artifacts");

const MAX_PX = 1600;
const THUMB_PX = 160;
/** world artifacts.md "What an artifact holds": a law paragraph the notes give no rendering of. */
export const NO_RENDERING = "No open translation or summary of this paragraph was found, so only the transliteration is shown.";
const CDLI_TERMS = "reused with credit under the CDLI terms of use";

// ---------- the tables of docs/world/artifacts.md ----------

export interface Spec {
  groupRows: { begins: string; id: string | null; merge: string | null; kind: ArtifactKind; about: string }[];
  descriptions: Map<string, string>;
  wrong: { cited: string; artifact: string; note: string }[];
  leftOut: Set<string>;
  spoilers: Set<string>;
  further: { element: string; artifact: string }[];
  examples: { kind: string; artifact: string }[];
  phrases: { phrase: string; artifact: string }[];
  notes: { begins: string; artifacts: string[] }[];
}

const KINDS: ArtifactKind[] = ["tablet", "letter", "law", "inscription", "object", "site", "sign"];
const ticks = (s: string) => [...s.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
const art = (s: string) => {
  const t = ticks(s)[0] ?? s.trim();
  return t.startsWith("artifact.") ? t : `artifact.${t}`;
};

export function readSpec(text: string): Spec {
  const tableAfter = (heading: string, cols: string[]) => {
    const at = text.indexOf(`\n${heading}\n`);
    if (at < 0) throw new L.ParseError(`artifacts.md: no section "${heading}"`);
    const line = text.slice(0, at).split("\n").length + 1;
    const t = L.mdTables(text).find((x) => x.start > line);
    if (!t || cols.some((c, i) => t.header[i] !== c)) throw new L.ParseError(`artifacts.md "${heading}": the table's columns are not ${cols.join(" | ")}`);
    return t.rows;
  };
  const groupRows = tableAfter("## Group rows", ["Item begins", "Id", "Kind", "What it is"]).map((r) => {
    const kind = r[2] as ArtifactKind;
    if (!KINDS.includes(kind)) throw new L.ParseError(`artifacts.md Group rows "${r[0]}": unknown kind "${r[2]}"`);
    const merge = /^=\s*(.+)$/.exec(r[1])?.[1]?.trim() ?? null;
    return { begins: L.stripMd(r[0]), id: merge ? null : ticks(r[1])[0] ?? null, merge, kind, about: r[3] };
  });
  return {
    groupRows,
    descriptions: new Map(tableAfter("## Descriptions", ["Citation", "What it is"]).map((r) => [r[0], r[1]])),
    wrong: tableAfter("### Wrong citations", ["Cited in the game as", "Artifact", "Note shown"]).map((r) => ({ cited: normKey(r[0]), artifact: art(r[1]), note: r[2] })),
    leftOut: new Set(tableAfter("### Translations left out", ["Citation"]).map((r) => normKey(r[0]))),
    spoilers: new Set(tableAfter("## Spoilers", ["Artifact", "Why"]).map((r) => art(r[0]))),
    further: tableAfter("### Further links", ["Game element", "Artifact"]).map((r) => ({ element: ticks(r[0])[0], artifact: art(r[1]) })),
    examples: tableAfter("### Real examples", ["Tablet kind", "Artifact"]).map((r) => ({ kind: r[0], artifact: art(r[1]) })),
    phrases: tableAfter("### Named works", ["Phrase", "Artifact"]).map((r) => ({ phrase: r[0], artifact: art(r[1]) })),
    notes: tableAfter("## Notes that belong to an original", ["Bullet begins", "Artifacts"]).map((r) => ({ begins: L.stripMd(r[0]).replace(/^"|"$/g, ""), artifacts: ticks(r[1]).map(art) })),
  };
}

// ---------- helpers ----------

/** "UET 5 411" → "uet5_411"; "TS 58" → "ts58"; "UET 6/2 401" → "uet6_2_401". */
export function tabletSlug(cit: string): string {
  const k = normKey(cit);
  const m2 = /^([A-Za-z]+) (\d+)(?:\/(\d+))? (\d+)$/.exec(k);
  if (m2) return `${m2[1].toLowerCase()}${m2[2]}${m2[3] ? `_${m2[3]}` : ""}_${m2[4]}`;
  const m1 = /^([A-Za-z]+) (\d+)$/.exec(k);
  if (m1) return `${m1[1].toLowerCase()}${m1[2]}`;
  throw new L.ParseError(`cannot make an id from the citation "${cit}"`);
}

const LAW_NAME: Record<string, { title: string; part: string; where: string }> = {
  LH: { title: "Laws of Hammurabi", part: "artifact.laws_of_hammurabi", where: ", as carved on the stele" },
  LE: { title: "Laws of Eshnunna", part: "artifact.laws_of_eshnunna", where: "" },
  LI: { title: "Laws of Lipit-Ištar", part: "artifact.laws_of_lipit_ishtar", where: "" },
  LU: { title: "Laws of Ur-Namma", part: "artifact.laws_of_ur_namma", where: "" },
  AṢ: { title: "Edict of Ammi-ṣaduqa", part: "artifact.edict_ammi_saduqa", where: "" },
};

const sentences = (s: string) => s.split(/(?<=[.!?])\s+(?=[A-Z"'(])/).map((x) => x.trim()).filter(Boolean);
const UNKNOWN_WORDS = /\b(disagree|differ|differs|conflict|conflicts|needs checking|uncertain|unconfirmed|not verified|unclear|unknown|disputed|possibly|probably|not confirmed|not located|not found)\b/i;
/** A sentence about the project's own files or ids (not about the original) is left out of what the game shows. */
const PROJECT = /\.md\b|research[_ ]notes?|\bmachine data\b|\b(district|place|person|good|item|service|month|rite|yearname|sign|tablet|job|codex|law|power|remedy|event|rumour|lesson)\.[a-z0-9_]+/;
export const clean = (t: string) => sentences(t).filter((x) => !PROJECT.test(x)).join(" ");
const unknownOf = (...texts: (string | undefined | null)[]) => texts.flatMap((t) => (t ? sentences(L.stripMd(t)).filter((x) => UNKNOWN_WORDS.test(x) && !/^CITATION ERROR/i.test(x) && !PROJECT.test(x)) : []));

const FIELD_LABEL: [RegExp, string | null][] = [
  [/^CDLI$/, "CDLI record"],
  [/^CDLI photo/, "Photograph on CDLI"],
  [/^CDLI lineart$/, "Hand-copy on CDLI"],
  [/^British Museum/, "British Museum collection"],
  [/^Penn Museum$/, "Penn Museum collection"],
  [/^Yale Babylonian Collection$/, "Yale Peabody record"],
  [/^Electronic Babylonian Library$/, "Electronic Babylonian Library"],
  [/^ARCHIBAB$/, "ARCHIBAB edition (French)"],
  [/^Database of Neo-Sumerian Texts$/, "Database of Neo-Sumerian Texts"],
  [/^Wikidata$/, "Wikidata"],
  [/^English Wikipedia$/, "Wikipedia"],
  [/^Ur Online Project$/, null],
];
/** Links the notes report as dead (Penn object.php, Ur Online) are left out. */
const deadLink = (u: string) => /penn\.museum\/collections\/object\.php|ur-online\.org/.test(u);

function addLink(a: Artifact, label: string, url: string) {
  if (!url || deadLink(url) || a.links.some((l) => l.url === url)) return;
  a.links.push({ label, url });
}

const linkLabel = (l: L.Link) => {
  if (/^P\d{6}$/.test(l.label)) return `CDLI record ${l.label}`;
  if (/commons\.wikimedia\.org/.test(l.url) && /\.(jpe?g|png|tiff?)$/i.test(l.label)) return "Wikimedia Commons file";
  if (l.label && !/^https?:/.test(l.label)) return l.label.length > 90 ? `${l.label.slice(0, 87).replace(/\s+\S*$/, "")}…` : l.label;
  try { return new URL(l.url).hostname.replace(/^www\./, ""); } catch { return l.url; }
};

function blank(id: string, kind: ArtifactKind, title: string): Artifact {
  return { id, kind, title, cites: [], phrases: [], about: "", date: null, findspot: null, holder: null, museum_no: null, physical: null, images: [], texts: { translit: null, rendering: null, correction: null }, links: [], rights: "", unknown: [], corrected: null, part_of: null, examples: [], used_by: [], spoiler: false };
}

// ---------- images ----------

export interface ImageJob { src: string; dest: string; thumb: string; png: boolean }

function sips(args: string[]) {
  execFileSync("sips", args, { stdio: ["ignore", "ignore", "pipe"] });
}
function dims(path: string): { w: number; h: number } {
  const out = execFileSync("sips", ["-g", "pixelWidth", "-g", "pixelHeight", path], { encoding: "utf8" });
  const w = Number(/pixelWidth: (\d+)/.exec(out)?.[1]), h = Number(/pixelHeight: (\d+)/.exec(out)?.[1]);
  if (!w || !h) throw new Error(`cannot read the size of ${path}`);
  return { w, h };
}
/** Resize to at most `max` px on the long side (JPEG at quality 80, PNG kept PNG). */
function resize(src: string, dest: string, max: number, png: boolean) {
  const { w, h } = dims(src);
  const args = w > max || h > max ? ["-Z", String(max)] : [];
  sips([...args, "-s", "format", png ? "png" : "jpeg", ...(png ? [] : ["-s", "formatOptions", "80"]), src, "--out", dest]);
}

// ---------- the build ----------

export interface Build { artifacts: Artifact[]; jobs: ImageJob[]; linkOnly: { artifact: string; folder: string; cls: string }[]; notes: string[] }

export function buildArtifacts(opts: { tablets: string; others: string; spec: string; stagingDir: string; contentIds?: Set<string> }): Build {
  const spec = readSpec(opts.spec);
  const notes: string[] = [];
  const out: Artifact[] = [];
  const byId = new Map<string, Artifact>();
  const byCite = new Map<string, Artifact>();
  const put = (a: Artifact) => {
    if (byId.has(a.id)) throw new L.ParseError(`two artifacts with the id ${a.id}`);
    byId.set(a.id, a);
    out.push(a);
  };
  const jobs: ImageJob[] = [];
  const linkOnly: Build["linkOnly"] = [];
  const claimed = new Set<string>();

  // images of one staged folder, for one artifact
  const stage = (a: Artifact, sub: "tablets" | "other", folder: string) => {
    const dir = join(opts.stagingDir, sub, folder);
    if (!existsSync(join(dir, "rights.txt"))) throw new L.ParseError(`${a.id}: staged folder ${sub}/${folder} has no rights.txt`);
    claimed.add(`${sub}/${folder}`);
    const r = L.imageRights(L.parseRights(readFileSync(join(dir, "rights.txt"), "utf8"), `${sub}/${folder}/rights.txt`), `${sub}/${folder}`);
    if (!L.COPYABLE.includes(r.cls)) {
      linkOnly.push({ artifact: a.id, folder: `${sub}/${folder}`, cls: r.cls });
      if (r.source_url) addLink(a, r.cls === "penn" ? "Penn Museum photograph" : "Photograph", r.source_url);
      return;
    }
    const files = readdirSync(dir).filter((f) => /\.(jpe?g|png)$/i.test(f)).sort();
    if (!files.length) throw new L.ParseError(`${a.id}: staged folder ${sub}/${folder} has no image`);
    const slug = a.id.slice("artifact.".length);
    files.forEach((f, i) => {
      const png = /\.png$/i.test(f);
      const base = L.slugify(f.replace(/\.[^.]+$/, ""), 48).replace(/_/g, "-");
      const ext = png ? "png" : "jpg";
      let name = base;
      for (let k = 2; a.images.some((im) => im.file === `${slug}/${name}.${ext}`); k++) name = `${base}-${k}`;
      const view = r.item ?? (files.length > 1 ? (/left[_ -]edge/i.test(f) ? "left edge" : `photograph ${i + 1} of ${files.length}`) : "photograph");
      const im: ArtifactImage = {
        file: `${slug}/${name}.${ext}`, thumb: `${slug}/${name}.thumb.${ext}`, w: 0, h: 0,
        alt: `${a.title}: ${view}`, view, creator: r.creator, holder: r.holder, licence: r.licence, licence_url: r.licence_url,
        credit: r.credit, source_url: r.source_url, rights: r.cls as ImageRightsClass,
      };
      a.images.push(im);
      jobs.push({ src: join(dir, f), dest: im.file, thumb: im.thumb, png });
    });
  };

  // ---- tablets.md ----
  const master = L.parseMasterTable(opts.tablets);
  const entries = L.parseTabletEntries(opts.tablets);
  const notFound = L.sectionBullets(opts.tablets, /^## 4\. Not found/);
  for (const r of master) {
    const cit = r.corrected ?? r.citation;
    const e = entries.find((x) => x.citation === r.citation);
    const genre = e?.fields.genre ?? "";
    const kind: ArtifactKind = /^Letter/.test(genre) || /^(AbB|LIH) /.test(cit) ? "letter" : "tablet";
    const a = blank(`artifact.${tabletSlug(cit)}`, kind, normKey(cit));
    const p = r.cdli ? /P\d{6}|(?<=artifacts\/)\d+/.exec(`${r.cdli.label} ${r.cdli.url}`)?.[0] : null;
    const pNum = p ? (p.startsWith("P") ? p : `P${p}`) : null;
    a.cites = citeKeys([r.citation, r.corrected ?? "", r.museum ?? "", pNum ?? ""].join("; "));
    if (!a.cites.includes(normKey(r.citation))) a.cites.unshift(normKey(r.citation));
    a.holder = e?.fields.holder ?? r.holder ?? null;
    const mus = [e?.fields["Museum no."] ?? r.museum, e?.fields["excavation no."] ?? r.excavation].filter((x) => x && !/^[—–-]+$/.test(x));
    a.museum_no = mus.length ? mus.join("; excavation number ") : null;
    a.used_by = [...r.citedBy];
    a.rights = e?.paras.find((x) => x.label === "Rights")?.text ?? `Rights class ${r.rights}.`;
    a.rights = L.stripMd(a.rights);
    if (r.cdli) addLink(a, `CDLI record ${pNum ?? ""}`.trim(), r.cdli.url);
    if (e) {
      const dates = (e.fields["dates referenced (CDLI)"] ?? "").split(/,\s*/).filter((d) => /\.\d/.test(d));
      const withDay = dates.find((d) => !/\.00$/.test(d));
      a.date = (withDay ? L.cdliDate(withDay) : dates[0] ? L.cdliDate(dates[0]) : null) ?? (e.fields.period || null);
      const player = e.paras.find((x) => x.label === "For the player")?.text ?? "";
      const fs = sentences(L.stripMd(player)).find((x) => /^(Findspot:|Found in|From No\.)/.test(x));
      const prov = (e.fields.Provenience ?? "").trim();
      a.findspot = [prov && !/^;?$/.test(prov) ? prov : "", fs ?? ""].filter(Boolean).join(". ") || null;
      a.physical = sentences(L.stripMd(player)).filter((x) => !/^CITATION ERROR/i.test(x) && x !== fs).join(" ") || null;
      for (const [label, value] of Object.entries(e.fields)) {
        const lab = FIELD_LABEL.find(([re]) => re.test(label));
        if (!lab || lab[1] === null) continue;
        const l = L.mdLinks(value)[0];
        if (l) addLink(a, lab[1] === "CDLI record" ? `CDLI record ${pNum ?? ""}`.trim() : lab[1], l.url);
      }
      if (e.atf) a.texts.translit = { lines: L.atfLines(e.atf), source: `CDLI ${pNum ?? ""}`.trim(), licence: CDLI_TERMS };
      const summary = e.paras.find((x) => x.label.startsWith("What it says"));
      const working = e.paras.find((x) => x.label.startsWith("Working translation"));
      if (e.quoted && !spec.leftOut.has(normKey(r.citation))) {
        a.texts.rendering = { text: e.quoted.text, status: "published", source: e.quoted.label.replace(/^Translation\s*/, "").replace(/^\(|\)$/g, "").replace(/;\s*CDLI terms.*$/, "") };
      } else if (working) {
        a.texts.rendering = { text: working.text.replace(/^\([^)]*\):\s*/, ""), status: "working", source: "made for the game from the CDLI transliteration" };
      } else if (summary) {
        a.texts.rendering = { text: summary.text, status: "summary", source: "the research catalogue made for the game" };
      }
      a.unknown.push(...unknownOf(summary?.text, player));
      if (spec.leftOut.has(normKey(r.citation))) a.unknown.push("The sources disagree about the licence of the published translation of this letter, so it is not given here; a summary stands in its place and the publication is linked.");
    } else {
      a.date = null;
    }
    for (const nf of notFound) if (citeKeys(`${nf.lead} ${nf.text}`).some((k) => a.cites.includes(k))) a.unknown.push(L.stripMd(`${nf.lead}: ${nf.text}`));
    const w = spec.wrong.find((x) => x.artifact === a.id);
    if (w) { a.corrected = w.note; if (!a.cites.includes(w.cited)) a.cites.push(w.cited); }
    a.about = spec.descriptions.get(normKey(cit)) ?? spec.descriptions.get(normKey(r.citation)) ?? "";
    if (!a.about) {
      const prov = e?.fields.Provenience?.split(/\s*\(/)[0]?.trim();
      const g = genre.split(/\s*\(/)[0].trim().toLowerCase();
      a.about = `A clay tablet${prov ? ` from ${prov}` : ""}${a.date && /\d/.test(a.date) && !/ca\./.test(a.date) ? `, dated ${a.date}` : ""}.${g ? ` CDLI files it as ${g}.` : ""}`;
    }
    const folder = e?.paras.find((x) => x.label === "Local images")?.text;
    if (folder) {
      const m = /var\/artifacts-staging\/(tablets|other)\/([^/\s]+)\//.exec(folder);
      if (!m) throw new L.ParseError(`tablets.md ${r.citation}: cannot read the Local images path`);
      stage(a, m[1] as "tablets", m[2]);
    }
    put(a);
    for (const k of a.cites) if (!byCite.has(k)) byCite.set(k, a);
  }
  for (const e of entries) if (!master.some((r) => r.citation === e.citation)) throw new L.ParseError(`tablets.md entry ${e.n} (${e.citation}) has no row in the master table`);

  // ---- laws_objects_sites.md group rows ----
  const rows = L.parseGroupTables(opts.others);
  const rowArtifact = new Map<string, Artifact>();
  for (const row of rows) {
    const item = L.stripMd(row.item);
    const line = spec.groupRows.filter((g) => item.startsWith(g.begins)).sort((a, b) => b.begins.length - a.begins.length)[0];
    if (!line) throw new L.ParseError(`laws_objects_sites.md §${row.group} row "${item}": no line in artifacts.md Group rows`);
    let a: Artifact;
    const title = item.replace(/\s*\([^)]*\)/g, "").replace(/^"(.+)"(.*)$/, "$1$2").trim();
    if (line.merge) {
      const t = byCite.get(normKey(line.merge));
      if (!t) throw new L.ParseError(`artifacts.md Group rows "${line.begins}": no tablet entry ${line.merge}`);
      a = t;
      a.kind = line.kind;
      if (!spec.descriptions.has(normKey(line.merge))) a.about = line.about;
    } else {
      a = blank(`artifact.${line.id}`, line.kind, title);
      a.about = line.about;
      a.holder = L.stripMd(row.holder).replace(/\s*—\s*$/, "") || null;
      a.rights = L.stripMd(`${row.licence}. ${row.texts}`).replace(/^—\.\s*/, "").replace(/\.\s*—$/, ".");
      put(a);
    }
    rowArtifact.set(row.item, a);
    // keys of the row that a tablet entry holds stay with the tablet
    for (const k of citeKeys(`${row.item}; ${row.holder}`)) {
      const owner = byCite.get(k);
      if (owner && owner !== a) continue;
      if (spec.wrong.some((w) => w.cited === k)) continue;
      if (!a.cites.includes(k)) a.cites.push(k);
      if (!byCite.has(k)) byCite.set(k, a);
    }
    for (const l of [...L.mdLinks(row.record), ...L.mdLinks(row.holder), ...L.mdLinks(row.images)]) addLink(a, linkLabel(l), l.url);
    for (const id of L.gameIds(row.uses)) if (!a.used_by.includes(id)) a.used_by.push(id);
    for (const m of row.local.matchAll(/var\/artifacts-staging\/(tablets|other)\/([^/`\s]+)\//g)) stage(a, m[1] as "other", m[2]);
  }
  for (const g of spec.groupRows) if (!rows.some((r) => L.stripMd(r.item).startsWith(g.begins))) throw new L.ParseError(`artifacts.md Group rows "${g.begins}": no such row in laws_objects_sites.md`);
  const rowById = (id: string) => {
    const a = byId.get(id);
    if (!a) throw new L.ParseError(`no artifact ${id}`);
    return a;
  };

  // year names (§2.A)
  const years = L.parseYearNames(opts.others);
  const yearTo = (key: string) => (/^Si /.test(key) ? "artifact.yearnames_samsu_iluna" : /^RS II /.test(key) ? "artifact.yearnames_rim_sin_ii" : null);
  for (const target of ["artifact.yearnames_samsu_iluna", "artifact.yearnames_rim_sin_ii"]) {
    const ys = years.filter((y) => yearTo(y.key) === target);
    if (!ys.length) throw new L.ParseError(`laws_objects_sites.md §2.A: no year names for ${target}`);
    const a = rowById(target);
    a.texts.translit = { lines: ys.map((y) => `${y.key}: ${y.translit}`), source: "CDLI year-name lists", licence: CDLI_TERMS };
    a.texts.rendering = { text: ys.map((y) => `${y.key}: "${y.english}"`).join("\n"), status: "published", source: "the CDLI year-name lists" };
    if (ys[0].list) addLink(a, "CDLI year-name list", ys[0].list.url);
  }
  for (const y of years) if (!yearTo(y.key)) throw new L.ParseError(`laws_objects_sites.md §2.A: the year name "${y.key}" belongs to no artifact`);

  // letters (§3.A)
  for (const lt of L.parseLetterTexts(opts.others)) {
    const keys = citeKeys(lt.lead);
    const tablet = keys.map((k) => byCite.get(k)).find((x) => x && x.id.startsWith("artifact.uet"));
    if (tablet) continue; // the Nanni letter: the tablet entry holds its transliteration and summary
    if (/^LIH 33\b/.test(lt.lead) && lt.quoted) {
      const a = rowById("artifact.abb2_letters");
      a.texts.rendering = { text: lt.quoted, status: "published", source: L.stripMd(lt.sourceLine).replace(/\s*—\s*public domain.*$/i, "").replace(/\s*\(\[?archive\.org.*$/i, "") };
      for (const l of L.mdLinks(lt.sourceLine)) addLink(a, linkLabel(l), l.url);
      continue;
    }
    throw new L.ParseError(`laws_objects_sites.md §3.A: the letter "${lt.lead.slice(0, 40)}" belongs to no artifact`);
  }

  // ---- law paragraphs ----
  const paras = L.parseLawParagraphs(opts.others);
  const lawArtifact = (law: string, n: number) => {
    const name = LAW_NAME[law];
    const a = blank(`artifact.${law === "AṢ" ? "as" : law.toLowerCase()}_${n}`, "law", `${name.title} §${n}`);
    a.cites = [`${law} ${n}`];
    a.part_of = name.part;
    a.about = `Paragraph ${n} of the ${name.title}${name.where}.`;
    const parent = rowById(name.part);
    a.holder = null;
    a.rights = parent.rights;
    return a;
  };
  for (const p of paras) {
    const a = lawArtifact(p.law, p.n);
    const src = /CDLI P\d{6}[^;,)]*/.exec(p.translitLabel)?.[0]?.trim() ?? "CDLI";
    a.texts.translit = { lines: p.translit.split(/\s+\/\s+/).filter((x) => x.trim()), source: src, licence: CDLI_TERMS };
    const king = p.renderings.find((x) => /^King\b/.test(x.label)) ?? p.renderings.find((x) => /^Harper\b/.test(x.label));
    const sum = p.renderings.find((x) => /^Plain summary/.test(x.label));
    if (king) {
      const who = /^King/.test(king.label) ? "L. W. King" : "R. F. Harper";
      a.texts.rendering = { text: king.text, status: "published", source: `${who} ${/\((\d{4}[^,)]*)/.exec(king.label)?.[1] ?? ""}, public domain`.replace(/\s+,/, ",") };
    } else if (sum) a.texts.rendering = { text: sum.text, status: "summary", source: "the research catalogue made for the game" };
    else a.unknown.push(NO_RENDERING);
    if (p.correction) a.texts.correction = p.correction.text;
    put(a);
  }
  for (const s of L.parseUrNammaSummaries(opts.others)) for (const n of s.n) {
    const a = lawArtifact("LU", n);
    a.texts.rendering = { text: s.text, status: "summary", source: "the research catalogue made for the game" };
    put(a);
  }
  const asRow = rows.find((r) => L.stripMd(r.item).startsWith("Edict of Ammi"));
  const asSum = asRow && /Summary only:\s*(.+?)(?:\s*\(summary, not translation\))?\s*$/.exec(L.stripMd(asRow.texts));
  if (!asSum) throw new L.ParseError("laws_objects_sites.md: the Edict of Ammi-ṣaduqa row has no 'Summary only:'");
  for (const part of asSum[1].split(/;\s*/)) {
    const m = /^§(\d+)\s+(.+)$/.exec(part.trim());
    if (!m) throw new L.ParseError(`laws_objects_sites.md Edict of Ammi-ṣaduqa: cannot read "${part}"`);
    const a = lawArtifact("AṢ", Number(m[1]));
    a.texts.rendering = { text: m[2].trim(), status: "summary", source: "the research catalogue made for the game" };
    put(a);
  }

  // ---- spec tables: phrases, further links, examples, spoilers, notes ----
  for (const ph of spec.phrases) rowById(ph.artifact).phrases.push(ph.phrase);
  for (const f of spec.further) { const a = rowById(f.artifact); if (!a.used_by.includes(f.element)) a.used_by.push(f.element); }
  for (const ex of spec.examples) rowById(ex.artifact).examples.push(ex.kind);
  for (const s of spec.spoilers) rowById(s).spoiler = true;
  for (const w of spec.wrong) rowById(w.artifact);
  const bullets = [
    ...L.sectionBullets(opts.others, /^## Misattributions to avoid/),
    ...L.sectionBullets(opts.others, /^## Not found/),
    ...plainBullets(opts.others, /^## Gaps and conflicts/),
  ];
  for (const n of spec.notes) {
    const b = bullets.filter((x) => L.stripMd(x.lead).replace(/^"|"$/g, "").startsWith(n.begins) || L.stripMd(`${x.lead} ${x.text}`).startsWith(n.begins));
    if (!b.length) throw new L.ParseError(`artifacts.md Notes that belong to an original: no bullet begins "${n.begins}"`);
    for (const id of n.artifacts) for (const x of b) {
      const line = L.stripMd(x.text ? `${x.lead}: ${x.text}` : x.lead);
      const a = rowById(id);
      if (!a.unknown.includes(line)) a.unknown.push(line);
    }
  }

  // ---- every staged folder is claimed ----
  for (const sub of ["tablets", "other"] as const) for (const f of readdirSync(join(opts.stagingDir, sub))) {
    if (!statSync(join(opts.stagingDir, sub, f)).isDirectory()) continue;
    if (!claimed.has(`${sub}/${f}`)) throw new L.ParseError(`staged folder ${sub}/${f} is claimed by no tablet entry or row`);
  }

  // ---- game ids that do not exist ----
  if (opts.contentIds) for (const a of out) {
    const missing = a.used_by.filter((id) => !opts.contentIds!.has(id));
    if (missing.length) notes.push(`${a.id}: used_by ids not in the content, dropped: ${missing.join(", ")}`);
    a.used_by = a.used_by.filter((id) => opts.contentIds!.has(id));
  }
  for (const a of out) {
    a.unknown = [...new Set(a.unknown.map(clean).filter(Boolean))];
    a.physical = a.physical ? clean(a.physical) || null : null;
    if (!a.about) throw new L.ParseError(`${a.id}: no description`);
  }
  return { artifacts: out, jobs, linkOnly, notes };
}

/** "- text" bullets of a section that have no bold lead. */
function plainBullets(text: string, heading: RegExp): { lead: string; text: string }[] {
  const lines = text.split("\n");
  const i = lines.findIndex((l) => heading.test(l));
  if (i < 0) throw new L.ParseError(`no section ${heading}`);
  const out: { lead: string; text: string }[] = [];
  for (let k = i + 1; k < lines.length && !/^##? /.test(lines[k]); k++) if (lines[k].startsWith("- ")) out.push({ lead: lines[k].slice(2).trim(), text: "" });
  return out;
}

// ---------- the content ids, the counts and the credits ----------

function contentIds(): Set<string> {
  const dir = join(ROOT, "src/back-to-ur/content/data");
  const ids = new Set<string>();
  for (const f of readdirSync(dir)) {
    if (!f.endsWith(".json") || f === "artifacts.json") continue;
    const d = JSON.parse(readFileSync(join(dir, f), "utf8"));
    if (Array.isArray(d)) for (const e of d) if (e && typeof e.id === "string") ids.add(e.id);
  }
  return ids;
}

export function creditsMarkdown(artifacts: Artifact[]): string {
  const esc = (s: string) => s.replace(/\|/g, "\\|").replace(/\s+/g, " ");
  const rows = artifacts.flatMap((a) => a.images.map((im) => `| ${im.file} | ${esc(a.title)} | ${esc(im.holder)} | ${esc(im.creator)} | ${esc(im.licence)}${im.licence_url ? ` (${im.licence_url})` : ""} | ${im.source_url} | ${esc(im.credit)} |`));
  return [
    "# Credits for the pictures of the originals",
    "",
    "Written by `tools/content/artifacts-convert.ts` (docs/world/artifacts.md, \"Rights\"); do not edit by hand.",
    "Each picture was copied under the licence named, resized to at most 1600 px on its long side; a",
    "`.thumb` file beside each is the same picture at most 160 px. Pictures under share-alike licences",
    "keep those licences.",
    "",
    "| File | Original | Holder | Creator | Licence | Source | Credit line |",
    "|---|---|---|---|---|---|---|",
    ...rows,
    "",
  ].join("\n");
}

function counts(b: Build): string[] {
  const by = (f: (a: Artifact) => string) => {
    const m = new Map<string, number>();
    for (const a of b.artifacts) m.set(f(a), (m.get(f(a)) ?? 0) + 1);
    return [...m].map(([k, v]) => `${k} ${v}`).join(", ");
  };
  const withImage = b.artifacts.filter((a) => a.images.length).length;
  const linkOnly = new Set(b.linkOnly.map((l) => l.artifact));
  return [
    `artifacts: ${b.artifacts.length} (${by((a) => a.kind)})`,
    `images: ${b.jobs.length} copied for ${withImage} artifacts; ${b.linkOnly.length} staged folders link only (${[...new Set(b.linkOnly.map((l) => l.cls))].join(", ")}) for ${[...linkOnly].filter((id) => !b.artifacts.find((a) => a.id === id)?.images.length).length} artifacts with no copied image; ${b.artifacts.filter((a) => !a.images.length && !a.part_of).length} artifacts (not law paragraphs) with no image`,
    `renderings: ${by((a) => a.texts.rendering?.status ?? "none")}; transliterations: ${b.artifacts.filter((a) => a.texts.translit).length}; corrections: ${b.artifacts.filter((a) => a.texts.correction).length}`,
    `spoilers: ${b.artifacts.filter((a) => a.spoiler).map((a) => a.id).join(", ")}`,
  ];
}

// ---------- main ----------

if (process.argv[1] && resolve(process.argv[1]) === resolve(import.meta.filename)) {
  const flags = new Set(process.argv.slice(2));
  try {
    const b = buildArtifacts({
      tablets: readFileSync(join(NOTES, "tablets.md"), "utf8"),
      others: readFileSync(join(NOTES, "laws_objects_sites.md"), "utf8"),
      spec: readFileSync(SPEC, "utf8"),
      stagingDir: STAGING,
      contentIds: contentIds(),
    });
    for (const n of b.notes) process.stdout.write(`NOTE ${n}\n`);
    if (!flags.has("--dry-run")) {
      mkdirSync(WEB_ART, { recursive: true });
      const want = new Set<string>(["CREDITS.md"]);
      for (const j of b.jobs) {
        want.add(j.dest); want.add(j.thumb);
        const dest = join(WEB_ART, j.dest), thumb = join(WEB_ART, j.thumb);
        mkdirSync(join(dest, ".."), { recursive: true });
        if (flags.has("--images") || !existsSync(dest)) resize(j.src, dest, MAX_PX, j.png);
        if (flags.has("--images") || !existsSync(thumb)) resize(dest, thumb, THUMB_PX, j.png);
      }
      // sizes from the files written; stray files removed
      const sizes = new Map<string, { w: number; h: number }>();
      for (const a of b.artifacts) for (const im of a.images) {
        const d = sizes.get(im.file) ?? dims(join(WEB_ART, im.file));
        sizes.set(im.file, d);
        im.w = d.w; im.h = d.h;
      }
      let bytes = 0;
      const walk = (dir: string, rel: string) => {
        for (const f of readdirSync(dir)) {
          const p = join(dir, f), r = rel ? `${rel}/${f}` : f;
          if (statSync(p).isDirectory()) { walk(p, r); if (!readdirSync(p).length) rmSync(p, { recursive: true }); continue; }
          if (!want.has(r)) { rmSync(p); process.stdout.write(`removed stray ${r}\n`); continue; }
          bytes += statSync(p).size;
        }
      };
      writeFileSync(join(WEB_ART, "CREDITS.md"), creditsMarkdown(b.artifacts));
      walk(WEB_ART, "");
      writeFileSync(OUT, `${JSON.stringify(b.artifacts, null, 1)}\n`);
      process.stdout.write(`wrote ${OUT.slice(ROOT.length + 1)}; images ${(bytes / 1e6).toFixed(1)} MB in ${WEB_ART.slice(ROOT.length + 1)}\n`);
    }
    for (const l of counts(b)) process.stdout.write(`${l}\n`);
    if (flags.has("--coverage")) {
      const { coverageReport } = await import("../../src/back-to-ur/content/artifact-index.ts");
      const { loadContent } = await import("../../src/back-to-ur/content/loader.ts");
      const c = loadContent().content;
      for (const l of coverageReport({ ...c, artifacts: b.artifacts })) process.stdout.write(`${l}\n`);
    }
    void extname;
  } catch (e) {
    if (e instanceof L.ParseError) {
      process.stderr.write(`artifacts-convert: ${e.message}\n`);
      process.exit(1);
    }
    throw e;
  }
}
