// The engine is pure (docs/engine/README.md §1, §4): no Node modules, no clock, no Math.random.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const ENGINE = join(import.meta.dirname, "../../../src/back-to-ur/engine");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : p.endsWith(".ts") ? [p] : [];
  });
}

const strip = (src: string) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");

describe("engine purity", () => {
  const all = files(ENGINE);
  it("scans the engine sources", () => {
    expect(all.length).toBeGreaterThan(10);
  });
  for (const f of all) {
    it(f.slice(ENGINE.length + 1), () => {
      const src = strip(readFileSync(f, "utf8"));
      expect(src).not.toMatch(/from\s+["']node:/);
      expect(src).not.toMatch(/require\(/);
      expect(src).not.toMatch(/from\s+["'](fs|path|crypto|os|http|url|child_process)["']/);
      expect(src).not.toMatch(/\bDate\b/);
      expect(src).not.toMatch(/Math\.random/);
      expect(src).not.toMatch(/\bperformance\.now\b/);
      expect(src).not.toMatch(/\bprocess\./);
      expect(src).not.toMatch(/from\s+["']\.\.\/(content|server|cli)\//);
    });
  }
});
