/** The numbers of a grab (docs/v2/play.md §5 "Caught": seized by two), and the struggle as plain logic. */
export const GRAB = {
  /** How near the second man must come, and how far the first may be left behind. */
  reach: 1.35, lost: 2.1,
  /** Seconds the second man needs, and the least a grab lasts before he can finish it. */
  second: 0.35, least: 0.9,
  /** What is left of the player's pace while held. */
  pace: 0.24,
  /** Seconds nobody can lay hold of him again, and the man he threw off is out of it. */
  cooldown: 1.8, stagger: 1.5,
} as const;
/** Running alone takes about 2.6 s, five blows of the key a second about 1.8, both together under one. */
const STRAIN = 0.38, TAP = 0.15, EASE = 0.2;

export class Struggle {
  /** 1 = held fast … 0 = loose. */
  left = 1;
  step(dt: number, straining: boolean, taps: number): boolean {
    if (straining) this.left -= STRAIN * dt;
    this.left -= TAP * taps;
    if (!straining && !taps) this.left = Math.min(1, this.left + EASE * dt);
    this.left = Math.max(0, this.left);
    return this.left <= 0;
  }
}
