// bin/ur playtest (docs/engine/README.md §2; docs/client/README.md §11, §12.1): play the real game
// in headless Chromium against its own server, as a player would — keyboard, pointer and the
// page's own controls — following JSON scripts from src/back-to-ur/web/playtests/. The page's
// read-only `window.__ur` hook tells the runner where the player stands, what the prompt offers,
// which panels are open and when the game is idle, and plans walks; it never acts. Each step is
// checked; a script stops at its first failed step. Writes PNGs, log.txt and report.json to --out.
// Exit 0 when every script passes, 8 when a step failed, 4 when Chromium is missing.

import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { DEFAULT_CONTENT_DIR } from "../content/loader.ts";
import { startServer } from "../server/app.ts";
import { startStaticServer } from "../server/static.ts";
import { auditText } from "../engine/leak.ts";
import { setup as engineSetup } from "../engine/index.ts";
import { buildWebIfStale, WEB_DIR } from "./build-web.ts";
import { flag, UsageError, type Args, type Io } from "./main.ts";
import { CHROMIUM_HINT } from "./screenshots.ts";
import { simulateCommand } from "./simulate.ts";

export const PLAYTEST_DIR = join(WEB_DIR, "playtests");

/** One step of a playtest script (§12.1). `do` names the step; the other fields are its arguments. */
export interface Step {
  do: string;
  note?: string;
  [k: string]: unknown;
}

export interface Script {
  name: string;
  description?: string;
  viewport?: [number, number];
  /** engine refusals (409 replies whose message matches) the script provokes on purpose and checks on screen */
  expect_refusals?: string[];
  /** the validation steps this script plays, as "client:N" or "world:N" (client.validation.md, world.validation.md) */
  covers?: string[];
  /** the whole script must take at most this long (client.validation.md step 17: under five minutes) */
  max_ms?: number;
  steps: Step[];
}

export interface StepResult { i: number; do: string; ok: boolean; detail: string; ms: number }
export interface ScriptResult { name: string; ok: boolean; steps: StepResult[]; console_errors: string[]; shots: string[]; game_id: string | null; error?: string;
  /** what each person spoken with by `speak_around` answered to "And you?" */
  answers?: { person: string; name: string; greeting: string; text: string }[];
  /** frame times measured by `expect` `frames_max_ms` */
  frames?: { mean_ms: number; p95_ms: number; max_ms: number; frames: number }[];
  /** client §11 `converse`: each conversation, the moments it took and what was said */
  conversed?: { person: string; moments: number; answers: string[] }[] }

export function loadScript(path: string): Script {
  const s = JSON.parse(readFileSync(path, "utf8")) as Script;
  if (typeof s.name !== "string" || !Array.isArray(s.steps)) throw new UsageError(`${path}: not a playtest script (needs name and steps)`);
  for (const [i, st] of s.steps.entries()) if (!STEP_KINDS.has(st.do)) throw new UsageError(`${path}: step ${i + 1}: unknown step "${st.do}"`);
  return s;
}

/** Steps that need the runner's own game server (`bin/ur serve`); refused under --static / --url. */
export const SERVER_STEPS = new Set(["game", "simulated", "server_stop", "server_start"]);

export const STEP_KINDS = new Set([
  "open", "new_game", "game", "simulated", "skip_opening", "walk_to", "follow_guide", "walk", "interact", "press", "click", "click_tile", "fill", "choose",
  "tab_to", "hold", "check", "wait_idle", "wait", "expect", "ack_lessons", "close_panels", "shot", "reload", "viewport", "note",
  "server_stop", "server_start", "speak_around", "advance", "film", "frame_times", "converse",
]);

/**
 * What is wrong with the answers people gave to "And you?" (client §5.4, everyone is someone):
 * an empty answer, an id in place of words, or the same words from two people.
 */
export function answerProblems(answers: readonly { person: string; text: string }[]): string[] {
  const out: string[] = [];
  const seen = new Map<string, string>();
  for (const a of answers) {
    const t = a.text.trim();
    if (!t || /^[^:]{1,60}: ""$/.test(t)) out.push(`${a.person}: no answer`);
    if (/\b(person|place|district|spot|hook|job|good|item)\.[a-z_]+/.test(t)) out.push(`${a.person}: an id in "${t}"`);
    const prev = seen.get(t);
    if (t && prev) out.push(`${a.person}: the same answer as ${prev} ("${t.slice(0, 60)}")`);
    if (t) seen.set(t, a.person);
  }
  return out;
}

/** A step may bound its own duration (`min_ms`, `max_ms`): a fixed scene hold, a handover time. */
export function durationProblem(st: Step, ms: number): string | null {
  const s = st as Record<string, unknown>;
  if (typeof s.min_ms === "number" && ms < s.min_ms) return `took ${ms} ms; expected at least ${s.min_ms}`;
  if (typeof s.max_ms === "number" && ms > s.max_ms) return `took ${ms} ms; expected at most ${s.max_ms}`;
  return null;
}

type Page = import("playwright").Page;
type Hook = { state(): Record<string, unknown>; view(): Record<string, unknown> | null; route(t: string, onto?: boolean): { x: number; y: number }[] | null; screenOf(x: number, y: number): { x: number; y: number } };

const state = (page: Page) => page.evaluate(() => (window as unknown as { __ur: Hook }).__ur.state()) as Promise<Record<string, any>>;
const view = (page: Page) => page.evaluate(() => (window as unknown as { __ur: Hook }).__ur.view()) as Promise<Record<string, any> | null>;

async function waitIdle(page: Page, timeout = 20_000) {
  await page.waitForFunction(() => {
    const u = (window as unknown as { __ur?: Hook }).__ur;
    if (!u) return false;
    const s = u.state();
    // idle, or waiting on the player: a modal panel holds the event queue until it is closed
    return s.title === true || (s.busy === false && (s.idle === true || (s.modal === true && s.moving === false)));
  }, undefined, { timeout, polling: 50 });
}

/** Read a dotted path ("player.place", "credit.0.tablet") from an object. */
export function pathGet(o: unknown, path: string): unknown {
  let cur: unknown = o;
  for (const k of path.split(".")) {
    if (cur === null || cur === undefined) return undefined;
    cur = Array.isArray(cur) && /^\d+$/.test(k) ? cur[Number(k)] : (cur as Record<string, unknown>)[k];
  }
  return cur;
}

const KEYS_FOR: Record<string, string[]> = {
  "1,0": ["ArrowRight"], "-1,0": ["ArrowLeft"], "0,1": ["ArrowDown"], "0,-1": ["ArrowUp"],
  "1,1": ["ArrowRight", "ArrowDown"], "1,-1": ["ArrowRight", "ArrowUp"], "-1,1": ["ArrowLeft", "ArrowDown"], "-1,-1": ["ArrowLeft", "ArrowUp"],
};

/**
 * One step: a tap of the arrow keys, its key-down and key-up dispatched together in the page so
 * that a loaded machine cannot stretch it into a held run (client §6: a tap takes one step), then
 * wait until the step is done. True when the player stands on `to`.
 */
async function stepKeys(page: Page, dx: number, dy: number, to: { x: number; y: number }): Promise<boolean> {
  const keys = KEYS_FOR[`${Math.sign(dx)},${Math.sign(dy)}`];
  if (!keys) return false;
  // a step is read only when no request is in flight
  await page.waitForFunction(() => (window as unknown as { __ur: Hook }).__ur.state().busy === false, undefined, { timeout: 20_000, polling: 16 }).catch(() => undefined);
  await page.evaluate((ks) => new Promise<void>((done) => {
    const at = document.activeElement ?? document.body;
    for (const k of ks) at.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
    for (const k of [...ks].reverse()) at.dispatchEvent(new KeyboardEvent("keyup", { key: k, bubbles: true, cancelable: true }));
    // two frames: the game reads the tap in the next one
    requestAnimationFrame(() => requestAnimationFrame(() => done()));
  }), keys);
  // the step done: no longer moving and no request (a step out through a door sends `leave`) in flight
  await page.waitForFunction(() => { const s = (window as unknown as { __ur: Hook }).__ur.state(); return s.moving === false && s.busy === false; }, undefined, { timeout: 10_000, polling: 16 }).catch(() => undefined);
  const s = await state(page);
  return s.x === to.x && s.y === to.y;
}

/** A control by its stable attribute (`id` → data-id, `act` → data-act), the topmost visible one (§11). */
async function byId(page: Page, s: Record<string, unknown>) {
  const sel = s.id !== undefined ? `[data-id="${String(s.id)}"]` : s.act !== undefined ? `[data-act="${String(s.act)}"]` : null;
  if (!sel) return null;
  const root = s.within ? page.locator(String(s.within)).last() : page;
  const l = root.locator(sel);
  for (let i = (await l.count()) - 1; i >= 0; i--) if (await l.nth(i).isVisible()) return l.nth(i);
  return null;
}
const what = (s: Record<string, unknown>) => (s.id !== undefined ? `[data-id=${s.id}]` : s.act !== undefined ? `[data-act=${s.act}]` : `"${s.text}"`);

/** A button, link or control by its visible text or accessible name, the topmost visible one. */
async function control(page: Page, text: string, within?: string) {
  const root = within ? page.locator(within).last() : page;
  const exact = new RegExp(`^\\s*${text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i");
  for (const role of ["button", "link", "radio", "tab", "checkbox", "option", "menuitem"] as const) {
    const l = root.getByRole(role, { name: exact });
    const n = await l.count();
    for (let i = n - 1; i >= 0; i--) if (await l.nth(i).isVisible()) return l.nth(i);
  }
  const loose = root.getByRole("button", { name: new RegExp(text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i") });
  for (let i = (await loose.count()) - 1; i >= 0; i--) if (await loose.nth(i).isVisible()) return loose.nth(i);
  const t = root.getByText(text, { exact: false });
  for (let i = (await t.count()) - 1; i >= 0; i--) if (await t.nth(i).isVisible()) return t.nth(i);
  return null;
}

export async function playtestCommand(args: Args, io: Io): Promise<number> {
  const outArg = flag(args, "out");
  if (!outArg) throw new UsageError("--out DIR is required");
  const out = resolve(outArg);
  const contentDir = flag(args, "content-dir") ?? DEFAULT_CONTENT_DIR;
  const dataDir = resolve(flag(args, "data-dir") ?? join(out, "data"));
  const port = Number(flag(args, "port") ?? "0");
  // --cpu-slowdown N: Chromium's CPU throttling, to play the scripts as on a loaded machine (#44)
  const slowdown = Number(flag(args, "cpu-slowdown") ?? "1");
  if (!(slowdown >= 1)) throw new UsageError("--cpu-slowdown takes a number of at least 1");
  // docs/static §4: play against a static build (served here) or a site already running
  const staticArg = flag(args, "static");
  const urlArg = flag(args, "url");
  if (staticArg && urlArg) throw new UsageError("give either --static or --url, not both");
  if (staticArg && !existsSync(join(resolve(staticArg), "index.html"))) throw new UsageError(`no static build at ${staticArg} (make one with bin/ur build-static --out ${staticArg})`);
  const noServer = !!(staticArg || urlArg);
  const names = args.positional;
  const all = readdirSync(PLAYTEST_DIR).filter((f) => f.endsWith(".json")).sort();
  // a name from the shipped playtests (with or without its number), or a path to a script file
  const files = names.length ? names.map((n) => {
    if (n.endsWith(".json") && existsSync(resolve(n))) return resolve(n);
    const f = all.find((x) => x === n || x === `${n}.json` || x.replace(/^\d+-/, "").replace(/\.json$/, "") === n);
    if (!f) throw new UsageError(`no playtest named ${n} in ${PLAYTEST_DIR} (have: ${all.map((x) => x.replace(/\.json$/, "")).join(", ")})`);
    return join(PLAYTEST_DIR, f);
  }) : all.map((f) => join(PLAYTEST_DIR, f));
  const scripts = files.map((f) => loadScript(f));

  let chromium: typeof import("playwright").chromium;
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    io.err(`playtest: Playwright is not installed. Run: npm install && ${CHROMIUM_HINT}`);
    return 4;
  }
  let browser: import("playwright").Browser;
  try {
    browser = await chromium.launch();
  } catch (e) {
    io.err(`playtest: Chromium for Playwright is missing. Run: ${CHROMIUM_HINT}`);
    io.err(String(e instanceof Error ? e.message.split("\n")[0] : e));
    return 4;
  }

  mkdirSync(out, { recursive: true });
  mkdirSync(dataDir, { recursive: true });
  const results: ScriptResult[] = [];
  const log: string[] = [];
  const say = (line: string) => { log.push(line); io.out(line); };
  const srvOpts = { host: "127.0.0.1", port, contentDir, dataDir, logToStderr: false } as Parameters<typeof startServer>[0];
  let srv: Awaited<ReturnType<typeof startServer>> | null = null;
  let staticSrv: Awaited<ReturnType<typeof startStaticServer>> | null = null;
  let base: string;
  if (staticArg) {
    staticSrv = await startStaticServer({ dir: resolve(staticArg), host: "127.0.0.1", port });
    base = staticSrv.url;
  } else if (urlArg) {
    base = urlArg.replace(/\/+$/, "");
  } else {
    await buildWebIfStale();
    srv = await startServer(srvOpts);
    base = srv.url.replace(/\/$/, "");
  }
  if (noServer) say(`no game server: playing ${staticArg ? `the static build ${resolve(staticArg)} at ${base}` : base}`);
  // server_stop / server_start replace the running server on the same port (client.validation.md step 34)
  const live = { srv, opts: { ...srvOpts, port: srv ? Number(new URL(srv.url).port) : port } };
  try {
    for (const sc of scripts) {
      const r: ScriptResult = { name: sc.name, ok: true, steps: [], console_errors: [], shots: [], game_id: null };
      results.push(r);
      // a fresh run of a script leaves only its own pictures: drop those of an earlier run
      for (const f of readdirSync(out)) if (f.startsWith(`${sc.name}--`) && f.endsWith(".png")) rmSync(join(out, f));
      say(`== ${sc.name}${sc.description ? `: ${sc.description}` : ""}`);
      const vp = sc.viewport ?? [1280, 800];
      const ctx = await browser.newContext({ viewport: { width: vp[0], height: vp[1] }, deviceScaleFactor: 1 });
      const page = await ctx.newPage();
      if (slowdown > 1) await (await ctx.newCDPSession(page)).send("Emulation.setCPUThrottlingRate", { rate: slowdown });
      page.on("console", (m) => { if (m.type() === "error") r.console_errors.push(m.text()); });
      page.on("pageerror", (e) => r.console_errors.push(String(e)));
      // a refused action is named with what was sent and the engine's words, not only "409"
      page.on("response", async (res) => {
        if (res.status() < 400) return;
        const req = res.request();
        r.console_errors.push(`${res.status()} ${req.method()} ${new URL(res.url()).pathname} ${req.postData() ?? ""} -> ${(await res.text().catch(() => "")).slice(0, 200)}`);
      });
      for (const [i, st] of sc.steps.entries()) {
        const t0 = Date.now();
        let detail = "";
        let ok = true;
        try {
          if (noServer && SERVER_STEPS.has(st.do)) throw new Error(`the step "${st.do}" needs bin/ur serve; it cannot run under --static or --url`);
          detail = await runStep(page, st, { base, srv: (live.srv ?? srv)!, live, out, sc, r, io, contentDir, dataDir });
          const slow = durationProblem(st, Date.now() - t0);
          if (slow) throw new Error(slow);
        } catch (e) {
          ok = false;
          // the first line, and what stood in the way of a click when Playwright says so
          const lines = e instanceof Error ? e.message.split("\n") : [String(e)];
          const blocker = lines.find((l) => /intercepts pointer events/.test(l));
          detail = `${lines[0]}${blocker ? ` (${blocker.trim().replace(/^-\s*/, "")})` : ""}`;
        }
        r.steps.push({ i: i + 1, do: st.do, ok, detail, ms: Date.now() - t0 });
        say(`${ok ? "  ok  " : "  FAIL"} ${String(i + 1).padStart(2)} ${st.do}${st.note ? ` (${st.note})` : ""}${detail ? `: ${detail}` : ""}`);
        if (!ok) {
          r.ok = false;
          const file = `${sc.name}--failed-step-${i + 1}.png`;
          await page.screenshot({ path: join(out, file) }).catch(() => undefined);
          r.shots.push(file);
          break;
        }
      }
      // a refusal the script provokes on purpose (and checks on screen) is not an error; the
      // browser's bare "Failed to load resource" line for it goes with it
      const allowed = (sc.expect_refusals ?? []).map((x) => new RegExp(x, "i"));
      if (allowed.length && r.console_errors.some((e) => e.startsWith("409 ") && allowed.some((a) => a.test(e)))) {
        r.console_errors = r.console_errors.filter((e) => !(e.startsWith("409 ") && allowed.some((a) => a.test(e))) && !/status of 409/.test(e));
      }
      // a script that stops the server expects the browser's own connection errors while it is down
      if (sc.steps.some((x) => x.do === "server_stop")) r.console_errors = r.console_errors.filter((e) => !/ERR_CONNECTION_REFUSED|ERR_EMPTY_RESPONSE|ERR_CONNECTION_RESET|Failed to fetch/i.test(e));
      if (r.console_errors.length) {
        r.ok = false;
        say(`  FAIL console errors: ${r.console_errors.slice(0, 3).join(" | ")}`);
      }
      const total = r.steps.reduce((a, x) => a + x.ms, 0);
      if (sc.max_ms !== undefined && total > sc.max_ms) {
        r.ok = false;
        say(`  FAIL the script took ${Math.round(total / 1000)} s; it must take at most ${Math.round(sc.max_ms / 1000)} s`);
      }
      say(`${r.ok ? "PASS" : "FAIL"} ${sc.name} (${Math.round(total / 1000)} s)`);
      // the page's session trace goes to the server before the page is closed (engine §21.5)
      await page.evaluate(() => (window as unknown as { __ur?: { flushTrace?: () => void } }).__ur?.flushTrace?.()).catch(() => undefined);
      await page.waitForTimeout(300).catch(() => undefined);
      await ctx.close();
      // a script that stopped the server and failed before restarting it leaves the next one a server
      if (!live.srv && !noServer) live.srv = await startServer(live.opts);
    }
  } finally {
    await browser.close();
    await live.srv?.close();
    await staticSrv?.close();
  }

  // engine §21.5: the session traces the page posted carry no hidden state
  const traceDir = join(dataDir, "traces");
  const traceFindings: string[] = [];
  let traceRecords = 0;
  if (existsSync(traceDir)) {
    for (const f of readdirSync(traceDir).filter((x) => x.endsWith(".jsonl"))) {
      for (const line of readFileSync(join(traceDir, f), "utf8").split("\n").filter(Boolean)) {
        traceRecords++;
        for (const p of auditText(line)) traceFindings.push(`${f}: ${p}`);
      }
    }
  }
  // engine §21.7: the films too (each frame's lines and each overlay stored)
  const filmDir = join(dataDir, "film");
  let filmFiles = 0;
  if (existsSync(filmDir)) {
    const { gunzipSync } = await import("node:zlib");
    for (const g of readdirSync(filmDir)) {
      const log = join(filmDir, g, "film.jsonl");
      if (existsSync(log)) for (const line of readFileSync(log, "utf8").split("\n").filter(Boolean)) { filmFiles++; for (const p of auditText(line)) traceFindings.push(`film ${g}: ${p}`); }
      for (const sess of readdirSync(join(filmDir, g)).filter((x) => !x.endsWith(".jsonl"))) {
        for (const f of readdirSync(join(filmDir, g, sess)).filter((x) => x.endsWith(".html.gz"))) {
          filmFiles++;
          for (const p of auditText(gunzipSync(readFileSync(join(filmDir, g, sess, f))).toString("utf8"))) traceFindings.push(`film ${g}/${sess}/${f}: ${p}`);
        }
      }
    }
  }
  if (noServer) say("session traces: none (no game server)");
  else say(`session traces: ${traceRecords} records, films: ${filmFiles} lines and overlays, ${traceFindings.length} hidden-state findings`);
  if (traceFindings.length) {
    say(`  FAIL trace: ${traceFindings.slice(0, 3).join(" | ")}`);
    results.push({ name: "session-traces", ok: false, steps: [], console_errors: traceFindings.slice(0, 20), shots: [], game_id: null });
  }
  const failed = results.filter((x) => !x.ok);
  writeFileSync(join(out, "report.json"), JSON.stringify({ version: 1, ok: failed.length === 0, scripts: results, trace_records: traceRecords }, null, 2) + "\n");
  writeFileSync(join(out, "log.txt"), log.join("\n") + "\n");
  io.out(`${results.length - failed.length} of ${results.length} playtests passed; log: ${join(out, "log.txt")}; report: ${join(out, "report.json")}`);
  if (!noServer) io.out(`play these games: bin/ur serve --data-dir ${dataDir}`);
  if (failed.length) {
    io.err(`playtest: ${failed.length} failed: ${failed.map((f) => f.name).join(", ")}`);
    return 8;
  }
  return 0;
}

interface Env {
  base: string;
  srv: Awaited<ReturnType<typeof startServer>>;
  live: { srv: Awaited<ReturnType<typeof startServer>> | null; opts: Parameters<typeof startServer>[0] };
  out: string;
  sc: Script;
  r: ScriptResult;
  io: Io;
  contentDir: string;
  dataDir: string;
}

async function openGame(page: Page, env: Env, id: string) {
  env.r.game_id = id;
  await page.goto(`${env.base}/#g=${id}`);
  // the hash change reloads the page (§10); wait until it is this game that is open
  await page.waitForFunction((gid) => { const st = (window as unknown as { __ur?: Hook }).__ur?.state(); return !!st?.district && st.game_id === gid; }, id, { timeout: 20_000 });
  await waitIdle(page);
}

async function runStep(page: Page, st: Step, env: Env): Promise<string> {
  const s = st as Record<string, any>;
  switch (st.do) {
    case "open":
      await page.goto(`${env.base}/${s.game ? `#g=${s.game === "$game" ? env.r.game_id : s.game}` : ""}`);
      await page.waitForFunction(() => !!(window as unknown as { __ur?: Hook }).__ur, undefined, { timeout: 20_000 });
      return "";
    case "new_game": {
      // through the title screen: New game (it asks no name, client §7 shot 1)
      const ng = await control(page, "New game");
      if (!ng) throw new Error("no New game button on the title screen");
      await ng.click();
      await page.waitForFunction(() => { const u = (window as unknown as { __ur?: Hook }).__ur; return !!u && !!u.state().game_id && u.state().title === false; }, undefined, { timeout: 20_000 });
      const stt = await state(page);
      env.r.game_id = String(stt.game_id);
      return `game ${stt.game_id} as ${(await view(page))?.player?.name}`;
    }
    case "game": {
      // a scripted start (engine §2.1 setup), as the screenshot manifest makes one
      const created = (await (await fetch(`${env.base}/api/games`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ seed: s.seed ?? 11 }) })).json()) as { game_id: string };
      if (s.setup) {
        const g = env.srv.store.get(created.game_id);
        env.srv.store.save({ ...g, setup: s.setup, state: engineSetup.apply(env.srv.store.idx, g.state, s.setup) });
      }
      for (const a of (s.actions ?? []) as { type: string; params?: unknown }[]) {
        const res = await fetch(`${env.base}/api/games/${created.game_id}/actions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: a.type, params: a.params ?? {} }) });
        if (!res.ok) throw new Error(`scripted action ${a.type} rejected: ${res.status} ${await res.text()}`);
      }
      await openGame(page, env, created.game_id);
      return `game ${created.game_id}`;
    }
    case "simulated": {
      // a whole game played by the bot (`bin/ur simulate --save-to`), then opened in the browser
      const lines: string[] = [];
      const code = await simulateCommand({ positional: [], flags: { seed: String(s.seed ?? 3), "save-to": env.dataDir, "content-dir": env.contentDir } }, { out: (l: string) => lines.push(l), err: (l: string) => lines.push(l), env: env.io.env });
      const saved = lines.join("\n").match(/saved (\S+)/);
      if (!saved) throw new Error(`simulate printed no saved game (exit ${code})`);
      await openGame(page, env, saved[1]);
      return `simulated seed ${s.seed ?? 3} -> ${saved[1]}`;
    }
    case "skip_opening": {
      for (let i = 0; i < 40; i++) {
        const stt = await state(page);
        if (!stt.opening && stt.idle) break;
        if (stt.opening) await page.keyboard.press("Space");
        await page.waitForTimeout(150);
      }
      await waitIdle(page);
      return "";
    }
    case "walk_to": {
      // walk with the arrow keys along a planned route until the target is in reach
      // `name`: the target whose own words (its prompt, as the player reads it) match, in this district
      let target = String(s.target);
      if (s.name !== undefined) {
        const re = new RegExp(String(s.name), "i");
        const t = ((await state(page)).targets as { target: string; label: string }[]).find((x) => re.test(x.label));
        if (!t) throw new Error(`nothing here reads /${s.name}/ (${((await state(page)).targets as { label: string }[]).map((x) => x.label).join("; ")})`);
        target = t.target;
      }
      // walking out through a door leaves the place (§6) and stands the player in the street: plan again from there
      let route: { x: number; y: number }[] | null = null;
      for (let leg = 0; leg < 3; leg++) {
      const insideBefore = (await state(page)).inside;
      route = await page.evaluate(([t, o]) => (window as unknown as { __ur: Hook }).__ur.route(t as string, o as boolean), [target, !!s.onto] as const);
      if (!route) throw new Error(`no way to walk to ${target} from here (targets: ${((await state(page)).targets as { target: string }[]).map((x) => x.target).join(", ")})`);
      // a diagonal step is walked as its two orthogonal steps (A* takes one only when both are free):
      // two keys never go down in the same instant, so a held diagonal would start sideways
      let replan = false;
      const steps: { x: number; y: number }[] = [route[0]];
      for (let k = 1; k < route.length; k++) {
        const a = route[k - 1], b = route[k];
        if (a.x !== b.x && a.y !== b.y) steps.push({ x: b.x, y: a.y });
        steps.push(b);
      }
      for (let k = 1; k < steps.length; k++) {
        const a = steps[k - 1], b = steps[k];
        if (!(await stepKeys(page, b.x - a.x, b.y - a.y, b))) {
          const at = await state(page);
          if (at.inside !== insideBefore) { replan = true; break; }
          // a held key read late on a loaded machine can carry the player past the tile: plan again from where he stands
          if ((at.x !== a.x || at.y !== a.y) && leg < 2) { replan = true; break; }
          throw new Error(`blocked stepping from ${a.x},${a.y} to ${b.x},${b.y} (player at ${at.x},${at.y}; route ${route.map((p) => `${p.x},${p.y}`).join(" ")})`);
        }
      }
      if (!replan) break;
      }
      if (!route) throw new Error(`no way to walk to ${target}`);
      // bring the target into the prompt (Tab cycles targets in reach, §6)
      for (let k = 0; k < 24; k++) {
        const stt = await state(page);
        if (k > ((stt.in_reach as string[] | undefined)?.length ?? 6)) break;
        if (stt.prompt && (stt.prompt.target === target || stt.prompt.key === target)) return `${route.length - 1} steps; prompt "${stt.prompt.label}"`;
        await page.keyboard.press("Tab");
        await page.waitForTimeout(60);
      }
      const stt = await state(page);
      const focus = await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a ? `${a.tagName.toLowerCase()}${a.id ? `#${a.id}` : ""}${a.className ? `.${String(a.className).split(" ").join(".")}` : ""}` : "none"; });
      throw new Error(`reached ${stt.x},${stt.y} but the prompt is ${stt.prompt ? `"${stt.prompt.label}"` : "empty"}, not ${target} (in reach: ${(stt.in_reach as string[] | undefined)?.join(", ") ?? "?"}; focus ${focus})`);
    }
    case "follow_guide": {
      // a player who follows the guide label alone (client §5.3, §11): click the label, which walks
      // him there (to the exit on the road when it is elsewhere), until a click made while its
      // target was on screen has been walked and answered. `title` (a pattern): the errand it leads to.
      const want = s.title !== undefined ? new RegExp(String(s.title), "i") : null;
      const path: string[] = [];
      for (let k = 0; k < Number(s.clicks ?? 12); k++) {
        await waitIdle(page, 60_000);
        const g = await page.evaluate(() => {
          const el = document.querySelector<HTMLElement>('[data-id="guide"]');
          if (!el || el.hidden) return null;
          const r = el.getBoundingClientRect();
          const x = r.left + r.width / 2, y = r.top + r.height / 2;
          // cards over the label are dismissed, as a player would (the next card moves up into the place of one)
          let covered = false;
          for (let n = 0; n < 8; n++) {
            const top = document.elementFromPoint(x, y);
            if (!top || el.contains(top)) { covered = false; break; }
            const card = top.closest(".notice")?.querySelector<HTMLButtonElement>('button[aria-label="Dismiss"]');
            covered = true;
            if (!card) break;
            card.click();
          }
          return { title: el.dataset.title ?? "", on: el.dataset.onscreen === "yes", text: el.textContent ?? "", x, y, covered };
        });
        if (!g) {
          if (k > 0) return `followed: ${path.join(" | ")}; the guide is gone`;
          throw new Error("no guide label on the screen");
        }
        if (want && !want.test(g.title)) throw new Error(`the guide reads "${g.text}", not /${s.title}/`);
        if (g.covered) throw new Error(`the guide "${g.text}" is covered by something that is not a card`);
        if (!path.length || path[path.length - 1] !== g.text) path.push(g.text);
        await page.waitForTimeout(60);
        const placeNow = async () => ((await view(page))?.player?.place ?? null) as string | null;
        const doorCards = () => page.evaluate(() => document.querySelectorAll('[data-id="door-card"]').length);
        const before = await state(page);
        const placeBefore = await placeNow();
        const doorsBefore = await doorCards();
        await page.mouse.click(g.x, g.y);
        await page.waitForTimeout(150);
        await waitIdle(page, 60_000);
        const after = await state(page);
        // the target answered: a place entered, a panel or a dialogue opened (not merely a district crossed)
        const placeAfter = await placeNow();
        const panels = after.panels as string[];
        // a shut door answered with its notice (who keeps it, when it opens, where the master is)
        if ((await doorCards()) > doorsBefore) return `followed: ${path.join(" | ")}; the door answered`;
        if (after.district === before.district && (panels.length > 0 || (placeAfter !== placeBefore && placeAfter !== null))) {
          // walked into the place where the person it leads to is: the label still shows him, so on
          const still = await page.evaluate(() => { const el = document.querySelector<HTMLElement>('[data-id="guide"]'); return el && !el.hidden ? el.dataset.title ?? "" : null; });
          if (!panels.includes("dialogue") && still === g.title) {
            for (let n = 0; n < 4 && ((await state(page)).panels as string[]).length; n++) { await page.keyboard.press("Escape"); await page.waitForTimeout(120); }
            continue;
          }
          return `followed: ${path.join(" | ")}`;
        }
        if (g.on) throw new Error(`clicked the guide "${g.text}" on screen and nothing answered (at ${after.x},${after.y})`);
        if (`${after.district}:${after.x},${after.y}` === `${before.district}:${before.x},${before.y}`) throw new Error(`clicked the guide "${g.text}" and he did not move (at ${after.x},${after.y})`);
      }
      throw new Error(`followed the guide ${s.clicks ?? 12} clicks and did not reach it: ${path.join(" | ")}`);
    }
    case "walk": {
      // hold a direction for n steps, or until blocked (collision check: expect_blocked)
      const [dx, dy] = (s.dir as [number, number]);
      const n = Number(s.steps ?? 1);
      let moved = 0;
      for (let k = 0; k < n; k++) {
        const at = await state(page);
        const ok = await stepKeys(page, dx, dy, { x: at.x + dx, y: at.y + dy });
        if (!ok) break;
        moved++;
      }
      if (s.expect_blocked && moved >= n) throw new Error(`walked ${moved} steps; expected to be stopped by a wall`);
      if (!s.expect_blocked && moved < n) throw new Error(`walked ${moved} of ${n} steps`);
      const at = await state(page);
      return `moved ${moved}; at ${at.x},${at.y}`;
    }
    case "interact": {
      const before = await state(page);
      await page.keyboard.press("e");
      await page.waitForTimeout(100);
      await waitIdle(page);
      return before.prompt ? `"${before.prompt.label}"` : "no prompt";
    }
    case "check": {
      // tick the first `count` checkboxes in a group (witnesses, tablets in evidence)
      const boxes = page.locator(`${String(s.within ?? ".panel")} input[type=checkbox]`);
      const n = Math.min(Number(s.count ?? 1), await boxes.count());
      if (n < Number(s.count ?? 1)) throw new Error(`only ${n} checkboxes in ${s.within ?? ".panel"}`);
      for (let k = 0; k < n; k++) await boxes.nth(k).check();
      return `${n} ticked`;
    }
    case "hold":
      // hold a key down for a while (walking out through a door, a long press)
      await page.keyboard.down(String(s.key));
      await page.waitForTimeout(Number(s.ms ?? 250));
      await page.keyboard.up(String(s.key));
      await waitIdle(page);
      return "";
    case "press":
      await page.keyboard.press(String(s.key));
      await page.waitForTimeout(80);
      await waitIdle(page);
      return "";
    case "click": {
      // a control may appear only after a scene's hold: look again for a few seconds
      const find = () => (s.id !== undefined || s.act !== undefined ? byId(page, s) : control(page, String(s.text), s.within as string | undefined));
      let c = await find();
      // the talk's choices show on its last page (§5.4): read on with E, as a player would
      for (let k = 0; !c && typeof s.id === "string" && s.id.startsWith("talk-") && k < 6; k++) {
        const more = await page.evaluate(() => (document.querySelector('.panel[data-panel="dialogue"] .more')?.textContent ?? "").trim());
        if (!more) break;
        await page.keyboard.press("e");
        await page.waitForTimeout(80);
        c = await find();
      }
      // a talk topic folded into More… (client §5.4: at most nine choices) is found there, as a player would
      if (!c && typeof s.id === "string" && s.id.startsWith("talk-") && await page.locator('[data-id="talk-more"]').count()) {
        await page.locator('[data-id="talk-more"]').first().click();
        await page.waitForTimeout(100);
        c = await find();
      }
      for (let k = 0; !c && k < Number(s.timeout ?? 6000) / 250; k++) { await page.waitForTimeout(250); c = await find(); }
      if (!c) throw new Error(`no visible control ${what(s)}${s.within ? ` in ${s.within}` : ""}`);
      if (await c.isDisabled().catch(() => false)) throw new Error(`${what(s)} is disabled${(await c.getAttribute("title")) ? `: ${await c.getAttribute("title")}` : ""}`);
      // `until`: press again (up to `times`) until that text is on the page, as a reader pages through
      if (s.until !== undefined) {
        const want = new RegExp(String(s.until), "i");
        for (let k = 0; k < Number(s.times ?? 20); k++) {
          if (want.test(await page.evaluate(() => document.body.innerText))) return `reached /${s.until}/ after ${k} presses`;
          const cc = await find();
          if (!cc) break;
          await cc.click();
          await page.waitForTimeout(150);
          await waitIdle(page);
        }
        if (!want.test(await page.evaluate(() => document.body.innerText))) throw new Error(`pressed "${s.text}" but /${s.until}/ never appeared`);
        return `reached /${s.until}/`;
      }
      await c.click();
      for (let k = 0; k < Number(s.times ?? 1) - 1; k++) { await page.waitForTimeout(120); await c.click(); }
      await page.waitForTimeout(100);
      await waitIdle(page);
      return "";
    }
    case "click_tile": {
      // a tile by its coordinates, or the tile a target (a person, a place's door) stands on
      let tx = Number(s.x), ty = Number(s.y);
      if (s.street_near !== undefined) {
        // a street tile: the last tile of the walk to that target (beside its door), not the door itself
        const route = await page.evaluate((t) => (window as unknown as { __ur: Hook }).__ur.route(t, false), String(s.street_near));
        if (!route?.length) throw new Error(`no way to ${s.street_near}`);
        ({ x: tx, y: ty } = route[route.length - 1]);
      } else if (s.target !== undefined) {
        const t = ((await state(page)).targets as { target: string; key: string; tiles: { x: number; y: number }[] }[]).find((x) => x.target === s.target || x.key === s.target);
        if (!t?.tiles.length) throw new Error(`no target ${s.target} on this map`);
        ({ x: tx, y: ty } = t.tiles[0]);
      }
      const p = await page.evaluate(([x, y]) => (window as unknown as { __ur: Hook }).__ur.screenOf(x, y), [tx, ty]);
      await page.mouse.click(p.x, p.y);
      await page.waitForTimeout(150);
      await waitIdle(page);
      return "";
    }
    case "fill": {
      const l = page.getByLabel(String(s.label)).last();
      await l.fill(String(s.value));
      return "";
    }
    case "choose": {
      const l = page.getByLabel(String(s.label)).last();
      await l.selectOption({ label: String(s.option) }).catch(async () => l.selectOption(String(s.option)));
      return "";
    }
    case "tab_to": {
      // keyboard only: Tab until the focused control is named `text`, then (optionally) Enter
      const want = new RegExp(String(s.text), "i");
      for (let k = 0; k < Number(s.max ?? 40); k++) {
        await page.keyboard.press("Tab");
        // the focused control's own name: never the page itself
        const name = await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a && a !== document.body ? (a.getAttribute("aria-label") || a.innerText || a.textContent || "").trim() : ""; });
        if (want.test(name)) {
          if (s.enter !== false) { await page.keyboard.press("Enter"); await page.waitForTimeout(100); await waitIdle(page); }
          return `focused "${name}" after ${k + 1} Tab`;
        }
      }
      throw new Error(`Tab never reached a control named /${s.text}/`);
    }
    case "wait_idle":
      await waitIdle(page);
      return "";
    case "wait":
      await page.waitForTimeout(Number(s.ms ?? 500));
      return "";
    case "expect":
      // "$game": the game this script started or opened (as `open` takes it)
      if (s.equals === "$game") st = { ...st, equals: env.r.game_id } as Step;
      if (st !== s) return runStep(page, st, env);
      if (s.frames_max_ms !== undefined) { env.r.frames ??= []; s.__r = env.r; }
      if (s.talk_moments_max !== undefined) {
        // client §5.0 rule 6: the script's conversations together take at most this many moments
        const total = (env.r.conversed ?? []).reduce((a, c) => a + c.moments, 0);
        if (total > Number(s.talk_moments_max)) throw new Error(`the ${env.r.conversed?.length ?? 0} conversations took ${total} moments; at most ${s.talk_moments_max}`);
        const rest = { ...s };
        delete rest.talk_moments_max;
        const more = Object.keys(rest).filter((k) => k !== "do").length ? await expectStep(page, rest) : "";
        return `${env.r.conversed?.length ?? 0} conversations in ${total} moments${more ? `; ${more}` : ""}`;
      }
      return expectStep(page, s);
    case "ack_lessons": {
      // client §7: lessons are spoken and acknowledged by the client as they are shown; this waits
      // until none is pending (with `until`: until the line that matches is shown, and it stays)
      const until = s.until !== undefined ? new RegExp(String(s.until), "i") : null;
      if (until) {
        await page.waitForFunction((src) => [...document.querySelectorAll("#overlay .bubble, .transcript .line")].some((x) => new RegExp(src, "i").test(x.textContent ?? "")), until.source, { timeout: 8000, polling: 100 })
          .catch(async () => { throw new Error(`no lesson /${s.until}/ (lines: ${((await state(page)).bubbles as string[]).join(" | ") || "none"})`); });
        return `/${s.until}/ shown`;
      }
      await page.waitForFunction(() => { const v = (window as unknown as { __ur: Hook }).__ur.view() as { lessons_pending?: unknown[] } | null; return !v?.lessons_pending?.length; }, undefined, { timeout: 8000, polling: 100 })
        .catch(() => { throw new Error("lessons still pending after 8 s"); });
      await waitIdle(page);
      const shown = Number((await state(page)).lessons_shown ?? 0);
      if (s.min && shown < Number(s.min)) throw new Error(`${shown} lessons spoken; expected at least ${s.min}`);
      return `${shown} spoken so far, none pending`;
    }
    case "close_panels": {
      for (let k = 0; k < 8; k++) {
        const stt = await state(page);
        if (!(stt.panels as string[]).length) return "";
        await page.keyboard.press("Escape");
        await page.waitForTimeout(120);
      }
      const stt = await state(page);
      if ((stt.panels as string[]).length) throw new Error(`panels still open: ${(stt.panels as string[]).join(", ")}`);
      return "";
    }
    case "speak_around": {
      // speak with every person in reach of a short walk (client §2.8: everyone can be spoken to):
      // walk up, press E, ask "And you?", read the answer, leave; never the same person twice in a
      // script; fail on an empty answer, an id or the same words from two people
      const radius = Number(s.radius ?? 5), max = Number(s.max ?? 12);
      env.r.answers ??= [];
      const spoken = new Set(env.r.answers.map((a) => a.person));
      let n = 0;
      const gone: string[] = [];
      for (; n < max; n++) {
        const stt = await state(page);
        const near = (stt.targets as { kind: string; target: string; tiles: { x: number; y: number }[] }[])
          .filter((t) => t.kind === "person" && !spoken.has(t.target) && t.tiles.length)
          .map((t) => ({ t, d: Math.max(Math.abs(t.tiles[0].x - stt.x), Math.abs(t.tiles[0].y - stt.y)) }))
          .filter((x) => x.d <= radius)
          .sort((a, b) => a.d - b.d || (a.t.target < b.t.target ? -1 : 1));
        if (!near.length) break;
        const id = near[0].t.target;
        spoken.add(id);
        try { await runStep(page, { do: "walk_to", target: id } as Step, env); } catch { n--; continue; }
        await page.keyboard.press("e");
        await page.waitForFunction(() => ((window as unknown as { __ur: Hook }).__ur.state().panels as string[]).includes("dialogue"), undefined, { timeout: 6000 });
        await waitIdle(page);
        const speech = () => lastSaid(page);
        const greeting = await speech();
        if (await page.locator('[data-id="talk-leave"]').count() && !(await page.locator('[data-id="talk-more"], [data-id="talk-self"]').count())) {
          // gone before he could be spoken with (the watch changed on the way): not counted
          gone.push(id);
          await runStep(page, { do: "close_panels" } as Step, env);
          n--;
          continue;
        }
        if (!(await page.locator('[data-id="talk-self"]').count())) {
          // the list folds into More… when it is long (§5.4)
          await page.locator('[data-id="talk-more"]').click();
        }
        await page.locator('[data-id="talk-self"]').first().click();
        await page.waitForTimeout(150);
        await waitIdle(page);
        const text = await speech();
        const name = await page.evaluate(() => (document.querySelector('.panel[data-panel="dialogue"] .nameplate .name')?.textContent ?? "").trim());
        env.r.answers.push({ person: id, name, greeting, text });
        await runStep(page, { do: "close_panels" } as Step, env);
        await runStep(page, { do: "ack_lessons" } as Step, env).catch(() => "");
      }
      const problems = answerProblems(env.r.answers);
      if (problems.length) throw new Error(problems.slice(0, 4).join("; "));
      if (s.min !== undefined && n < Number(s.min)) throw new Error(`spoke with only ${n} people; expected at least ${s.min}`);
      return `spoke with ${n}${gone.length ? ` (${gone.length} gone before reached)` : ""}: ${env.r.answers.slice(-n).map((a) => `${a.name}: "${a.text.slice(0, 40)}"`).join("; ")}`;
    }
    case "converse": {
      // client §5.0 rule 2, §11: walk up to a person (named, or the nearest), E, then each of `asks` —
      // "self" (And you?) or a number (that "Ask about…" topic by position) — failing when the
      // conversation closes, reopens or moves the player, or when an answer is empty, a stub or
      // carries an evidence word; records the moments the talk took
      const stt0 = await state(page);
      let id = s.target as string | undefined;
      if (!id) {
        const near = (stt0.targets as { kind: string; target: string; tiles: { x: number; y: number }[] }[])
          .filter((t) => t.kind === "person" && t.tiles.length && !(env.r.conversed ?? []).some((c) => c.person === t.target))
          .map((t) => ({ t, d: Math.max(Math.abs(t.tiles[0].x - stt0.x), Math.abs(t.tiles[0].y - stt0.y)) }))
          .sort((a, b) => a.d - b.d || (a.t.target < b.t.target ? -1 : 1));
        if (!near.length) throw new Error("nobody here to talk with");
        id = near[0].t.target;
      }
      await runStep(page, { do: "walk_to", target: id } as Step, env);
      const v0 = await view(page);
      const t0 = (v0?.time ? watchIndex(v0.time.watch) * 6 + (6 - v0.time.moments_left) + v0.time.date_day * 100 : 0);
      const before = (await state(page)) as { x: number; y: number; calm: Record<string, number> };
      await page.keyboard.press("e");
      await page.waitForFunction(() => ((window as unknown as { __ur: Hook }).__ur.state().panels as string[]).includes("dialogue"), undefined, { timeout: 6000 });
      await waitIdle(page);
      const answers: string[] = [await lastSaid(page)];
      const bad = (a: string) => !a ? "an empty answer" : /Listen, then|Ask a scribe|I only know what everybody knows/i.test(a) ? `a stub: ${a}` : /\b(attested|inferred|invented|Source:)\b/i.test(a) ? `an evidence word: ${a}` : null;
      for (const ask of (s.asks as (string | number)[] | undefined) ?? ["self", 0, 1]) {
        if (ask === "self") {
          if (!(await page.locator('[data-id="talk-self"]').count())) await page.locator('[data-id="talk-more"]').first().click();
          await page.locator('[data-id="talk-self"]').first().click();
        } else {
          await page.locator('[data-id="talk-ask_about"]').first().click();
          await page.waitForTimeout(80);
          const items = page.locator('.panel[data-panel="dialogue"] .choices [data-id^="about-"]');
          if ((await items.count()) <= Number(ask)) { await page.locator('[data-id="talk-back"]').first().click(); continue; }
          await items.nth(Number(ask)).click();
        }
        await page.waitForTimeout(120);
        await waitIdle(page);
        const open = ((await state(page)).panels as string[]).includes("dialogue");
        if (!open) throw new Error(`the conversation with ${id} closed after ${ask}`);
        const a = await lastSaid(page);
        const why = bad(a);
        if (why) throw new Error(`${id} ${ask}: ${why}`);
        answers.push(a);
      }
      const after = (await state(page)) as { x: number; y: number; calm: Record<string, number> };
      if (after.x !== before.x || after.y !== before.y) throw new Error(`the player moved from ${before.x},${before.y} to ${after.x},${after.y} in the conversation`);
      if (after.calm.reopens > before.calm.reopens) throw new Error("the conversation closed and reopened");
      // go on your way
      await page.locator('[data-id="talk-leave"]').first().click();
      await page.waitForTimeout(100);
      await waitIdle(page);
      const v1 = await view(page);
      const t1 = (v1?.time ? watchIndex(v1.time.watch) * 6 + (6 - v1.time.moments_left) + v1.time.date_day * 100 : 0);
      (env.r.conversed ??= []).push({ person: id, moments: t1 - t0, answers });
      return `${id}: ${answers.length} lines in ${t1 - t0} moments — "${answers[answers.length - 1].slice(0, 60)}"`;
    }
    case "advance": {
      // the player lives through `days` days off-screen as he would on screen, sent to the game's API
      // as his own actions: he waits for the watch `at` (dawn), then each day does the script's `day` actions (by
      // default: buy two loaves and two bowls of beer where he stands, eat and drink, wait four
      // watches, eat and drink, sleep); then the page is opened again
      const id = env.r.game_id;
      if (!id) throw new Error("advance: no game open");
      const api = `${env.base}/api/games/${id}`;
      const send = async (type: string, params: Record<string, unknown>) => (await fetch(`${api}/actions`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type, params }) })).ok;
      const watchNow = async () => { const r = (await (await fetch(api)).json()) as { view?: { time: { watch: string } }; time?: { watch: string } }; return (r.view ?? r).time!.watch; };
      const buy = (good: string) => ["buy", { good, qty: 2, haggle: 0, weights: "theirs" }];
      const day = (s.day as [string, Record<string, unknown>][] | undefined) ?? [
        buy("item.bread"), buy("item.beer_bowl"), ["eat", { good: "item.bread", lots: 1 }], ["drink", { source: "item.beer_bowl" }],
        ["wait", { watches: 4 }], ["eat", { good: "item.bread", lots: 1 }], ["drink", { source: "item.beer_bowl" }], ["sleep", {}],
      ] as [string, Record<string, unknown>][];
      for (let k = 0; k < 6 && (await watchNow()) !== String(s.at ?? "dawn"); k++) {
        if (s.at === undefined || s.at === "dawn") { if (!(await send("sleep", {}))) await send("wait", { watches: 1 }); }
        else await send("wait", { watches: 1 });
      }
      let refused = 0;
      for (let d = 0; d < Number(s.days ?? 1); d++) for (const [t, p] of day) if (!(await send(t, p))) refused++;
      // the same game's hash does not navigate: load the page again, as a returning player does
      await page.reload();
      await page.waitForFunction((gid) => { const st = (window as unknown as { __ur?: Hook }).__ur?.state(); return !!st?.district && st.game_id === gid; }, id, { timeout: 20_000 });
      await waitIdle(page);
      const v = await view(page);
      if (s.max_refused !== undefined && refused > Number(s.max_refused)) throw new Error(`${refused} of the day's actions were refused on the way`);
      return `${s.days} days on: day ${v?.time?.date_day} of month ${v?.time?.month}, year ${v?.time?.year} (${refused} actions refused on the way)`;
    }
    case "shot": {
      const file = `${env.sc.name}--${s.name}.png`;
      await page.waitForTimeout(250);
      await page.screenshot({ path: join(env.out, file) });
      env.r.shots.push(file);
      return file;
    }
    case "reload":
      await page.reload();
      await page.waitForFunction(() => !!(window as unknown as { __ur?: Hook }).__ur?.state().district, undefined, { timeout: 20_000 });
      await waitIdle(page);
      return "";
    case "viewport":
      await page.setViewportSize({ width: Number(s.width), height: Number(s.height) });
      await page.waitForTimeout(300);
      return `${s.width}x${s.height}`;
    case "frame_times": {
      // engine §21.7: what filming costs the page — frame intervals while walking back and forth
      // with the film on and with it paused, and the film's bytes per minute meanwhile
      const ms = Number(s.ms ?? 5_000);
      let lastFt: number[] = [];
      const walk = async (on: boolean) => {
        await page.evaluate((p) => (window as unknown as { __urFilm?: { pause(on: boolean): void } }).__urFilm?.pause(p), !on);
        const before = (await page.evaluate(() => (window as unknown as { __urFilm?: { stats(): { bytes: number } } }).__urFilm?.stats().bytes ?? 0)) as number;
        // a string, so the bundler adds no helpers to it
        await page.evaluate("window.__ft = []; window.__ftOn = true; (function () { var last = performance.now(); function f(t) { window.__ft.push(t - last); last = t; if (window.__ftOn) requestAnimationFrame(f); } requestAnimationFrame(f); })();");
        const end = Date.now() + ms;
        let dir = 0;
        const keys = (s.keys as string[] | undefined) ?? ["ArrowRight", "ArrowLeft"];
        while (Date.now() < end) { const k = keys[dir++ % keys.length]; await page.keyboard.down(k); await page.waitForTimeout(1800); await page.keyboard.up(k); }
        const ft = (await page.evaluate("window.__ftOn = false; window.__ft.slice(1)")) as number[];
        lastFt = ft;
        const after = (await page.evaluate(() => (window as unknown as { __urFilm?: { stats(): { bytes: number } } }).__urFilm?.stats().bytes ?? 0)) as number;
        const sorted = [...ft].sort((a, b) => a - b);
        const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
        return { n: ft.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: sorted[sorted.length - 1] ?? 0, over33: ft.filter((x) => x > 33.4).length, mb_min: ((after - before) / 1e6) * (60_000 / ms) };
      };
      // alternating short rounds, so whatever else the machine does falls on both alike
      const rounds = Number(s.rounds ?? 4);
      const ons: Awaited<ReturnType<typeof walk>>[] = [];
      const all: { off: number[]; on: number[] } = { off: [], on: [] };
      for (let i = 0; i < rounds; i++) { await walk(false); all.off.push(...lastFt); ons.push(await walk(true)); all.on.push(...lastFt); }
      const sum = (ft: number[], mb: number) => { const so = [...ft].sort((a, b) => a - b); const q = (p: number) => so[Math.min(so.length - 1, Math.floor(p * so.length))] ?? 0; return { n: ft.length, p50: q(0.5), p95: q(0.95), p99: q(0.99), max: so[so.length - 1] ?? 0, over33: ft.filter((x) => x > 33.4).length, mb_min: mb }; };
      const off = sum(all.off, 0);
      const on = sum(all.on, ons.reduce((a, r) => a + r.mb_min, 0) / ons.length);
      const f = (r: typeof on) => `p50 ${r.p50.toFixed(1)} p95 ${r.p95.toFixed(1)} p99 ${r.p99.toFixed(1)} max ${r.max.toFixed(1)} ms, ${r.over33} of ${r.n} frames over 33 ms`;
      const stats = await page.evaluate(() => (window as unknown as { __urFilm?: { stats(): Record<string, number> } }).__urFilm?.stats());
      if (s.max_p95_ms !== undefined && on.p95 > Number(s.max_p95_ms)) throw new Error(`filming: frame p95 ${on.p95.toFixed(1)} ms over ${s.max_p95_ms} (off: ${f(off)})`);
      return `film off: ${f(off)} | film on: ${f(on)}, ${on.mb_min.toFixed(2)} MB a minute walking; capture mean ${Number(stats?.mean_ms).toFixed(1)} ms max ${Number(stats?.max_ms).toFixed(1)} ms, ${stats?.dropped} dropped`;
    }
    case "film": {
      // engine §21.7: the session film this script recorded has a frame for each class asked, every
      // frame re-renders to PNG (bin/ur session --film) and nothing hidden is in it
      await page.evaluate(() => (window as unknown as { __urFilm?: { flush(): void } }).__urFilm?.flush());
      const stats = await page.evaluate(() => (window as unknown as { __urFilm?: { stats(): Record<string, number> } }).__urFilm?.stats() ?? null);
      if (!stats) throw new Error("the page is not filming (is the server's film off?)");
      await page.waitForTimeout(1500);
      const id = String(env.r.game_id);
      const { loadFilm, filmCommand } = await import("./film.ts");
      const fl = loadFilm(env.dataDir, id);
      const reasons = new Set(fl.frames.flatMap((f) => [f.reason, ...((f.reasons as string[] | undefined) ?? [])]));
      const missing = ((s.classes ?? []) as string[]).filter((c) => !c.split("|").some((x) => reasons.has(x)));
      if (missing.length) throw new Error(`no film frame for ${missing.join(", ")} (have ${[...reasons].join(", ")}; film ${JSON.stringify(stats)})`);
      if (fl.frames.length < Number(s.min_frames ?? 1)) throw new Error(`${fl.frames.length} frames; expected at least ${s.min_frames}`);
      const inputs = new Set(fl.inputs.map((i) => i.k));
      for (const k of (s.inputs ?? []) as string[]) if (!inputs.has(k)) throw new Error(`no ${k} input in the film (have ${[...inputs].join(", ")})`);
      const lines: string[] = [];
      const outDir = join(env.out, `${env.sc.name}--film`);
      const code = await filmCommand({ dataDir: env.dataDir, id, out: outDir, names: (x) => x, io: { out: (l) => lines.push(l), err: (l) => lines.push(l), env: env.io.env } });
      if (code !== 0) throw new Error(`the film does not re-render cleanly (exit ${code}): ${lines.join(" | ")}`);
      const pngs = readdirSync(outDir).filter((f) => f.endsWith(".png")).length;
      if (pngs !== fl.frames.length) throw new Error(`${pngs} PNGs for ${fl.frames.length} frames`);
      return `${fl.frames.length} frames (${[...reasons].join(", ")}), ${fl.inputs.length} inputs, re-rendered to ${outDir}; capture ${Number(stats.mean_ms).toFixed(1)} ms mean, ${Number(stats.max_ms).toFixed(1)} ms max, ${stats.dropped} dropped`;
    }
    case "note":
      return String(s.text ?? "");
    case "server_stop":
      // the server goes away while the page stays open (client §10 "Server unreachable")
      await env.live.srv?.close();
      env.live.srv = null;
      return "server stopped";
    case "server_start":
      if (!env.live.srv) env.live.srv = await startServer(env.live.opts);
      return `server listening at ${env.live.srv.url}`;
  }
  throw new Error(`unknown step ${st.do}`);
}

/** The share of pixels that differ between two PNGs (run in the page, as a string: see screenshots.ts). */
const DIFF_PROBE = `(async (x, y) => {
  const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
  const [a, b] = await Promise.all([load(x), load(y)]);
  const px = (img) => { const c = document.createElement("canvas"); c.width = img.width; c.height = img.height; const g = c.getContext("2d"); g.drawImage(img, 0, 0); return g.getImageData(0, 0, img.width, img.height).data; };
  const da = px(a), db = px(b);
  let n = 0;
  for (let i = 0; i < da.length; i += 4) if (da[i] !== db[i] || da[i + 1] !== db[i + 1] || da[i + 2] !== db[i + 2]) n++;
  return n / (da.length / 4);
})`;

// in the page, as a string (no bundler helpers): "" when the element is wholly in view, else why not
const IN_VIEW = `(function (q) {
  var e = document.querySelector(q);
  if (!e || !e.getClientRects().length) return "not on the page";
  var r = e.getBoundingClientRect();
  function inside(b) { return r.top >= b.top - 1 && r.bottom <= b.bottom + 1 && r.left >= b.left - 1 && r.right <= b.right + 1; }
  if (!inside({ top: 0, left: 0, bottom: innerHeight, right: innerWidth })) return "outside the window (" + Math.round(r.top) + "-" + Math.round(r.bottom) + " of " + innerHeight + ")";
  for (var a = e.parentElement; a; a = a.parentElement) {
    if (/(auto|scroll|hidden)/.test(getComputedStyle(a).overflowY) && !inside(a.getBoundingClientRect())) return "cut off by " + (a.className || a.tagName);
  }
  return "";
})`;

const WATCH_ORDER = ["dawn", "morning", "midday", "afternoon", "evening", "night"];
const watchIndex = (w: string) => Math.max(0, WATCH_ORDER.indexOf(w));

/** The newest line the person said in the conversation's transcript (client §5.4). */
async function lastSaid(page: Page): Promise<string> {
  return page.evaluate(() => {
    const ls = [...document.querySelectorAll('.panel[data-panel="dialogue"] .transcript .line.them, .panel[data-panel="dialogue"] .transcript .line.note')];
    return (ls[ls.length - 1]?.textContent ?? "").trim();
  });
}

async function expectStep(page: Page, s: Record<string, any>): Promise<string> {
  const timeout = Number(s.timeout ?? 4000);
  const got: string[] = [];
  if (s.text !== undefined) {
    const re = new RegExp(String(s.text), "i");
    try {
      await page.waitForFunction((src) => new RegExp(src, "i").test(document.body.innerText), re.source, { timeout, polling: 100 });
    } catch { throw new Error(`no text /${s.text}/ on the page`); }
    got.push(`text /${s.text}/`);
  }
  if (s.el !== undefined) {
    // an element by selector, visible; with `el_text`, its text must match (stable ids, §11)
    const sel = String(s.el), want = s.el_text !== undefined ? String(s.el_text) : null;
    try {
      await page.waitForFunction(([q, w]) => [...document.querySelectorAll<HTMLElement>(q)].some((e) => e.getClientRects().length > 0 && (!w || new RegExp(w, "i").test(e.innerText ?? e.textContent ?? ""))), [sel, want] as const, { timeout, polling: 100 });
    } catch { throw new Error(`no visible ${sel}${want ? ` with text /${want}/` : ""} (found: ${await page.evaluate((q) => [...document.querySelectorAll<HTMLElement>(q)].map((e) => (e.innerText ?? e.textContent ?? "").slice(0, 80)).join(" | ") || "none", sel)})`); }
    got.push(`${sel}${want ? ` /${want}/` : ""}`);
  }
  if (s.no_el !== undefined) {
    const n = await page.evaluate((q) => [...document.querySelectorAll<HTMLElement>(q)].filter((e) => e.offsetParent !== null).length, String(s.no_el));
    if (n) throw new Error(`${n} visible ${s.no_el}`);
    got.push(`no ${s.no_el}`);
  }
  if (s.in_view !== undefined) {
    // an element wholly inside the window and every scrolled box that holds it (#57: a choice reachable, not cut off)
    const bad = await page.evaluate(`(${IN_VIEW})(${JSON.stringify(String(s.in_view))})`) as string;
    if (bad) throw new Error(`${s.in_view} is not in view: ${bad}`);
    got.push(`${s.in_view} in view`);
  }
  if (s.lesson !== undefined) {
    // a lesson by its content id, in a bubble on screen
    try {
      await page.waitForFunction((id) => !!document.querySelector(`#overlay .bubble[data-lesson="${id}"]`), String(s.lesson), { timeout, polling: 100 });
    } catch { throw new Error(`no lesson ${s.lesson} on screen (bubbles: ${((await state(page)).bubbles as string[]).join(" | ") || "none"})`); }
    got.push(`lesson ${s.lesson}`);
  }
  if (s.no_text !== undefined) {
    const txt = await page.evaluate(() => document.body.innerText);
    if (new RegExp(String(s.no_text), "i").test(txt)) throw new Error(`unexpected text /${s.no_text}/ on the page`);
    got.push(`no text /${s.no_text}/`);
  }
  if (s.prompt !== undefined) {
    const stt = await state(page);
    const label = stt.prompt?.label ?? "";
    if (!new RegExp(String(s.prompt), "i").test(label)) throw new Error(`prompt is "${label}", not /${s.prompt}/`);
    got.push(`prompt "${label}"`);
  }
  if (s.panel !== undefined) {
    try {
      await page.waitForFunction((p) => ((window as unknown as { __ur: Hook }).__ur.state().panels as string[]).includes(p), String(s.panel), { timeout, polling: 100 });
    } catch { throw new Error(`panel ${s.panel} is not open (open: ${((await state(page)).panels as string[]).join(", ") || "none"})`); }
    got.push(`panel ${s.panel}`);
  }
  if (s.no_panel !== undefined) {
    const panels = (await state(page)).panels as string[];
    if (s.no_panel === true ? panels.length : panels.includes(String(s.no_panel))) throw new Error(`panels open: ${panels.join(", ")}`);
    got.push("no panel");
  }
  if (s.view !== undefined) {
    const deadline = Date.now() + timeout;
    let v: unknown;
    for (;;) {
      v = pathGet(await view(page), String(s.view));
      const ok = "equals" in s ? JSON.stringify(v) === JSON.stringify(s.equals)
        : "matches" in s ? new RegExp(String(s.matches), "i").test(JSON.stringify(v))
        : "min" in s ? Number(Array.isArray(v) ? v.length : v) >= Number(s.min)
        : "max" in s ? Number(Array.isArray(v) ? v.length : v) <= Number(s.max)
        : "differs" in s ? JSON.stringify(v) !== JSON.stringify(s.differs)
        : v !== undefined && v !== null;
      if (ok) break;
      if (Date.now() > deadline) throw new Error(`view ${s.view} is ${JSON.stringify(v)?.slice(0, 200)}`);
      await page.waitForTimeout(100);
    }
    got.push(`view ${s.view} = ${JSON.stringify(v)?.slice(0, 80)}`);
  }
  if (s.calm !== undefined) {
    // client §5.0, §11: the calm counters of the hook, each at most its number
    const c = (await state(page)).calm as Record<string, number> | undefined;
    if (!c) throw new Error("the hook has no calm counters");
    const over = Object.entries(s.calm as Record<string, number>).filter(([k, n]) => (c[k] ?? 0) > n).map(([k, n]) => `${k} ${c[k]} > ${n}`);
    if (over.length) throw new Error(`calm: ${over.join(", ")}`);
    got.push(`calm ${Object.entries(c).map(([k, n]) => `${k} ${n}`).join(", ")}`);
  }
  if (s.all_in_view !== undefined) {
    // client §5.0 rule 3 "the view fits": every element matching is wholly inside the window
    const out = await page.evaluate((sel) => {
      const els = [...document.querySelectorAll<HTMLElement>(sel)];
      const bad = els.filter((e) => { const r = e.getBoundingClientRect(); return r.top < 0 || r.left < 0 || r.bottom > window.innerHeight + 0.5 || r.right > window.innerWidth + 0.5; });
      return { n: els.length, bad: bad.map((e) => (e.textContent ?? "").trim().slice(0, 30)) };
    }, String(s.all_in_view));
    if (!out.n) throw new Error(`nothing matches ${s.all_in_view}`);
    if (out.bad.length) throw new Error(`${out.bad.length} of ${out.n} outside the window: ${out.bad.join(" | ")}`);
    got.push(`all ${out.n} of ${s.all_in_view} in view`);
  }
  if (s.in_reach_only !== undefined) {
    // every prompt that can be lit here is this one target's (client §5.3: before the toll is paid)
    const stt = await state(page);
    const other = (stt.in_reach as string[]).filter((k) => k !== String(s.in_reach_only));
    if (other.length) throw new Error(`also lit: ${other.join(", ")}`);
    got.push(`only ${s.in_reach_only} lit`);
  }
  if (s.frames_max_ms !== undefined) {
    // the canvas's own draw time (client §10 frame budget), over the last frames drawn
    await page.waitForTimeout(Number(s.over_ms ?? 2500));
    const f = (await state(page)).frames as { frames: number; mean_ms: number; p95_ms: number; max_ms: number } | null;
    if (!f || !f.frames) throw new Error("no frames measured");
    (s.__r as ScriptResult | undefined)?.frames?.push(f);
    if (f.mean_ms > Number(s.frames_max_ms)) throw new Error(`frames take ${f.mean_ms} ms on average (p95 ${f.p95_ms} ms); the budget is ${s.frames_max_ms} ms`);
    got.push(`frames: mean ${f.mean_ms} ms, p95 ${f.p95_ms} ms, max ${f.max_ms} ms over ${f.frames}`);
  }
  if (s.bubble !== undefined) {
    const re = new RegExp(String(s.bubble), "i");
    try {
      await page.waitForFunction((src) => [...document.querySelectorAll("#overlay .bubble")].some((b) => new RegExp(src, "i").test(b.textContent ?? "")), re.source, { timeout, polling: 100 });
    } catch { throw new Error(`no speech bubble /${s.bubble}/ (bubbles: ${((await state(page)).bubbles as string[]).join(" | ") || "none"})`); }
    got.push(`bubble /${s.bubble}/`);
  }
  if (s.aria !== undefined) {
    // an accessible control or region by role and name, as a screen reader finds it (client §10)
    const [role, name] = String(s.aria).split(":");
    const l = page.getByRole(role as Parameters<Page["getByRole"]>[0], name ? { name: new RegExp(name, "i") } : undefined);
    const n = await l.count();
    let visible = 0;
    for (let i = 0; i < n; i++) if ((await l.nth(i).isVisible()) || s.hidden_ok) visible++;
    if (visible < Number(s.count ?? 1)) throw new Error(`${visible} ${role}${name ? ` named /${name}/` : ""} in the accessibility tree; expected at least ${s.count ?? 1}`);
    got.push(`${visible} ${role}${name ? ` /${name}/` : ""}`);
  }
  if (s.state !== undefined) {
    // polled until the timeout, like a view expectation
    const deadline = Date.now() + timeout;
    let v: unknown;
    for (;;) {
      v = pathGet(await state(page), String(s.state));
      const ok = "equals" in s ? JSON.stringify(v) === JSON.stringify(s.equals) : "matches" in s ? new RegExp(String(s.matches), "i").test(JSON.stringify(v))
        : "min" in s ? Number(v) >= Number(s.min) : v !== undefined && v !== null;
      if (ok) break;
      if (Date.now() > deadline) throw new Error(`state ${s.state} is ${JSON.stringify(v)?.slice(0, 200)}`);
      await page.waitForTimeout(100);
    }
    got.push(`state ${s.state} = ${JSON.stringify(v)?.slice(0, 60)}`);
  }
  if (s.still !== undefined || s.moving !== undefined) {
    // two pictures of the scene some time apart: identical when nothing moves (reduced motion), different when it does
    // the share of pixels that changed; people may still change place in reduced motion (§2.10), so
    // `still` allows `tolerance` (a fraction, default 0) and `moving` needs more than it
    const gap = Number(s.still ?? s.moving);
    const tol = Number(s.tolerance ?? 0);
    const a = await page.locator("canvas").first().screenshot();
    await page.waitForTimeout(gap);
    const b = await page.locator("canvas").first().screenshot();
    const frac = a.equals(b) ? 0 : ((await page.evaluate(`${DIFF_PROBE}(${JSON.stringify(`data:image/png;base64,${a.toString("base64")}`)}, ${JSON.stringify(`data:image/png;base64,${b.toString("base64")}`)})`)) as number);
    const pct = `${(frac * 100).toFixed(2)} % of the scene changed over ${gap} ms`;
    if (s.still !== undefined && frac > tol) throw new Error(`${pct}; expected at most ${(tol * 100).toFixed(2)} %`);
    if (s.moving !== undefined && frac <= tol) throw new Error(`${pct}; expected more than ${(tol * 100).toFixed(2)} %`);
    got.push(pct);
  }
  if (s.no_overflow) {
    const bad = await page.evaluate(() => {
      const d = document.scrollingElement || document.documentElement;
      return d.scrollWidth > window.innerWidth + 1 ? `horizontal scroll ${d.scrollWidth} > ${window.innerWidth}` : "";
    });
    if (bad) throw new Error(bad);
    got.push("no horizontal scroll");
  }
  if (s.focus !== undefined) {
    const name = await page.evaluate(() => { const a = document.activeElement as HTMLElement | null; return a ? (a.getAttribute("aria-label") || a.textContent || a.tagName).trim() : ""; });
    if (!new RegExp(String(s.focus), "i").test(name)) throw new Error(`focus is on "${name}", not /${s.focus}/`);
    got.push(`focus "${name}"`);
  }
  return got.join("; ");
}

export const playtestNames = () => readdirSync(PLAYTEST_DIR).filter((f) => f.endsWith(".json")).map((f) => basename(f, ".json"));
