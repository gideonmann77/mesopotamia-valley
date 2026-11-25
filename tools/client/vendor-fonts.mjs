#!/usr/bin/env node
// Vendor the client's three font families (docs/client/README.md §4) into
// src/back-to-ur/web/fonts/ so that nothing is fetched from the network at runtime.
//
//   node tools/client/vendor-fonts.mjs
//
// Needs network access once (npm registry). It installs pinned npm packages into a
// throw-away directory under the OS temp dir (the repository's package.json is not
// touched), converts the full TrueType files to WOFF2 with `wawoff2`, and copies each
// family's SIL Open Font License text beside the fonts.
//
// Why these packages: the @fontsource packages split each face into Google Fonts
// unicode-range subsets that drop characters the game needs (subscript digits ₂ ₃ ₄ ₈,
// half brackets ⸢ ⸣, the fractions ⅓ ⅔ ⅙ ⅚). The @expo-google-fonts packages carry
// the complete TrueType files from the Google Fonts library, so they are used instead.

import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const OUT = resolve(here, "..", "..", "src", "back-to-ur", "web", "fonts");

const PACKAGES = {
  "@expo-google-fonts/gentium-plus": "0.4.0",
  "@expo-google-fonts/gentium-book-plus": "0.4.0",
  "@expo-google-fonts/noto-sans-cuneiform": "0.4.1",
  wawoff2: "2.0.1",
};

/** [package, file inside the package, output name] */
const FONTS = [
  ["@expo-google-fonts/gentium-plus", "400Regular/GentiumPlus_400Regular.ttf", "GentiumPlus-Regular.woff2"],
  ["@expo-google-fonts/gentium-plus", "400Regular_Italic/GentiumPlus_400Regular_Italic.ttf", "GentiumPlus-Italic.woff2"],
  ["@expo-google-fonts/gentium-plus", "700Bold/GentiumPlus_700Bold.ttf", "GentiumPlus-Bold.woff2"],
  ["@expo-google-fonts/gentium-book-plus", "400Regular/GentiumBookPlus_400Regular.ttf", "GentiumBookPlus-Regular.woff2"],
  ["@expo-google-fonts/gentium-book-plus", "700Bold/GentiumBookPlus_700Bold.ttf", "GentiumBookPlus-Bold.woff2"],
  ["@expo-google-fonts/noto-sans-cuneiform", "400Regular/NotoSansCuneiform_400Regular.ttf", "NotoSansCuneiform-Regular.woff2"],
];

const LICENCES = [
  ["@expo-google-fonts/gentium-plus", "OFL-GentiumPlus.txt"],
  ["@expo-google-fonts/gentium-book-plus", "OFL-GentiumBookPlus.txt"],
  ["@expo-google-fonts/noto-sans-cuneiform", "OFL-NotoSansCuneiform.txt"],
];

const work = mkdtempSync(join(tmpdir(), "ur-fonts-"));
try {
  writeFileSync(join(work, "package.json"), JSON.stringify({ name: "ur-font-vendor", private: true }));
  const specs = Object.entries(PACKAGES).map(([n, v]) => `${n}@${v}`);
  process.stdout.write(`installing ${specs.join(" ")}\n`);
  execFileSync("npm", ["install", "--no-audit", "--no-fund", "--silent", ...specs], { cwd: work, stdio: "inherit" });
  const nm = join(work, "node_modules");
  const { default: wawoff2 } = await import(join(nm, "wawoff2", "index.js"));
  mkdirSync(OUT, { recursive: true });
  for (const [pkg, file, outName] of FONTS) {
    const ttf = readFileSync(join(nm, pkg, file));
    const woff2 = await wawoff2.compress(ttf);
    writeFileSync(join(OUT, outName), woff2);
    process.stdout.write(`  ${outName}  ${(woff2.length / 1024).toFixed(0)} KiB\n`);
  }
  for (const [pkg, outName] of LICENCES) {
    copyFileSync(join(nm, pkg, "LICENSE_FONT"), join(OUT, outName));
    process.stdout.write(`  ${outName}\n`);
  }
  process.stdout.write(`fonts written to ${OUT}\n`);
} finally {
  rmSync(work, { recursive: true, force: true });
}
