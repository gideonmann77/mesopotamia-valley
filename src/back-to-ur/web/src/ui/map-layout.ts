// The plan tablet's layout (docs/client/README.md §5.8): where each district sits on the clay
// plan, in plan units, and where a grid tile of a district falls inside its box. The city is an
// oval inside its wall: the precinct to the north-west, the priests' quarter west, the old quarter
// in the middle, the broken wall on the east with the quay and the waterway beyond it, and the
// fields round the south. Pure.

export const PLAN_W = 1000;
export const PLAN_H = 700;

export interface Box { x: number; y: number; w: number; h: number }

const FIXED: Record<string, Box> = {
  "district.precinct": { x: 250, y: 70, w: 270, h: 180 },
  "district.clergy_quarter": { x: 60, y: 270, w: 210, h: 160 },
  "district.old_quarter": { x: 290, y: 270, w: 270, h: 180 },
  "district.rampart": { x: 580, y: 120, w: 130, h: 340 },
  "district.karum": { x: 770, y: 140, w: 200, h: 320 },
  "district.fields": { x: 110, y: 500, w: 780, h: 170 },
};

const SPARE: Box[] = [
  { x: 20, y: 20, w: 180, h: 110 },
  { x: 800, y: 20, w: 180, h: 100 },
  { x: 20, y: 140, w: 120, h: 110 },
];

export function planBoxes(ids: readonly string[]): Map<string, Box> {
  const out = new Map<string, Box>();
  let spare = 0;
  for (const id of ids) {
    const b = FIXED[id] ?? SPARE[spare++];
    if (b) out.set(id, b);
  }
  return out;
}

/** The centre of grid tile `at` of a gw × gh district, inside its box. */
export function placeOnPlan(b: Box, gw: number, gh: number, at: { x: number; y: number }): { x: number; y: number } {
  return { x: b.x + ((at.x + 0.5) * b.w) / gw, y: b.y + ((at.y + 0.5) * b.h) / gh };
}
