// Shared test helpers: paths to fixture content and a copy-and-break helper for broken fixtures.
import { cpSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
export const FIXTURE_DIR = join(here, "fixtures", "content");
export const REAL_CONTENT_DIR = join(here, "..", "..", "src", "back-to-ur", "content", "data");

/** Copy the fixture content to a temporary directory and apply `edit` to one parsed file. */
export function brokenFixture(file: string, edit: (data: any) => any): string {
  const dir = mkdtempSync(join(tmpdir(), "ur-fixture-"));
  cpSync(FIXTURE_DIR, dir, { recursive: true });
  const path = join(dir, file);
  const data = JSON.parse(readFileSync(path, "utf8"));
  const next = edit(data);
  writeFileSync(path, typeof next === "string" ? next : JSON.stringify(next ?? data, null, 2));
  return dir;
}
