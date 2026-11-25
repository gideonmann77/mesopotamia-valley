// The tile renderer registry, one per legend tile id (docs/client/README.md §2.5). Importing it
// touches no DOM, so the legend-coverage test reads it directly.
export { TILE_RENDERERS, SHADOW_KINDS, type TileRenderer } from "./draw.ts";
