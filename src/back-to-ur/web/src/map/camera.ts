// Camera (docs/client/README.md §2.3): zoom choice, follow with easing, clamping. Pure.

export const T = 32;
export const ZOOMS = [1, 1.25, 1.5, 2, 2.5] as const;

/** Largest zoom at which at least 18 tiles fit across a desktop viewport, 11 across a phone. */
export function chooseZoom(viewportW: number, phone: boolean): number {
  const need = phone ? 11 : 18;
  let z: number = ZOOMS[0];
  for (const c of ZOOMS) if (viewportW / (T * c) >= need) z = c;
  return z;
}

export function stepZoom(z: number, dir: 1 | -1): number {
  const i = ZOOMS.findIndex((c) => c === z);
  const j = Math.max(0, Math.min(ZOOMS.length - 1, (i < 0 ? 0 : i) + dir));
  return ZOOMS[j];
}

/**
 * Clamp a camera's top-left (world px) so the view stays on the map; a map smaller than the
 * view is centred. `view` and `map` sizes are in world px.
 */
export function clampCamera(cam: { x: number; y: number }, view: { w: number; h: number }, map: { w: number; h: number }, pad: { top: number; bottom: number } = { top: 0, bottom: 0 }) {
  const ax = (v: number, vw: number, mw: number, lo = 0, hi = 0) => (vw >= mw ? -(vw - mw) / 2 : Math.max(0 - lo, Math.min(mw - vw + hi, v)) + 0);
  // §2.3 the view may pass the top and bottom edges by the chrome over them (the strip; the corner buttons)
  return { x: ax(cam.x, view.w, map.w), y: ax(cam.y, view.h, map.h, pad.top, pad.bottom) };
}

/** Ease a value toward a target; snap when reduced motion is on. */
export const ease = (cur: number, target: number, dt: number, snap: boolean) =>
  snap ? target : cur + (target - cur) * Math.min(1, dt * 6);

/** §5.0 rule 3: the player is framed at 40 % of the window's height, so a band below never covers him. */
export const FRAME_Y = 0.4;
export function cameraTarget(at: { x: number; y: number }, view: { w: number; h: number }) {
  return { x: at.x - view.w / 2, y: at.y - view.h * FRAME_Y };
}
