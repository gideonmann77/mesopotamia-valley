// Boot (§10, §11): fetch content once, route by hash (`#g={id}` resumes a game, `&shot={name}`
// is shot mode, nothing is the title), build the frame, panels and the city, and run the loop.
// Continue on the title opens the last game id from localStorage.

import { Api, ApiError, type GameEvent } from "./api.ts";
import { Game } from "./game.ts";
import { Loop } from "./loop.ts";
import { PanelHost } from "./panels/host.ts";
import { installChrome } from "./panels/chrome.ts";
import { tradePanel } from "./panels/trade.ts";
import { tabletPanel } from "./panels/tablet.ts";
import { ledgerPanel } from "./panels/ledger.ts";
import { creditPanel } from "./panels/credit.ts";
import { storagePanel } from "./panels/storage.ts";
import { commissionsPanel } from "./panels/commissions.ts";
import { peoplePanel, personPanel } from "./panels/people.ts";
import { mapPanel } from "./panels/map.ts";
import { codexPanel } from "./panels/codex.ts";
import { courtPanel } from "./panels/court.ts";
import { combatPanel } from "./panels/combat.ts";
import { ritePanel } from "./panels/rite.ts";
import { endingPanel } from "./panels/ending.ts";
import { onHereTalk, placePanel } from "./panels/place.ts";
import { logPanel } from "./ui/log.ts";
import { carryPanel } from "./panels/carry.ts";
import { certificatePanel, forgeryPanel, givePanel } from "./panels/forms.ts";
import { loadAllFonts, openShot, SHOT_T } from "./shots.ts";
import { parseCast, renderCast } from "./cast.ts";
import { installHook } from "./testhook.ts";
import { resumePanel } from "./resume.ts";
import { Store } from "./store.ts";
import { dialoguePanel } from "./ui/dialogue.ts";
import { Frame, iconSvg } from "./ui/frame.ts";
import { h } from "./ui/focus.ts";
import { controlsPanel, learnedPanel, nearbyPanel, pausePanel, type PauseParams, type RecordSetting } from "./ui/lists.ts";
import { TitleScreen } from "./ui/title.ts";
import { clickLabel, installTracer, keyFunction, tracer } from "./trace.ts";
import { startFilm } from "./film.ts"; // film hook (engine §21.7)
import { installOriginals } from "./ui/artifact.ts"; // the originals (client §5.14)

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const LAST_GAME = "ur.lastGame";

function lsGet(k: string) { try { return localStorage.getItem(k); } catch { return null; } }
function lsSet(k: string, v: string) { try { localStorage.setItem(k, v); } catch { /* unavailable */ } }

function parseHash(): { g: string | null; shot: string | null } {
  const q = new URLSearchParams(location.hash.replace(/^#/, ""));
  return { g: q.get("g"), shot: q.get("shot") };
}

async function boot() {
  installChrome();
  const api = new Api();
  const store = new Store();
  installOriginals(store);
  const route = parseHash();
  const shot = route.shot;
  if (shot !== null) {
    document.body.dataset.shot = shot;
    store.ui.shot = shot;
  }

  // settings: reduced motion (system or Settings) and text size
  const sysReduced = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
  const setReduced = (v: boolean) => {
    if (store.ui.reducedMotion !== v) tracer.rec("settings", { reduced: v, text_size: store.ui.textSize });
    store.setUi({ reducedMotion: v });
    document.body.toggleAttribute("data-reduced-motion", v);
    lsSet("ur.reducedMotion", v ? "1" : "0");
  };
  const setTextSize = (v: 100 | 125 | 150) => {
    if (store.ui.textSize !== v) tracer.rec("settings", { reduced: store.ui.reducedMotion, text_size: v });
    store.setUi({ textSize: v });
    if (v === 100) document.documentElement.removeAttribute("data-text-size");
    else document.documentElement.dataset.textSize = String(v);
    lsSet("ur.textSize", String(v));
  };
  // §5.0 rule 4: Show the record (marks only, with sources, hidden), remembered per browser
  const setRecord = (v: RecordSetting) => {
    document.body.dataset.record = v;
    lsSet("ur.showRecord", v);
  };
  const savedRecord = lsGet("ur.showRecord");
  setRecord(shot === null && (savedRecord === "sources" || savedRecord === "hidden") ? savedRecord : "marks");
  const savedReduced = lsGet("ur.reducedMotion");
  setReduced(shot === null && (savedReduced === "1" || (savedReduced === null && sysReduced)));
  setTextSize(shot !== null ? 100 : ((Number(lsGet("ur.textSize")) || 100) as 100 | 125 | 150));

  // connection banner (§10): retry with backoff 1, 2, 4, 8 s while unreachable
  const banner = $("banner");
  let retryTimer = 0;
  api.onOnline = (online) => {
    store.setUi({ online });
    banner.hidden = online;
    if (!online) {
      const retry = () => {
        api.health().then(() => { banner.hidden = true; void game.reload().then(() => host.update()).catch(() => undefined); }).catch(() => (retryTimer = window.setTimeout(retry, api.nextRetryMs())));
      };
      clearTimeout(retryTimer);
      retryTimer = window.setTimeout(retry, api.nextRetryMs());
    }
  };

  const fontsReady = (document as Document & { fonts?: FontFaceSet }).fonts?.ready ?? Promise.resolve();
  let content;
  try {
    content = await api.content();
    store.setContent(content);
  } catch (e) {
    $("title").hidden = false;
    $("title").replaceChildren(h("div", { class: "title-card" }, h("h1", { text: "Mesopotamia Valley" }), h("p", { class: "sub", text: e instanceof ApiError ? `The scribe cannot reach the city (${e.message}).` : "The scribe cannot reach the city." })));
    document.body.dataset.shotReady = "1";
    return;
  }

  // the cast sheet (§11): a dev page of every figure side by side, by district or a chosen few
  const cast = parseCast(location.hash, shot);
  if (cast) {
    const root = h("main", { id: "cast" });
    document.body.replaceChildren(root);
    document.body.classList.add("cast-page");
    renderCast(root, content, cast);
    window.addEventListener("hashchange", () => location.reload());
    await fontsReady;
    if (shot !== null) await loadAllFonts();
    document.body.dataset.shotReady = "1";
    return;
  }

  // the session trace (§11, engine §21.5): on unless the server says it is off; never in shot mode
  let traceOn = false;
  if (shot === null) {
    try { traceOn = (await api.health()).trace !== false; } catch { traceOn = false; }
  }
  let beacon = false;
  installTracer({
    post: (b) => { if (store.gameId) api.trace(store.gameId, b, beacon); },
    gameTime: () => {
      const t = store.view?.time;
      return t ? { day: ((t.year - 10) * 12 + (t.month - 1) - 7) * 4 + (t.day - 1), watch: t.watch } : null;
    },
  });
  if (traceOn) {
    const panelKeys: Record<string, string> = { "?": "controls", n: "nearby", i: "carry", l: "ledger", j: "commissions", m: "map", c: "codex", p: "people", h: "log" };
    window.addEventListener("keydown", (e) => {
      tracer.activity();
      const fn = keyFunction(e.key, panelKeys);
      if (fn && !(fn === "walk" && e.repeat)) tracer.rec("key", { fn });
    }, true);
    document.addEventListener("click", (e) => {
      tracer.activity();
      const el = (e.target as HTMLElement | null)?.closest?.("[data-id], [data-act], button, a, summary") as HTMLElement | null;
      if (!el) return;
      const own = el.matches(".choice") ? el.querySelector(".num + span")?.textContent ?? "" : el.textContent ?? "";
      const label = clickLabel({ own, aria: el.getAttribute("aria-label") }); // film hook: icon-only buttons by their accessible name
      tracer.rec("click", { id: el.dataset.id ?? null, act: el.dataset.act ?? null, label });
    }, true);
    document.addEventListener("pointerdown", () => tracer.activity(), true);
    document.addEventListener("change", (e) => {
      const el = e.target as HTMLInputElement | HTMLTextAreaElement | null;
      if (el && (el instanceof HTMLTextAreaElement || (el instanceof HTMLInputElement && ["text", "search", ""].includes(el.type)))) tracer.input(el.name || el.id || el.getAttribute("aria-label") || "field", el.value);
    }, true);
    window.addEventListener("error", (e) => tracer.rec("error", { message: String(e.message ?? e).slice(0, 300) }));
    window.addEventListener("unhandledrejection", (e) => tracer.rec("error", { message: String((e.reason as Error)?.message ?? e.reason).slice(0, 300) }));
    let resizeT = 0;
    window.addEventListener("resize", () => { clearTimeout(resizeT); resizeT = window.setTimeout(() => tracer.rec("resize", { w: window.innerWidth, h: window.innerHeight }), 500); });
    window.addEventListener("pagehide", () => { beacon = true; tracer.flush(); beacon = false; });
  }

  // panels
  const send = (a: Parameters<Api["act"]>[1]) => api.act(store.gameId!, { ...a, expect_seq: store.seq }).then((r) => {
    const prev = store.view;
    store.setView(r.game_id, r.seq, r.view);
    game.applyView(prev, r.view);
    host.update();
    if (r.events?.length) void game.presentEvents(r.events);
    return r;
  });
  const host = new PanelHost($("panels"), $("dimmer"), store, send);
  for (const p of [logPanel, dialoguePanel, learnedPanel, nearbyPanel, controlsPanel, pausePanel, tradePanel, tabletPanel, ledgerPanel, creditPanel, storagePanel, commissionsPanel, mapPanel, codexPanel, courtPanel, combatPanel, ritePanel, endingPanel, placePanel, carryPanel, givePanel, certificatePanel, forgeryPanel, personPanel, peoplePanel]) host.register(p as never);

  const corner = $("corner"), bottombar = $("bottombar");
  const glowBtns: HTMLElement[] = [];
  const glow = (on: boolean) => glowBtns.forEach((b) => b.toggleAttribute("data-glow", on));

  const game = new Game(store, api, host, {
    canvas: $("city") as HTMLCanvasElement,
    overlay: $("overlay"),
    interactBtn: $("interact-btn") as HTMLButtonElement,
    notices: $("notices"),
    live: $("live"),
    blackout: $("blackout"),
    vignette: $("vignette"),
    glow,
  });
  void startFilm({ canvas: $("city") as HTMLCanvasElement, gameId: () => store.gameId, moving: () => !!game.testState().moving, shot: shot !== null }); // film hook (engine §21.7)

  const pauseParams = (): PauseParams => ({
    wait: (n) => void game.send({ type: "wait", params: { watches: n } }),
    saveAndQuit: () => { location.hash = ""; location.reload(); },
    settings: { reduced: () => store.ui.reducedMotion, setReduced, textSize: () => store.ui.textSize, setTextSize, record: () => (document.body.dataset.record ?? "marks") as RecordSetting, setRecord },
    canWait: (store.view?.actions_available ?? []).includes("wait"),
  });
  const openPanel = (id: string) => {
    if (id === "nearby") return host.open("nearby", { items: () => [...game.nearbyItems(), { label: "Look around here", run: () => host.open("place", undefined) }] });
    if (id === "pause") return host.open("pause", pauseParams());
    if (id === "log") { host.open("log", { book: game.log }); frame.markLog(); return; }
    if (id === "learned" || id === "codex") glow(false);
    host.open(id, undefined);
  };

  // §5.0 rule 3, §5.2: the five corner buttons (desktop) and the bottom bar (narrow); the log and the menu are in the strip
  const buttons: [string, "ledger" | "commissions" | "map" | "codex" | "menu" | "people" | "pack", string, string][] = [
    ["carry", "pack", "Pack", "I"], ["ledger", "ledger", "Tablets & debts", "L"], ["commissions", "commissions", "Tasks", "J"], ["people", "people", "People", "P"], ["map", "map", "Map", "M"],
    ["codex", "codex", "Codex", "C"],
  ];
  for (const [id, icon, label, key] of buttons) {
    for (const bar of [corner, bottombar]) {
      // a visible label and key hint on both bars; the accessible name says both (§5.2)
      const b = h("button", { type: "button", "aria-label": `${label} (key ${key})`, title: `${label} (${key})`, "data-id": `open-${id}` });
      b.innerHTML = iconSvg(icon);
      b.append(h("span", { class: "btn-label", text: label }));
      if (bar === corner) b.append(h("kbd", { class: "key-hint", "aria-hidden": "true", text: key }));
      b.onclick = () => openPanel(id);
      if (id === "codex") glowBtns.push(b);
      bar.append(b);
    }
  }

  // §5.2: a click on the food (drink) mark eats (drinks) what is carried, else the here view says where
  const onNeed = (need: string) => {
    const v = store.view;
    if (!v) return;
    if (need === "clothing") return host.open("carry", { need });
    const verbs = (v.here as { verbs?: { verb: string; label: string; ok: boolean; action: { type: string; params: Record<string, unknown> } }[] }).verbs ?? [];
    const want = need === "food" ? verbs.find((x) => x.verb === "eat" && x.ok) : need === "drink" ? verbs.find((x) => x.verb === "drink" && x.ok && /carry/.test(x.label)) : undefined;
    if (want) return void game.send(want.action as never);
    host.open("place", undefined);
  };
  const frame = new Frame($("strip"), store, {
    onNeed: (n) => onNeed(n),
    openLog: () => openPanel("log"),
    openMenu: () => openPanel("pause"),
    openPack: () => openPanel("carry"),
    today: () => game.today,
    showToday: () => game.showToday(),
    unseen: () => game.log.unseen,
  });
  game.log.on(() => frame.markLog());
  onHereTalk((person, first) => void game.openDialogue(person, "neutral", undefined, first as never));
  store.on("view", () => {
    if (!store.view) return;
    frame.render(store.view);
    // §5.7 an open errand that concerns the tablets marks Tablets & debts (engine §16 `concerns`)
    const marked = store.view.jobs.some((j) => j.concerns === "tablets" && !j.status.startsWith("closed"));
    for (const b of document.querySelectorAll<HTMLElement>("[data-id=open-ledger]")) b.dataset.marked = marked ? "yes" : "no";
  });

  const loop = new Loop({
    update: (dt) => game.update(dt),
    draw: (t, q) => game.draw(t, shot !== null ? 0 : q),
  });

  const resize = () => {
    const dpr = shot !== null ? 1 : Math.min(window.devicePixelRatio || 1, loop.governor.level >= 6 ? 1 : 3);
    game.renderer.resize(window.innerWidth, window.innerHeight, dpr);
    game.rebuildCaches();
    loop.invalidate();
  };
  window.addEventListener("resize", resize);
  // §5.0 rule 2: a view opening lets go of the walking keys
  host.onChange = () => { loop.slow = host.modal; if (host.any) game.releaseKeys(); };

  // keyboard routing: top panel first, then the game's shortcuts, then walking
  window.addEventListener("keydown", (e) => {
    if (title.visible) return;
    if (game.inOpening) { game.skipOpening(); e.preventDefault(); return; }
    if (host.key(e)) return;
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement) return;
    // §6: Enter or Space on a focused button presses that button (e.g. "Look at it" in the talk), never the world's E
    if ((e.key === "Enter" || e.key === " ") && e.target instanceof HTMLElement && e.target.closest("button, a, summary, [role=button]")) return;
    const map: Record<string, string> = { Escape: "pause", "?": "controls", n: "nearby", i: "carry", l: "ledger", j: "commissions", m: "map", c: "codex", p: "people", h: "log" };
    if (map[k] && !e.ctrlKey && !e.metaKey) {
      game.releaseKeys();
      openPanel(map[k]);
      e.preventDefault();
      return;
    }
    if (!host.modal) game.keyDown(e);
    else if (/^Arrow/.test(e.key)) e.preventDefault();
  });
  window.addEventListener("keyup", (e) => game.keyUp(e));
  window.addEventListener("blur", () => game.releaseKeys());

  const showChrome = () => {
    corner.hidden = false;
    bottombar.hidden = false;
  };

  /** Start play with a reply from the server. */
  const play = async (id: string, events: readonly GameEvent[], opening: boolean) => {
    const r = store.view ? null : await api.game(id);
    if (r) store.setView(r.game_id, r.seq, r.view);
    tracer.enabled = traceOn;
    tracer.rec("start", { mode: opening ? "new" : "resume", w: window.innerWidth, h: window.innerHeight, reduced: store.ui.reducedMotion, text_size: store.ui.textSize, touch: matchMedia?.("(pointer: coarse)").matches ?? false });
    lsSet(LAST_GAME, id);
    if (location.hash.indexOf(`g=${id}`) < 0 && shot === null) history.replaceState(null, "", `#g=${id}`);
    title.hide();
    game.applyView(null, store.view!);
    resize();
    showChrome();
    frame.render(store.view!);
    if (opening) {
      const cap = h("div", { id: "opening-caption", text: "The boat comes down the canal to the quay of Ur." });
      document.body.append(cap);
      await game.playOpening();
      cap.remove();
    }
    void game.presentEvents(events, true);
    // resume (§10 Reload): a fight, an oath to swear, the flight or the record reopen where the player left them
    const again = resumePanel(store.view!);
    if (again) host.open(again[0], again[1]);
  };

  const title = new TitleScreen($("title"), content, {
    lastGame: () => lsGet(LAST_GAME),
    cont: (id) => void play(id, [], false).catch((e) => showFatal(e)),
    newGame: async (name) => {
      const r = await api.newGame(name);
      store.setView(r.game_id, r.seq, r.view);
      await play(r.game_id, r.events ?? [], true);
    },
  });
  installHook({ game, host, store, titleVisible: () => title.visible, frames: () => loop.governor.frameStats() });
  const showFatal = (e: unknown) => {
    title.show();
    game.word.show(e instanceof ApiError ? `That game could not be opened (${e.code}).` : "That game could not be opened.");
  };

  // §10 Reload: another game's address pasted into this tab opens that game
  window.addEventListener("hashchange", () => location.reload());
  loop.start();
  if (shot !== null) {
    loop.frozenAt = SHOT_T;
    loop.governor.frozen = true;
    game.frozen = true;
  }

  if (!route.g) {
    title.show();
    if (shot !== null) title.frozen = SHOT_T;
    await fontsReady;
    if (shot !== null) await loadAllFonts();
    await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
    document.body.dataset.shotReady = "1";
    return;
  }

  try {
    const r = await api.game(route.g);
    store.setView(r.game_id, r.seq, r.view);
    await play(r.game_id, [], false);
  } catch (e) {
    showFatal(e);
  }
  if (shot !== null) {
    openShot(shot, { game, host, store, setTextSize, openPause: () => openPanel("pause") });
    await fontsReady;
    await loadAllFonts();
    // let the camera settle and the first frames draw at the frozen clock
    for (let i = 0; i < 4; i++) await new Promise((r) => requestAnimationFrame(r));
    document.body.dataset.shotReady = "1";
  }
}

void boot();
