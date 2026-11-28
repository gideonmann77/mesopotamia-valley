// bin/ur screenshots (docs/engine/README.md §2, §2.1; docs/client/README.md §12): start a server on
// <out>/data, create each manifest game from its seed, apply its `setup` in-process and its
// actions through the API, open `/#g={id}&shot={shot}` (or `/` for the title) in headless
// Chromium at the entry's viewport with device pixel ratio 1, wait for shotReady, save the PNG,
// and write report.json and index.html (a contact sheet). Exit 0 when every shot is saved, 4 when
// any shot failed (listed) or Chromium is missing.

import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { join, resolve } from "node:path";
import { DEFAULT_CONTENT_DIR } from "../content/loader.ts";
import { startServer } from "../server/app.ts";
import { buildWebIfStale, WEB_DIR } from "./build-web.ts";
import { flag, UsageError, type Args, type Io } from "./main.ts";
import { setup as engineSetup } from "../engine/index.ts";
import { SetupError } from "../engine/setup.ts";

export interface ShotEntry {
  name: string;
  viewport: string;
  seed: number;
  actions: { type: string; params?: Record<string, unknown> }[];
  setup?: Record<string, unknown>;
  capture?: boolean;
  shot?: string;
  title_screen?: boolean;
  same_pixels_as?: string | null;
  heaven_differs_from?: string | null;
  /** marks that must be on screen at capture: a visible element matching `selector`, with text matching `text` */
  expect?: ShotMark[];
}

export interface ShotMark { selector: string; text?: string }

export interface Manifest {
  version: 1;
  viewports: Record<string, [number, number]>;
  shots: ShotEntry[];
}

export interface ShotResult {
  name: string;
  game_id: string | null;
  png: string | null;
  failed_actions: number;
  console_errors: number;
  overflow: string[];
  /** null for a game-only entry (capture false), which opens no page */
  fonts_loaded: boolean | null;
  same_pixels_as?: { other: string; identical: boolean };
  heavens_differ?: boolean;
  /** the declared marks absent at capture (engine §2.1 `expect`); the shot then failed */
  missing?: string[];
  /** why the shot failed, when it did (an addition to the §2.1 format; absent on success) */
  error?: string;
}

export const DEFAULT_MANIFEST = join(WEB_DIR, "shots.json");
export const CHROMIUM_HINT = "npx playwright install chromium";

export function loadManifest(path: string): Manifest {
  const m = JSON.parse(readFileSync(path, "utf8")) as Manifest;
  if (m.version !== 1 || !Array.isArray(m.shots) || typeof m.viewports !== "object") throw new UsageError(`${path}: not a version 1 screenshot manifest`);
  return m;
}

/** Elements whose text is cut off or overflows its box, as short selectors (run in the page). */
const OVERFLOW_PROBE = `(() => {
  const out = [];
  const doc = document.scrollingElement || document.documentElement;
  if (doc.scrollWidth > window.innerWidth + 1) out.push("document: horizontal scroll " + doc.scrollWidth + " > " + window.innerWidth);
  for (const el of document.querySelectorAll("#strip *, .panel *, .bubble, .prompt, .notice, #title *, #bottombar *, #corner *")) {
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height || getComputedStyle(el).visibility === "hidden") continue;
    if (el.closest("[hidden]")) continue;
    // text hidden for the eye but kept for screen readers (a 1 px clipped box) is not overflow
    if (r.width <= 1 && r.height <= 1) continue;
    const textual = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim());
    if (!textual) continue;
    const cs = getComputedStyle(el);
    const clipped = (el.scrollWidth > el.clientWidth + 1 && cs.overflowX !== "visible" && cs.textOverflow !== "ellipsis") || el.scrollHeight > el.clientHeight + 2 && (cs.overflowY === "hidden" || cs.overflowY === "clip");
    // text scrolled out of view inside a scrolling box is reachable, not lost: judge the box instead
    // (a scrolling box inside another may itself run past the window: it is reachable when any
    // scrolling box around the text sits inside the window)
    const boxes = [];
    for (let b = el.parentElement; b; b = b.parentElement) if (/(auto|scroll)/.test(getComputedStyle(b).overflowY + getComputedStyle(b).overflowX)) boxes.push(b);
    const outOf = (a) => a.right > window.innerWidth + 1 || a.left < -1 || a.bottom > window.innerHeight + 1;
    const offscreen = boxes.length ? boxes.every((b) => outOf(b.getBoundingClientRect())) : outOf(r);
    if (clipped || offscreen) out.push((el.id ? "#" + el.id : el.tagName.toLowerCase() + (el.className && typeof el.className === "string" ? "." + el.className.split(" ").join(".") : "")) + (offscreen ? " (off screen)" : " (clipped)"));
  }
  return [...new Set(out)].slice(0, 20);
})()`;

/** The declared marks the page lacks: `found` is, per mark, the texts of the visible elements matching its selector. */
export function missingMarks(marks: ShotMark[], found: { selector: string; texts: string[] }[]): string[] {
  return marks.filter((m) => {
    const texts = found.find((x) => x.selector === m.selector)?.texts ?? [];
    return !texts.length || (m.text !== undefined && !texts.some((t) => new RegExp(m.text!, "i").test(t)));
  }).map((m) => `${m.selector}${m.text !== undefined ? ` /${m.text}/` : ""}`);
}

/** Per mark, the texts of the visible elements matching its selector (run in the page). */
const MARKS_PROBE = `((marks) => marks.map((m) => ({ selector: m.selector, texts: [...document.querySelectorAll(m.selector)]
  .filter((el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && !el.closest("[hidden]") && getComputedStyle(el).visibility !== "hidden"; })
  .map((el) => (el.innerText || el.textContent || "").trim() || "(no text)") })))`;

/** A report entry before the shot is taken (engine §2.1). */
export function newResult(s: ShotEntry): ShotResult {
  return { name: s.name, game_id: null, png: null, failed_actions: 0, console_errors: 0, overflow: [], fonts_loaded: s.capture === false ? null : false };
}

export async function screenshotsCommand(args: Args, io: Io): Promise<number> {
  const outArg = flag(args, "out");
  if (!outArg) throw new UsageError("--out DIR is required");
  const out = resolve(outArg);
  const manifestPath = resolve(flag(args, "manifest") ?? DEFAULT_MANIFEST);
  const only = flag(args, "shots")?.split(",").map((s) => s.trim()).filter(Boolean) ?? null;
  const contentDir = flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR;
  const dataDir = resolve(flag(args, "data-dir") ?? join(out, "data"));
  const port = Number(flag(args, "port") ?? "0");
  const manifest = loadManifest(manifestPath);
  const entries = manifest.shots.filter((s) => !only || only.includes(s.name));
  if (only) for (const n of only) if (!manifest.shots.some((s) => s.name === n)) throw new UsageError(`no shot named ${n} in ${manifestPath}`);

  // Chromium first: without it nothing can be captured (exit 4 with the setup command)
  let chromium: typeof import("playwright").chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    io.err(`screenshots: Playwright is not installed. Run: npm install && ${CHROMIUM_HINT}`);
    return 4;
  }
  let browser: import("playwright").Browser;
  try {
    browser = await chromium.launch();
  } catch (e) {
    io.err(`screenshots: Chromium for Playwright is missing. Run: ${CHROMIUM_HINT}`);
    io.err(String(e instanceof Error ? e.message.split("\n")[0] : e));
    return 4;
  }

  mkdirSync(out, { recursive: true });
  mkdirSync(dataDir, { recursive: true });
  await buildWebIfStale();
  const srv = await startServer({ host: "127.0.0.1", port, contentDir, dataDir, logToStderr: false } as Parameters<typeof startServer>[0]);
  const base = srv.url.replace(/\/$/, "");
  const results: ShotResult[] = [];
  const pngs = new Map<string, string>();
  const heavens = new Map<string, string>();

  try {
    for (const s of entries) {
      const r = newResult(s);
      results.push(r);
      const vp = manifest.viewports[s.viewport];
      try {
        if (!s.title_screen) {
          // create the game, apply the setup in-process, then the actions through the API
          const created = (await (await fetch(`${base}/api/games`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seed: s.seed }) })).json()) as { game_id: string };
          r.game_id = created.game_id;
          if (s.setup) {
            // engine.setup.apply (§2.1) on the fresh state; the setup is recorded in the save so replay reproduces it
            const g = srv.store.get(created.game_id);
            srv.store.save({ ...g, setup: s.setup, state: engineSetup.apply(srv.store.idx, g.state, s.setup) });
          }
          heavens.set(s.name, srv.store.get(created.game_id).state.hidden.heaven);
          for (const a of s.actions) {
            const res = await fetch(`${base}/api/games/${created.game_id}/actions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: a.type, params: a.params ?? {} }) });
            if (!res.ok) {
              r.failed_actions++;
              const body = await res.text();
              r.error = `action ${a.type} rejected: ${res.status} ${body}`;
            }
          }
          if (r.failed_actions) throw new Error(r.error);
        }
        if (s.heaven_differs_from) {
          const a = heavens.get(s.heaven_differs_from), b = heavens.get(s.name);
          r.heavens_differ = a !== undefined && b !== undefined && a !== b;
        }
        if (s.capture === false) continue;
        if (!vp) throw new Error(`unknown viewport ${s.viewport}`);
        const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: 1, reducedMotion: "no-preference" });
        const page = await ctx.newPage();
        page.on("console", (m) => { if (m.type() === "error") r.console_errors++; });
        page.on("pageerror", () => r.console_errors++);
        const url = s.title_screen ? `${base}/#shot=${encodeURIComponent(s.shot ?? "title")}` : `${base}/#g=${r.game_id}&shot=${encodeURIComponent(s.shot ?? "street")}`;
        await page.goto(url);
        await page.waitForFunction(() => document.body.dataset.shotReady === "1", undefined, { timeout: 20_000 });
        r.fonts_loaded = await page.evaluate(() => document.fonts.status === "loaded" && document.fonts.check('16px "Gentium Plus"') && document.fonts.check('16px "Gentium Book Plus"'));
        r.overflow = (await page.evaluate(OVERFLOW_PROBE)) as string[];
        const missing = s.expect?.length ? missingMarks(s.expect, (await page.evaluate(`${MARKS_PROBE}(${JSON.stringify(s.expect)})`)) as { selector: string; texts: string[] }[]) : [];
        const file = `${s.name}.png`;
        await page.screenshot({ path: join(out, file) });
        r.png = file;
        pngs.set(s.name, join(out, file));
        if (s.same_pixels_as) {
          const other = pngs.get(s.same_pixels_as);
          r.same_pixels_as = { other: s.same_pixels_as, identical: other ? await samePixels(page, other, join(out, file)) : false };
          if (!r.same_pixels_as.identical) r.error = `not the same pixels as ${s.same_pixels_as}`;
        }
        await ctx.close();
        if (missing.length) {
          r.missing = missing;
          r.error = `not showing what it should: ${missing.join("; ")}`;
        }
      } catch (e) {
        r.error = r.error ?? (e instanceof SetupError ? e.message : e instanceof Error ? e.message.split("\n")[0] : String(e));
      }
      io.out(`${r.error ? "FAIL" : "ok  "} ${s.name}${r.error ? `: ${r.error}` : r.png ? ` -> ${r.png}` : " (game only)"}`);
    }
  } finally {
    await browser.close();
    await srv.close();
  }

  const failed = results.filter((r) => r.error);
  const report = { version: 1, ok: failed.length === 0, shots: results };
  writeFileSync(join(out, "report.json"), JSON.stringify(report, null, 2) + "\n");
  writeFileSync(join(out, "index.html"), contactSheet(results));
  io.out(`${results.length - failed.length} of ${results.length} shots ok; report: ${join(out, "report.json")}; contact sheet: ${join(out, "index.html")}`);
  io.out(`play these games: bin/ur serve --data-dir ${dataDir}`);
  if (failed.length) {
    io.err(`screenshots: ${failed.length} failed: ${failed.map((f) => f.name).join(", ")}`);
    return 4;
  }
  return 0;
}

/** Decode both PNGs in the page and compare their pixels. */
async function samePixels(page: import("playwright").Page, a: string, b: string): Promise<boolean> {
  if (!existsSync(a) || !existsSync(b)) return false;
  const da = `data:image/png;base64,${readFileSync(a).toString("base64")}`;
  const db = `data:image/png;base64,${readFileSync(b).toString("base64")}`;
  // a string, like OVERFLOW_PROBE: tsx wraps named inner functions in `__name(...)`, which the page does not define
  return page.evaluate(`${SAME_PIXELS_PROBE}(${JSON.stringify(da)}, ${JSON.stringify(db)})`) as Promise<boolean>;
}

const SAME_PIXELS_PROBE = `(async (x, y) => {
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const [ia, ib] = await Promise.all([load(x), load(y)]);
  if (ia.width !== ib.width || ia.height !== ib.height) return false;
  const px = (i) => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; const g = c.getContext("2d"); g.drawImage(i, 0, 0); return g.getImageData(0, 0, i.width, i.height).data; };
  const pa = px(ia), pb = px(ib);
  for (let k = 0; k < pa.length; k++) if (pa[k] !== pb[k]) return false;
  return true;
})`;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

function contactSheet(results: ShotResult[]): string {
  const cards = results.map((r) => {
    const img = r.png ? `<a href="${esc(r.png)}"><img src="${esc(r.png)}" alt="${esc(r.name)}" loading="lazy"></a>` : `<div class="none">${r.error ? "failed" : "game only"}</div>`;
    const notes = [r.game_id ? `game ${r.game_id}` : "", r.error ? `<b>${esc(r.error)}</b>` : "", r.overflow.length ? `overflow: ${esc(r.overflow.join(", "))}` : "", r.console_errors ? `${r.console_errors} console errors` : "", r.same_pixels_as ? `same pixels as ${r.same_pixels_as.other}: ${r.same_pixels_as.identical}` : "", r.heavens_differ !== undefined ? `heavens differ: ${r.heavens_differ}` : ""].filter(Boolean).join("<br>");
    return `<figure><figcaption>${esc(r.name)}</figcaption>${img}<p>${notes}</p></figure>`;
  }).join("\n");
  return `<!doctype html><meta charset="utf-8"><title>Mesopotamia Valley screenshots</title>
<style>body{margin:16px;font:14px/1.4 serif;background:#efe3c8;color:#2b231c}main{display:grid;grid-template-columns:repeat(auto-fill,minmax(320px,1fr));gap:16px}figure{margin:0}figcaption{font-weight:700}img{width:100%;border:1px solid #2b231c}.none{aspect-ratio:16/10;display:grid;place-items:center;border:1px dashed #2b231c}p{margin:4px 0;font-size:12px;overflow-wrap:anywhere}</style>
<h1>Mesopotamia Valley — screenshots</h1><main>
${cards}
</main>`;
}
