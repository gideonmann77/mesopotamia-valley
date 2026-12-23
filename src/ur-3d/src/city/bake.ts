import type { CityPlan } from '../core/api';
import { adoptTerrain, terrainOf } from './plan';
import { DIST_STEP, HEIGHT_STEP, Terrain } from './plan/terrain';

/**
 * The plan of one seed as a file, so that the game need not lay the city out at every start:
 * deflated [u32 length of the JSON][the plan as JSON][the ground's grids]. The grids are whole steps
 * (terrain.ts), each written as the difference from the one before, low bytes then high.
 * Built by tools/bake-plan.mjs; tests/city-bake.test.ts fails when it is out of date.
 */
const grids = (t: Terrain) => [[t.fine, HEIGHT_STEP], [t.coarse, HEIGHT_STEP], [t.fineWater, DIST_STEP], [t.coarseWater, DIST_STEP], [t.fineWall, DIST_STEP], [t.fineBody, 1], [t.coarseBody, 1]] as const;

const through = async (data: Uint8Array, s: { readable: ReadableStream; writable: WritableStream }) => new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(s)).arrayBuffer());

export async function bakePlan(plan: CityPlan): Promise<Uint8Array> {
  const json = new TextEncoder().encode(JSON.stringify(plan)), gs = grids(terrainOf(plan));
  const out = new Uint8Array(4 + json.length + gs.reduce((s, [g]) => s + g.length * 2, 0));
  new DataView(out.buffer).setUint32(0, json.length, true); out.set(json, 4);
  let at = 4 + json.length;
  for (const [g, k] of gs) {
    const n = g.length;
    for (let i = 0, was = 0; i < n; i++) { const v = Math.round(g[i]! * k), d = (v - was) & 0xffff; was = v; out[at + i] = d & 255; out[at + n + i] = d >> 8; }
    at += n * 2;
  }
  return through(out, new CompressionStream('deflate'));
}

export async function readPlan(file: Uint8Array): Promise<CityPlan> {
  const raw = await through(file, new DecompressionStream('deflate')), len = new DataView(raw.buffer).getUint32(0, true);
  const plan = JSON.parse(new TextDecoder().decode(raw.subarray(4, 4 + len))) as CityPlan, t = new Terrain(plan.seed, plan.water, true);
  let at = 4 + len;
  for (const [g, k] of grids(t)) {
    const n = g.length;
    for (let i = 0, v = 0; i < n; i++) { v = ((v + (raw[at + i]! | (raw[at + n + i]! << 8))) << 16) >> 16; g[i] = v / k; }
    at += n * 2;
  }
  if (at !== raw.length) throw new Error('the baked plan is not of this version');
  adoptTerrain(plan, t);
  return plan;
}
