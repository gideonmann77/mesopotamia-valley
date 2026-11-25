// check-content check 12, artifacts (docs/engine/README.md §3.18, §3.22; docs/world/artifacts.md
// "Rights"): ids, references, and every vendored picture present, credited, of an allowed class,
// with no stray file under web/artifacts/.

import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { IMAGE_RIGHTS, type Artifact } from "../engine/types/artifact.ts";

export interface ArtifactProblem { level: "ERROR" | "WARN"; id: string; field: string; message: string }

/** web/artifacts/ beside a content directory laid out as src/back-to-ur/content/data. */
export const webArtifactsDir = (contentDir: string) => join(contentDir, "..", "..", "web", "artifacts");

function walk(dir: string, rel = "", out: string[] = []): string[] {
  if (!existsSync(dir)) return out;
  for (const f of readdirSync(dir)) {
    const p = join(dir, f), r = rel ? `${rel}/${f}` : f;
    if (statSync(p).isDirectory()) walk(p, r, out);
    else out.push(r);
  }
  return out;
}

export function checkArtifacts(arts: readonly Artifact[], webDir: string, contentIds: ReadonlySet<string>): ArtifactProblem[] {
  const out: ArtifactProblem[] = [];
  const err = (id: string, field: string, message: string) => out.push({ level: "ERROR", id, field, message });
  const ids = new Set<string>();
  for (const a of arts) {
    if (ids.has(a.id)) err(a.id, "id", `duplicate id "${a.id}"`);
    ids.add(a.id);
  }
  const byId = new Map(arts.map((a) => [a.id, a]));
  const named = new Set<string>(["CREDITS.md"]);
  const creditsPath = join(webDir, "CREDITS.md");
  const credits = existsSync(creditsPath) ? readFileSync(creditsPath, "utf8") : null;
  const anyImage = arts.some((a) => a.images.length);
  if (anyImage && credits === null) err("-", "images", "web/artifacts/CREDITS.md is missing");
  for (const a of arts) {
    if (a.part_of && !byId.has(a.part_of)) err(a.id, "part_of", `unknown artifact "${a.part_of}"`);
    if (a.part_of && byId.get(a.part_of)?.part_of) err(a.id, "part_of", `"${a.part_of}" is itself part of another artifact`);
    for (const im of a.images) {
      for (const f of [im.file, im.thumb]) {
        named.add(f);
        if (!existsSync(join(webDir, f))) err(a.id, "images", `missing file ${f}`);
      }
      for (const k of ["holder", "creator", "licence", "credit", "source_url", "alt"] as const) if (!String(im[k] ?? "").trim()) err(a.id, "images", `${im.file}: no ${k}`);
      if (!(IMAGE_RIGHTS as readonly string[]).includes(im.rights)) err(a.id, "images", `${im.file}: rights class "${im.rights}" is not allowed`);
      if (credits !== null && !credits.includes(`| ${im.file} |`)) err(a.id, "images", `${im.file} is not listed in CREDITS.md`);
    }
    if (a.kind === "law" && a.texts.translit && !a.texts.rendering && !a.unknown.length) err(a.id, "texts", "a law with a transliteration has neither a translation nor a line saying why not");
    const missing = a.used_by.filter((u) => !contentIds.has(u));
    if (missing.length) out.push({ level: "WARN", id: a.id, field: "used_by", message: `unknown ids ${missing.join(", ")}` });
  }
  for (const f of walk(webDir)) if (!named.has(f)) err("-", "images", `stray file ${f} in web/artifacts/`);
  return out;
}
