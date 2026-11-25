// bin/ur session GAME_ID --film [--out DIR] | --frame N (docs/engine/README.md §21.8): the session
// film (§21.7) seen again. --film re-renders every recorded frame to PNG exactly as the player saw it
// — the canvas picture under the page's overlay, laid out by the game's own stylesheets at the
// recorded window size, scroll offsets restored — in headless Chromium, captions each frame with the
// trace records since the one before (§21.5), and writes frames.json and index.html (the filmstrip).
// It also runs the hidden-state check (§17.5) over the film. --frame N prints what was on screen.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { gunzipSync } from "node:zlib";
import { auditText } from "../engine/leak.ts";
import { WEB_DIR } from "./build-web.ts";
import { captionOf, filmstripHtml, frameName, type FrameMeta, type Moment, type ScreenTexts, type TraceRec } from "./film-lib.ts";
import type { Io } from "./main.ts";
import { dur } from "./session-lib.ts";

export interface FilmLine {
  kind: string; session: string; n: number; t: number; at: number; gt: { day: number; watch: string } | null; reason: string;
  w: number; h: number; dpr: number; scroll: { x: number; y: number }; scrolls: { path: number[]; top: number; left: number }[];
  focus: string; pointer: { x: number; y: number } | null; image: string | null; dom: string | null; dom_same?: boolean; texts: ScreenTexts | null; ms: number;
  [f: string]: unknown;
}

function readJsonl<T>(file: string): T[] {
  if (!existsSync(file)) return [];
  return readFileSync(file, "utf8").split("\n").filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l) as T]; } catch { return []; } });
}

const EMPTY: ScreenTexts = { prompt: null, notices: [], panels: [], dialogue: null, choices: [], bubbles: [], lessons: [], strip: "", guide: null };
const WATCH_DAY = (gt: FilmLine["gt"]) => (gt ? `${gt.watch} (day ${gt.day})` : "");

/** The film of a game: its frames in time order with the texts carried over unchanged overlays, and its inputs. */
export function loadFilm(dataDir: string, id: string) {
  const dir = join(dataDir, "film", id);
  const lines = readJsonl<FilmLine>(join(dir, "film.jsonl"));
  const gone = new Set(lines.filter((l) => l.kind === "thinned").flatMap((l) => (l.files as string[]) ?? []));
  const frames = lines.filter((l) => l.kind === "frame").sort((a, b) => a.at - b.at || a.n - b.n);
  const last = new Map<string, ScreenTexts>();
  for (const f of frames) {
    if (f.texts) last.set(f.session, f.texts);
    else f.texts = last.get(f.session) ?? EMPTY;
    if (f.image && gone.has(f.image)) f.image = null;
  }
  return { dir, frames, inputs: lines.filter((l) => l.kind === "input"), lines };
}

/** Where the trace says the player stood at a wall-clock time. */
function posAt(trace: readonly TraceRec[], at: number) {
  let p: TraceRec | null = null;
  for (const r of trace) { if (r.at > at) break; if (r.k === "pos") p = r; }
  return p;
}

const MIME: Record<string, string> = { ".css": "text/css", ".woff2": "font/woff2", ".woff": "font/woff", ".ttf": "font/ttf", ".svg": "image/svg+xml", ".png": "image/png", ".jpg": "image/jpeg", ".html": "text/html" };

export async function filmCommand(o: { dataDir: string; id: string; out: string; names: (id: string) => string; io: Io }): Promise<number> {
  const { io } = o;
  const film = loadFilm(o.dataDir, o.id);
  if (!film.frames.length) {
    io.err(`session: no film for this game in ${join(o.dataDir, "film", o.id)}; for a session played before filming, rebuild it with --reconstruct --server URL`);
    return 1;
  }
  const trace = readJsonl<TraceRec>(join(o.dataDir, "traces", `${o.id}.jsonl`)).sort((a, b) => a.at - b.at);
  mkdirSync(o.out, { recursive: true });
  for (const f of readdirSync(o.out)) if (/^\d{4}-\d{4}-.*\.png$/.test(f)) rmSync(join(o.out, f));

  // the hidden-state check over everything the film holds (§17.5)
  const leak: string[] = [];
  for (const l of film.lines) for (const p of auditText(JSON.stringify({ ...l, image: null }))) leak.push(`film.jsonl ${l.kind} ${l.n ?? ""}: ${p}`);
  const doms = new Set(film.frames.map((f) => f.dom).filter((d): d is string => !!d));
  const domText = new Map<string, string>();
  for (const d of doms) {
    try {
      const html = gunzipSync(readFileSync(join(film.dir, d))).toString("utf8");
      domText.set(d, html);
      for (const p of auditText(html)) leak.push(`${d}: ${p}`);
    } catch { /* missing */ }
  }

  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const t0 = Math.min(film.frames[0].at, trace[0]?.at ?? Infinity);
  const metas: FrameMeta[] = [];
  try {
    const ctx = await browser.newContext({ viewport: { width: film.frames[0].w, height: film.frames[0].h }, deviceScaleFactor: 1 });
    await ctx.addInitScript("window.__name = (f) => f;");
    const page = await ctx.newPage();
    // the game's stylesheets and fonts, and the film's pictures, from disk under one origin
    await page.route("http://film.local/**", async (route) => {
      const u = new URL(route.request().url());
      const p = decodeURIComponent(u.pathname);
      const file = p.startsWith("/web/") ? join(WEB_DIR, p.slice(5)) : p.startsWith("/film/") ? join(film.dir, p.slice(6)) : null;
      if (!file || !existsSync(file)) return route.fulfill({ status: 404, body: "" });
      return route.fulfill({ status: 200, contentType: MIME[extname(file)] ?? "application/octet-stream", body: readFileSync(file) });
    });
    await page.goto("http://film.local/web/index.html").catch(() => undefined);
    let prevAt = -Infinity;
    for (const f of film.frames) {
      if (page.viewportSize()?.width !== f.w || page.viewportSize()?.height !== f.h) await page.setViewportSize({ width: f.w, height: f.h });
      const html = (f.dom && domText.get(f.dom)) ?? "";
      await page.evaluate(([h, img, sc, scrolls]) => {
        const m = /^<!--html (.*?)--><!--body (.*?)-->/s.exec(h);
        const setAttrs = (el: Element, text: string) => {
          for (const a of [...el.attributes]) el.removeAttribute(a.name);
          for (const mm of text.matchAll(/([^\s=]+)="([^"]*)"/g)) el.setAttribute(mm[1], mm[2].replace(/&quot;/g, '"').replace(/&amp;/g, "&"));
        };
        if (m) { setAttrs(document.documentElement, m[1]); setAttrs(document.body, m[2]); }
        // no script runs: the page is the overlay as it was, over the picture
        document.body.innerHTML = h.replace(/^<!--html .*?--><!--body .*?-->/s, "");
        let st = document.getElementById("film-style");
        if (!st) { st = document.createElement("style"); st.id = "film-style"; document.head.append(st); }
        st.textContent = `#city { background: #000 ${img ? `url("/film/${img}")` : ""} 0 0 / 100% 100% no-repeat; width: 100vw !important; height: 100vh !important; display: block; }`;
        for (const s of scrolls) {
          let el: Element | null = document.body;
          for (const i of s.path) el = el?.children[i] ?? null;
          if (el) { el.scrollTop = s.top; el.scrollLeft = s.left; }
        }
        window.scrollTo(sc.x, sc.y);
      }, [html, f.image, f.scroll, f.scrolls] as const);
      await page.evaluate(() => document.fonts.ready.then(() => undefined));
      await page.waitForFunction(() => { const i = getComputedStyle(document.getElementById("city") ?? document.body).backgroundImage; return i === "none" || i.length > 0; });
      await page.waitForTimeout(30);
      // the trace since the frame before: what was done and shown
      const recs = trace.filter((r) => r.at > prevAt && r.at <= f.at);
      prevAt = f.at;
      const m: Moment = { i: metas.length, kind: "show", t_ms: f.at - t0, records: recs, actions: [], shoot: true, what: f.reason };
      const input = [...recs].reverse().find((r) => (r.k === "key" && r.fn !== "walk") || r.k === "click");
      if (input) { m.kind = "input"; m.input = input; }
      const file = frameName(metas.length, f.at - t0, `${f.reason}${input ? `-${input.label ?? input.fn ?? ""}` : ""}`);
      await page.screenshot({ path: join(o.out, file) });
      const pos = posAt(trace, f.at);
      const caption = `[${f.reason}] ${recs.length ? captionOf(m, o.names) : "(nothing new in the trace)"}`;
      metas.push({
        index: metas.length, file, t_ms: f.at - t0, clock: dur(f.at - t0), at: new Date(f.at).toISOString(), game_time: f.gt ? WATCH_DAY(f.gt) : "",
        district: pos ? o.names(String(pos.district)) : "", place: pos?.place ? o.names(String(pos.place)) : null, tile: pos ? [Number(pos.x), Number(pos.y)] : null,
        follows: { k: f.reason, t_ms: f.at - t0, n: f.n, session: f.session }, caption, texts: f.texts ?? EMPTY, reconstructed: false,
        window: { w: f.w, h: f.h }, scroll: f.scroll, focus: f.focus, player_screen: null, divergences: [], pointer: f.pointer, picture: f.image ? "recorded" : "thinned", capture_ms: f.ms,
      });
    }
  } finally {
    await browser.close();
  }
  const bytes = readdirSync(film.dir, { recursive: true }).reduce((n, f) => { try { return n + readFileSync(join(film.dir, String(f))).length; } catch { return n; } }, 0);
  const minutes = Math.max(1 / 60, (film.frames[film.frames.length - 1].at - film.frames[0].at) / 60000);
  const fm = { version: 1, game_id: o.id, reconstructed: false, frames: metas, inputs: film.inputs.length, bytes, bytes_per_minute: Math.round(bytes / minutes), leak_findings: leak };
  writeFileSync(join(o.out, "frames.json"), JSON.stringify(fm, null, 1) + "\n");
  writeFileSync(join(o.out, "index.html"), filmstripHtml({ title: `Session ${o.id}`, subtitle: `recorded film: ${metas.length} frames, ${film.inputs.length} inputs, ${(bytes / 1e6).toFixed(1)} MB (${(fm.bytes_per_minute / 1e6).toFixed(2)} MB a minute)`, frames: metas }));
  io.out(`${metas.length} frames re-rendered, ${film.inputs.length} inputs, ${(bytes / 1e6).toFixed(1)} MB of film; filmstrip: ${join(resolve(o.out), "index.html")}`);
  if (leak.length) { io.err(`hidden-state findings in the film: ${leak.slice(0, 5).join(" | ")}`); return 6; }
  return 0;
}

/** bin/ur session GAME_ID --frame N: what was on the screen at frame N of the recorded film. */
export function frameCommand(o: { dataDir: string; id: string; n: number; names: (id: string) => string; io: Io }): number {
  const film = loadFilm(o.dataDir, o.id);
  const f = film.frames[o.n];
  if (!f) { o.io.err(`session: the film has ${film.frames.length} frames; no frame ${o.n}`); return 1; }
  const trace = readJsonl<TraceRec>(join(o.dataDir, "traces", `${o.id}.jsonl`)).sort((a, b) => a.at - b.at);
  const pos = posAt(trace, f.at);
  const t = f.texts ?? EMPTY;
  const out = o.io.out;
  out(`frame ${o.n} of ${film.frames.length} · ${new Date(f.at).toISOString()} · ${f.reason} · ${WATCH_DAY(f.gt)}`);
  out(`at ${pos ? `${o.names(String(pos.place ?? pos.district))} (${pos.x},${pos.y})` : "unknown"} · window ${f.w}×${f.h} · page scroll ${f.scroll.x},${f.scroll.y} · focus ${f.focus}${f.pointer ? ` · pointer ${f.pointer.x},${f.pointer.y}` : ""}`);
  if (t.strip) out(`strip: ${t.strip}`);
  out(`prompt: ${t.prompt ?? "—"}`);
  for (const p of t.panels) out(`panel ${p.id}: ${p.text}`);
  if (t.choices.length) out(`choices: ${t.choices.join(" | ")}`);
  for (const n of t.notices) out(`notice: ${n}`);
  for (const l of t.lessons) out(`lesson: ${l}`);
  for (const b of t.bubbles) out(`bubble: ${b}`);
  if (t.guide) out(`guide: ${t.guide}`);
  out(`picture: ${f.image ? join(film.dir, f.image) : "thinned"}`);
  return 0;
}
