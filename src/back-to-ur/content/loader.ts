// Content loading (§3): reads the JSON files of a content directory, validates each against its
// schema, resolves sign glyphs (§3.7) and computes the content digest.

import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { canonicalJson } from "../engine/canonical.ts";
import { sha256Hex } from "../engine/hash.ts";
import { CONTENT_FILES, type ContentKind, type ContentSet } from "../engine/types/content.ts";
import type { Artifact } from "../engine/types/artifact.ts";
import { glyphFor } from "./unicode.ts";
import { validate, type Schema } from "./validate.ts";

const here = dirname(fileURLToPath(import.meta.url));
export const SCHEMA_DIR = join(here, "schemas");
export const DEFAULT_CONTENT_DIR = join(here, "data");

export interface Problem {
  level: "ERROR" | "WARN";
  file: string;
  id: string;
  field: string;
  message: string;
  /** which §3.18 check produced it */
  check: CheckName;
}

export type CheckName =
  | "schema" | "references" | "unicode" | "maps" | "schedules" | "marks" | "goods" | "templates" | "jobs" | "coverage" | "townspeople" | "artifacts";

const schemaCache = new Map<string, Schema>();
export function schemaFor(kind: ContentKind | "artifacts"): Schema {
  let s = schemaCache.get(kind);
  if (!s) {
    s = JSON.parse(readFileSync(join(SCHEMA_DIR, `${kind}.schema.json`), "utf8")) as Schema;
    schemaCache.set(kind, s);
  }
  return s;
}

export const contentDigest = (raw: unknown) => `sha256:${sha256Hex(canonicalJson(raw))}`;

/** Find the entity id at a schema error path like $[3].name, for problem reports. */
function idAt(data: unknown, path: string): string {
  const m = /^\$\[(\d+)\]/.exec(path);
  if (m && Array.isArray(data)) {
    const e = data[Number(m[1])] as { id?: unknown } | undefined;
    if (e && typeof e.id === "string") return e.id;
    return `#${m[1]}`;
  }
  const k = /^\$\["?([^"\].]+)"?\]?/.exec(path) ?? /^\$\.([^.[]+)/.exec(path);
  return k ? k[1] : "-";
}

/** §3.22: the optional file of the originals. */
export const ARTIFACTS_FILE = "artifacts.json";

export interface LoadResult {
  content: ContentSet;
  /** schema and parse problems (check 1) and glyph problems are reported by check-content */
  problems: Problem[];
  /** the parsed files, by kind (absent when unreadable) */
  raw: Partial<Record<ContentKind, unknown>>;
}

/** Load a content directory. Never throws for bad content: problems are returned. */
export function loadContent(dir: string = DEFAULT_CONTENT_DIR): LoadResult {
  const problems: Problem[] = [];
  const raw: Partial<Record<ContentKind, unknown>> = {};
  for (const [kind, file] of Object.entries(CONTENT_FILES) as [ContentKind, string][]) {
    const path = join(dir, file);
    if (!existsSync(path)) {
      problems.push({ level: "ERROR", file, id: "-", field: "-", message: "missing file", check: "schema" });
      continue;
    }
    let data: unknown;
    try {
      data = JSON.parse(readFileSync(path, "utf8"));
    } catch (e) {
      problems.push({ level: "ERROR", file, id: "-", field: "-", message: `cannot read or parse: ${(e as Error).message}`, check: "schema" });
      continue;
    }
    for (const err of validate(schemaFor(kind), data)) {
      const field = err.path.replace(/^\$(\[\d+\])?\.?/, "") || "-";
      problems.push({ level: "ERROR", file, id: idAt(data, err.path), field, message: err.message, check: "schema" });
    }
    raw[kind] = data;
  }
  // §3.22 the originals: optional; a directory without artifacts.json has none
  let artifacts: Artifact[] | undefined;
  const artPath = join(dir, ARTIFACTS_FILE);
  if (existsSync(artPath)) {
    try {
      const data: unknown = JSON.parse(readFileSync(artPath, "utf8"));
      const errs = validate(schemaFor("artifacts"), data);
      for (const err of errs) problems.push({ level: "ERROR", file: ARTIFACTS_FILE, id: idAt(data, err.path), field: err.path.replace(/^\$(\[\d+\])?\.?/, "") || "-", message: err.message, check: "schema" });
      if (Array.isArray(data)) artifacts = data as Artifact[];
    } catch (e) {
      problems.push({ level: "ERROR", file: ARTIFACTS_FILE, id: "-", field: "-", message: `cannot read or parse: ${(e as Error).message}`, check: "schema" });
    }
  }
  const arr = <T>(k: ContentKind): T[] => (Array.isArray(raw[k]) ? (raw[k] as T[]) : []);
  const signs = arr<ContentSet["signs"][number]>("signs");
  const glyphs: Record<string, string> = {};
  for (const s of signs) {
    if (!s || !Array.isArray(s.unicode_names)) continue;
    const g = glyphFor(s.unicode_names);
    if (g.errors.length === 0) glyphs[s.id] = g.glyph;
  }
  const content: ContentSet = {
    districts: arr("districts"),
    legend: (raw.legend && typeof raw.legend === "object" && !Array.isArray(raw.legend) ? raw.legend : {}) as ContentSet["legend"],
    places: arr("places"),
    people: arr("people"),
    goods: arr("goods"),
    services: arr("services"),
    months: arr("months"),
    rites: arr("rites"),
    year_names: arr("year_names"),
    signs,
    tablet_templates: arr("tablet_templates"),
    jobs: arr("jobs"),
    codex: arr("codex"),
    laws: arr("laws"),
    powers: arr("powers"),
    remedies: arr("remedies"),
    events: arr("events"),
    rumours: arr("rumours"),
    lessons: arr("lessons"),
    scenario: (raw.scenario ?? {}) as ContentSet["scenario"],
    glossary: arr("glossary"),
    townspeople: arr("townspeople"),
    spots: arr("spots"),
    ...(artifacts ? { artifacts } : {}),
    digest: contentDigest(artifacts ? { ...raw, artifacts } : raw),
    glyphs,
  };
  return { content, problems, raw };
}
