// The drawn city (docs/client/README.md §2, §11 render loop): the cached ground layer per district,
// month and weathering stage; wall shadows per watch; per-row strips of everything with height so
// figures interleave north to south (§2.3); then ambient motion, weather, the grade and lamp glows.

import { ambientEmitters, type Emitter } from "./ambient/emitters.ts";
import { boat, bird, cloudShadows, dove, dustHaze, egret, glow, kite, lampGlow, lampSpill, mistBand, puddleRings, rain, ripples, smoke, washing, type View2D } from "./ambient/effects.ts";
import { drawAnimal, type AnimalKind } from "./figures/animals.ts";
import { drawFigure, type Pose } from "./figures/people.ts";
import type { FigureSpec } from "./figures/spec.ts";
import { processionLoop } from "./figures/crowd.ts";
import { gradeFor, isDaylight, mistOn, shadowOffset, type SeasonState } from "./light.ts";
import { T } from "./map/camera.ts";
import { cellAt, cellTile, idx, type Grid, type Pt } from "./map/grid.ts";
import { alpha, mix, mixT, outlineOf, tok } from "./palette.ts";
import { fnv1a, frange, rngFor } from "./rng.ts";
import { buildEnv, type TileEnv } from "./tiles/env.ts";
import { groundBase, groupOf, heightOf, plotStage, palmCrown, palmGeom, reedClump, SHADOW_KINDS, TILE_RENDERERS } from "./tiles/draw.ts";
import { houseTall, HOUSE_H } from "./tiles/house.ts";
import { drawSign, placeSigns, type PlacedSign } from "./tiles/signart.ts";
import { Pen } from "./tiles/pen.ts";
import { computeVariants, type Variants } from "./tiles/variation.ts";
import { drawZiggurat, zigLight, zigStages } from "./tiles/ziggurat.ts";

export interface Actor {
  id: string;
  spec: FigureSpec;
  /** feet in world px */
  x: number;
  y: number;
  pose: Pose;
  player?: boolean;
  /** what he carries in the festival procession (§2.10), drawn with him */
  prop?: ProcessionProp;
}

/** The procession's things (§2.10), each carried by a named person who walks in it. */
export type ProcessionProp = "standard" | "drum" | "lyre" | "bearer" | "lamb" | "basket" | "priest";

export interface SceneState {
  watch: string;
  /** previous watch and cross-fade progress 0-1 (1 = fully the current watch) */
  fromWatch: string | null;
  fade: number;
  weatherKind: string;
  rain: boolean;
  tags: readonly string[];
  festival: boolean;
  /** a festival morning in the precinct or old quarter: the procession walks its loop (§2.10), carried by named people (actors with a `prop`) */
  procession: boolean;
  t: number;
  reduced: boolean;
  actors: Actor[];
  /** scripted boats (the opening): world px of the hull's waterline centre; the player rides in the bow */
  boats?: { x: number; y: number; dir: 1 | -1; vertical: boolean; player: FigureSpec | null; crew?: FigureSpec[] }[];
  /** door cells (indices) with lamplight spilling out (evening, night; occupied) */
  litDoors: number[];
  quality: number;
}

const EXT = 84; // strip height above its row (palms are the tallest)
const BELOW = 8;

interface Animal { kind: AnimalKind; x: number; y: number; dir: 1 | -1; key: string; wander: number }
interface Palm { x: number; y: number; tx: number; ty: number; sprite: HTMLCanvasElement | null; phase: number }
interface Reed { x: number; y: number; sprite: HTMLCanvasElement | null; phase: number }

export class CityRenderer {
  readonly ctx: CanvasRenderingContext2D;
  g: Grid | null = null;
  env: TileEnv | null = null;
  private variants: Variants | null = null;
  private key = "";
  private cs = 1;
  private ground: HTMLCanvasElement | null = null;
  private strips: (HTMLCanvasElement | null)[] = [];
  private signs: PlacedSign[] = [];
  private shadows = new Map<string, HTMLCanvasElement>();
  private zigSprite: { c: HTMLCanvasElement; x: number; y: number } | null = null;
  private emitters: Emitter[] = [];
  private animals: Animal[] = [];
  private floor: { x: number; y: number; R: number } | null = null;
  private yardTrees: { x: number; y: number; seed: number }[] = [];
  private shadufs: { x: number; y: number; seed: number }[] = [];
  /** the festival's processional way (§2.10) */
  procLoop: Pt[] | null = null;
  private festDoors: { x: number; y: number; lamps: boolean }[] = [];
  private festAltars: { x: number; y: number }[] = [];
  /** garland poles along the processional way, in pairs strung across it, and strewn petals */
  private festPoles: { ax: number; ay: number; bx: number; by: number }[] = [];
  private festPetals: { x: number; y: number; c: 0 | 1 | 2 }[] = [];
  /** court hearths: smoke at the cooking watches, a lamp by them at evening and night */
  private hearths: Pt[] = [];
  private palms: Palm[] = [];
  private reeds: Reed[] = [];
  private waterCells: Pt[] = [];
  private puddleSpots: Pt[] = [];
  dpr = 1;
  cssW = 0;
  cssH = 0;

  constructor(readonly canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext("2d", { alpha: false })!;
  }

  resize(cssW: number, cssH: number, dpr: number) {
    this.cssW = cssW;
    this.cssH = cssH;
    this.dpr = dpr;
    const w = Math.max(1, Math.round(cssW * dpr)), h = Math.max(1, Math.round(cssH * dpr));
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
  }

  /** (Re)build caches when the district, season stage, faded place, shutters or scale change. */
  setDistrict(g: Grid, season: SeasonState, faded: string | null, shutters: boolean, scale: number, placeSigns: ReadonlyMap<string, string | null> = new Map()) {
    const cs = Math.min(2.5, Math.max(1, scale));
    const key = [g.id, season.key, faded, shutters, cs, placeSigns.size].join("#");
    if (key === this.key) return;
    const sameDistrict = this.g?.id === g.id;
    this.key = key;
    this.g = g;
    if (!sameDistrict || !this.variants) this.variants = computeVariants(g);
    this.env = buildEnv(g, season, faded, shutters, this.variants, placeSigns);
    this.cs = cs;
    this.shadows.clear();
    this.buildGround();
    this.buildStrips();
    this.buildZiggurat();
    if (!sameDistrict) {
      this.emitters = ambientEmitters(g);
    }
    this.buildLiving();
  }

  private canvasFor(w: number, h: number) {
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.ceil(w * this.cs));
    c.height = Math.max(1, Math.ceil(h * this.cs));
    return c;
  }

  private buildGround() {
    const g = this.g!, e = this.env!;
    const c = this.canvasFor(g.w * T, g.h * T);
    const ctx = c.getContext("2d")!;
    ctx.scale(this.cs, this.cs);
    const p = new Pen(ctx, this.cs);
    p.rect(0, 0, g.w * T, g.h * T, mix(tok("earth-trodden"), tok("mudbrick-shade"), 0.3));
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) groundBase(p, e, x, y);
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const k = cellTile(g, x, y);
      (TILE_RENDERERS[k] ?? TILE_RENDERERS.unknown).ground(p, e, x, y);
      // exits: a worn path marker
      const cell = cellAt(g, x, y)!;
      if (cell.exit) {
        p.begin().ellipse(x * T + 16, y * T + 16, 11, 7).fill(alpha(tok("dust"), 0.55));
        for (let k2 = 0; k2 < 3; k2++) p.begin().ellipse(x * T + 10 + k2 * 6, y * T + 15 + (k2 % 2) * 3, 1.6, 1).fill(alpha(tok("mudbrick-deep"), 0.5));
      }
    }
    this.contactShadows(p);
    this.ground = c;
    // puddle spots for rain rings, water cells for ripples
    this.waterCells = [];
    this.puddleSpots = [];
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const k = cellTile(g, x, y);
      if (k === "water") this.waterCells.push({ x, y });
      if ((k === "street" || k === "alley") && rngFor(`${g.id}:pud:${x}:${y}`)() < 0.25) this.puddleSpots.push({ x: x * T + 16, y: y * T + 18 });
    }
  }

  /**
   * Contact shadows: every wall that rises from the street darkens the ground at its foot, below
   * south faces and beside east faces, at every watch (§3.1: buildings stand on the street).
   */
  private contactShadows(p: Pen) {
    const g = this.g!, e = this.env!;
    const ctx = p.ctx;
    const tall = (x: number, y: number) => {
      const grp = groupOf(e, x, y);
      return grp !== null && grp !== "zig" && !(grp === "house" && e.faded && cellTile(g, x, y) === "roof" && g.regionOf[idx(g, x, y)] === e.faded);
    };
    const col = tok("bitumen");
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      if (tall(x, y)) continue;
      const k = cellTile(g, x, y);
      if (k === "water" || k === "bridge") continue;
      const X = x * T, Y = y * T;
      if (tall(x, y - 1)) {
        const gr = ctx.createLinearGradient(0, Y, 0, Y + 9);
        gr.addColorStop(0, alpha(col, 0.34).css());
        gr.addColorStop(1, alpha(col, 0).css());
        ctx.fillStyle = gr;
        ctx.fillRect(X, Y, T, 9);
      }
      if (tall(x - 1, y)) {
        const gr = ctx.createLinearGradient(X + 3, 0, X + 12, 0);
        gr.addColorStop(0, alpha(col, 0.3).css());
        gr.addColorStop(1, alpha(col, 0).css());
        ctx.fillStyle = gr;
        ctx.fillRect(X, Y - (tall(x - 1, y - 1) ? 0 : 6), 12, T + (tall(x - 1, y - 1) ? 0 : 6));
      }
    }
  }

  private buildStrips() {
    const g = this.g!, e = this.env!;
    this.strips = [];
    this.signs = placeSigns(e);
    const signRows = new Map<number, PlacedSign[]>();
    for (const sg of this.signs) {
      const r = Math.max(0, Math.min(g.h - 1, Math.floor(sg.y / T)));
      const list = signRows.get(r) ?? [];
      list.push(sg);
      signRows.set(r, list);
    }
    for (let y = 0; y < g.h; y++) {
      let any = signRows.has(y);
      for (let x = 0; x < g.w; x++) if (TILE_RENDERERS[cellTile(g, x, y)]?.tall) { any = true; break; }
      if (!any) { this.strips.push(null); continue; }
      const c = this.canvasFor(g.w * T, T + EXT + BELOW);
      const ctx = c.getContext("2d")!;
      ctx.scale(this.cs, this.cs);
      ctx.translate(0, -(y * T - EXT));
      const p = new Pen(ctx, this.cs);
      for (let x = 0; x < g.w; x++) {
        const k = cellTile(g, x, y);
        TILE_RENDERERS[k]?.tall?.(p, e, x, y);
      }
      for (const sg of (signRows.get(y) ?? []).sort((a, b) => a.y - b.y)) drawSign(p, sg);
      this.strips.push(c);
    }
  }

  private buildZiggurat() {
    const e = this.env!;
    this.zigSprite = null;
    if (!e.zig) return;
    const st = zigStages(e.zig);
    const x0 = st[0].x0 - 8, y0 = st[2].yTop - 30, x1 = st[0].x1 + 8, y1 = st[0].yBase + 8;
    const c = this.canvasFor(x1 - x0, y1 - y0);
    const ctx = c.getContext("2d")!;
    ctx.scale(this.cs, this.cs);
    ctx.translate(-x0, -y0);
    drawZiggurat(new Pen(ctx, this.cs), e.zig, this.g!.id);
    this.zigSprite = { c, x: x0, y: y0 };
  }

  private shadowFor(watch: string): HTMLCanvasElement | null {
    const off = shadowOffset(watch);
    if (!off || !this.g) return null;
    const hit = this.shadows.get(watch);
    if (hit) return hit;
    const g = this.g, e = this.env!;
    const c = this.canvasFor(g.w * T, g.h * T);
    const ctx = c.getContext("2d")!;
    ctx.scale(this.cs, this.cs);
    const p = new Pen(ctx, this.cs);
    const col = tok("bitumen");
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const k = cellTile(g, x, y);
      if (k === "alley" && watch !== "midday") p.rect(x * T, y * T, T, T, alpha(col, 0.6));
      if (k === "palm") {
        const pg = palmGeom(e, x, y);
        const f = pg.h / 16;
        p.begin().ellipse(pg.bx + off.dx * f * 0.9, pg.by + off.dy * f * 0.5 + 2, 13, 6).fill(col);
        continue;
      }
      if (!SHADOW_KINDS.has(k) || e.zigCells.has(idx(g, x, y))) continue;
      const grp = groupOf(e, x, y);
      if (k === "roof" && !grp) continue;
      const H = grp ? heightOf(grp) : k === "stela" ? 22 : k === "oven" ? 16 : k === "stall" ? 22 : 10;
      const f = H / 16;
      const dx = off.dx * f, dy = off.dy * f;
      const X = x * T, Y = y * T;
      p.begin().poly([X, Y, X + T, Y, X + T + dx, Y + dy, X + T + dx, Y + T + dy, X + dx, Y + T + dy, X, Y + T]).fill(col);
    }
    if (e.zig) {
      const st = zigStages(e.zig);
      const f = 96 / 16;
      const X0 = st[0].x0, X1 = st[0].x1, Y0 = e.zig.y0 * T, Y1 = st[0].yBase;
      p.begin().poly([X0, Y0, X1, Y0, X1 + off.dx * f, Y0 + off.dy * f, X1 + off.dx * f, Y1 + off.dy * f, X0 + off.dx * f, Y1 + off.dy * f, X0, Y1]).fill(col);
    }
    this.shadows.set(watch, c);
    return c;
  }

  private buildLiving() {
    const g = this.g!, e = this.env!;
    // palms and reeds sway from cached sprites
    this.palms = [];
    this.reeds = [];
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const k = cellTile(g, x, y);
      if (k === "palm") {
        const pg = palmGeom(e, x, y);
        const c = this.canvasFor(64, 52);
        const ctx = c.getContext("2d")!;
        ctx.scale(this.cs, this.cs);
        ctx.translate(32, 22);
        palmCrown(new Pen(ctx, this.cs), e, x, y);
        this.palms.push({ x, y, tx: pg.tx, ty: pg.ty, sprite: c, phase: rngFor(`${g.id}:sway:${x}:${y}`)() * 6.28 });
      } else if (k === "reed" && e.season.reeds !== "cut") {
        const c = this.canvasFor(32, 30);
        const ctx = c.getContext("2d")!;
        ctx.scale(this.cs, this.cs);
        reedClump(new Pen(ctx, this.cs), e, x, y, 16, 26);
        this.reeds.push({ x, y, sprite: c, phase: rngFor(`${g.id}:reed:${x}:${y}`)() * 6.28 });
      }
    }
    // animals from the emitters, the goats of open ground, the ox team at sowing
    this.animals = [];
    for (const em of this.emitters) {
      if (em.kind !== "animals") continue;
      const r = rngFor(`${g.id}:animal:${em.x}:${em.y}`);
      if (e.season.flood && cellTile(g, em.x, em.y) === "field" && e.plotLow[e.plotOf[idx(g, em.x, em.y)]]) continue;
      this.animals.push({ kind: em.sub as AnimalKind, x: em.x * T + frange(r, 8, 24), y: em.y * T + frange(r, 18, 28), dir: r() < 0.5 ? 1 : -1, key: `${em.x}:${em.y}`, wander: em.sub === "dog" ? 1 : 0 });
    }
    for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
      const k = cellTile(g, x, y);
      if (k === "open" && (e.v.choice[idx(g, x, y)]?.[2] ?? 1) === 0) this.animals.push({ kind: "goat", x: x * T + 18, y: y * T + 24, dir: 1, key: `goat:${x}:${y}`, wander: 0 });
    }
    // the life of the courts (§3.1): a tethered goat and the hearth; the people in them are the
    // named people the view puts there (§2.8: no anonymous figures)
    this.hearths = [];
    e.courtProps.forEach((pr, l) => {
      if (!pr) return;
      const at = (i: number) => ({ x: (i % g.w) * T, y: Math.floor(i / g.w) * T });
      if (pr.goat >= 0) { const a = at(pr.goat); this.animals.push({ kind: "goat", x: a.x + 21, y: a.y + 25, dir: l % 2 ? 1 : -1, key: `cgoat:${l}`, wander: 0 }); }
      if (pr.hearth >= 0) { const a = at(pr.hearth); this.hearths.push({ x: a.x + 16, y: a.y + 8 }); }
    });
    // festival dressing: temple doors and gates to garland, altars to smoke, places along the
    // processional way for the onlookers
    this.festDoors = []; this.festAltars = []; this.festPoles = []; this.festPetals = [];
    this.procLoop = /precinct|old/.test(g.id) ? processionLoop(g) : null;
    if (/precinct|old/.test(g.id)) {
      const tw = (x: number, y: number) => cellTile(g, x, y) === "temple_wall";
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const k = cellTile(g, x, y);
        if (k === "door" && (tw(x - 1, y) || tw(x + 1, y))) this.festDoors.push({ x: x * T + 16, y: y * T + T, lamps: tw(x - 1, y) && tw(x + 1, y) && fnv1a(`${g.id}:fl:${x}:${y}`) % 2 === 0 });
        if (k === "shrine") this.festAltars.push({ x: x * T + 16, y: y * T + 20 });
      }
      const rt = this.procLoop ? { loop: this.procLoop } : null;
      const open = (x: number, y: number) => ["street", "alley", "temple_court", "courtyard", "open"].includes(cellTile(g, Math.floor(x / T), Math.floor(y / T)) ?? "");
      if (rt) rt.loop.forEach((q, i) => {
        // petals strewn on the way, and every fourth step a pair of poles with a garland across
        const r0 = fnv1a(`${g.id}:petal:${i}`);
        for (let k = 0; k < 3; k++) this.festPetals.push({ x: q.x * T + 4 + ((r0 >>> (k * 4)) % 24), y: q.y * T + 8 + ((r0 >>> (k * 4 + 2)) % 20), c: ((r0 >>> k) % 3) as 0 | 1 | 2 });
        if (i % 4 === 2) {
          const n2 = rt.loop[(i + 1) % rt.loop.length];
          const horiz2 = n2.y === q.y;
          const ax = q.x * T + 16 + (horiz2 ? 0 : -28), ay = q.y * T + 26 + (horiz2 ? -26 : 0);
          const bx = q.x * T + 16 + (horiz2 ? 0 : 28), by = q.y * T + 26 + (horiz2 ? 26 : 0);
          if (open(ax, ay - 6) && open(bx, by - 6)) this.festPoles.push({ ax, ay, bx, by });
        }
      });
    }
    // shadufs: a water-lift on the canal bank where fields come down to the water
    this.shadufs = [];
    for (let y = 1; y < g.h - 1; y++) for (let x = 1; x < g.w - 1; x++) {
      if (this.shadufs.length >= 2 || cellTile(g, x, y + 1) !== "water" || cellTile(g, x, y) !== "field") continue;
      if (this.shadufs.some((q) => Math.abs(q.x - x * T) < 8 * T)) continue;
      if (fnv1a(`${g.id}:shaduf:${x}:${y}`) % 4 !== 0) continue;
      this.shadufs.push({ x: x * T + 14, y: y * T + 26, seed: x * 31 + y });
    }
    // the villas of the planned southern quarter keep a shade tree in their yards
    this.yardTrees = [];
    if (g.id === "district.fields") {
      const done = new Set<number>();
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const c = e.lots.courtOf[idx(g, x, y)];
        if (c < 0 || done.has(c) || cellTile(g, x, y) !== "courtyard") continue;
        if (cellTile(g, x + 1, y) !== "courtyard" || cellTile(g, x, y + 1) !== "courtyard") continue;
        done.add(c);
        this.yardTrees.push({ x: x * T + 14, y: y * T + 30, seed: x * 13 + y });
      }
    }
    // the threshing floor's centre, for the threshing team and the winnower at harvest
    this.floor = null;
    {
      let n = 0, sx = 0, sy = 0, x0 = 1e9, x1 = -1;
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) if (g.id === "district.fields" && cellTile(g, x, y) === "courtyard" && e.lots.courtOf[idx(g, x, y)] < 0) { n++; sx += x; sy += y; x0 = Math.min(x0, x); x1 = Math.max(x1, x); }
      if (n > 4) this.floor = { x: (sx / n + 0.5) * T, y: (sy / n + 0.5) * T, R: ((x1 - x0 + 1) * T) / 2 };
    }
    // month viii: an ox team yoked to its plough in each of the larger plots
    if (e.season.field === "ploughed" || e.season.field === "harvest" || e.season.field === "gold") {
      const acc = new Map<number, { n: number; sx: number; sy: number; minx: number; maxx: number }>();
      for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
        const pl = e.plotOf[idx(g, x, y)];
        if (pl < 0) continue;
        const a = acc.get(pl) ?? { n: 0, sx: 0, sy: 0, minx: x, maxx: x };
        a.n++; a.sx += x; a.sy += y; a.minx = Math.min(a.minx, x); a.maxx = Math.max(a.maxx, x);
        acc.set(pl, a);
      }
      const big = [...acc.entries()].filter(([, a]) => a.n >= 6 && a.maxx - a.minx >= 2).sort((p1, p2) => p1[0] - p2[0]);
      big.forEach(([pl, a]) => {
        const cx = (a.sx / a.n) * T + 16, cy = (a.sy / a.n) * T + 22;
        const span = Math.min(90, (a.maxx - a.minx - 1) * T);
        const stage = plotStage(e, pl);
        if (stage === "stubble" || (e.season.flood && e.plotLow[pl])) return;
        if (stage === "ploughed") this.animals.push({ kind: "ox_team", x: cx - span / 2, y: cy, dir: 1, key: `ox:${pl}`, wander: span });
      });
    }
  }

  /** World px of the street-side mouth of a door, where its lamplight spills out. */
  doorMouth(di: number): { x: number; y: number } {
    const g = this.g!, e = this.env!;
    const x = di % g.w, y = Math.floor(di / g.w);
    const H = groupOf(e, x, y) === "house" ? HOUSE_H : 24;
    switch (e.facing.get(di)) {
      case "N": return { x: x * T + 16, y: y * T - H - 2 };
      case "W": return { x: x * T - 2, y: y * T + 16 - H / 2 };
      case "E": return { x: x * T + T + 2, y: y * T + 16 - H / 2 };
      default: return { x: x * T + 16, y: y * T + 30 };
    }
  }

  /** Is there something tall drawn over the tile (x, y) (for the player's 40 % outline)? */
  hiddenAt(x: number, y: number): boolean {
    if (!this.g) return false;
    const e = this.env!;
    for (let dy = 1; dy <= 2; dy++) {
      const grp = groupOf(e, x, y + dy);
      if (grp && grp !== "zig" && !(e.faded && this.g.regionOf[idx(this.g, x, y + dy)] === e.faded)) return true;
    }
    return false;
  }

  /** Draw one frame. cam: world px of the view's top-left; zoom in css px per logical px. */
  draw(cam: { x: number; y: number; zoom: number }, st: SceneState) {
    const g = this.g, e = this.env;
    const ctx = this.ctx;
    const S = cam.zoom * this.dpr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.fillStyle = tok("night").css();
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
    if (!g || !e || !this.ground) return;
    ctx.setTransform(S, 0, 0, S, -cam.x * S, -cam.y * S);
    const p = new Pen(ctx, S);
    const W = g.w * T, H = g.h * T;
    const v: View2D = { x0: cam.x, y0: cam.y, x1: cam.x + this.cssW / cam.zoom, y1: cam.y + this.cssH / cam.zoom };
    const t = st.t;
    const wind = st.weatherKind === "wind";
    const raining = st.weatherKind === "rain" || st.weatherKind === "heavy_rain";
    const q = st.quality;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.ground, 0, 0, this.ground.width, this.ground.height, 0, 0, W, H);

    // wall shadows (cross-fading between watches)
    const sh = this.shadowFor(st.watch);
    const shPrev = st.fromWatch && st.fade < 1 ? this.shadowFor(st.fromWatch) : null;
    const shadowA = st.weatherKind === "cloud" || raining ? 0.14 : 0.25;
    if (sh) { ctx.globalAlpha = shadowA * (shPrev ? st.fade : 1); ctx.drawImage(sh, 0, 0, sh.width, sh.height, 0, 0, W, H); }
    if (shPrev) { ctx.globalAlpha = shadowA * (1 - st.fade); ctx.drawImage(shPrev, 0, 0, shPrev.width, shPrev.height, 0, 0, W, H); }
    ctx.globalAlpha = 1;

    // ground-level motion: ripples and rain rings
    const tw = q >= 3 ? 0 : t;
    for (const w of this.waterCells) {
      if (w.x * T > v.x1 || (w.x + 1) * T < v.x0 || w.y * T > v.y1 || (w.y + 1) * T < v.y0) continue;
      ripples(p, w.x, w.y, tw, wind, raining);
    }
    if (raining) for (const s of this.puddleSpots) if (s.x > v.x0 && s.x < v.x1 && s.y > v.y0 && s.y < v.y1) puddleRings(p, s.x, s.y, t, fnv1a(`${s.x}:${s.y}`));

    // collect the dynamic objects by row
    const rows: { y: number; draw: () => void }[][] = Array.from({ length: g.h + 2 }, () => []);
    const put = (footY: number, draw: () => void) => {
      const r = Math.max(0, Math.min(g.h + 1, Math.floor(footY / T)));
      rows[r].push({ y: footY, draw });
    };
    const inView = (x: number, y: number, m = 80) => x > v.x0 - m && x < v.x1 + m && y > v.y0 - m && y < v.y1 + m + 40;
    const sway = (phase: number, amp: number) => (st.reduced ? Math.sin(phase) * amp : Math.sin(t * 1.1 + phase) * amp) * (wind ? 2 : 1);

    for (const pm of this.palms) {
      if (!inView(pm.tx, pm.ty, 60)) continue;
      put(pm.y * T + 30, () => {
        const a = sway(pm.phase, 0.045);
        ctx.save();
        ctx.translate(pm.tx, pm.ty);
        ctx.rotate(a);
        ctx.drawImage(pm.sprite!, -32, -22, 64, 52);
        ctx.restore();
      });
    }
    for (const rd of this.reeds) {
      if (!inView(rd.x * T, rd.y * T, 40)) continue;
      put(rd.y * T + 28, () => {
        const a = sway(rd.phase, 0.08);
        ctx.save();
        ctx.translate(rd.x * T + 16, rd.y * T + 26);
        ctx.transform(1, 0, -a, 1, 0, 0);
        ctx.drawImage(rd.sprite!, -16, -26, 32, 30);
        ctx.restore();
      });
    }
    if (this.zigSprite) {
      const z = this.zigSprite;
      put(e.zig!.y1 * T + T - 1, () => { ctx.drawImage(z.c, z.x, z.y, z.c.width / this.cs, z.c.height / this.cs); zigLight(p, e.zig!, st.watch); });
    }
    const daylight = isDaylight(st.watch);
    // animals keep their places by day; at night only dogs and penned beasts
    for (const a of this.animals) {
      if (!inView(a.x, a.y)) continue;
      if (!daylight && a.kind !== "dog" && a.kind !== "sheep" && a.kind !== "buffalo") continue;
      let ax = a.x, dir = a.dir, walk: number | null = null;
      if (a.wander === 1 && !st.reduced) {
        const ph = (t * 0.15 + (fnv1a(a.key) % 100) / 100) % 1;
        const tri = ph < 0.5 ? ph * 2 : 2 - ph * 2;
        ax = a.x + (tri - 0.5) * 24;
        dir = ph < 0.5 ? 1 : -1;
        walk = (t * 1.6) % 1;
      }
      // an ox team stands yoked to its plough by the fresh furrow; nobody drives it unless a named
      // ploughman is there (§2.8: no anonymous figures), so it waits, flicking its tails
      if (a.kind === "ox_team") {
        ax = a.x + (a.wander || 90) * 0.4;
        put(a.y - 0.5, () => p.line(ax - 2, a.y - 1, ax - 40, a.y - 1, alpha(tok("mudbrick-deep"), 0.45), 1.6));
      }
      put(a.y, () => drawAnimal(p, a.kind, ax, a.y, dir, st.reduced ? 0 : t, walk));
    }
    // threshing at harvest: the yoked pair and its sledge stand on the floor among the sheaves (the
    // threshers are the named people the view puts there)
    const fl = this.floor;
    if (fl && daylight && (e.season.field === "harvest" || e.season.field === "stubble" || e.season.field === "gold") && inView(fl.x, fl.y, fl.R + 40)) {
      const ox = fl.x + fl.R * 0.3, oy = fl.y + fl.R * 0.1;
      put(oy, () => drawAnimal(p, "ox_team", ox, oy, -1, st.reduced ? 0 : t, null));
    }
    for (const tr of this.yardTrees) if (inView(tr.x, tr.y, 60)) put(tr.y, () => yardTree(p, tr.x, tr.y, tr.seed, e.season.dusty, st.reduced ? 0 : t, st.weatherKind === "wind"));
    // the shadufs: the sweep at rest with its bucket raised to the runnel (nobody works it unseen)
    for (const sh of this.shadufs) {
      if (!inView(sh.x, sh.y, 80)) continue;
      put(sh.y + 1, () => shaduf(p, sh.x, sh.y, 0.85));
    }
    // moored boats along quays (their boatmen are the named people at the landings)
    for (const em of this.emitters) {
      if (em.kind !== "boats") continue;
      const bx = em.x * T + 16, by = em.y * T + 24;
      if (!inView(bx, by)) continue;
      put(by, () => boat(p, bx, by, (fnv1a(`${em.x}:${em.y}`) & 1) ? 1 : -1, st.reduced ? 0 : t, { crew: [], pole: false, key: `m${em.x}:${em.y}` }));
    }
    // washing on lines in courts, by day and not in rain
    if (daylight && st.watch !== "dawn" && !raining) {
      for (const em of this.emitters) {
        if (em.kind !== "washing") continue;
        const wx = em.x * T + 2, wy = em.y * T + 26;
        if (!inView(wx, wy)) continue;
        put(wy, () => washing(p, wx, wy, 28, st.reduced ? 0 : t, wind, `${g.id}:${em.x}:${em.y}`));
      }
    }
    // the festival procession (§2.10) is carried by named people: the game puts them on its way and
    // gives each his part (`prop`); the god's boat goes on its poles between the two bearers
    if (st.procession) {
      const bearers = st.actors.filter((a) => a.prop === "bearer");
      if (bearers.length >= 2) {
        const [fA, fB] = bearers;
        if (inView((fA.x + fB.x) / 2, (fA.y + fB.y) / 2)) put(Math.max(fA.y, fB.y) + 0.5, () => cultBoat(p, fA.x, fA.y, fB.x, fB.y));
      }
    }
    // festival dressing in the precinct and the old quarter: garlands of palm and flowers over the
    // temple doors, lamps on stands at the gates, smoke from the altars, townspeople in their best
    // standing along the processional way
    if (st.festival && /precinct|old/.test(g.id) && daylight) {
      for (const d of this.festDoors) {
        if (!inView(d.x, d.y, 60)) continue;
        put(d.y + 1, () => garland(p, d.x, d.y - 52, d.lamps));
        if (d.lamps) for (const sx of [-20, 20]) put(d.y + 2, () => lampStand(p, d.x + sx, d.y + 2, st.reduced ? 0 : t));
      }
      for (const q of this.festPetals) if (inView(q.x, q.y)) put(q.y - 30, () => p.begin().circle(q.x, q.y, 1.4).fill(tok((["madder", "ochre", "wool-cream"] as const)[q.c])));
      for (const q of this.festPoles) {
        if (!inView(q.ax, q.ay, 60) && !inView(q.bx, q.by, 60)) continue;
        put(Math.max(q.ay, q.by) + 1, () => festPole(p, q.ax, q.ay, q.bx, q.by));
      }
      for (const a of this.festAltars) if (inView(a.x, a.y, 60)) put(a.y + 1, () => smoke(p, a.x, a.y - 12, st.reduced ? 0 : t, `fest:${a.x}:${a.y}`, { wind: st.weatherKind === "wind", low: false, strength: 0.8, puffs: 8 }));
    }
    for (const sb of st.boats ?? []) {
      put(sb.y, () => {
        const ctx2 = p.ctx;
        ctx2.save();
        if (sb.vertical) {
          // poled down the canal, bow first: drawn turned along the water
          ctx2.translate(sb.x, sb.y);
          ctx2.rotate(Math.PI / 2 * (sb.dir === 1 ? 1 : -1));
          ctx2.translate(-sb.x, -sb.y);
        }
        boat(p, sb.x, sb.y, 1, st.reduced ? 0 : t, { crew: sb.crew ?? [], pole: true, key: "opening" });
        ctx2.restore();
        if (sb.player) drawFigure(p, sb.player, sb.x, sb.y + (sb.vertical ? 18 * sb.dir : 0) - 2, { dir: 1, back: false, walk: null, gesture: 0, shift: 0, contrast: 1 });
      });
    }
    // named people and the player
    for (const a of st.actors) {
      if (!inView(a.x, a.y)) continue;
      put(a.y, () => {
        // the player stands on a clear lamp-coloured ring, ink-edged, so he is found at a glance (§3)
        if (a.player) {
          p.begin().ellipse(a.x, a.y + 0.5, 14, 5.4).fill(alpha(tok("lamp"), 0.5));
          p.begin().ellipse(a.x, a.y + 0.5, 14, 5.4).stroke(alpha(tok("ink"), 0.75), p.hair * 2.2);
          p.begin().ellipse(a.x, a.y + 0.5, 11, 3.9).stroke(alpha(tok("whitewash"), 0.9), p.hair * 1.4);
        }
        drawFigure(p, { ...a.spec, cloak: a.spec.cloak || e.season.cloaks }, a.x, a.y, a.pose);
        const d = a.pose.dir;
        if (a.prop === "standard") ramStandard(p, a.x + d * 6, a.y, d);
        if (a.prop === "drum") drum(p, a.x + d * 4, a.y - 16, st.reduced ? 0 : t);
        if (a.prop === "lyre") lyre(p, a.x + d * 5, a.y - 14, d);
        if (a.prop === "lamb") lamb(p, a.x + d * 3, a.y - 15, d);
      });
    }

    // rows north to south: strip, then objects by foot y
    const r0 = Math.max(0, Math.floor(v.y0 / T) - 1), r1 = Math.min(g.h + 1, Math.ceil((v.y1 + EXT) / T) + 1);
    for (let r = r0; r <= r1; r++) {
      const strip = r < g.h ? this.strips[r] : null;
      if (strip) ctx.drawImage(strip, 0, 0, strip.width, strip.height, 0, r * T - EXT, W, T + EXT + BELOW);
      const list = rows[r];
      if (list.length) {
        list.sort((a2, b2) => a2.y - b2.y);
        for (const o of list) o.draw();
      }
    }
    // roofs of the place the player is in, faded to 30 %
    if (e.faded) {
      const reg = g.places.get(e.faded)?.region ?? [];
      ctx.globalAlpha = 0.3;
      for (const i of reg) {
        const x = i % g.w, y = Math.floor(i / g.w);
        if (cellTile(g, x, y) === "roof") houseTall(p, { ...e, faded: null }, x, y, true);
      }
      ctx.globalAlpha = 1;
    }
    // the player behind a wall cap: a 40 % outline over it
    for (const a of st.actors) {
      if (!a.player) continue;
      if (this.hiddenAt(Math.floor(a.x / T), Math.floor((a.y - 4) / T))) {
        ctx.globalAlpha = 0.4;
        drawFigure(p, a.spec, a.x, a.y, a.pose);
        ctx.globalAlpha = 1;
      }
    }

    // smoke from ovens, kilns and altars
    for (const em of this.emitters) {
      if (em.kind !== "smoke") continue;
      const sx = em.x * T + 16, sy = em.y * T + (em.sub === "oven" ? 8 : 6);
      if (!inView(sx, sy, 120)) continue;
      const bread = st.watch === "dawn" || st.watch === "morning";
      const kiln = em.sub === "oven" && (fnv1a(`${g.id}:${em.x}:${em.y}`) & 1) === 1 && daylight && st.watch !== "evening";
      const altar = em.sub === "altar" && daylight;
      if (!(em.sub === "oven" && (bread || kiln)) && !altar) continue;
      const puffs = q >= 4 ? 1 : em.sub === "altar" ? 4 : 7;
      smoke(p, sx, sy, st.reduced ? 2.5 : t, `${g.id}:${em.x}:${em.y}`, { wind, low: e.season.cloaks || raining, strength: em.sub === "altar" ? 0.6 : 1, puffs });
    }
    // court hearths smoke when bread is baked and the evening meal cooked
    if (st.watch === "dawn" || st.watch === "morning" || st.watch === "evening") {
      for (const h of this.hearths) {
        if (!inView(h.x, h.y, 120)) continue;
        smoke(p, h.x, h.y, st.reduced ? 2.5 : t, `${g.id}:hearth:${h.x}:${h.y}`, { wind, low: e.season.cloaks || raining, strength: 0.55, puffs: q >= 4 ? 1 : 4 });
      }
    }
    // birds: doves on roofs, egrets on the canal edges, a kite over the fields
    if (q < 2 && daylight) {
      const tb = st.reduced ? 3 : t;
      let kites = 0;
      for (const em of this.emitters) {
        if (em.kind !== "birds") continue;
        const bx = em.x * T + 16, by = em.y * T + (em.sub === "dove" ? -6 : 20);
        if (!inView(bx, by, 100)) continue;
        if (em.sub === "dove") dove(p, bx, by, tb, `${g.id}:${em.x}:${em.y}`);
        else if (em.sub === "egret") egret(p, bx, by, tb, `${g.id}:${em.x}:${em.y}`);
        else if (em.sub === "kite" && kites++ === 0) kite(p, bx, by, tb);
      }
      // a few birds crossing the sky
      for (let i = 0; i < 3; i++) {
        const r = rngFor(`${g.id}:sky:${i}`);
        const bx = ((r() * W + tb * (14 + i * 3)) % (W + 200)) - 100, by = r() * H * 0.8;
        if (inView(bx, by, 0)) bird(p, bx, by, 3, (tb * 2.2 + i * 0.3) % 1, alpha(tok("haematite"), 0.7));
      }
    }
    // weather
    if (st.weatherKind === "cloud") cloudShadows(p, v, st.reduced ? 0 : t, W, H);
    if (mistOn(st.watch, st.tags, st.weatherKind)) {
      for (const w of this.waterCells) if ((w.x * 7 + w.y * 3) % 11 === 0 && inView(w.x * T, w.y * T, 60)) mistBand(p, w.x * T + 16, w.y * T + 16, 70, st.reduced ? 0 : t, w.x + w.y);
      for (let y = 0; y < g.h; y += 3) for (let x = 0; x < g.w; x += 5) if (cellTile(g, x, y) === "field" && inView(x * T, y * T, 60)) mistBand(p, x * T + 16, y * T + 16, 64, st.reduced ? 0 : t, x * y);
    }
    if (raining) {
      ctx.save();
      if (q >= 1) ctx.globalAlpha = 0.5;
      rain(p, v, t, st.weatherKind === "heavy_rain", st.reduced);
      ctx.restore();
    }
    if (st.weatherKind === "dust") dustHaze(p, v, t, st.reduced);

    // the grade (cross-fade between watches)
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    const applyGrade = (watch: string, k: number) => {
      const gr = gradeFor(watch, st.weatherKind);
      for (const ps of gr.passes) {
        ctx.globalCompositeOperation = ps.blend;
        ctx.globalAlpha = ps.strength * k;
        ctx.fillStyle = ps.colour.css();
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
      if (gr.desaturate) {
        ctx.globalCompositeOperation = "saturation";
        ctx.globalAlpha = gr.desaturate * k;
        ctx.fillStyle = tok("sky-haze").css();
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
      if (gr.darken) {
        ctx.globalCompositeOperation = "multiply";
        ctx.globalAlpha = gr.darken * k;
        ctx.fillStyle = tok("night").css();
        ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
      }
    };
    if (st.fromWatch && st.fade < 1) applyGrade(st.fromWatch, 1 - st.fade);
    applyGrade(st.watch, st.fromWatch && st.fade < 1 ? st.fade : 1);
    // extras of the low sun and the night (§2.6 Extras): at dawn and evening warm light rakes in
    // from the sun's side (east at dawn, west at evening, opposite the shadows); at night the lanes
    // beyond the lamplight fall away into moonlit dark
    const cw = this.canvas.width, chh = this.canvas.height;
    const extras = (watch: string, k: number) => {
      if (k <= 0) return;
      if (watch === "dawn" || watch === "evening") {
        // the sun's side glows warm, the far side stays in the cool of the grade
        const east = watch === "dawn";
        const gr = ctx.createLinearGradient(east ? cw : 0, chh * 0.2, east ? 0 : cw, chh * 0.8);
        const warm = east ? mixT("lamp", "wool-cream", 0.35) : mixT("lamp", "ochre", 0.3);
        if (east) {
          // dawn is pearly before it is warm: a cool nacre veil over everything first
          ctx.globalCompositeOperation = "screen";
          ctx.globalAlpha = k * (raining ? 0 : 0.16);
          ctx.fillStyle = mixT("sky-haze", "whitewash", 0.4).css();
          ctx.fillRect(0, 0, cw, chh);
        }
        gr.addColorStop(0, alpha(warm, east ? 0.18 : 0.3).css());
        gr.addColorStop(0.55, alpha(warm, 0.06).css());
        gr.addColorStop(1, alpha(warm, 0).css());
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = k;
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, cw, chh);
        const cool = ctx.createLinearGradient(east ? 0 : cw, 0, east ? cw * 0.6 : cw * 0.4, 0);
        cool.addColorStop(0, alpha(east ? mixT("canal", "sky-haze", 0.4) : mixT("madder", "night", 0.6), 0.35).css());
        cool.addColorStop(1, alpha(east ? mixT("canal", "sky-haze", 0.4) : tok("dawn"), 0).css());
        ctx.globalCompositeOperation = "multiply";
        ctx.fillStyle = cool;
        ctx.fillRect(0, 0, cw, chh);
      }
      const vg = gradeFor(watch, st.weatherKind).vignette;
      if (vg) {
        // §2.6 night, third pass: a radial vignette from `inner` at the centre to `outer` at the edges
        const R = Math.hypot(cw, chh) / 2;
        const gr = ctx.createRadialGradient(cw / 2, chh / 2, 0, cw / 2, chh / 2, R);
        gr.addColorStop(0, alpha(vg.colour, vg.inner).css());
        gr.addColorStop(1, alpha(vg.colour, vg.outer).css());
        ctx.globalCompositeOperation = vg.blend;
        ctx.globalAlpha = k;
        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, cw, chh);
      }
    };
    if (st.fromWatch && st.fade < 1) extras(st.fromWatch, 1 - st.fade);
    extras(st.watch, st.fromWatch && st.fade < 1 ? st.fade : 1);
    if (raining || st.weatherKind === "cloud") {
      // overcast: rain deepens the palette rather than washing it — a cool, darker multiply that
      // keeps the colours (wet brick goes darker and richer), and in rain faint drifting sheets
      ctx.globalCompositeOperation = "multiply";
      ctx.globalAlpha = raining ? 0.32 : 0.12;
      ctx.fillStyle = mixT("canal", "mudbrick-deep", 0.25).css();
      ctx.fillRect(0, 0, cw, chh);
      if (raining) {
        ctx.globalCompositeOperation = "saturation";
        ctx.globalAlpha = 0.12;
        ctx.fillStyle = tok("madder").css();
        ctx.fillRect(0, 0, cw, chh);
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = 1;
        const tt = st.reduced ? 0 : t;
        for (let i = 0; i < 3; i++) {
          const x0 = (((i * 0.37 + tt * 0.02) % 1.4) - 0.2) * cw;
          const sh = ctx.createLinearGradient(x0, 0, x0 + cw * 0.25, chh * 0.3);
          sh.addColorStop(0, alpha(tok("canal-light"), 0).css());
          sh.addColorStop(0.5, alpha(tok("canal-light"), 0.05).css());
          sh.addColorStop(1, alpha(tok("canal-light"), 0).css());
          ctx.fillStyle = sh;
          ctx.fillRect(0, 0, cw, chh);
        }
      }
    }
    // midday glare: temple courts shine
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.setTransform(S, 0, 0, S, -cam.x * S, -cam.y * S);
    if (st.watch === "midday" && !raining) {
      for (let y = Math.max(0, Math.floor(v.y0 / T)); y < Math.min(g.h, Math.ceil(v.y1 / T) + 1); y++)
        for (let x = Math.max(0, Math.floor(v.x0 / T)); x < Math.min(g.w, Math.ceil(v.x1 / T) + 1); x++)
          if (cellTile(g, x, y) === "temple_court" && fnv1a(`${g.id}:glare:${x}:${y}`) % 4 === 0) {
            const h = fnv1a(`${g.id}:glare2:${x}:${y}`);
            p.withAlpha(0.16, () => p.begin().ellipse(x * T + 8 + (h % 17), y * T + 8 + ((h >> 5) % 15), 14 + (h >> 9) % 12, 4 + (h >> 13) % 4, ((h >> 16) % 30) / 100).fill(tok("whitewash")));
          }
    }

    // lamps: door spill at evening and night, glows at night (additive)
    const night = st.watch === "night", evening = st.watch === "evening";
    const ovenGlow = st.watch === "dawn" || st.watch === "morning";
    if (night || evening || ovenGlow) {
      ctx.globalCompositeOperation = q >= 5 ? "source-over" : "lighter";
      if (night || evening) {
        for (const di of st.litDoors) {
          const { x: lx, y: ly } = this.doorMouth(di);
          if (!inView(lx, ly, 100)) continue;
          lampSpill(p, lx, ly);
          if (night) lampGlow(p, lx, ly);
        }
        for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
          if (cellTile(g, x, y) === "shrine" && night && inView(x * T, y * T, 100)) lampGlow(p, x * T + 16, y * T + 14);
        }
        // carried lamps
        for (const a of st.actors) if (a.pose.lamp) glow(p, a.x + 6, a.y - 18, 2.2 * T, 0.45);
        // a lamp in each court by the hearth's embers
        for (const h of this.hearths) if (inView(h.x, h.y, 80)) glow(p, h.x, h.y + 10, 1.4 * T, night ? 0.5 : 0.3);
      }
      // evening: the low sun from the west catches every west-facing wall end, warm
      if (evening && !raining) {
        for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
          const grp = groupOf(e, x, y);
          if (!grp || groupOf(e, x - 1, y) === grp || !inView(x * T, y * T, 40)) continue;
          const H = heightOf(grp);
          const top = y * T - H, bot = groupOf(e, x, y + 1) === grp ? (y + 1) * T - H : (y + 1) * T;
          p.rect(x * T - 0.5, top + 2, 3.2, bot - top - 2, alpha(mixT("lamp", "ochre", 0.3), 0.42));
          if (groupOf(e, x, y + 1) !== grp) {
            const gr = ctx.createLinearGradient(x * T, 0, x * T + 26, 0);
            gr.addColorStop(0, alpha(mixT("lamp", "ochre", 0.3), 0.3).css());
            gr.addColorStop(1, alpha(tok("lamp"), 0).css());
            ctx.fillStyle = gr;
            ctx.fillRect(x * T, (y + 1) * T - H, 26, H);
          }
        }
      }
      if (ovenGlow) {
        for (const em of this.emitters) if (em.kind === "smoke" && em.sub === "oven" && inView(em.x * T, em.y * T, 80)) glow(p, em.x * T + 16, em.y * T + 22, 26, st.watch === "dawn" ? 0.45 : 0.25);
      }
      // the canal reflects lamps at night
      if (night) {
        for (const di of st.litDoors) {
          const x = di % g.w, y = Math.floor(di / g.w);
          for (const [dx, dy] of [[0, 1], [1, 0], [-1, 0], [0, 2]]) if (cellTile(g, x + dx, y + dy) === "water") p.withAlpha(0.6, () => p.begin().ellipse((x + dx) * T + 16, (y + dy) * T + 12, 3, 10).fill(alpha(tok("lamp"), 0.35)));
        }
      }
      ctx.globalCompositeOperation = "source-over";
    }
    ctx.globalAlpha = 1;
  }
}

/** The ram's head on a staff (attested), carried at the head of the procession. */
function ramStandard(p: Pen, x: number, y: number, dir: 1 | -1) {
  const pole = tok("poplar");
  p.line(x, y, x, y - 58, outlineOf(pole), p.lw + 1.4);
  p.line(x, y, x, y - 58, pole, 1.4);
  const c = mixT("copper", "ochre", 0.3);
  const hy = y - 62;
  p.begin().ellipse(x + dir * 2, hy, 5, 3.4).fillOutline(c);
  p.begin().ellipse(x + dir * 6, hy + 1.4, 2.6, 2).fillOutline(c);
  // the curled horn
  p.ctx.beginPath();
  p.ctx.arc(x, hy - 0.5, 3, 0, Math.PI * 1.6);
  p.stroke(outlineOf(c), 1.6);
  p.begin().circle(x + dir * 3.6, hy - 0.8, 0.6).fill(tok("bitumen"));
  // a fringe of cloth hanging below
  p.begin().poly([x - 3, y - 54, x + 3, y - 54, x + 3, y - 46, x - 3, y - 46]).fillOutline(tok("madder"));
}

function drum(p: Pen, x: number, y: number, t: number) {
  const c = tok("wool-brown");
  p.begin().ellipse(x, y, 4.6, 6).fillOutline(mixT("poplar", "wool-brown", 0.3));
  p.begin().ellipse(x, y - 5.4, 4.6, 1.6).fillOutline(tok("wool-cream"));
  const beat = Math.abs(Math.sin(t * 6)) * 2;
  p.line(x + 2, y - 10 - beat, x + 5, y - 13 - beat, outlineOf(c), 1);
}

/**
 * A shaduf: two mud pillars with a crossbeam, a long sweep pivoting on it with a lump of clay for a
 * counterweight at the land end and a leather bucket on a rope at the water end. `ph` 0 = bucket
 * down in the canal, 1 = raised to the runnel.
 */
function shaduf(p: Pen, x: number, y: number, ph: number) {
  const mud = mixT("mudbrick", "mudbrick-shade", 0.3), pole = tok("poplar");
  const top = y - 34;
  p.begin().ellipse(x + 3, y + 1, 14, 3.4).fill(alpha(tok("bitumen"), 0.25));
  for (const ox of [-5, 5]) p.begin().poly([x + ox - 3, y, x + ox + 3, y, x + ox + 2.2, top, x + ox - 2.2, top]).fillOutline(mud);
  p.line(x - 8, top, x + 8, top, outlineOf(pole), 2.6);
  p.line(x - 8, top, x + 8, top, pole, 1.4);
  // the sweep lies along the bank: the counterweight end up and to the west, the bucket end out
  // over the canal to the east and down; it tips with ph (0 bucket down, 1 bucket raised)
  const tilt = 0.55 - ph * 0.75;
  const L1 = 46, L2 = 20;
  const wx = x + Math.cos(tilt) * L1, wy = top + Math.sin(tilt) * L1;
  const cx = x - Math.cos(tilt) * L2, cy = top - Math.sin(tilt) * L2;
  p.line(cx, cy, wx, wy, outlineOf(pole), 3);
  p.line(cx, cy, wx, wy, pole, 1.6);
  p.begin().ellipse(cx - 1, cy + 1, 5, 4).fillOutline(mixT("mudbrick-shade", "mud-wet", 0.4));
  // the rope and the bucket, hanging toward the water
  const by = Math.min(y + 14, wy + 22);
  p.line(wx, wy, wx, by - 3, outlineOf(pole), 0.8);
  p.begin().poly([wx - 3.4, by - 3, wx + 3.4, by - 3, wx + 2.4, by + 2, wx - 2.4, by + 2]).fillOutline(tok("wool-brown"));
  if (ph > 0.6) for (let k = 0; k < 3; k++) p.line(wx - 1.5 + k * 1.5, by + 2, wx - 1.5 + k * 1.5, by + 4 + k, alpha(tok("canal-light"), 0.8), 0.6);
  else p.begin().ellipse(wx, by + 2.5, 5, 1.6).stroke(alpha(tok("canal-light"), 0.7), 0.6);
}

/** A pomegranate or tamarisk in a villa yard: a short trunk and a rounded crown of leaf clumps. */
function yardTree(p: Pen, x: number, y: number, seed: number, dusty: boolean, t: number, wind: boolean) {
  const r = rngFor(`yardtree:${seed}`);
  const leaf = dusty ? mixT("palm-green", "dust", 0.3) : tok("palm-green");
  const sway = Math.sin(t * (wind ? 2.2 : 0.8) + seed) * (wind ? 1.6 : 0.6);
  p.begin().ellipse(x + 8, y, 16, 5).fill(alpha(tok("bitumen"), 0.28));
  p.line(x, y, x + 1, y - 16, outlineOf(tok("palm-trunk")), 3.4);
  p.line(x, y, x + 1, y - 16, tok("palm-trunk"), 2);
  p.line(x + 1, y - 12, x + 6, y - 19, tok("palm-trunk"), 1.4);
  const clumps: [number, number, number][] = [];
  for (let k = 0; k < 9; k++) clumps.push([frange(r, -13, 13), frange(r, -32, -16), frange(r, 5, 8)]);
  clumps.sort((a, b) => a[1] - b[1]);
  for (const [dx, dy, rr] of clumps) p.begin().circle(x + dx + sway, y + dy, rr).fillOutline(mix(leaf, tok(dy < -26 ? "barley-green" : "bitumen"), dy < -26 ? 0.2 : 0.15));
  for (let k = 0; k < 5; k++) p.begin().circle(x + frange(r, -10, 10) + sway, y + frange(r, -30, -18), 1.3).fill(tok("madder"));
}

/** A lyre held against the chest: a sound box with a bull's head, two arms and a yoke, strings. */
function lyre(p: Pen, x: number, y: number, dir: 1 | -1) {
  const wood = tok("poplar");
  p.begin().poly([x - 5 * dir, y + 6, x + 5 * dir, y + 6, x + 5 * dir, y + 1, x - 5 * dir, y + 1]).fillOutline(wood);
  p.line(x - 4 * dir, y + 1, x - 5 * dir, y - 11, outlineOf(wood), 1.6);
  p.line(x + 4 * dir, y + 1, x + 4.5 * dir, y - 9, outlineOf(wood), 1.6);
  p.line(x - 6 * dir, y - 11, x + 5.5 * dir, y - 9, outlineOf(wood), 1.4);
  for (let k = -2; k <= 2; k++) p.line(x + k * 1.6 * dir, y + 1, x + k * 1.6 * dir + 0.3 * dir, y - 9.5, alpha(tok("wool-cream"), 0.8), 0.4);
  p.begin().circle(x + 6.5 * dir, y + 3, 1.8).fillOutline(tok("copper"));
}

/** A lamb carried in the arms for the offering. */
function lamb(p: Pen, x: number, y: number, dir: 1 | -1) {
  const w = tok("wool-cream");
  p.begin().ellipse(x, y, 6, 3.6).fillOutline(w);
  p.begin().ellipse(x + 6 * dir, y - 2, 2.4, 2).fillOutline(mixT("wool-cream", "wool-brown", 0.3));
  p.line(x - 3, y + 3, x - 3, y + 6, outlineOf(w), 1);
  p.line(x + 3, y + 3, x + 3, y + 6, outlineOf(w), 1);
}

/** The god's emblem in a little boat-shrine on two carrying poles, shoulder-high between bearers. */
function cultBoat(p: Pen, ax: number, ay: number, bx: number, by: number) {
  const h = 24;
  const pole = tok("poplar");
  p.line(ax, ay - h, bx, by - h, outlineOf(pole), p.lw + 1.6);
  p.line(ax, ay - h, bx, by - h, pole, 1.6);
  const cx = (ax + bx) / 2, cy = (ay + by) / 2 - h - 1;
  const hull = mixT("poplar", "ochre", 0.3);
  p.begin(); p.ctx.moveTo(cx - 13, cy - 7); p.ctx.quadraticCurveTo(cx - 9, cy + 1, cx, cy + 1); p.ctx.quadraticCurveTo(cx + 9, cy + 1, cx + 13, cy - 7); p.ctx.lineTo(cx + 9, cy - 3); p.ctx.lineTo(cx - 9, cy - 3); p.ctx.closePath(); p.fillOutline(hull);
  p.begin().poly([cx - 5, cy - 3, cx + 5, cy - 3, cx + 5, cy - 11, cx - 5, cy - 11]).fillOutline(tok("madder"));
  p.line(cx, cy - 11, cx, cy - 17, outlineOf(tok("copper")), 1.4);
  p.ctx.beginPath(); p.ctx.arc(cx, cy - 20, 4, 0.15 * Math.PI, 0.85 * Math.PI, true);
  p.stroke(outlineOf(tok("copper")), 3);
  p.ctx.beginPath(); p.ctx.arc(cx, cy - 20, 4, 0.15 * Math.PI, 0.85 * Math.PI, true);
  p.stroke(tok("copper"), 1.6);
  for (const sx of [-1, 1]) p.line(cx + sx * 9, cy - 3, cx + sx * 9, cy + 6, alpha(tok("madder"), 0.9), 1.2);
}

/** A swag of palm fronds with flowers, hung across a temple door. */
function garland(p: Pen, x: number, y: number, big: boolean) {
  const w = big ? 22 : 15, sag = big ? 7 : 5;
  const green = mixT("palm-green", "reed-green", 0.3);
  p.ctx.beginPath(); p.ctx.moveTo(x - w, y); p.ctx.quadraticCurveTo(x, y + sag * 2, x + w, y);
  p.stroke(outlineOf(green), 3.6);
  p.ctx.beginPath(); p.ctx.moveTo(x - w, y); p.ctx.quadraticCurveTo(x, y + sag * 2, x + w, y);
  p.stroke(green, 2.4);
  for (let k = 0; k <= 6; k++) {
    const f = k / 6, gx = x - w + 2 * w * f, gy = y + sag * 4 * f * (1 - f);
    p.begin().circle(gx, gy + 0.5, 1.2).fill(tok(k % 2 ? "madder" : "ochre"));
  }
  for (const sx of [-1, 1]) p.line(x + sx * w, y, x + sx * w, y + 6, green, 1.2);
}

/** Two poles either side of the processional way, a garland of palm and flowers strung between. */
function festPole(p: Pen, ax: number, ay: number, bx: number, by: number) {
  const wood = tok("palm-trunk"), h = 30;
  for (const [x, y] of [[ax, ay], [bx, by]] as const) {
    p.begin().ellipse(x + 2, y, 3.5, 1.2).fill(alpha(tok("bitumen"), 0.3));
    p.line(x, y, x, y - h, outlineOf(wood), 2.6);
    p.line(x, y, x, y - h, wood, 1.4);
    p.begin().circle(x, y - h - 1, 2.2).fillOutline(tok("palm-green"));
  }
  const green = mixT("palm-green", "reed-green", 0.3);
  const mx = (ax + bx) / 2, my = (ay + by) / 2 - h + 12;
  p.ctx.beginPath(); p.ctx.moveTo(ax, ay - h); p.ctx.quadraticCurveTo(mx, my, bx, by - h);
  p.stroke(outlineOf(green), 3.4);
  p.ctx.beginPath(); p.ctx.moveTo(ax, ay - h); p.ctx.quadraticCurveTo(mx, my, bx, by - h);
  p.stroke(green, 2.2);
  for (let k = 1; k < 8; k++) {
    const f = k / 8, x = (1 - f) * (1 - f) * ax + 2 * f * (1 - f) * mx + f * f * bx, y = (1 - f) * (1 - f) * (ay - h) + 2 * f * (1 - f) * my + f * f * (by - h);
    p.begin().circle(x, y + 0.5, 1.5).fill(tok(k % 2 ? "madder" : "ochre"));
  }
}

/** A lamp on a tall stand beside a gate, lit for the festival. */
function lampStand(p: Pen, x: number, y: number, t: number) {
  const st = tok("copper");
  p.begin().ellipse(x + 2, y, 4, 1.4).fill(alpha(tok("bitumen"), 0.3));
  p.line(x, y, x, y - 20, outlineOf(st), 2.4);
  p.line(x, y, x, y - 20, st, 1.2);
  p.line(x - 3, y, x + 3, y, outlineOf(st), 1.4);
  p.begin().ellipse(x, y - 21, 3.4, 1.4).fillOutline(tok("terracotta"));
  const fl = 1 + Math.sin(t * 9 + x) * 0.15;
  p.begin().ellipse(x, y - 24, 1.3, 2.6 * fl).fill(tok("lamp"));
  glow(p, x, y - 24, 12, 0.35);
}

/** Unused-palette guard for linting: the mix helper is re-exported for tests of the renderer. */
export const _mix = mix;
