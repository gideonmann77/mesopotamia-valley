// Walking keys (client §6). A press takes one step even when it is released before the next
// frame reads it; a key held walks on step after step; once released it does not walk on.

const DIRS: Record<string, [number, number]> = {
  ArrowUp: [0, -1], w: [0, -1], ArrowDown: [0, 1], s: [0, 1],
  ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0],
};

export const isWalkKey = (k: string) => k in DIRS;

export class WalkKeys {
  private held = new Set<string>();
  private tap: { x: number; y: number } | null = null;

  /** A key went down; true when it is a walking key. A repeat of a held key is no new tap. */
  down(k: string): boolean {
    if (!isWalkKey(k)) return false;
    // keys tapped together before a frame reads them make one (diagonal) step
    if (!this.held.has(k)) {
      const t = this.tap ?? { x: 0, y: 0 };
      this.tap = { x: Math.sign(t.x + DIRS[k][0]), y: Math.sign(t.y + DIRS[k][1]) };
    }
    this.held.add(k);
    return true;
  }

  up(k: string) {
    this.held.delete(k);
  }

  clear() {
    this.held.clear();
    this.tap = null;
  }

  /** The step to take now: the keys held, else a tap made since the last step; null for none. */
  next(): { x: number; y: number } | null {
    let x = 0, y = 0;
    for (const k of this.held) {
      x += DIRS[k][0];
      y += DIRS[k][1];
    }
    x = Math.sign(x);
    y = Math.sign(y);
    const t = this.tap;
    this.tap = null;
    if (x || y) return { x, y };
    return t && (t.x || t.y) ? t : null;
  }
}
