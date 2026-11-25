// Play (§1, §2.8, §5.3, §6, §7, §10, §11): the player walking (free, client-side), people at the
// places the view gives them, the interaction prompt, actions to the server with the "scribe is
// writing" state, and events presented in order. Holds no rules: what is offered comes from the
// view's interactables, and every change of state comes back from the server.

import { WalkKeys } from "./ui/walk-keys.ts";
import { pickTarget } from "./ui/affordances.ts";
import { ApiError, type Api, type ActionRequest, type GameEvent, type GameReply, type View } from "./api.ts";
import { CityRenderer, type Actor, type ProcessionProp, type SceneState } from "./city.ts";
import { asideTile, placeCrowd } from "./figures/crowd.ts";
import { EventQueue, presentation, type Presenter } from "./events.ts";
import type { Expression, Pose } from "./figures/people.ts";
import { figureFor, idleDelay, FACE_RANGE_TILES, OPENING_BOATMAN, PLAYER_SPEC, type FigureSpec } from "./figures/spec.ts";
import { isDaylight, seasonOf } from "./light.ts";
import { cameraTarget, chooseZoom, clampCamera, ease, stepZoom, T } from "./map/camera.ts";
import { canWalk, cellAt, idx, parseDistrict, roomSpot, stepKind, type Grid, type Pt } from "./map/grid.ts";
import { findPath } from "./map/path.ts";
import type { PanelHost } from "./panels/host.ts";
import { fnv1a, rngFor } from "./rng.ts";
import type { Store } from "./store.ts";
import { formatDate } from "./text/format.ts";
import { verbWord, type NearbyItem } from "./ui/lists.ts";
import { reachToTalk, talkChoices, type TalkEnv } from "./ui/talk.ts";
import type { Choice, Line } from "./ui/dialogue.ts";
import { h } from "./ui/focus.ts";
import { doorTried, targetOffers } from "./ui/offers.ts";
import { errorLine } from "./ui/errors.ts";
import { tabletThumbSvg } from "./ui/tablet-render.ts";
import { Bubbles, NameLabels, Prompt, youOpacity, type Bubble } from "./ui/overlay.ts";
import { renderUnits } from "./ui/terms-dom.ts";
import { lessonHolds, LogBook, noteShown, readingMs, speakerAmong, WordLine, wordOfDay } from "./ui/log.ts";
import { closeRecord } from "./ui/record.ts";
import { nameLabels } from "./tiles/signs.ts";
import { skylineCanvas, vignetteSky } from "./skyline.ts";
import { gradeFor } from "./light.ts";
import type { District, Legend } from "../../engine/types/content.ts";
import { tracer } from "./trace.ts";
import { BumpCounter, callsDue, guideChange, guideTargets, type GuideTarget } from "./ui/guide.ts";
import { requestsOpen } from "./journal.ts";
import { promptLabel, tollInspector, tollPending, who } from "./townsfolk.ts";

const WALK_TPS = 4;
const SPEAK_RANGE = 8;

interface Walker {
  tx: number; ty: number;       // current tile
  fx: number; fy: number;       // from tile (while stepping)
  k: number;                    // step progress 0-1 (1 = arrived)
  dur: number;                  // seconds for this step
  dir: 1 | -1;
  back: boolean;
  phase: number;
  path: Pt[];
}

interface Person {
  id: string;
  spec: FigureSpec;
  w: Walker;
  visible: boolean;
  /** the tile the view puts him on this watch (§2.8 "Crowding") */
  spot: Pt | null;
  /** inside a building (seen only when the player is in it) */
  room: string | null;
  /** stepped aside for the player: his own tile, to go back to when the player has passed */
  aside: Pt | null;
  /** his part in the festival procession (§2.10), or none */
  prop?: ProcessionProp;
  gestureT: number;
  nextIdle: number;
  idleK: number;
  shift: number;
}

interface Target {
  key: string;
  kind: "person" | "place" | "exit" | "leave" | "here";
  target: string;
  verb: string;
  label: string;
  tiles: Pt[];
}

const walker = (p: Pt): Walker => ({ tx: p.x, ty: p.y, fx: p.x, fy: p.y, k: 1, dur: 0.25, dir: 1, back: false, phase: 0, path: [] });
const posOf = (w: Walker) => ({ x: w.fx + (w.tx - w.fx) * w.k, y: w.fy + (w.ty - w.fy) * w.k });

export interface GameUi {
  canvas: HTMLCanvasElement;
  overlay: HTMLElement;
  interactBtn: HTMLButtonElement;
  notices: HTMLElement;
  live: HTMLElement;
  blackout: HTMLElement;
  vignette: HTMLElement;
  glow: (on: boolean) => void;
}

export class Game {
  readonly renderer: CityRenderer;
  readonly prompt: Prompt;
  readonly bubbles: Bubbles;
  /** §5.0 rule 1: what has happened, and the word of the day */
  readonly log = new LogBook();
  readonly word: WordLine;
  /** today's sentence, said at dawn and kept in the strip's today spot */
  today = "";
  /** the calendar is told once a game, at its first dawn after the first day (§5.2) */
  private toldCalendar = false;
  /** lessons to acknowledge as soon as nothing is in flight (§7: acknowledged at once) */
  private acks: string[] = [];
  /** the person a conversation is being opened with (his greeting and the place he is in come with it) */
  private talkingTo: string | null = null;
  /** §5.3: a private house's door asked at; a second E leaves word */
  private doorAsked: string | null = null;
  /** §11 hook `calm`: tile changes while a conversation was open, the largest page scroll seen */
  readonly calm = { talk_moves: 0, scroll_max: 0 };
  /** lessons spoken in this page (the playtest's `ack_lessons` `min`) */
  private lessonsSpoken = 0;
  private talkTile = "";
  readonly names: NameLabels;
  private queue: EventQueue;
  private grids = new Map<string, Grid>();
  grid: Grid | null = null;
  player: Walker = walker({ x: 0, y: 0 });
  inside: string | null = null;
  private people = new Map<string, Person>();
  private keys = new WalkKeys();
  cam = { x: 0, y: 0, zoom: 1 };
  private camInit = false;
  private zoomOverride: number | null = null;
  private targets: Target[] = [];
  private focusIdx = 0;
  private current: Target | null = null;
  private pendingInteract: Target | null = null;
  private lessonBubbles = new Map<string, Bubble>();
  /** B11 the transcript of the conversation in hand */
  private transcript: { person: string | null; lines: Line[] } = { person: null, lines: [] };
  /** lessons that arrived under a modal view, said when it closes */
  private heldLessons: { id: string; text: string }[] = [];
  private fromWatch: string | null = null;
  private fadeK = 1;
  private lastWatch = "";
  private touch = false;
  /** when the "You" label over the player last appeared (first view, each district change, §3) */
  private youAt: number | null = null;
  private youEl: HTMLElement | null = null;
  t = 0;
  frozen = false;
  /** the opening's boat shot (§7 shot 2): progress 0-1 along the canal to the landing */
  private opening: { k: number; from: Pt; to: Pt; done: () => void } | null = null;

  constructor(private store: Store, private api: Api, private host: PanelHost, private ui: GameUi) {
    this.renderer = new CityRenderer(ui.canvas);
    this.prompt = new Prompt(ui.overlay, ui.interactBtn);
    this.bubbles = new Bubbles(ui.overlay);
    this.word = new WordLine(ui.notices);
    this.names = new NameLabels(ui.overlay);
    this.queue = new EventQueue((p, e) => this.present(p, e));
    ui.interactBtn.onclick = () => this.interact();
    ui.interactBtn.hidden = true;
    this.bindPointer();
  }

  // ---------------------------------------------------------------- districts and views

  gridFor(id: string): Grid | null {
    let g = this.grids.get(id);
    if (g) return g;
    const c = this.store.content;
    const d: District | undefined = c?.districts.find((x) => x.id === id);
    const legend: Legend | undefined = c?.legend;
    if (!d || !legend) return null;
    g = parseDistrict(d, legend);
    this.grids.set(id, g);
    return g;
  }

  private sessionKey() { return `ur.walk.${this.store.gameId}`; }

  /** A new view from the server: place the player and people, rebuild caches as needed. */
  applyView(prev: View | null, v: View) {
    const g = this.gridFor(v.player.district);
    if (!g) return;
    const districtChanged = !prev || prev.player.district !== v.player.district || this.grid?.id !== g.id;
    const placeChanged = !prev || prev.player.place !== v.player.place;
    this.grid = g;
    const pi = v.player.place ? g.places.get(v.player.place) : undefined;
    this.inside = pi && pi.door ? pi.id : null;
    // §5.0 rule 2: stepping into or out of an open place (a market, a landing: no door), as talking
    // with someone there does, leaves the player where he stands
    const prevPi = prev?.player.place ? g.places.get(prev.player.place) : undefined;
    const openStep = !districtChanged && placeChanged && !(pi && pi.door) && !(prevPi && prevPi.door) && canWalk(g, this.player.tx, this.player.ty, null);
    if ((districtChanged || placeChanged) && !openStep) {
      let start: Pt | null = null;
      // resume at the last walked tile when it is still valid (§10 Reload)
      if (!prev) {
        try {
          const s = JSON.parse(sessionStorage.getItem(this.sessionKey()) ?? "null") as { district: string; place: string | null; x: number; y: number } | null;
          if (s && s.district === g.id && s.place === v.player.place && canWalk(g, s.x, s.y, this.inside)) start = { x: s.x, y: s.y };
        } catch { /* storage unavailable */ }
      }
      if (!start && pi) start = this.inside ? pi.at : this.nearWalkable(g, pi.at, "player");
      // out of a place's door: he stands in the street before it
      if (!start && prev && prev.player.district === g.id && prev.player.place) {
        const was = g.places.get(prev.player.place);
        if (was?.door) start = was.front ?? this.nearWalkable(g, was.door, "player");
      }
      if (!start && prev && prev.player.district !== g.id) {
        const ex = g.exits.find((e) => e.to === prev.player.district);
        if (ex) start = { x: ex.at[0], y: ex.at[1] };
      }
      if (!start) start = this.nearWalkable(g, { x: Math.floor(g.w / 2), y: Math.floor(g.h / 2) }, "player");
      this.player = walker(start);
      tracer.pos(g.id, v.player.place, start.x, start.y);
      if (districtChanged) { this.camInit = false; this.youAt = this.t; }
    }
    if (prev && prev.time.watch !== v.time.watch) {
      this.fromWatch = prev.time.watch;
      this.fadeK = this.store.ui.reducedMotion ? 1 : 0;
    }
    this.lastWatch = v.time.watch;
    this.rebuildCaches();
    this.placePeople(v, districtChanged);
    this.syncLessons(v);
    this.ui.canvas.setAttribute("aria-label", `${g.name}, ${v.time.watch}, ${v.time.weather.kind.replace("_", " ")}`);
  }

  rebuildCaches() {
    const v = this.store.view;
    if (!v || !this.grid) return;
    const season = seasonOf({ month: v.time.month, year: v.time.year, tags: v.time.tags, weather: v.time.weather });
    const shutters = !isDaylight(v.time.watch) || v.time.watch === "evening";
    this.renderer.setDistrict(this.grid, season, this.inside, shutters, this.cam.zoom * this.renderer.dpr, new Map((this.store.content?.places ?? []).map((p) => [p.id, p.sign])));
  }

  private nearWalkable(g: Grid, from: Pt, key: string, skip = 0): Pt {
    // BFS from a tile to walkable ground outside buildings; `skip` spreads several people out
    const seen = new Set<number>([idx(g, from.x, from.y)]);
    const q: Pt[] = [from];
    const found: Pt[] = [];
    while (q.length && found.length < 8) {
      const p = q.shift()!;
      if (canWalk(g, p.x, p.y, null) && !cellAt(g, p.x, p.y)?.exit) found.push(p);
      for (const [dx, dy] of [[0, 1], [1, 0], [0, -1], [-1, 0]]) {
        const nx = p.x + dx, ny = p.y + dy;
        if (nx < 0 || ny < 0 || nx >= g.w || ny >= g.h || seen.has(idx(g, nx, ny))) continue;
        seen.add(idx(g, nx, ny));
        const c = cellAt(g, nx, ny)!;
        if (c.walk === "no" && !g.regionOf[idx(g, nx, ny)] && c.tile !== "house_wall") continue;
        q.push({ x: nx, y: ny });
      }
    }
    if (!found.length) return from;
    const k = (Math.floor(rngFor(`spot:${key}`)() * 3) + skip) % found.length;
    return found[k];
  }

  /**
   * §2.8: everyone the view sends, and nobody else, where the view puts him (his spot's tile,
   * before a door, inside a place, by an open place), one to a tile (figures/crowd.ts); built from
   * his looks, or his role for a principal. At the change of watch those who stay in the district
   * walk to their new tile along a path.
   */
  private placePeople(v: View, reset: boolean) {
    const g = this.grid!;
    if (reset) { this.people.clear(); this.procHead = null; }
    const seen = new Set<string>();
    const placed = placeCrowd(g, v.district.people, this.inside);
    for (const vp of v.district.people) {
      const at = placed.get(vp.id);
      if (!at) continue;
      seen.add(vp.id);
      const spot = at.tile;
      const visible = !at.room || this.inside === at.room;
      let p = this.people.get(vp.id);
      if (!p) {
        const w = who(this.store.content, vp.id);
        const spec = w ? figureFor({ ...w, title: vp.title || w.title }, vp.activity) : figureFor({ id: vp.id, role: vp.role, sex: "m", class: "mushkenum", looks: vp.looks }, vp.activity);
        p = { id: vp.id, spec, w: walker(spot), visible, spot, room: at.room, aside: null, gestureT: 0, nextIdle: idleDelay(vp.id, 0), idleK: 0, shift: 0 };
        this.people.set(vp.id, p);
        continue;
      }
      p.visible = visible;
      p.room = at.room;
      p.aside = null;
      // the watch changed: walk to the new place along a path (§2.8)
      if (!p.spot || p.spot.x !== spot.x || p.spot.y !== spot.y) {
        p.spot = spot;
        const path = findPath(g, { x: p.w.tx, y: p.w.ty }, spot, at.room);
        // findPath's steps exclude the start tile (map/path.ts)
        if (path && path.length > 0 && path.length < 40 && !this.store.ui.reducedMotion && !this.frozen) p.w.path = path;
        else p.w = walker(spot);
      }
    }
    for (const id of [...this.people.keys()]) if (!seen.has(id)) this.people.delete(id);
    this.assignProcession(v, g);
  }

  /**
   * §2.10: on a festival morning in the precinct (or the old quarter) the procession is walked by
   * the named people of the temple present there: the first carries the ram's-head standard, then
   * the drums and the lyre, two bearers with the god's boat between them, priests and an offering
   * bearer with the lamb. Fewer than four such people, no procession.
   */
  private assignProcession(v: View, g: Grid) {
    for (const p of this.people.values()) p.prop = undefined;
    if (!this.processionOn(v, g)) return;
    const holy = v.district.people
      .filter((x) => !x.at_door && /priest|temple_official|diviner/.test(`${x.activity} ${x.role}`) && this.people.get(x.id)?.visible && !this.people.get(x.id)?.room)
      .map((x) => x.id)
      .sort();
    if (holy.length < 4) return;
    const parts: ProcessionProp[] = ["standard", "drum", "lyre", "bearer", "bearer", "priest", "lamb", "priest", "drum", "priest"];
    holy.slice(0, parts.length).forEach((id, k) => { this.people.get(id)!.prop = parts[k]; });
  }

  private processionOn(v: View, g: Grid) {
    return !!v.time.festival && v.time.watch === "morning" && /precinct|old/.test(g.id) && !!this.renderer.procLoop;
  }

  // ---------------------------------------------------------------- update

  update(dt: number) {
    const g = this.grid;
    if (!g) return;
    this.t += dt;
    if (this.fadeK < 1) this.fadeK = Math.min(1, this.fadeK + dt / 1.5);
    // §5.0 rule 2: walking keys do nothing while a conversation or any view is open
    const blocked = this.host.any || this.store.ui.busy;
    // counted from the moment E is pressed (talkingTo) until the band is gone
    if (this.talkingTo || this.host.isOpen("dialogue")) {
      const tile = `${this.player.tx},${this.player.ty}`;
      if (this.talkTile && tile !== this.talkTile) this.calm.talk_moves++;
      this.talkTile = tile;
    } else this.talkTile = "";
    if (this.acks.length && !this.store.ui.busy && this.queue.idle) {
      const id = this.acks.shift()!;
      void this.send({ type: "ack_lesson", params: { lesson: id } });
    }
    // keyboard walking
    if (this.player.k >= 1 && !blocked) {
      const d = this.keys.next();
      if (d) {
        this.player.path = [];
        this.pendingInteract = null;
        this.tryStep(d.x, d.y);
      } else if (this.player.path.length) {
        const n = this.player.path.shift()!;
        this.stepTo(this.player, n.x, n.y, g);
      } else if (this.pendingInteract) {
        const t = this.pendingInteract;
        this.pendingInteract = null;
        this.faceTiles(t.tiles);
        this.current = t;
        this.interact();
      }
    }
    this.advance(this.player, dt);
    // people: walk paths, idle, face the player
    let pp = posOf(this.player);
    if (this.opening) {
      const o = this.opening;
      o.k = Math.min(1, o.k + dt / 4);
      const e = 1 - (1 - o.k) * (1 - o.k);
      pp = { x: o.from.x + (o.to.x - o.from.x) * e, y: o.from.y + (o.to.y - o.from.y) * e };
      if (o.k >= 1) this.endOpening();
    }
    this.yieldToPlayer(g);
    this.walkProcession();
    for (const p of this.people.values()) {
      if (p.prop) continue;
      if (p.w.k >= 1 && p.w.path.length) {
        const n = p.w.path.shift()!;
        this.stepTo(p.w, n.x, n.y, g, 1 / 2.2);
      }
      this.advance(p.w, dt);
      const pos = posOf(p.w);
      if (p.w.k >= 1 && !p.w.path.length) {
        const dx = pp.x - pos.x, dy = pp.y - pos.y;
        if (Math.max(Math.abs(dx), Math.abs(dy)) <= FACE_RANGE_TILES) {
          if (Math.abs(dx) > 0.2) p.w.dir = dx > 0 ? 1 : -1;
          p.w.back = dy < -0.5 && Math.abs(dy) > Math.abs(dx);
        } else p.w.back = false;
        p.gestureT += dt;
        if (p.gestureT >= p.nextIdle) {
          p.idleK += 1;
          p.gestureT = -1.4;
          p.nextIdle = idleDelay(p.id, p.idleK);
          p.shift = (rngFor(`shift:${p.id}:${p.idleK}`)() - 0.5) * 2;
        }
      }
    }
    // camera
    const zoom = this.zoomOverride ?? chooseZoom(window.innerWidth, window.innerWidth < 600);
    if (zoom !== this.cam.zoom) {
      this.cam.zoom = zoom;
      this.rebuildCaches();
    }
    const vw = this.renderer.cssW / zoom, vh = this.renderer.cssH / zoom;
    const target = clampCamera(cameraTarget({ x: (pp.x + 0.5) * T, y: (pp.y + 0.5) * T }, { w: vw, h: vh }), { w: vw, h: vh }, { w: g.w * T, h: g.h * T }, { top: 48 / zoom, bottom: 72 / zoom });
    const snap = !this.camInit || this.store.ui.reducedMotion || this.frozen;
    this.cam.x = ease(this.cam.x, target.x, dt, snap);
    this.cam.y = ease(this.cam.y, target.y, dt, snap);
    this.camInit = true;
    this.updateTargets();
  }

  /**
   * §2.8: a figure on the tile the player walks into (or is about to) steps aside to a free
   * neighbouring tile off his way, and back to his own tile when the player has passed.
   */
  private yieldToPlayer(g: Grid) {
    const pl = this.player;
    const way = [{ x: pl.tx, y: pl.ty }, ...pl.path.slice(0, 2)];
    const taken = new Set<number>();
    for (const q of this.people.values()) if (q.visible) taken.add(idx(g, q.w.tx, q.w.ty));
    for (const p of this.people.values()) {
      if (!p.visible || p.prop || p.w.path.length) continue;
      const blocking = way.some((c) => c.x === p.w.tx && c.y === p.w.ty);
      if (blocking && p.w.k >= 1) {
        const to = asideTile(g, { x: p.w.tx, y: p.w.ty }, taken, [...way, ...pl.path.slice(2, 4)], p.room);
        if (!to) continue;
        p.aside ??= { x: p.w.tx, y: p.w.ty };
        taken.delete(idx(g, p.w.tx, p.w.ty));
        taken.add(idx(g, to.x, to.y));
        this.stepTo(p.w, to.x, to.y, g, 3);
      } else if (p.aside && p.w.k >= 1 && Math.max(Math.abs(pl.tx - p.aside.x), Math.abs(pl.ty - p.aside.y)) >= 2 && !way.some((c) => c.x === p.aside!.x && c.y === p.aside!.y)) {
        const home = p.aside;
        p.aside = null;
        this.stepTo(p.w, home.x, home.y, g, 2);
      }
    }
  }

  /** §2.10: the people of the procession walk its loop, one behind another, from where it starts in view. */
  private walkProcession() {
    const loop = this.renderer.procLoop;
    const walkers = [...this.people.values()].filter((p) => p.prop);
    if (!loop || !walkers.length) return;
    const order: ProcessionProp[] = ["standard", "drum", "lyre", "drum", "bearer", "bearer", "priest", "priest", "lamb", "priest"];
    const L = loop.length;
    const head = ((this.procHead ??= this.procStartIndex(loop)) + (this.store.ui.reducedMotion ? 0 : this.t * 0.45)) % L;
    walkers.sort((a, b) => order.indexOf(a.prop!) - order.indexOf(b.prop!) || (a.id < b.id ? -1 : 1));
    // about a tile and a half apart, so each part reads; the two bearers close, the shrine between them
    let back = 0;
    walkers.forEach((p, k) => {
      if (k > 0) back += p.prop === "bearer" && walkers[k - 1].prop === "bearer" ? 0.9 : 1.5;
      const sp = ((head - back) % L + L) % L;
      const i0 = Math.floor(sp), f = sp - i0;
      const a = loop[i0], b = loop[(i0 + 1) % L];
      p.w.fx = a.x; p.w.fy = a.y; p.w.tx = b.x; p.w.ty = b.y; p.w.k = f; p.w.path = [];
      if (b.x !== a.x) p.w.dir = b.x > a.x ? 1 : -1;
      p.w.back = b.y < a.y && b.x === a.x;
      p.w.phase = (sp * 2) % 1;
    });
  }
  private procHead: number | null = null;
  /** the loop point nearest the middle of the first view, so the procession starts in view */
  private procStartIndex(loop: Pt[]) {
    const pp = posOf(this.player);
    let best = 0, bd = Infinity;
    loop.forEach((q, i) => { const d = Math.hypot(q.x - pp.x, q.y - pp.y); if (d < bd) { bd = d; best = i; } });
    return best + 5;
  }

  private tryStep(dx: number, dy: number) {
    const g = this.grid!;
    const w = this.player;
    this.face(w, dx, dy);
    const from = { x: w.tx, y: w.ty };
    // stepping out through the door of the place he is in leaves it (§6)
    if (this.inside && stepKind(g, this.inside, from, { x: w.tx + dx, y: w.ty + dy }) === "leave") {
      if (!this.store.ui.busy) void this.send({ type: "leave", params: {} });
      return;
    }
    const ok = (x: number, y: number) => stepKind(g, this.inside, from, { x, y }) === "walk";
    if (dx && dy) {
      // diagonal only when both orthogonal tiles are free (§6)
      if (ok(w.tx + dx, w.ty) && ok(w.tx, w.ty + dy) && ok(w.tx + dx, w.ty + dy)) return this.stepTo(w, w.tx + dx, w.ty + dy, g);
      if (ok(w.tx + dx, w.ty)) return this.stepTo(w, w.tx + dx, w.ty, g);
      if (ok(w.tx, w.ty + dy)) return this.stepTo(w, w.tx, w.ty + dy, g);
      return this.noteBlocked(dx, dy);
    }
    if (ok(w.tx + dx, w.ty + dy)) this.stepTo(w, w.tx + dx, w.ty + dy, g);
    else this.noteBlocked(dx, dy);
  }

  private lastBlocked = { key: "", at: -1 };
  /** A step refused by collision (client §11 trace `blocked`), at most once a second per tile. */
  private noteBlocked(dx: number, dy: number) {
    const key = `${this.player.tx},${this.player.ty},${dx},${dy}`;
    if (key === this.lastBlocked.key && this.t - this.lastBlocked.at < 1) return;
    this.lastBlocked = { key, at: this.t };
    tracer.rec("blocked", { x: this.player.tx, y: this.player.ty, dx, dy });
    const lead = this.store.view?.guide?.primary ?? null;
    const line = this.bumps.bump(key, this.t, lead, lead ? this.store.nameOf(lead.district) : "");
    if (line) this.thought(line);
  }
  private bumps = new BumpCounter();

  private face(w: Walker, dx: number, dy: number) {
    if (dx) w.dir = dx > 0 ? 1 : -1;
    w.back = dy < 0 && !dx;
  }

  private stepTo(w: Walker, x: number, y: number, g: Grid, tps = WALK_TPS) {
    const dx = x - w.tx, dy = y - w.ty;
    this.face(w, dx, dy);
    w.fx = w.tx;
    w.fy = w.ty;
    w.tx = x;
    w.ty = y;
    w.k = 0;
    const slow = cellAt(g, x, y)?.walk === "slow" ? 2 : 1;
    w.dur = (Math.hypot(dx, dy) * slow) / tps;
    if (w === this.player) {
      tracer.pos(g.id, this.store.view?.player.place ?? null, x, y);
      try {
        sessionStorage.setItem(this.sessionKey(), JSON.stringify({ district: g.id, place: this.store.view?.player.place ?? null, x, y }));
      } catch { /* storage unavailable */ }
    }
  }

  private advance(w: Walker, dt: number) {
    if (w.k >= 1) return;
    w.k = Math.min(1, w.k + dt / Math.max(0.01, w.dur));
    w.phase = (w.phase + dt * 2) % 1;
  }

  // ---------------------------------------------------------------- targets and the prompt

  /** Everything the player can act on in this district, from the view. */
  allTargets(): Target[] {
    const v = this.store.view, g = this.grid;
    if (!v || !g) return [];
    const out: Target[] = [];
    if (this.inside) {
      const pi = g.places.get(this.inside)!;
      out.push({ key: `leave:${pi.id}`, kind: "leave", target: pi.id, verb: "leave", label: `Leave ${this.store.nameOf(pi.id)}`, tiles: pi.door ? [pi.door] : [] });
    }
    // §5.3: the place the player is in offers its own actions again from where he came in
    const herePlace = this.inside ?? v.player.place;
    const hp = herePlace ? g.places.get(herePlace) : null;
    if (hp) out.push({ key: `here:${hp.id}`, kind: "here", target: hp.id, verb: "look", label: `Look around ${this.store.nameOf(hp.id)}`, tiles: [hp.at] });
    for (const it of v.district.interactables) {
      const name = this.store.nameOf(it.target);
      if (it.kind === "person") {
        const p = this.people.get(it.target);
        if (!p || !p.visible) continue;
        // engine §5.4: inside a place only the people in it are present; one waiting at a door
        // stands in the street and is met from there (the doorway is still inside)
        const where = v.district.people.find((x) => x.id === it.target);
        if (this.inside && where && (where.at_door || where.place !== this.inside)) continue;
        // §5.3 reach: never one who could be reached only through a door
        if (!reachToTalk(v, it.target, (id) => this.doorless(id), (id) => id, "m").ok) continue;
        // §2.8, §5.3: "Speak with {name}, {title}" once met; "Speak with the {role}" before
        const w = who(this.store.content, it.target);
        const label = w ? promptLabel(this.store.content, v, it.target, verbWord(it.verb), !!where?.met) : `${verbWord(it.verb)} ${name}`;
        out.push({ key: it.target, kind: "person", target: it.target, verb: it.verb, label, tiles: [{ x: p.w.tx, y: p.w.ty }] });
      } else if (it.kind === "place") {
        // never offer to enter the place the player is already in (a street place has no door)
        if (it.target === this.inside || it.target === v.player.place) continue;
        const pi = g.places.get(it.target);
        if (!pi) continue;
        // engine §17.2 doors: a place that cannot be entered now says so in the prompt
        const door = v.district.doors?.find((d) => d.place === it.target);
        // §5.3: once the servant has answered, a second E leaves word with him
        const word = door && this.doorAsked === it.target && door.kind === "private" && v.actions_available.includes("leave_word");
        out.push({ key: it.target, kind: "place", target: it.target, verb: it.verb, label: word ? "Leave word with the servant" : door ? door.label : `${verbWord(it.verb)} ${name}`, tiles: [pi.door ?? pi.at] });
      } else {
        const tiles = g.exits.filter((e) => e.to === it.target).map((e) => ({ x: e.at[0], y: e.at[1] }));
        if (tiles.length) out.push({ key: it.target, kind: "exit", target: it.target, verb: it.verb, label: `Go to ${name}`, tiles });
      }
    }
    return out;
  }

  private updateTargets() {
    const p = this.player;
    const v = this.store.view;
    // §5.3, §7 step 3: before the toll is paid nothing but the toll inspector's prompt is lit
    const only = v && this.store.content && tollPending(v, this.store.content) ? tollInspector(this.store.content) : null;
    const near = this.allTargets().filter((t) => (!only || t.target === only) && t.tiles.some((c) => Math.max(Math.abs(c.x - p.tx), Math.abs(c.y - p.ty)) <= 1));
    // the nearest faced target wins; ties by distance
    const facing = (c: Pt) => {
      const dx = c.x - p.tx, dy = c.y - p.ty;
      if (!dx && !dy) return 2;
      if (p.back && dy < 0) return 1;
      if (!p.back && dx && Math.sign(dx) === p.dir) return 1;
      if (dy > 0 && !p.back) return 0.5;
      return 0;
    };
    // a person in reach comes before the way out (§7 shot 3: the inspector's prompt is the one lit)
    const rank = (t: Target) => (t.kind === "person" ? 2 : t.kind === "here" ? 1 : 0);
    // in a crowd, Tab goes from the nearest outward (§2.8): faced first, then by distance, then by id
    const dist = (t: Target) => Math.min(...t.tiles.map((c) => Math.hypot(c.x - p.tx, c.y - p.ty)));
    near.sort((a, b) => rank(b) - rank(a) || Math.max(...b.tiles.map(facing)) - Math.max(...a.tiles.map(facing)) || dist(a) - dist(b) || (a.key < b.key ? -1 : 1));
    const keyList = near.map((t) => t.key).join("|");
    if (keyList !== this.targets.map((t) => t.key).join("|")) this.focusIdx = 0;
    this.targets = near;
    this.current = near.length ? near[this.focusIdx % near.length] : null;
    // stepping away from a door forgets that its servant answered
    if (this.doorAsked && !near.some((t) => t.target === this.doorAsked)) this.doorAsked = null;
  }

  cycleTarget(dir: 1 | -1) {
    if (!this.targets.length) return;
    this.focusIdx = (this.focusIdx + dir + this.targets.length) % this.targets.length;
    this.current = this.targets[this.focusIdx];
  }

  private faceTiles(tiles: Pt[]) {
    const c = tiles[0];
    if (c) this.face(this.player, Math.sign(c.x - this.player.tx), Math.sign(c.y - this.player.ty));
  }

  project(wx: number, wy: number) {
    return { x: (wx - this.cam.x) * this.cam.zoom, y: (wy - this.cam.y) * this.cam.zoom };
  }

  // ---------------------------------------------------------------- drawing

  draw(t: number, quality: number) {
    const v = this.store.view, g = this.grid;
    if (!v || !g) return;
    const actors: Actor[] = [];
    for (const p of this.people.values()) {
      if (!p.visible) continue;
      const pos = posOf(p.w);
      const walking = p.w.k < 1 && !this.store.ui.reducedMotion;
      const g01 = p.gestureT < 0 ? Math.sin(((p.gestureT + 1.4) / 1.4) * Math.PI) : 0;
      // the idle act (§2.8) runs on its own beat per person; reduced motion holds one pose (§2.10)
      const beat = (fnv1a(p.id) % 1000) / 1000;
      const work = this.store.ui.reducedMotion || this.frozen ? 0.35 + beat * 0.3 : (t * actRate(p.spec.act) + beat) % 1;
      const pose: Pose = { dir: p.w.dir, back: p.w.back, walk: walking ? (t * 1.8 + beat) % 1 : null, gesture: this.frozen ? 0.6 : g01, shift: p.shift, contrast: 1, lamp: v.time.watch === "night", work: walking ? null : work };
      actors.push({ id: p.id, spec: p.spec, x: (pos.x + 0.5) * T, y: pos.y * T + 26, pose, prop: p.prop });
    }
    const pp = posOf(this.player);
    const walking = this.player.k < 1 && !this.store.ui.reducedMotion;
    let boats: SceneState["boats"];
    if (this.opening) {
      const o = this.opening;
      const e = 1 - (1 - o.k) * (1 - o.k);
      const bx = (o.from.x + (o.to.x - o.from.x) * e + 0.5) * T, by = (o.from.y + (o.to.y - o.from.y) * e + 0.5) * T;
      const bm = who(this.store.content, OPENING_BOATMAN);
      boats = [{ x: bx, y: by, dir: 1, vertical: o.from.x === o.to.x, player: PLAYER_SPEC, crew: bm ? [figureFor(bm)] : [] }];
    } else actors.push({ id: "player", spec: PLAYER_SPEC, x: (pp.x + 0.5) * T, y: pp.y * T + 26, pose: { dir: this.player.dir, back: this.player.back, walk: walking ? (this.t * 2.2) % 1 : null, gesture: 0, shift: 0, contrast: 1, lamp: v.time.watch === "night" }, player: true });
    const st: SceneState = {
      watch: v.time.watch,
      fromWatch: this.fromWatch,
      fade: this.fadeK,
      weatherKind: v.time.weather.kind,
      rain: v.time.weather.rain,
      tags: v.time.tags,
      festival: !!v.time.festival,
      procession: this.processionOn(v, g),
      t,
      reduced: this.store.ui.reducedMotion,
      actors,
      litDoors: this.litDoors(v, g),
      quality,
      boats,
    };
    this.renderer.draw(this.cam, st);
    // the prompt and bubbles over the canvas
    const cur = this.current;
    // hidden while any panel or the dialogue band is open (§5.3); never over the player
    if (cur && !this.host.any && !this.opening) {
      const c = cur.tiles[0];
      const pos = this.project((c.x + 0.5) * T, c.y * T - (cur.kind === "person" ? 30 : 4));
      const head = this.project((pp.x + 0.5) * T, pp.y * T - 30);
      this.prompt.show(cur.label, pos, this.touch || window.innerWidth < 900, head);
      this.prompt.dim(this.store.ui.busy);
      tracer.prompt(cur.label, cur.target, cur.kind);
    } else {
      this.prompt.hide();
      tracer.prompt(null);
    }
    // place names within two tiles (§3.1), never the place the prompt already names
    const pt = posOf(this.player);
    const skip = cur && (cur.kind === "place" || cur.kind === "leave" || cur.kind === "here") ? cur.target : this.inside;
    this.names.update(this.opening ? [] : nameLabels(g, { x: Math.round(pt.x), y: Math.round(pt.y) }, (wx, wy) => this.project(wx, wy), (id) => this.store.nameOf(id), { skip }), this.host.modal, this.prompt.el);
    // lines above heads keep clear of the prompt; they fade after their reading time (§5.0 rule 1)
    this.bubbles.expire(performance.now());
    // (a band leaves the city in view above it, so lines stay; a view over the city hides them)
    // (a view along the side, as the log, is kept clear of too: a line never goes under a view)
    const views = [...document.querySelectorAll<HTMLElement>("#panels .panel")];
    this.bubbles.place((wx, wy) => this.project(wx, wy), [this.prompt.el, ...views], this.host.modal);
    this.calm.scroll_max = Math.max(this.calm.scroll_max, window.scrollY, document.scrollingElement?.scrollTop ?? 0);
    // "You" over the player for a few seconds when he first appears in a district (§3)
    const youK = this.youAt === null || this.opening || this.host.any ? 0 : youOpacity(this.t - this.youAt);
    if (youK > 0) {
      if (!this.youEl) { this.youEl = document.createElement("div"); this.youEl.className = "you-label"; this.youEl.textContent = "You"; this.youEl.setAttribute("aria-hidden", "true"); this.ui.overlay.append(this.youEl); }
      // beside him at shoulder height, pointing at him, so it covers neither him nor whoever stands above
      const at = this.project((pp.x + 0.5) * T + 14, pp.y * T - 4);
      this.youEl.style.left = `${Math.round(at.x)}px`;
      this.youEl.style.top = `${Math.round(at.y)}px`;
      this.youEl.style.opacity = youK.toFixed(2);
      this.youEl.hidden = false;
    } else if (this.youEl) this.youEl.hidden = true;
    this.updateGuide(v, g);
    // lessons held under a closed view are said now
    if (this.heldLessons.length && !["rite", "court", "combat", "ending"].some((x) => this.host.isOpen(x))) for (const x of this.heldLessons.splice(0)) this.lesson(x.id, x.text);
    // §5.3 the buyer calls out when he passes within four tiles, once per watch
    if (!this.opening && !this.host.modal && !this.talkingTo) {
      const at = new Map<string, { x: number; y: number }>();
      for (const [id, w] of this.people) if (w.visible) at.set(id, { x: w.w.tx, y: w.w.ty });
      for (const c of callsDue(v, { x: Math.round(pp.x), y: Math.round(pp.y) }, at, this.calls)) this.speak(c.person, c.text).el.dataset.id = "call";
    }
  }

  /** §5.3 the calls already said, by person, day and watch */
  private calls = new Set<string>();
  private guideEl: HTMLElement | null = null;
  private minorEls: HTMLElement[] = [];
  private guideTo: GuideTarget | null = null;
  /** §5.3 the key of the lead last drawn (null before the first), to say `guide.why` once when it changes */
  private guideKey: string | null = null;
  private minorTo = new WeakMap<HTMLElement, GuideTarget>();

  /** §5.3: a click on a guide label walks there as a click on its target does (to the exit on the road when elsewhere). */
  private async followGuide(t: GuideTarget) {
    if (this.host.modal || this.store.ui.busy || !this.grid) return;
    const v = this.store.view;
    // out of the place he is in first
    if (this.inside && t.place !== v?.player.place && v?.actions_available.includes("leave")) await this.send({ type: "leave", params: {} });
    const g = this.grid;
    if (!g) return;
    let tile: Pt | null = null;
    if (t.district === g.id) {
      const w = t.person ? this.people.get(t.person) : undefined;
      if (w?.visible) tile = { x: w.w.tx, y: w.w.ty };
      else if (t.place) { const pi = g.places.get(t.place); if (pi) tile = pi.door ?? pi.at; }
    } else {
      const next = nextDistrict(this.store, g.id, t.district);
      const ex = next ? g.exits.find((e) => e.to === next) : undefined;
      if (ex) tile = { x: ex.at[0], y: ex.at[1] };
    }
    if (tile) this.walkToWorld((tile.x + 0.5) * T, (tile.y + 0.5) * T);
  }
  /**
   * §5.3 guide: one label at a time for one open errand (`guideTargets`), over its target when on
   * screen, else at the screen edge with an arrow and where it is (the target's name in this
   * district, the district's name in another, pointing to the exit on the road there); the other
   * open errands show a smaller label over their target when it is on screen.
   */
  private updateGuide(v: View, g: Grid) {
    const hideAll = () => { if (this.guideEl) this.guideEl.hidden = true; this.minorEls.forEach((e) => (e.hidden = true)); };
    if (this.opening || this.host.modal) return hideAll();
    const { primary, others: errandOthers } = guideTargets(v);
    // §5.3 the lead changed: why, once, as his thought (engine §16 `guide.why`)
    const change = guideChange(this.guideKey, v.guide);
    if (change.key !== this.guideKey) {
      if (change.say && this.guideKey !== null) this.thought(change.say);
      this.guideKey = change.key;
    }
    // §5.7: a request taken whose next step is a person here (the one to find or carry word to)
    // gets a smaller label over him too
    const others = [...errandOthers, ...requestsOpen(this.store.journal)
      .filter((r) => r.status === "taken" && r.target && (r.kind === "find" || r.kind === "errand") && v.district.people.some((x) => x.id === r.target))
      .map((r): GuideTarget => ({ job: null, title: r.kind === "find" ? `${this.store.nameOf(r.person)} asks for them` : `Word from ${this.store.nameOf(r.person)}`, district: g.id, place: null, person: r.target }))];
    const W = this.ui.overlay.clientWidth, H = this.ui.overlay.clientHeight, m = 60;
    /** the target's tile in this district, and its screen point */
    const spot = (t: GuideTarget): { p: { x: number; y: number }; c: { x: number; y: number }; here: boolean } | null => {
      let tile: Pt | null = null;
      let here = false;
      if (t.district === g.id) {
        here = true;
        const w = t.person ? this.people.get(t.person) : undefined;
        if (w?.visible) tile = { x: w.w.tx, y: w.w.ty };
        else if (t.place) { const pi = g.places.get(t.place); if (pi) tile = pi.door ?? pi.at; }
      } else {
        const next = nextDistrict(this.store, g.id, t.district);
        const ex = next ? g.exits.find((e) => e.to === next) : undefined;
        if (ex) tile = { x: ex.at[0], y: ex.at[1] };
      }
      return tile ? { p: this.project((tile.x + 0.5) * T, tile.y * T - 8), c: this.project((tile.x + 0.5) * T, (tile.y + 0.5) * T), here } : null;
    };
    const onScreen = (p: { x: number; y: number }) => p.x > m && p.x < W - m && p.y > m && p.y < H - m;
    // the primary label
    // a place he is in needs no guide; a person there still does (he is talked to, not entered)
    const there = (t: GuideTarget) => t.place === v.player.place && !t.person;
    const at = primary && !there(primary) ? spot(primary) : null;
    if (!primary || !at) { if (this.guideEl) this.guideEl.hidden = true; }
    else {
      if (!this.guideEl) {
        this.guideEl = document.createElement("div");
        this.guideEl.className = "guide-label";
        this.guideEl.dataset.id = "guide";
        this.guideEl.setAttribute("aria-hidden", "true");
        this.guideEl.addEventListener("pointerdown", (e) => { e.stopPropagation(); if (this.guideTo) void this.followGuide(this.guideTo); });
        this.ui.overlay.append(this.guideEl);
      }
      this.guideTo = primary;
      const on = at.here && onScreen(at.p);
      const ang = Math.atan2(at.p.y - H / 2, at.p.x - W / 2);
      const arrow = on ? "▼" : ["→", "↘", "↓", "↙", "←", "↖", "↑", "↗"][((Math.round(ang / (Math.PI / 4)) % 8) + 8) % 8];
      const placeName = this.store.nameOf(primary.person && !primary.place ? primary.person : primary.place ?? primary.person ?? "");
      const where = on ? "" : at.here ? (placeName.toLowerCase() === primary.title.toLowerCase() ? "" : ` — ${placeName}`) : ` — in ${this.store.nameOf(primary.district).replace(/^The /, "the ")}`;
      const text = `${arrow} ${primary.title}${where}`;
      if (this.guideEl.textContent !== text) this.guideEl.textContent = text;
      this.guideEl.dataset.title = primary.title;
      this.guideEl.dataset.onscreen = on ? "yes" : "no";
      // where the label points on the screen (its target, or the exit on the road there), for playtests (§11)
      this.guideEl.dataset.at = `${Math.round(at.c.x)},${Math.round(at.c.y)}`;
      const half = this.guideEl.offsetWidth / 2 + 8;
      this.guideEl.style.left = `${Math.round(Math.max(half, Math.min(W - half, at.p.x)))}px`;
      this.guideEl.style.top = `${Math.round(Math.max(m, Math.min(H - m, at.p.y)))}px`;
      this.guideEl.hidden = false;
      // §5.3 the label is never under the word line or a bubble: it steps below what it meets
      if (!on) {
        const g = this.guideEl.getBoundingClientRect();
        let top = g.top;
        const boxes = [...document.querySelectorAll<HTMLElement>(".word-line, .bubble")].filter((el) => !el.hidden && !el.closest("[hidden]")).map((el) => el.getBoundingClientRect()).filter((r) => r.width > 0);
        // step below each box it meets, until it meets none (boxes may stack)
        for (let pass = 0, moved = true; moved && pass < 6; pass++) {
          moved = false;
          for (const r of boxes) if (r.left < g.right && r.right > g.left && r.top < top + g.height && r.bottom > top) { top = r.bottom + 6; moved = true; }
        }
        if (top !== g.top) this.guideEl.style.top = `${Math.round(Math.min(H - m, parseFloat(this.guideEl.style.top) + (top - g.top)))}px`;
      }
    }
    // the other errands, over their target when it is on screen
    let n = 0;
    for (const o of others) {
      const s = !there(o) ? spot(o) : null;
      if (!s || !s.here || !onScreen(s.p)) continue;
      let el = this.minorEls[n];
      if (!el) {
        const mine = el = document.createElement("div");
        el.className = "guide-label minor";
        el.dataset.id = "guide-minor";
        el.setAttribute("aria-hidden", "true");
        el.addEventListener("pointerdown", (e) => { e.stopPropagation(); const t = this.minorTo.get(mine); if (t) void this.followGuide(t); });
        this.ui.overlay.append(el);
        this.minorEls.push(el);
      }
      this.minorTo.set(el, o);
      if (el.textContent !== o.title) el.textContent = o.title;
      el.dataset.title = o.title;
      el.style.left = `${Math.round(s.p.x)}px`;
      el.style.top = `${Math.round(s.p.y)}px`;
      el.hidden = false;
      n++;
    }
    for (let k = n; k < this.minorEls.length; k++) this.minorEls[k].hidden = true;
  }

  private litDoors(v: View, g: Grid): number[] {
    if (v.time.watch !== "evening" && v.time.watch !== "night") return [];
    const out: number[] = [];
    const open = new Set(v.district.places_open);
    for (const pi of g.places.values()) {
      if (!pi.door) continue;
      if (open.has(pi.id) || rngFor(`${g.id}:lit:${pi.id}`)() < 0.6) out.push(idx(g, pi.door.x, pi.door.y));
    }
    // unlettered house doors: a seeded share is lamplit
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      if (cellAt(g, x, y)?.tile === "door" && !out.includes(idx(g, x, y)) && rngFor(`${g.id}:litdoor:${x}:${y}`)() < 0.35) out.push(idx(g, x, y));
    }
    return out;
  }

  // ---------------------------------------------------------------- input

  keyDown(e: KeyboardEvent): boolean {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    // the opening thought fades on the first act (§7)
    this.firstAct();
    // §5.0 rule 2: with a view open the walking keys never move the player
    if (this.host.any && /^(arrowup|arrowdown|arrowleft|arrowright|ArrowUp|ArrowDown|ArrowLeft|ArrowRight|w|a|s|d)$/.test(k)) { e.preventDefault(); return true; }
    if (this.keys.down(k)) {
      this.touch = false;
      e.preventDefault();
      return true;
    }
    if (k === "e" || k === "Enter" || k === " ") {
      this.interact();
      e.preventDefault();
      return true;
    }
    if (k === "+" || k === "=" || k === "-" || k === "_") {
      this.zoomOverride = stepZoom(this.cam.zoom, k === "+" || k === "=" ? 1 : -1);
      return true;
    }
    // §6: Tab on the canvas (or its prompt, or with nothing focused) cycles the interactables in reach
    const a = document.activeElement;
    if (k === "Tab" && (a === document.body || a === this.ui.canvas || (!!a && this.prompt.el.contains(a)))) {
      this.cycleTarget(e.shiftKey ? -1 : 1);
      e.preventDefault();
      return true;
    }
    return false;
  }

  keyUp(e: KeyboardEvent) {
    this.keys.up(e.key.length === 1 ? e.key.toLowerCase() : e.key);
  }

  releaseKeys() { this.keys.clear(); }

  private bindPointer() {
    const c = this.ui.canvas;
    c.addEventListener("pointerdown", (e) => {
      if (this.host.modal || !this.grid) return;
      this.firstAct();
      // §5.0 rule 3: a click on the city with a view open closes it, and does not walk
      if (this.host.any) { this.host.calm.dismissals++; this.host.dismiss(); closeRecord(); return; }
      this.touch = e.pointerType === "touch";
      const r = c.getBoundingClientRect();
      const wx = (e.clientX - r.left) / this.cam.zoom + this.cam.x, wy = (e.clientY - r.top) / this.cam.zoom + this.cam.y;
      tracer.rec("click", { tile: [Math.floor(wx / T), Math.floor(wy / T)] });
      this.walkToWorld(wx, wy);
    });
  }

  /** Click or tap: walk there; on a person, place or exit, walk next to it and interact (§6). */
  walkToWorld(wx: number, wy: number) {
    const g = this.grid!;
    const tx = Math.floor(wx / T), ty = Math.floor(wy / T);
    // a figure's body stands above its feet tile: try the tile below the click for people
    const hit = pickTarget(this.allTargets(), tx, ty);
    const start = { x: this.player.tx, y: this.player.ty };
    if (hit) {
      const goal = hit.tiles[0];
      const adj = [goal, ...[[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1]].map(([dx, dy]) => ({ x: goal.x + dx, y: goal.y + dy }))]
        .filter((p) => canWalk(g, p.x, p.y, this.inside) && !(hit.kind === "person" && p.x === goal.x && p.y === goal.y));
      let best: Pt[] | null = null;
      for (const a of adj) {
        const path = findPath(g, start, a, this.inside);
        if (path && (!best || path.length < best.length)) best = path;
      }
      if (best) {
        this.player.path = best;
        this.pendingInteract = hit;
      }
      return;
    }
    if (!canWalk(g, tx, ty, this.inside)) return;
    const path = findPath(g, start, { x: tx, y: ty }, this.inside);
    if (path) {
      this.player.path = path;
      this.pendingInteract = null;
    }
  }

  // ---------------------------------------------------------------- actions

  /** Interact with the prompted target. */
  interact() {
    const cur = this.current;
    if (this.store.ui.busy) return;
    this.firstAct();
    // §5.0 rule 3: E with nothing in reach opens the here view of where the player stands
    if (!cur) return void this.host.open("place", undefined);
    if (cur.kind === "person") return void this.openDialogue(cur.target);
    if (cur.kind === "place") {
      const v = this.store.view;
      const door = v?.district.doors?.find((d) => d.place === cur.target);
      // a house a commission concerns is tried (the house-search lesson, engine §16); any other
      // shut door answers at once, with no action sent (engine §17.2 doors)
      if (door && !(v && doorTried(v, door))) {
        // §5.3: a second E at a private house leaves word with the servant (engine leave_word)
        const word = door.kind === "private" && !!v?.actions_available.includes("leave_word");
        if (word && this.doorAsked === cur.target) { this.doorAsked = null; return void this.send({ type: "leave_word", params: { place: cur.target } }); }
        tracer.rec("door", { place: cur.target, text: door.line });
        this.atDoor(cur.target, door.line);
        if (word) this.doorAsked = cur.target;
        return;
      }
      return void this.send({ type: "enter", params: { place: cur.target } });
    }
    if (cur.kind === "exit") return void this.send({ type: "travel", params: { district: cur.target } });
    if (cur.kind === "leave") return void this.send({ type: "leave", params: {} });
    if (cur.kind === "here") return void this.host.open("place", undefined);
  }

  /**
   * Dialogue with a person: walking up to them is `approach` (§7.1, no time passes), so the view's
   * `here.person` names them and their trade; then who they are and the talk topics (§7.1).
   */
  /** An open place (a market, a landing: no door), which the player steps into and out of on his tile. */
  private doorless(place: string): boolean {
    const p = this.grid?.places.get(place);
    return !!p && !p.door && !this.inside;
  }

  async openDialogue(person: string, expression: Expression = "neutral", text?: string, first?: ActionRequest) {
    const v0 = this.store.view;
    // §5.0 rule 2: talking never moves the player; held walking keys are let go
    this.keys.clear();
    this.player.path = [];
    this.pendingInteract = null;
    this.talkingTo = person;
    try { await this.openTalk(person, expression, text, v0, first); } finally { this.talkingTo = null; }
  }

  private async openTalk(person: string, expression: Expression, text: string | undefined, v0: View | null, first?: ActionRequest) {
    // §5.3 reach: step into or out of an open place (which keeps the tile), never through a door
    if (v0 && !this.frozen) {
      const r = reachToTalk(v0, person, (id) => this.doorless(id), (id) => this.store.nameOf(id), this.store.person(person)?.sex === "f" ? "f" : "m");
      if (!r.ok) { this.thought(r.line); return; }
      for (const step of r.steps) await this.send(step);
    }
    const v1 = this.store.view;
    const approach = !!v1 && !this.frozen && v1.player.with_person !== person && targetOffers(v1, person, "approach");
    tracer.person("approached", person);
    // an empty `says` is nothing said: his greeting comes with `approach` (engine §17.4.1)
    const says = !approach && this.store.view?.here.person?.id === person ? this.store.view.here.person.says || null : null;
    // B11: one transcript per conversation, kept across a side view (tablet, codex, person card) and
    // its closing; a new one when he talks to someone else or comes back after leaving
    if (this.transcript.person !== person || approach) this.transcript = { person, lines: [] };
    const lines = this.transcript.lines;
    const env: TalkEnv = {
      store: this.store,
      send: (a, panel) => this.send(a, panel),
      // §5.0 rule 2: another list in place; the band is opened once
      show: (choices, t, refresh?: () => Choice[]) => {
        const params = { person, text: t ?? text ?? says ?? "", description: false, expression, choices, refresh, transcript: lines };
        if (!this.host.reshow("dialogue", params)) this.host.open("dialogue", params);
      },
      open: (panel, params) => this.host.open(panel, params, "dialogue"),
      close: () => this.host.close("dialogue"),
    };
    // the main list follows the view: after showing the king's tablet, paying the toll comes first
    const main = () => talkChoices(env, person);
    (env.show as (c: Choice[], t?: string, r?: () => Choice[]) => void)(main(), undefined, main);
    // the band is open before he greets, so his greeting is its first line
    if (approach) await this.send({ type: "approach", params: { person } });
    // a here verb said to someone (the hand-over of an errand): said in the conversation, so its words
    // are its first lines and never a silent click (§5.4)
    if (first) {
      try { await this.send(first, "dialogue"); } catch { /* inline */ }
      (env.show as (c: Choice[], t?: string, r?: () => Choice[]) => void)(main(), undefined, main);
    }
  }

  /**
   * Send one action. Shows the scribe-writing state, then the new view and the events in order.
   * Errors: inline in the panel named by `panel` (if open), otherwise a notice card; the state is
   * unchanged. Unreachable server: actions are disabled while the banner retries.
   */
  async send(a: ActionRequest, panel?: string): Promise<GameReply | null> {
    const id = this.store.gameId;
    if (!id || this.store.ui.busy) return null;
    if (!this.store.ui.online) {
      this.thought("Connection lost; the scribe will be back when it returns.");
      return null;
    }
    this.store.setUi({ busy: true });
    document.body.classList.add("scribe-writing");
    try {
      const r = await this.api.act(id, { ...a, expect_seq: this.store.seq });
      const prev = this.store.view;
      this.store.setView(r.game_id, r.seq, r.view);
      this.applyView(prev, r.view);
      this.host.update();
      this.store.noteEvents(r.events ?? []);
      this.dawnWord(r.events ?? []);
      if (r.events?.length) void this.queue.push(r.events);
      return r;
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "error", String(e));
      const line = errorLine(err, a.type).line;
      if (panel && this.host.isOpen(panel)) {
        // inline in the panel, which stays open; state unchanged (§10)
        this.host.showError(panel, line, err.notImplemented || err.unreachable ? undefined : () => void this.send(a, panel));
        throw err;
      }
      // §5.0 rule 7: a refusal with no view open is the player's own thought, and a line of the log
      this.thought(line);
      if (err.code === "stale") void this.reload();
      return null;
    } finally {
      this.store.setUi({ busy: false });
      document.body.classList.remove("scribe-writing");
    }
  }

  async reload() {
    const id = this.store.gameId;
    if (!id) return;
    const r = await this.api.game(id);
    const prev = this.store.view;
    this.store.setView(r.game_id, r.seq, r.view);
    this.applyView(prev, r.view);
  }

  /** Present the opening events of a new game (or none on resume). */
  /** Present events (a panel's reply, or the opening of a game, whose first morning's word waits in the today spot, §5.0 rule 8). */
  presentEvents(events: readonly GameEvent[], opening = false) { this.store.noteEvents(events); this.dawnWord(events, !opening); return this.queue.push(events); }

  /** The word of the day at dawn (§5.0 rule 1): one sentence, kept as today's in the strip. */
  private dawnWord(events: readonly GameEvent[], show = true) {
    if (!events.some((e) => e.type === "day_began")) return;
    const v = this.store.view;
    if (!v) return;
    const first = !this.toldCalendar && v.time.date_day !== 1;
    if (first) this.toldCalendar = true;
    this.today = wordOfDay(v.time.date_day, events, first);
    if (show) this.word.show(this.today, this.frozen);
  }

  /** Show today's sentence again (the strip's today spot). */
  showToday() { if (this.today) this.word.show(this.today, this.frozen); }

  /** A line of the log, said in the current watch. */
  private logLine(text: string) {
    const v = this.store.view;
    if (!v || !text) return;
    if (this.log.add(text, { key: `${v.time.year}/${v.time.month}/${v.time.date_day}/${v.time.watch}`, label: `The ${v.time.date_day}${[, "st", "nd", "rd"][v.time.date_day % 10 > 3 || [11, 12, 13].includes(v.time.date_day) ? 0 : v.time.date_day % 10] ?? "th"}, ${v.time.watch}` })) noteShown(text, "log");
    this.ui.live.textContent = "";
    requestAnimationFrame(() => (this.ui.live.textContent = text));
  }

  /** The player's own thought above his head (one line that fades), and the log (§5.0 rule 7). */
  thought(text: string) {
    // under a view that covers the city the thought is the word line, which stays in view (§5.0 rule 1)
    if (this.host.modal) { this.word.show(text, this.frozen); noteShown(text, "word"); return void this.logLine(text); }
    const pp = posOf(this.player);
    this.bubbles.say("", text, (pp.x + 0.5) * T, pp.y * T - 24, true, readingMs(text));
    noteShown(text, "line");
    this.logLine(text);
  }

  /** A door's answer: one line above the door, and the log (§5.3). */
  private atDoor(place: string, text: string) {
    const pi = this.grid?.places.get(place);
    const at = pi?.door ?? pi?.at;
    if (at) this.bubbles.say("", text, (at.x + 0.5) * T, at.y * T - 10, false, readingMs(text)).el.dataset.id = "line";
    noteShown(text, "line");
    this.logLine(text);
  }

  /** The first act (a step, a key, a click) lets the opening thought fade (§7). */
  private firstAct() {
    for (const [id, b] of this.lessonBubbles) if (b.until === null && id === "lesson.arrival") b.until = performance.now() + 600;
  }

  // ---------------------------------------------------------------- presenters (§7.2)

  private async present(_p: Presenter, e: GameEvent): Promise<void> {
    const pr = presentation(e);
    switch (pr.kind) {
      case "ignore":
        return;
      case "frame":
        if (pr.blackout) await this.blackout(e.type === "month_began");
        return;
      case "vignette":
        // a way that crossed the night says so in the player's own thought (engine §6 travel)
        if ((e.data as { night?: boolean } | undefined)?.night) this.thought(e.text);
        return this.vignette();
      case "log":
        // the world's news: the log; folded into the word of the day at dawn; a watch's line is the word line
        if (e.type === "ambient") this.word.show(e.text, this.frozen);
        this.logLine(e.text);
        return;
      case "thought":
        return void this.thought(e.text);
      case "door": {
        const place = (e.data as { place?: string }).place ?? "";
        return void this.atDoor(place, e.text);
      }
      case "speech":
        if (e.type === "lesson") return this.lesson(pr.lesson ?? "", e.text);
        // words of the person the player is talking to are a line of the conversation (§5.4)
        if (pr.person && this.host.deliver("dialogue", e)) return;
        // a lesson still read above him is not talked over (§7 lessons and speakers): the log only
        if (!(pr.person && [...this.lessonBubbles.values()].some((b) => b.el.isConnected && !!b.el.dataset.speaker && b.el.dataset.speaker === this.speakerFor(pr.person)?.id && lessonHolds({ lesson: b.el.dataset.lesson, until: b.until }, performance.now())))) this.speak(pr.person, e.text);
        this.logLine(e.text);
        return;
      case "learned":
        if (e.type !== "codex_unlocked") this.learn(`learned:${e.type}:${this.store.ui.learned.length}`, e.text);
        this.ui.glow(true);
        this.logLine(e.text);
        return;
      case "card": {
        // a townsperson's request taken, done, refused or lapsed (§5.4): in the talk when it is with him, else the log
        if (pr.card === "request") {
          if (this.host.deliver("dialogue", e)) return;
          return void this.logLine(e.text);
        }
        // a favour used: the line of the view it served (trade, court), or of the open talk, else the log
        if (pr.card === "favour") {
          for (const panel of ["trade", "court", "tablet", "dialogue"]) if (this.host.deliver(panel, e)) return;
          return void this.logLine(e.text);
        }
        // the here view on entering a place (§5.0 rule 1: the view that answers what he did), unless he went in to talk
        if (pr.card === "place" && e.type === "entered") {
          // engine §16 the homecoming is a conversation: the one who greets him there, not the here view
          const greeter = (e.data as { greeted_by?: string } | undefined)?.greeted_by;
          if (greeter && !this.talkingTo && this.store.view?.player.with_person === greeter) { void this.openDialogue(greeter); return; }
          if (!this.talkingTo && this.host.has("place") && !this.host.isOpen("dialogue")) this.host.open("place", undefined);
          return;
        }
        if (pr.card === "person") return;
        // a result line in the open view when there is one (trade, ledger, commissions, tablet, the talk), else the log
        const panel = pr.card === "trade" ? "trade" : pr.card === "ledger" ? "credit" : pr.card === "commission" ? "commissions" : pr.card === "tablet" ? "tablet" : null;
        if (panel && this.host.deliver(panel, e)) return;
        if (this.host.deliver("place", e)) return;
        if (pr.card === "commission") this.ui.glow(true);
        return void this.logLine(e.text);
      }
      case "panel": {
        if (this.host.deliver(pr.panel, e)) return;
        if (!this.host.has(pr.panel)) return void this.logLine(e.text);
        // a tablet given in a conversation is shown in its transcript (§5.4), not opened by itself
        if (pr.panel === "tablet" && this.host.isOpen("dialogue")) {
          const ev = { ...e, data: { ...(e.data ?? {}), person: this.store.view?.player.with_person ?? undefined } } as GameEvent;
          if (this.host.deliver("dialogue", ev)) return;
        }
        // §7.2: a tablet that comes while another view is being read is said, not opened over it
        if (pr.panel === "tablet" && this.host.any && !this.host.isOpen("tablet")) return void this.thought(e.text);
        const params: Record<string, unknown> = { ...pr.params, event: e };
        // §5.0 rule 1: a view the reply opens over another returns to it when closed
        const under = this.host.top?.spec.id;
        this.host.open(pr.panel, params, under && under !== pr.panel ? under : undefined);
        if (!pr.modal) return;
        await new Promise<void>((res) => {
          const check = () => (this.host.isOpen(pr.panel) ? setTimeout(check, 200) : res());
          check();
        });
      }
    }
  }

  private learn(id: string, text: string) {
    const list = this.store.ui.learned;
    if (list.some((l) => l.id === id)) return;
    this.store.setUi({ learned: [{ id, text, fresh: true }, ...list] });
  }

  /** Who says a lesson: the named speaker within 8 tiles, else the nearest person, else a thought (§7). */
  private speakerFor(speaker: string | null): Person | null {
    // §7: the speaker when near, else nobody: a thought above the player, never a stranger's words
    const pp = posOf(this.player);
    const near = [...this.people.values()].filter((p) => p.visible).map((p) => ({ p, id: p.id, role: this.store.person(p.id)?.role ?? "", d: Math.hypot(posOf(p.w).x - pp.x, posOf(p.w).y - pp.y) })).filter((x) => x.d <= SPEAK_RANGE);
    const id = speakerAmong(speaker, near);
    return near.find((x) => x.id === id)?.p ?? null;
  }

  /** One line above the speaker's head (a thought above the player when nobody is near), that fades (§5.0 rule 1). */
  private speak(person: string | null, text: string, stay = false): Bubble {
    const sp = this.speakerFor(person);
    const ms = stay ? null : readingMs(text);
    noteShown(text, "line");
    if (sp) {
      const pos = posOf(sp.w);
      const b = this.bubbles.say(this.store.nameOf(sp.id), text, (pos.x + 0.5) * T, pos.y * T - 22, false, ms);
      b.el.dataset.id = "line";
      b.el.dataset.speaker = sp.id;
      return b;
    }
    const pp = posOf(this.player);
    const b = this.bubbles.say("", text, (pp.x + 0.5) * T, pp.y * T - 24, true, ms);
    b.el.dataset.id = "line";
    return b;
  }

  /**
   * A lesson is spoken in the world (§5.0 rule 1, §7): a line of the open conversation when its
   * speaker is in it, else one line above the speaker's head (the opening thought stays until the
   * first act); it is acknowledged at once and its reminder goes to "What I have learned".
   */
  private lesson(id: string, text: string) {
    if (!id || this.lessonBubbles.has(id)) return;
    // a lesson that arrives under a view over the city (a rite, a scene) waits until it closes:
    // its line would be hidden and fade unread (plans/first-day-for-real: S1's bedtime lesson)
    const talking = this.store.view?.player.with_person ?? null;
    if (["rite", "court", "combat", "ending"].some((x) => this.host.isOpen(x))) {
      if (!this.heldLessons.some((x) => x.id === id)) this.heldLessons.push({ id, text });
      return;
    }
    this.lessonsSpoken++;
    const l = this.store.lesson(id);
    // (a lesson shown again on resume has its content text: a price slot is said plainly)
    const words = (text || l?.text || "").replace(/\{price:[^}]+\}/g, "a few grains");
    const speaker = l?.speaker ?? null;
    // §5.0 rule 1 / B10: in an open conversation a lesson is a line of it, said by the person talked to
    const inTalk = !!talking && this.host.deliver("dialogue", { type: "said", text: words, data: { person: talking } } as unknown as GameEvent);
    tracer.rec("lesson", { id, shown: true, text: words });
    if (!inTalk) {
      // a second lesson of the same speaker while the first is read joins it in the same line, read for longer
      // (§7 lessons and speakers: one line per speaker, never talked over)
      const sid = this.speakerFor(speaker)?.id;
      const before = sid ? [...this.lessonBubbles.values()].find((x) => x.el.isConnected && x.el.dataset.speaker === sid && lessonHolds({ lesson: x.el.dataset.lesson, until: x.until }, performance.now())) : undefined;
      if (before) {
        before.el.append(document.createElement("br"), ...renderUnits(this.store, words));
        if (before.until !== null) before.until += readingMs(words);
        this.lessonBubbles.set(id, before);
        this.logLine(words);
        if (l) this.learn(id, l.reminder);
        this.ui.glow(true);
        if (!this.frozen && !this.acks.includes(id)) this.acks.push(id);
        return;
      }
      const b = this.speak(speaker, words, id === "lesson.arrival");
      b.el.dataset.lesson = id;
      // the measure words in a lesson carry their gloss, like everywhere else (§9)
      for (const n of [...b.el.childNodes]) if (n.nodeType === Node.TEXT_NODE && n.textContent) n.replaceWith(...renderUnits(this.store, n.textContent));
      this.lessonBubbles.set(id, b);
    } else this.lessonBubbles.set(id, { el: document.createElement("div"), wx: 0, wy: 0, until: 0 });
    this.logLine(words);
    if (l) this.learn(id, l.reminder);
    this.ui.glow(true);
    // acknowledged at once (shot mode leaves a pending lesson as the manifest set it)
    if (!this.frozen && !this.acks.includes(id)) this.acks.push(id);
  }

  /** Lessons still pending in the view (on resume) are shown again until acknowledged. */
  private syncLessons(v: View) {
    const pending = new Set(v.lessons_pending.map((l) => l.id));
    // an acknowledged lesson keeps its line until it fades; it is only forgotten here
    for (const id of [...this.lessonBubbles.keys()]) if (!pending.has(id) && !this.acks.includes(id)) {
      const b = this.lessonBubbles.get(id)!;
      if (!b.el.isConnected) this.lessonBubbles.delete(id);
    }
    for (const l of v.lessons_pending) {
      const c = this.store.lesson(l.id);
      if (c && !this.lessonBubbles.has(l.id)) this.lesson(l.id, c.text);
    }
  }

  /** Black fade with the new date in the frame, 1 s (§11). */
  async blackout(newMonth = false) {
    const v = this.store.view;
    if (!v) return;
    const el = this.ui.blackout;
    const months = this.store.content?.months ?? [];
    // a new month also says its weather in words (§11; bundle months[].weather_text)
    const weather = newMonth ? months.find((m) => m.number === v.time.month)?.weather_text ?? "" : "";
    el.replaceChildren(h("div", { class: "bo-date", text: formatDate(v.time, months) }), ...(weather ? [h("p", { class: "bo-weather", text: weather })] : []));
    el.setAttribute("data-on", "");
    await new Promise((r) => setTimeout(r, (this.store.ui.reducedMotion ? 600 : 1000) + (weather ? 600 : 0)));
    el.removeAttribute("data-on");
  }

  /** District vignette: a skyline strip in grade colours, 1.2 s (§2.11). */
  async vignette() {
    const v = this.store.view, g = this.grid;
    if (!v || !g || this.frozen) return;
    const el = this.ui.vignette;
    el.replaceChildren();
    const c = document.createElement("canvas");
    const label = document.createElement("div");
    label.className = "label";
    label.textContent = g.name;
    el.append(c, label);
    el.setAttribute("data-on", "");
    skylineCanvas(c, { key: g.id, silhouette: 0.75, tone: gradeFor(v.time.watch, v.time.weather.kind).colour, sky: vignetteSky(v.time.watch, v.time.weather.kind), rain: false, t: 0, horizon: 0.7, river: false, ziggurat: true });
    await new Promise((r) => setTimeout(r, 1200));
    el.removeAttribute("data-on");
  }

  nearbyItems(): NearbyItem[] {
    const p = this.player;
    return this.allTargets()
      .map((t) => ({ t, d: Math.min(...t.tiles.map((c) => Math.hypot(c.x - p.tx, c.y - p.ty))) }))
      .sort((a, b) => a.d - b.d)
      .map(({ t }) => ({
        label: t.label,
        run: () => {
          if (t.kind === "person" && Math.max(Math.abs(t.tiles[0].x - p.tx), Math.abs(t.tiles[0].y - p.ty)) > 1) {
            const pos = t.tiles[0];
            this.walkToWorld((pos.x + 0.5) * T, (pos.y + 0.5) * T);
            return;
          }
          this.current = t;
          this.interact();
        },
      }));
  }

  /**
   * The boat shot (§7 shot 2): a boat poled along the water to the landing where the player
   * stands, about 4 s; any key skips. Resolves when control is handed over.
   */
  playOpening(): Promise<void> {
    const g = this.grid;
    if (!g) return Promise.resolve();
    const land = { x: this.player.tx, y: this.player.ty };
    // the nearest water tile to the player's landing, then a straight run of water up-stream
    let water: Pt | null = null, bd = Infinity;
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      if (cellAt(g, x, y)?.tile !== "water") continue;
      const d = Math.hypot(x - land.x, y - land.y);
      if (d < bd) { bd = d; water = { x, y }; }
    }
    if (!water) return Promise.resolve();
    let col = water.x;
    while (col > 0 && cellAt(g, col - 1, water.y)?.tile === "water" && col > water.x - 2) col--;
    const to = { x: col + (water.x > col ? 1 : 0), y: water.y };
    let fy = to.y;
    while (fy > 0 && cellAt(g, to.x, fy - 1)?.tile === "water" && to.y - fy < 12) fy--;
    const from = { x: to.x, y: fy };
    return new Promise((res) => {
      this.opening = { k: this.store.ui.reducedMotion ? 1 : 0, from, to, done: res };
      this.camInit = false;
    });
  }

  skipOpening() { if (this.opening) this.opening.k = 1; }
  get inOpening() { return !!this.opening; }

  private endOpening() {
    const o = this.opening;
    this.opening = null;
    this.youAt = this.t;
    this.camInit = this.store.ui.reducedMotion ? false : true;
    o?.done();
  }

  /** Put the player on a tile (shot mode, opening). */
  placePlayer(p: Pt) {
    this.player = walker(p);
    this.camInit = false;
  }

  /** The playtest hook's read of the walking game (§11 `window.__ur`). */
  testState() {
    const p = this.player;
    return {
      district: this.grid?.id ?? null,
      inside: this.inside,
      x: p.tx, y: p.ty,
      moving: p.k < 1 || p.path.length > 0 || !!this.pendingInteract,
      opening: !!this.opening,
      idle: this.queue.idle && !this.store.ui.busy && !this.opening && p.k >= 1 && !p.path.length && !this.pendingInteract,
      prompt: this.current ? { key: this.current.key, kind: this.current.kind, target: this.current.target, label: this.current.label } : null,
      in_reach: this.targets.map((t) => t.key),
      targets: this.allTargets().map((t) => ({ key: t.key, kind: t.kind, target: t.target, label: t.label, tiles: t.tiles })),
      bubbles: [...document.querySelectorAll("#overlay .bubble")].map((b) => b.textContent ?? ""),
      lessons_shown: this.lessonsSpoken,
      // every figure drawn: who, on which tile, in view of the player or inside (§2.8)
      figures: [...this.people.values()].map((q) => ({ id: q.id, x: q.w.tx, y: q.w.ty, visible: q.visible, room: q.room, act: q.spec.act, prop: q.prop ?? null })),
    };
  }

  /**
   * The tiles to walk from the player to stand next to a target (a person, place, exit or the
   * way out), as walking by click would; null when it cannot be reached. Moves nothing.
   */
  routeTo(target: string, onto = false): Pt[] | null {
    const g = this.grid;
    if (!g) return null;
    const t = this.allTargets().find((x) => x.target === target || x.key === target);
    if (!t) return null;
    const start = { x: this.player.tx, y: this.player.ty };
    let best: Pt[] | null = null;
    for (const goal of t.tiles) {
      const adj = (onto ? [goal] : [goal, ...[[0, 1], [1, 0], [-1, 0], [0, -1], [1, 1], [-1, 1], [1, -1], [-1, -1]].map(([dx, dy]) => ({ x: goal.x + dx, y: goal.y + dy }))])
        .filter((q) => (onto || canWalk(g, q.x, q.y, this.inside)) && !(t.kind === "person" && q.x === goal.x && q.y === goal.y));
      for (const a of adj) {
        const path = findPath(g, start, a, this.inside);
        if (path && (!best || path.length < best.length)) best = path;
      }
    }
    // the route starts on the player's own tile, then one tile a step
    return best ? [start, ...best] : null;
  }

  personTile(id: string): Pt | null {
    const p = this.people.get(id);
    return p ? { x: p.w.tx, y: p.w.ty } : null;
  }

  get peopleIds() { return [...this.people.keys()]; }
  get watch() { return this.lastWatch; }
}

export { PLAYER_SPEC };

/** Cycles a second of each idle act (§2.8): quick hands for mending and grinding, slow for leaning. */
function actRate(a: FigureSpec["act"]): number {
  switch (a) {
    case "mend": case "grind": case "write": case "music": return 0.9;
    case "sweep": case "dig": case "haul": case "play": case "stir": return 0.6;
    case "lean": case "rest": case "pray": case "beg": return 0.12;
    default: return 0.3;
  }
}

/** The next district on the walking road from one district to another (content exits), or null. */
function nextDistrict(store: Store, from: string, to: string): string | null {
  const prev = new Map<string, string>([[from, ""]]);
  const q = [from];
  while (q.length) {
    const d = q.shift()!;
    if (d === to) break;
    for (const x of store.district(d)?.exits ?? []) if (!prev.has(x.to)) { prev.set(x.to, d); q.push(x.to); }
  }
  if (!prev.has(to)) return null;
  let d = to;
  while (prev.get(d) && prev.get(d) !== from) d = prev.get(d)!;
  return d;
}
