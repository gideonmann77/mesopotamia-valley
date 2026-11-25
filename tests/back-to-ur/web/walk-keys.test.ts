// Walking keys (client §6): a press takes one step even when it is released before the next
// frame; a key held walks on step after step; a released key does not walk on.
import { describe, expect, it } from "vitest";
import { WalkKeys } from "../../../src/back-to-ur/web/src/ui/walk-keys.ts";

describe("walking keys", () => {
  it("a tap released before the next frame still takes one step, and only one", () => {
    const k = new WalkKeys();
    expect(k.down("ArrowLeft")).toBe(true);
    k.up("ArrowLeft");
    expect(k.next()).toEqual({ x: -1, y: 0 });
    expect(k.next()).toBeNull();
  });
  it("a held key walks on until released, and leaves no extra step behind", () => {
    const k = new WalkKeys();
    k.down("ArrowDown");
    expect(k.next()).toEqual({ x: 0, y: 1 });
    // the OS repeats the key while it is held
    k.down("ArrowDown");
    expect(k.next()).toEqual({ x: 0, y: 1 });
    k.up("ArrowDown");
    expect(k.next()).toBeNull();
  });
  it("two held keys walk diagonally; WASD as the arrows; other keys are not walking keys", () => {
    const k = new WalkKeys();
    k.down("d");
    k.down("s");
    expect(k.next()).toEqual({ x: 1, y: 1 });
    expect(k.down("e")).toBe(false);
  });
  it("two keys tapped together before a frame take one diagonal step", () => {
    const k = new WalkKeys();
    k.down("ArrowRight");
    k.down("ArrowUp");
    k.up("ArrowUp");
    k.up("ArrowRight");
    expect(k.next()).toEqual({ x: 1, y: -1 });
    expect(k.next()).toBeNull();
  });
  it("clearing (a panel opened, the window lost focus) drops held keys and a pending tap", () => {
    const k = new WalkKeys();
    k.down("ArrowUp");
    k.up("ArrowUp");
    k.clear();
    expect(k.next()).toBeNull();
  });
});
