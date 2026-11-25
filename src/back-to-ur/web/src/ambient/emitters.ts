// Ambient emitters (docs/client/README.md §2.9, §2.10, C3): where the living detail of a district
// comes from, derived from its map alone so it is the same in every game. Pure.

import { cellTile, DIRS4, idx, type Grid } from "../map/grid.ts";
import { rngFor } from "../rng.ts";

export const AMBIENT_KINDS = ["water", "sway", "smoke", "washing", "birds", "quarrying", "porters", "animals", "boats"] as const;
export type AmbientKind = (typeof AMBIENT_KINDS)[number];

export interface Emitter {
  kind: AmbientKind;
  /** finer kind: oven/kiln/altar for smoke; dove/egret/kite for birds; donkey/dog/... for animals */
  sub: string;
  x: number;
  y: number;
}

const chance = (g: Grid, x: number, y: number, tag: string) => rngFor(`${g.id}:${x}:${y}:amb:${tag}`)();

export function ambientEmitters(g: Grid): Emitter[] {
  const out: Emitter[] = [];
  const t = (x: number, y: number) => cellTile(g, x, y);
  const near = (x: number, y: number, kinds: string[]) => DIRS4.some((d) => kinds.includes(t(x + d.x, y + d.y)));
  const seenCourt = new Set<number>();

  for (let y = 0; y < g.h; y++) for (let x = 0; x < g.w; x++) {
    const k = t(x, y);
    switch (k) {
      case "water":
        if (chance(g, x, y, "w") < 0.35) out.push({ kind: "water", sub: "ripple", x, y });
        if (near(x, y, ["quay"]) && chance(g, x, y, "b") < 0.22) out.push({ kind: "boats", sub: "moored", x, y });
        if (near(x, y, ["street", "alley", "open", "palm", "field", "reed", "quay"]) && chance(g, x, y, "eg") < 0.06)
          out.push({ kind: "birds", sub: "egret", x, y });
        if (near(x, y, ["street", "alley", "open", "quay"]) && chance(g, x, y, "gs") < 0.05) out.push({ kind: "animals", sub: "goose", x, y });
        if (near(x, y, ["reed"]) && chance(g, x, y, "bf") < 0.05) out.push({ kind: "animals", sub: "buffalo", x, y });
        break;
      case "palm":
      case "reed":
        if (chance(g, x, y, "s") < 0.5) out.push({ kind: "sway", sub: k, x, y });
        break;
      case "oven":
        out.push({ kind: "smoke", sub: "oven", x, y });
        break;
      case "shrine":
        out.push({ kind: "smoke", sub: "altar", x, y });
        break;
      case "roof":
        if (chance(g, x, y, "dv") < 0.06) out.push({ kind: "birds", sub: "dove", x, y });
        break;
      case "temple_wall":
        if (chance(g, x, y, "dv") < 0.04) out.push({ kind: "birds", sub: "dove", x, y });
        break;
      case "field":
        if (chance(g, x, y, "kt") < 0.03) out.push({ kind: "birds", sub: "kite", x, y });
        if (chance(g, x, y, "sh") < 0.03) out.push({ kind: "animals", sub: "sheep", x, y });
        break;
      case "wall":
      case "rubble":
        if (chance(g, x, y, "q") < 0.3) out.push({ kind: "quarrying", sub: k, x, y });
        break;
      case "street":
        if (chance(g, x, y, "p") < 0.08) out.push({ kind: "porters", sub: "street", x, y });
        if (chance(g, x, y, "dg") < 0.025) out.push({ kind: "animals", sub: "dog", x, y });
        if (near(x, y, ["quay", "stall"]) && chance(g, x, y, "dk") < 0.08) out.push({ kind: "animals", sub: "donkey", x, y });
        break;
      case "alley":
        if (chance(g, x, y, "pg") < 0.04) out.push({ kind: "animals", sub: "pig", x, y });
        if (chance(g, x, y, "p") < 0.04) out.push({ kind: "porters", sub: "alley", x, y });
        break;
      case "quay":
        if (chance(g, x, y, "p") < 0.25) out.push({ kind: "porters", sub: "quay", x, y });
        break;
      case "temple_court":
        if (chance(g, x, y, "sh") < 0.012) out.push({ kind: "animals", sub: "sheep", x, y });
        if (chance(g, x, y, "p") < 0.02) out.push({ kind: "porters", sub: "court", x, y });
        break;
      case "courtyard": {
        // one washing line per court, at its first tile
        const i = idx(g, x, y);
        if (seenCourt.has(i)) break;
        const comp: number[] = [];
        const q = [[x, y]];
        seenCourt.add(i);
        while (q.length) {
          const [cx, cy] = q.pop()!;
          comp.push(idx(g, cx, cy));
          for (const d of DIRS4) {
            const nx = cx + d.x, ny = cy + d.y;
            if (t(nx, ny) === "courtyard" && !seenCourt.has(idx(g, nx, ny))) {
              seenCourt.add(idx(g, nx, ny));
              q.push([nx, ny]);
            }
          }
        }
        if (comp.length >= 4) {
          const c = comp[Math.floor(comp.length / 2)];
          out.push({ kind: "washing", sub: "line", x: c % g.w, y: Math.floor(c / g.w) });
          if (chance(g, x, y, "gs") < 0.4) {
            const c2 = comp[comp.length - 1];
            out.push({ kind: "animals", sub: "goose", x: c2 % g.w, y: Math.floor(c2 / g.w) });
          }
        }
        break;
      }
      case "stall":
        break;
      default:
        break;
    }
  }
  return out;
}
