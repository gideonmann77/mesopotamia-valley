import type { Action, InputApi } from './api';

const KEYS: Record<string, Action> = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
  ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump',
  KeyC: 'crouch', ControlLeft: 'crouch',
  KeyE: 'use', KeyF: 'strike', KeyG: 'drop', KeyQ: 'whistle', KeyR: 'throw',
  KeyV: 'camera', KeyM: 'map', Tab: 'journal', KeyJ: 'journal',
  Escape: 'pause', KeyP: 'pause',
};

/**
 * Keyboard, mouse and gamepad folded into logical actions. `pressed`/`released` are edges
 * relative to the fixed step: Game calls endStep() after each fixed step.
 */
export class Input implements InputApi {
  private held = new Set<Action>();
  private virtual = new Set<Action>();
  private wentDown = new Set<Action>();
  private wentUp = new Set<Action>();
  private lookYaw = 0;
  private lookPitch = 0;
  private padMove = { x: 0, y: 0 };
  readonly move = { x: 0, y: 0 };
  sensitivity = 1;
  invertY = false;

  constructor(private el: HTMLElement) {
    if (typeof window === 'undefined') return;
    window.addEventListener('keydown', (e) => {
      const a = KEYS[e.code];
      if (!a) return;
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow')) e.preventDefault();
      if (!e.repeat) this.set(a, true);
    });
    window.addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) this.set(a, false); });
    window.addEventListener('blur', () => { for (const a of [...this.held]) this.set(a, false); });
    el.addEventListener('mousedown', (e) => {
      if (!this.locked) return;
      if (e.button === 0) this.set('strike', true);
      if (e.button === 2) this.set('throw', true);
    });
    window.addEventListener('mouseup', (e) => {
      if (e.button === 0) this.set('strike', false);
      if (e.button === 2) this.set('throw', false);
    });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    document.addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      const k = 0.0022 * this.sensitivity;
      this.lookYaw -= e.movementX * k;
      this.lookPitch -= e.movementY * k * (this.invertY ? -1 : 1);
    });
  }

  private set(a: Action, down: boolean) {
    if (down) { if (!this.isDown(a)) this.wentDown.add(a); this.held.add(a); }
    else { if (this.held.has(a)) { this.held.delete(a); if (!this.virtual.has(a)) this.wentUp.add(a); } }
  }
  private isDown(a: Action) { return this.held.has(a) || this.virtual.has(a); }

  down(a: Action) { return this.isDown(a); }
  pressed(a: Action) { return this.wentDown.has(a); }
  released(a: Action) { return this.wentUp.has(a); }

  /** Called by Game once per rendered frame before the fixed steps. */
  poll(dt: number) {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = pads && [...pads].find((p) => p && p.connected);
    this.padMove.x = 0; this.padMove.y = 0;
    if (pad) {
      const dz = (v: number) => (Math.abs(v) < 0.15 ? 0 : v);
      this.padMove.x = dz(pad.axes[0] ?? 0);
      this.padMove.y = -dz(pad.axes[1] ?? 0);
      this.lookYaw -= dz(pad.axes[2] ?? 0) * 2.6 * dt * this.sensitivity;
      this.lookPitch -= dz(pad.axes[3] ?? 0) * 1.9 * dt * this.sensitivity * (this.invertY ? -1 : 1);
      const map: [number, Action][] = [[0, 'jump'], [1, 'crouch'], [2, 'use'], [3, 'camera'], [10, 'sprint'],
        [7, 'strike'], [6, 'throw'], [4, 'whistle'], [5, 'drop'], [9, 'pause'], [8, 'map']];
      for (const [i, a] of map) {
        const d = !!pad.buttons[i]?.pressed;
        if (d && !this.padHeld.has(a)) { this.padHeld.add(a); this.set(a, true); }
        else if (!d && this.padHeld.has(a)) { this.padHeld.delete(a); this.set(a, false); }
      }
    }
    let x = (this.isDown('right') ? 1 : 0) - (this.isDown('left') ? 1 : 0) + this.padMove.x;
    let y = (this.isDown('forward') ? 1 : 0) - (this.isDown('back') ? 1 : 0) + this.padMove.y;
    const m = Math.hypot(x, y);
    if (m > 1) { x /= m; y /= m; }
    this.move.x = x; this.move.y = y;
  }
  private padHeld = new Set<Action>();

  /** Called by Game after each fixed step so edges last exactly one step. */
  endStep() { this.wentDown.clear(); this.wentUp.clear(); }

  consumeLook() { const r = { yaw: this.lookYaw, pitch: this.lookPitch }; this.lookYaw = 0; this.lookPitch = 0; return r; }

  get locked() { return typeof document !== 'undefined' && document.pointerLockElement === this.el; }
  requestLock() { try { const p = this.el.requestPointerLock() as unknown; if (p && typeof (p as Promise<void>).catch === 'function') (p as Promise<void>).catch(() => {}); } catch { /* headless */ } }
  exitLock() { if (this.locked) document.exitPointerLock(); }

  setVirtual(a: Action, down: boolean) {
    if (down) { if (!this.isDown(a)) this.wentDown.add(a); this.virtual.add(a); }
    else if (this.virtual.has(a)) { this.virtual.delete(a); if (!this.held.has(a)) this.wentUp.add(a); }
  }
  addVirtualLook(yaw: number, pitch: number) { this.lookYaw += yaw; this.lookPitch += pitch; }
}
