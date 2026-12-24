import {
  Layer, type CharacterBody, type ColliderTag, type Game, type MoveResult, type PlayerApi, type PlayerMode,
  type Surface, type System, type Vec3,
} from '../core/api';
import { PlayerBody } from './body';
import { CameraRig } from './camera';
import { Hands } from './hands';
import { Interact } from './interact';
import { findLadder, findLedge, isLadder, type Ledge } from './ledge';
import {
  airVelocity, clamp, fallDamage, fallFrom, groundVelocity, lerp, mantlePath, mantleTime, smooth,
  vaultPath, visibilityOf, wrapAngle,
} from './motion';
import { blocked, Mover } from './mover';
import { JUMP_SPEED, T } from './tuning';

const DT = 1 / 60;
const FROZEN: ReadonlySet<PlayerMode> = new Set<PlayerMode>(['down', 'seized', 'sleeping', 'cutscene']);
const SMOOTH_SURFACES: ReadonlySet<Surface> = new Set<Surface>(['bakedbrick', 'bitumen', 'water']);
const SOFT_PARTS = /hay|bundle|awning|dung|bed|straw/;

interface Script {
  kind: 'mantle' | 'vault' | 'descend';
  t: number; dur: number;
  from: Vec3; peakY: number; to: Vec3;
  /** Horizontal velocity on leaving, and the upward one (a hurdle's leap). */
  exit: { x: number; y: number; z: number };
  crouch: boolean;
  ladder?: { nx: number; nz: number };
}

/** The player's body: docs/v2/play.md §1–§4. */
export class Player implements System, PlayerApi {
  readonly name = 'player';
  yaw = 0;
  pitch = 0;
  health = 100;
  /** His own breath; while he rides, the beast's is what counts and what is shown. */
  private breath = 1;
  get stamina() { return this.mountWind ?? this.breath; }
  set stamina(v: number) { this.breath = v; }
  get mountWind(): number | undefined { return this._mode === 'riding' ? this.game.animals.wind : undefined; }
  grounded = false;
  crouching = false;
  sprinting = false;
  visibility = 1;
  tipsy = 0;
  /** Someone has hold of him: this much of his pace is left, and he does not leave the ground. */
  hindered = 1;
  mount: number | null = null;
  boat: number | null = null;
  /** Where the course (or a test) wants him to begin, instead of the plan's start. */
  startAt: { x: number; y: number; z: number; yaw: number } | null = null;

  private game!: Game;
  private body!: CharacterBody;
  private mover!: Mover;
  private rig = new CameraRig();
  private hands!: Hands;
  private figure!: PlayerBody;
  private interact!: Interact;
  private _mode: PlayerMode = 'foot';
  private vel: Vec3 = { x: 0, y: 0, z: 0 };
  private ground: ColliderTag | undefined;

  // timers and memory
  private coyote = 0;
  private buffer = 0;
  private refSpeed: number = T.walk;
  private takeoffY = 0;
  private peakY = 0;
  private airTime = 0;
  private jumped = false;
  private climbed = 0;
  private slideT = 0;
  private slideCool = 0;
  private slideDir = { x: 0, z: 0 };
  private crouchPressT = 9;
  private rollT = 0;
  private stumbleT = 0;
  private exhausted = false;
  private restT = 0;
  private stride = 0;
  private lastStep = 0;
  private script: Script | null = null;
  private wall = { nx: 0, nz: 0 };
  private ladderCool = 0;
  private grabCool = 0;
  private stuckT = 0;
  private wedgeT = 0;
  private safe: Vec3 = { x: 0, y: 0, z: 0 };
  private downT = 0;
  private stepDy = 0;
  private wasInWater = false;
  private vehicle = { yaw: 0, speed: 0, gait: 0 };

  // interpolation
  private steps = 0;
  private acc = 0;

  init(game: Game) {
    this.game = game;
    const s = this.startAt ?? game.city.plan.start;
    this.body = game.physics.createCharacter({ x: s.x, y: s.y + T.height / 2 + 0.05, z: s.z }, T.radius, T.height);
    this.mover = new Mover(game.physics, this.body);
    this.yaw = s.yaw;
    this.interact = new Interact(game);
    this.hands = new Hands(game);
    this.figure = new PlayerBody(game);
    this.hands.build(game.camera);
    game.player = this;
    game.interact = this.interact;
    this.teleport(s, s.yaw);
    game.save.register('player',
      () => ({ p: this.safeSpot(), yaw: this.yaw, pitch: this.pitch, health: this.health, stamina: this.breath }),
      (d) => {
        this.leaveVehicle();
        this._mode = 'foot';
        this.teleport(d.p, d.yaw);
        this.pitch = d.pitch ?? 0; this.health = d.health ?? 100; this.stamina = d.stamina ?? 1;
      });
    // Whoever calls mount() or board() (a prompt of the animals or boats module), the ride is ours.
    game.events.on('animal-mounted', (e) => this.beginRide(e.animal));
    game.events.on('boat-boarded', (e) => this.beginBoat(e.boat));
    game.events.on('animal-dismounted', () => { if (this._mode === 'riding') this.endVehicle(); });
    game.events.on('boat-left', () => { if (this._mode === 'boating') this.endVehicle(); });
  }

  // ───────────── PlayerApi ─────────────

  get position(): Vec3 { const p = this.body.position; return { x: p.x, y: p.y - this.body.height / 2, z: p.z }; }
  get velocity(): Vec3 { return this.vel; }
  get eye(): Vec3 { const p = this.position; return { x: p.x, y: p.y + this.body.height - T.eyeBelowTop, z: p.z }; }
  get mode() { return this._mode; }
  get thirdPerson() { return this.rig.thirdPerson; }
  get motion(): NonNullable<PlayerApi['motion']> {
    const s = this.script;
    if (s) return { kind: s.kind === 'descend' ? 'mantle' : s.kind, t: s.t / s.dur, stride: this.stride };
    const b = this.hands.busy;
    if (b) return { kind: b, t: this.hands.swing, stride: this.stride };
    if (this.rollT > 0) return { kind: 'roll', t: 1 - this.rollT / T.rollTime, stride: this.stride };
    if (this.stumbleT > 0) return { kind: 'stumble', t: 1 - this.stumbleT / T.stumbleTime, stride: this.stride };
    return { kind: 'none', t: 0, stride: this.stride };
  }
  get throwCharge() { return this.hands.charge; }

  forward(): Vec3 {
    const cp = Math.cos(this.pitch);
    return { x: -Math.sin(this.yaw) * cp, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * cp };
  }

  teleport(p: Vec3, yaw?: number) {
    this.script = null;
    if (this._mode === 'riding' || this._mode === 'boating') this.leaveVehicle();
    this.body.setHeight(T.height);
    this.crouching = false;
    this.setFeet({ x: p.x, y: p.y + 0.03, z: p.z });
    this.vel = { x: 0, y: 0, z: 0 };
    if (yaw !== undefined) this.yaw = yaw;
    if (!FROZEN.has(this._mode)) this._mode = 'foot';
    this.resetAir();
    this.stuckT = 0; this.slideT = 0; this.rollT = 0; this.stumbleT = 0; this.jumped = false; this.buffer = 0;
    this.safe = { x: p.x, y: p.y + 0.03, z: p.z };
    this.rig.snap(this.position, T.height - T.eyeBelowTop);
  }

  impulse(v: Vec3) {
    if (this.script || this._mode === 'riding' || this._mode === 'boating') return;
    if (this._mode === 'climbing' || this._mode === 'ladder') this._mode = 'foot';
    this.vel.x += v.x; this.vel.y += v.y; this.vel.z += v.z;
    if (v.y > 1) { this.grounded = false; this.coyote = 0; }
    this.stumbleT = Math.max(this.stumbleT, 0.25);
    this.rig.kick(clamp(Math.hypot(v.x, v.y, v.z) * 0.25, 0.3, 2));
  }

  damage(amount: number, cause: string) {
    if (amount <= 0 || this._mode === 'down' || this._mode === 'sleeping') return;
    this.health = Math.max(0, this.health - amount);
    this.rig.kick(clamp(amount / 20, 0.4, 2.5));
    this.game.audio.play('hurt', { volume: clamp(amount / 40, 0.3, 1) });
    if (this.health > 0) return;
    this.finishScript();
    this.leaveVehicle();
    this._mode = 'down'; this.downT = 0; this.sprinting = false;
    this.game.events.emit('player-down', { cause });
  }

  setMode(mode: PlayerMode) {
    if (mode === this._mode) return;
    if (FROZEN.has(mode)) { this.finishScript(); this.leaveVehicle(); this.sprinting = false; this.slideT = 0; this.downT = 0; }
    this._mode = mode;
    this.resetAir();
  }

  restoreStamina() { this.stamina = 1; this.exhausted = false; }

  ride(id: number): boolean {
    if (this._mode !== 'foot' || !this.game.animals.mount(id)) return false;
    this.beginRide(id);
    return true;
  }
  boardBoat(id: number): boolean {
    if ((this._mode !== 'foot' && this._mode !== 'swimming') || !this.game.boats.board(id)) return false;
    this.beginBoat(id);
    return true;
  }

  // ───────────── the step ─────────────

  fixedUpdate(dt: number) {
    this.steps++;
    const input = this.game.input;
    this.takeLook();
    const before = this.position;
    this.stepDy = 0;

    this.buffer = input.pressed('jump') ? T.buffer : Math.max(0, this.buffer - dt);
    this.crouchPressT = input.pressed('crouch') ? 0 : this.crouchPressT + dt;
    this.slideCool = Math.max(0, this.slideCool - dt);
    this.rollT = Math.max(0, this.rollT - dt);
    this.stumbleT = Math.max(0, this.stumbleT - dt);
    this.ladderCool = Math.max(0, this.ladderCool - dt);
    this.grabCool = Math.max(0, this.grabCool - dt);

    const wasVehicle = this._mode === 'riding' || this._mode === 'boating';
    if (this.script) this.stepScript(dt);
    else switch (this._mode) {
      case 'riding': case 'boating': this.stepVehicle(dt); break;
      case 'swimming': this.stepSwim(dt); break;
      case 'climbing': this.stepClimb(dt); break;
      case 'ladder': this.stepLadder(dt); break;
      default: this.stepFoot(dt); break;
    }

    const free = !FROZEN.has(this._mode);
    if (input.pressed('camera') && free) this.rig.thirdPerson = !this.rig.thirdPerson;
    if (input.pressed('whistle') && free && this._mode !== 'swimming') this.game.events.emit('noise', { at: this.eye, radius: 40, kind: 'whistle' });
    const eye = this.eye, look = this.forward();
    const onFeet = free && !this.script && (this._mode === 'foot' || this._mode === 'sliding' || this._mode === 'swimming');
    const vehicle = this._mode === 'riding' || this._mode === 'boating';
    if (wasVehicle) this.interact.step(dt, eye, look, false); // the E that got him off is spent
    else if (!this.script) {
      const taken = this.interact.step(dt, eye, look, onFeet);
      if (!taken && onFeet && !this.interact.current && input.pressed('use')) this.tryVehicleNear();
    } else this.interact.step(dt, eye, look, false);
    this.hands.step(dt, (onFeet && this._mode !== 'swimming') || (vehicle && !!this.game.props.held), eye, look, this.vel);

    this.stepStamina(dt);
    const after = this.position;
    this.steps10(after);
    this.footsteps(before, after);
    if (this._mode === 'foot' || this._mode === 'sliding') this.unstick(dt, before, after);
    if (this._mode === 'down') { this.downT += dt; if (this.downT > 15) { this.health = Math.max(this.health, 30); this._mode = 'foot'; } }

    const h = Math.hypot(this.vel.x, this.vel.z);
    this.rig.fixed(dt, {
      feet: after,
      eyeHeight: this._mode === 'sleeping' ? 0.35 : this._mode === 'swimming' ? T.floatDepth + 0.24 : this.body.height - T.eyeBelowTop,
      speed: h, grounded: this.grounded && !this.script, sprinting: this.sprinting && this._mode === 'foot', strafe: free ? input.move.x : 0,
      sliding: this._mode === 'sliding', bob: this.game.settings.headBob, stepDy: this.stepDy, stride: this.stride,
      gait: this.game.settings.headBob ? this.vehicle.gait : 0,
      roll: this.rollT > 0 ? smooth(Math.sin((1 - this.rollT / T.rollTime) * Math.PI)) : 0,
      down: this._mode === 'down', lean: this.script?.kind === 'mantle' ? -0.1 * Math.sin((Math.PI * this.script.t) / this.script.dur) : 0,
    });
  }

  update(dt: number) {
    // The loop's own accumulator is private; this mirrors it so drawing falls between steps.
    const n = this.steps; this.steps = 0;
    if (this.game.paused || this.game.ui.modal) this.game.input.consumeLook();
    else this.takeLook();
    let alpha = 1;
    if (!this.game.paused) {
      this.acc += dt - n * DT;
      if (dt === DT || this.acc < -1e-4 || this.acc >= DT) this.acc = n >= 3 || dt === DT ? 0 : clamp(this.acc, 0, DT); // 3: core/game.ts MAX_STEPS_PER_FRAME
      if (dt !== DT) alpha = clamp(this.acc / DT, 0, 1);
    }
    this.hands.mark(this.game.camera);
    this.rig.render(this.game, this.game.camera, alpha, this.yaw + this.sway(0.31, 0.030), this.pitch + this.sway(0.47, 0.018), dt, this.position.y);
    this.drawFigure(dt);
    const hidden = this.rig.thirdPerson || this._mode === 'boating' || this._mode === 'riding' || FROZEN.has(this._mode);
    const reaching = !!this.script && this.script.kind !== 'vault' || this._mode === 'climbing' || this._mode === 'ladder' || this._mode === 'swimming';
    this.hands.draw(dt, hidden ? 'hidden' : reaching ? 'reach' : this.sprinting ? 'run' : 'rest', this.stride, Math.hypot(this.vel.x, this.vel.z));
  }

  /** The man himself, for the camera behind him. */
  private drawFigure(dt: number) {
    const m = this._mode, v = this.vel, speed = Math.hypot(v.x, v.z), g = this.game;
    const show = this.rig.thirdPerson && m !== 'cutscene';
    if (show || g.tick > 30) this.figure.make();
    let at: Vec3 = this.rig.feet, turn: number | null = speed > 0.6 ? Math.atan2(-v.x, -v.z) : null;
    if (m === 'riding') { const a = g.animals.all?.find((q) => q.id === this.mount); if (a) at = a.position; turn = this.vehicle.yaw; }
    else if (m === 'boating') turn = this.vehicle.yaw;
    else if (m === 'climbing' || m === 'ladder') turn = Math.atan2(this.wall.nx, this.wall.nz);
    else if (this.script) { const s = this.script, dx = s.to.x - s.from.x, dz = s.to.z - s.from.z; if (Math.hypot(dx, dz) > 0.05) turn = Math.atan2(-dx, -dz) + (s.kind === 'descend' ? Math.PI : 0); }
    const mo = this.motion;
    this.figure.draw(dt, show, at, { mode: m, motion: mo.kind, speed, up: v.y, grounded: this.grounded || this.airTime < 0.12, crouching: this.crouching, sprinting: this.sprinting, holding: g.props.held?.kind ?? null, way: this.vehicle.speed }, mo.t, this.yaw, turn);
  }

  /** Beer: the view wanders a little. */
  private sway(rate: number, size: number) { return this.tipsy > 0 ? Math.sin((this.game.tick / 60) * rate * Math.PI * 2) * size * clamp(this.tipsy, 0, 1) : 0; }

  private takeLook() {
    const l = this.game.input.consumeLook();
    if (FROZEN.has(this._mode)) return;
    this.yaw += l.yaw;
    this.pitch = clamp(this.pitch + l.pitch, -1.5, 1.5);
  }

  // ───────────── on foot ─────────────

  /** Wished direction on the ground (unit or shorter), from the sticks and the look. */
  private wish() {
    if (FROZEN.has(this._mode)) return { x: 0, z: 0, m: 0 };
    const m = this.game.input.move, s = Math.sin(this.yaw), c = Math.cos(this.yaw);
    return { x: -s * m.y + c * m.x, z: -c * m.y - s * m.x, m: Math.min(1, Math.hypot(m.x, m.y)) };
  }

  private setFeet(p: Vec3) { this.body.setPosition({ x: p.x, y: p.y + this.body.height / 2, z: p.z }); }

  private stand(height: number): boolean {
    const h = this.body.height;
    if (Math.abs(h - height) < 1e-3) return true;
    if (height > h) {
      const f = this.position;
      if (blocked(this.game.physics, { x: f.x, y: f.y + 0.03, z: f.z }, T.radius - 0.02, height)) return false;
    }
    this.body.setHeight(height);
    return true;
  }

  private waterHere(f: Vec3) {
    const w = this.game.city.waterAt(f.x, f.z);
    return w && f.y < w.level ? { sub: w.level - f.y, level: w.level, flow: w.flow } : null;
  }

  private stepFoot(dt: number) {
    const input = this.game.input, ph = this.game.physics;
    const frozen = FROZEN.has(this._mode);
    const f = this.position;
    const w = this.wish();
    const speed = Math.hypot(this.vel.x, this.vel.z);
    const water = this.waterHere(f);
    if (water && water.sub > T.swimDepth + 0.05 && !frozen) { this.enterWater(water.sub); return this.stepSwim(dt); }
    if (water && !this.wasInWater && water.sub > 0.25 && this.vel.y < -3) this.splash(f, water.level);
    this.wasInWater = !!water;

    // ── posture ──
    const wantCrouch = !frozen && input.down('crouch') && this.hindered >= 1;
    const surf = this.groundSurface(f);
    const wading = (water && water.sub > 0.3) || (this.grounded && (surf === 'mud' || (surf === 'reed' && this.onTerrain(f))));
    if (this._mode === 'sliding') {
      this.slideT -= dt;
      if (this.slideT <= 0 || speed < 2.5) { this._mode = 'foot'; this.slideCool = 0.35; }
    } else if (!frozen && this.grounded && this.slideCool <= 0 && this.crouchPressT < 0.15 && wantCrouch && speed > 5.6 && !wading && this.rollT <= 0) {
      this._mode = 'sliding'; this.slideT = T.slideTime; this.crouchPressT = 9;
      this.slideDir = { x: this.vel.x / speed, z: this.vel.z / speed };
      this.game.audio.play('slide', { at: f });
      this.game.look.burst('dust', f, { count: 10 });
      this.game.events.emit('noise', { at: f, radius: 7, kind: 'slide' });
    }
    if (this._mode === 'sliding') { this.stand(T.slideHeight); this.crouching = true; }
    else if (this.rollT > 0 || wantCrouch) { if (!this.stand(T.crouchHeight)) this.stand(T.slideHeight); this.crouching = true; }
    else if (this.stand(T.height)) this.crouching = false;
    else { this.stand(T.crouchHeight); this.crouching = true; }

    // ── wished speed ──
    this.sprinting = !frozen && input.down('sprint') && w.m > 0.3 && input.move.y > 0.1 && !this.crouching && !wading && this.stumbleT <= 0;
    let target: number = this.sprinting ? (this.exhausted ? T.jog : T.sprint) : T.walk;
    if (this.crouching && this.rollT <= 0) target = T.crouch;
    if (wading) target = Math.min(target, water ? lerp(T.walk, T.wade, smooth((water.sub - 0.25) / 0.3)) : T.wade);
    if (this.sprinting && surf === 'dust' && this.grounded) target *= 1 - 0.12 * (this.game.mud ?? 0); // rain in the night
    if (this.stumbleT > 0) target *= 0.35;
    if (this.hindered < 1) { target *= this.hindered; this.buffer = 0; }
    if (this.rollT > 0) target = Math.max(5.5, target);

    // ── ladders, vaults, jumps ──
    const dir = w.m > 0.2 ? { x: w.x / Math.hypot(w.x, w.z), z: w.z / Math.hypot(w.x, w.z) } : { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
    const pushing = w.m > 0.3;
    if (!frozen && this.ladderCool <= 0 && this.tryLadder(f, dir, pushing)) return;
    if (this.grounded) this.coyote = T.coyote; else this.coyote = Math.max(0, this.coyote - dt);

    if (!frozen && this.buffer > 0 && (this.grounded || this.coyote > 0)) {
      const l = findLedge(ph, f, dir, { minRise: T.stepUp + 0.02, maxRise: T.mantleStand, reach: T.radius + 0.4 + speed * 0.08, maxDrop: 2.2, skipLadders: true, flat: speed > 3 ? 1.05 : undefined });
      if (l && this.takeLedge(l, f, speed, dir, true)) return;
      if (this._mode === 'sliding' || this.crouching) {
        if (this.stand(T.height)) { if (this._mode === 'sliding') this._mode = 'foot'; this.crouching = false; }
      }
      if (this.body.height > T.crouchHeight) { this.jump(f); }
    } else if (this.grounded && pushing && speed > 4.6 && this._mode === 'foot' && !this.crouching && this.vel.x * dir.x + this.vel.z * dir.z > 4) {
      const l = findLedge(ph, f, dir, { minRise: T.stepUp + 0.02, maxRise: T.vaultHeight + 0.05, reach: T.radius + 0.12 + speed * 0.07, maxDrop: 2.2, skipLadders: true, flat: 1.05 });
      // A roof's edge with a street below it holds him back unless he jumps.
      if (l && l.dropBeyond < 1.9 && this.takeLedge(l, f, speed, dir, false)) return;
    }

    // ── air: catch the ledge, climb the wall ──
    if (!this.grounded && !frozen && this.grabCool <= 0 && this.vel.y > -14 && this.coyote <= 0) {
      const intent = pushing || input.down('jump');
      if (intent) {
        const l = findLedge(ph, f, dir, { minRise: 0.08, maxRise: T.airReach, reach: T.radius + 0.22 + speed * 0.05, skipLadders: true });
        if (l) {
          const apex = f.y + (this.vel.y > 0 ? (this.vel.y * this.vel.y) / (2 * T.gravityUp) : 0);
          // Leave him alone when he will clear it by himself.
          if (!(this.vel.y > 0.5 && apex > l.peakY + 0.06) && this.takeLedge(l, f, speed, dir, false)) return;
        }
        if (this.jumped && this.vel.y < 1.6 && this.vel.y > -9 && this.climbed < T.climbExtra && this.stamina > 0.04 && pushing && this.tryWall(f, dir)) return;
      }
    }

    // ── velocity ──
    if (this._mode === 'sliding') {
      const u = 1 - this.slideT / T.slideTime, sp = lerp(T.slideSpeed, T.slideEnd, u * u);
      this.slideDir.x += w.x * 1.2 * dt; this.slideDir.z += w.z * 1.2 * dt;
      const l = Math.hypot(this.slideDir.x, this.slideDir.z) || 1;
      this.slideDir.x /= l; this.slideDir.z /= l;
      this.vel.x = this.slideDir.x * sp; this.vel.z = this.slideDir.z * sp;
    } else if (this.grounded) {
      if (w.m > 0.05) this.refSpeed = Math.max(target, speed * 0.98);
      const v = groundVelocity(this.vel.x, this.vel.z, w.x * target, w.z * target, this.refSpeed, dt);
      this.vel.x = v.x; this.vel.z = v.z;
    } else {
      const v = airVelocity(this.vel.x, this.vel.z, w.x * target, w.z * target, dt);
      this.vel.x = v.x; this.vel.z = v.z;
    }
    this.softPush(f);
    this.integrate(dt, f, water?.flow && water.sub > 0.5 ? water.flow : undefined);
  }

  private jump(f: Vec3) {
    this.vel.y = JUMP_SPEED;
    this.buffer = 0; this.coyote = 0; this.grounded = false; this.jumped = true; this.climbed = 0;
    this.takeoffY = f.y; this.peakY = f.y; this.airTime = 0;
    this.slideCool = 0;
    this.game.audio.play('jump', { at: f, volume: 0.4 });
  }

  /** Gravity, the move itself, landing. */
  private integrate(dt: number, f: Vec3, flow?: { x: number; z: number }) {
    const wasGrounded = this.grounded, vy0 = this.vel.y;
    const rising = this.vel.y > 0;
    let dy: number;
    if (wasGrounded && !rising) { this.vel.y = 0; dy = 0; }
    else {
      const g = rising ? T.gravityUp : T.gravityDown;
      dy = this.vel.y * dt - 0.5 * g * dt * dt;
      this.vel.y = Math.max(-T.maxFall, this.vel.y - g * dt);
    }
    const want = { x: (this.vel.x + (flow?.x ?? 0)) * dt, y: dy, z: (this.vel.z + (flow?.z ?? 0)) * dt };
    const r = wasGrounded && !rising ? this.mover.walk(want.x, want.z, 0.35) : this.mover.fly(want);
    this.bump(r, want, dt);
    const p = this.position;
    this.grounded = r.grounded && !(rising && this.vel.y > 0.5);
    if (r.ground) this.ground = r.ground;
    if (rising && !this.grounded && r.delta.y < dy * 0.3) this.vel.y = Math.min(this.vel.y, 0); // a ceiling
    const h = Math.hypot(r.delta.x, r.delta.z);
    if (wasGrounded && this.grounded && Math.abs(r.delta.y) > h * 0.95 + 0.02) this.stepDy = r.delta.y;

    if (this.grounded) {
      if (!wasGrounded) this.land(p, vy0);
      this.resetAir();
    } else {
      if (wasGrounded && !this.jumped) { this.takeoffY = f.y; this.peakY = f.y; }
      this.airTime += dt;
      this.peakY = Math.max(this.peakY, p.y);
    }
  }

  /** Lose only the speed that goes into the wall. */
  private bump(r: MoveResult, want: Vec3, dt: number) {
    if (!r.hitWall) return;
    const l = Math.hypot(want.x, want.z);
    if (l < 1e-5) return;
    const got = Math.hypot(r.delta.x, r.delta.z);
    if (got > l * 0.85) return;
    this.vel.x = r.delta.x / dt; this.vel.z = r.delta.z / dt;
  }

  private resetAir() {
    const y = this.position.y;
    this.takeoffY = y; this.peakY = y; this.airTime = 0;
    if (this.grounded) { this.jumped = false; this.climbed = 0; }
  }

  private land(p: Vec3, vy: number) {
    const drop = fallFrom(this.takeoffY, this.peakY) - p.y;
    const surface = this.groundSurface(p);
    if (this.airTime > 0.12) this.emitStep(p, surface, clamp(0.5 + drop * 0.25, 0.5, 1.6));
    this.rig.kick(clamp(-vy * 0.17, 0, 3.4) * (drop > 0.4 || this.jumped ? 1 : 0.3));
    if (drop > 1.6) {
      this.game.look.burst('dust', p, { count: Math.round(clamp(drop * 4, 6, 24)) });
      this.game.audio.play('land', { at: p, volume: clamp(drop / 5, 0.3, 1) });
      this.game.events.emit('noise', { at: p, radius: clamp(4 + drop * 2, 6, 18), kind: 'land' });
    }
    const soft = !!this.ground && (SOFT_PARTS.test(this.ground.part ?? '') || (this.ground.surface === 'reed' && this.ground.part !== 'roof')) || !!this.waterHere(p);
    const input = this.game.input;
    const rolled = drop > 2 && !FROZEN.has(this._mode) && (input.down('crouch') || this.crouchPressT < T.rollWindow);
    if (rolled) {
      this.rollT = T.rollTime; this.crouchPressT = 9;
      this.game.audio.play('roll', { at: p });
      const s = Math.hypot(this.vel.x, this.vel.z), w = this.wish();
      const m = Math.hypot(w.x, w.z);
      if (s < 5.5 && m > 0.2) { this.vel.x = (w.x / m) * 5.5; this.vel.z = (w.z / m) * 5.5; }
    }
    const hurt = fallDamage(drop, rolled, soft);
    if (hurt > 0) {
      if (!rolled) { this.stumbleT = T.stumbleTime; this.vel.x *= 0.35; this.vel.z *= 0.35; }
      this.damage(hurt, 'fall');
    }
  }

  // ───────────── over things ─────────────

  /** Begin the climb, vault or hurdle a ledge allows. False if a plain jump is better. */
  private takeLedge(l: Ledge, f: Vec3, speed: number, dir: { x: number; z: number }, jumping: boolean): boolean {
    const along = Math.max(0, this.vel.x * dir.x + this.vel.z * dir.z);
    const fast = along > 3;
    const keep = Math.max(along, fast ? 4.5 : 0);
    const run = Math.max(0.05, Math.hypot(l.stand.x - f.x, l.stand.z - f.z));
    if (l.rise <= T.vaultHeight + 0.05 && fast && l.over && l.depth <= T.vaultDepth + 0.1 && !l.crouch) {
      this.begin({ kind: 'vault', t: 0, dur: clamp(run / keep, 0.12, 0.6), from: f, peakY: l.peakY, to: l.stand, exit: { x: dir.x * keep, y: 0, z: dir.z * keep }, crouch: false });
      return true;
    }
    if (jumping && fast && l.rise <= T.vaultHeight && l.dropBeyond > 1.35) {
      // One foot on the parapet and off: the leap across a lane.
      this.begin({ kind: 'vault', t: 0, dur: clamp(run / keep, 0.08, 0.3), from: f, peakY: l.stand.y, to: l.stand, exit: { x: dir.x * Math.max(keep, 6), y: JUMP_SPEED * 0.8, z: dir.z * Math.max(keep, 6) }, crouch: false });
      return true;
    }
    if (jumping && fast && l.rise < 0.95 && !l.over) return false; // a jump clears it
    // He comes over the edge already moving, if that is what the player is asking for.
    const wants = this.wish().m > 0.3;
    const out = wants ? (this.game.input.down('sprint') ? 4.6 : 3) : 0;
    if (fast && l.rise <= T.vaultHeight + 0.05 && !l.crouch) {
      // Bounding up onto something low without breaking stride.
      this.begin({ kind: 'vault', t: 0, dur: clamp(run / keep, 0.1, 0.45), from: f, peakY: l.peakY, to: l.stand, exit: { x: dir.x * keep, y: 0, z: dir.z * keep }, crouch: false });
      return true;
    }
    this.begin({ kind: 'mantle', t: 0, dur: mantleTime(l.rise), from: f, peakY: Math.max(l.peakY, f.y), to: l.stand, exit: { x: dir.x * out, y: 0, z: dir.z * out }, crouch: l.crouch });
    return true;
  }

  private begin(s: Script) {
    this.script = s;
    this.buffer = 0; this.coyote = 0; this.slideT = 0;
    this._mode = s.kind === 'descend' ? 'ladder' : 'mantling';
    this.sprinting = this.sprinting && s.kind === 'vault';
    this.vel.y = 0;
    this.game.audio.play(s.kind === 'vault' ? 'vault' : 'climb', { at: s.from, volume: 0.6 });
    this.game.events.emit('noise', { at: { ...s.from }, radius: 5, kind: 'climb' });
  }

  private stepScript(dt: number) {
    const s = this.script!;
    s.t += dt;
    if (s.t >= s.dur - 1e-6) return this.finishScript();
    const u = s.t / s.dur;
    const p = s.kind === 'vault' ? vaultPath(s.from, s.peakY, s.to, u) : mantlePath(s.from, s.peakY, s.to, u);
    const q = this.position;
    if (s.kind !== 'vault') { this.vel.x = (p.x - q.x) / dt; this.vel.z = (p.z - q.z) / dt; }
    this.vel.y = (p.y - q.y) / dt;
    this.setFeet(p);
  }

  private finishScript() {
    const s = this.script;
    if (!s) return;
    this.script = null;
    if (s.crouch) { this.body.setHeight(T.slideHeight); this.crouching = true; }
    this.setFeet(s.to);
    this.vel = { ...s.exit };
    if (s.ladder) { this._mode = 'ladder'; this.wall = s.ladder; this.grounded = false; return; }
    this._mode = 'foot';
    this.grounded = s.exit.y <= 0;
    this.jumped = s.exit.y > 0;
    this.climbed = 0;
    const y = this.position.y;
    this.takeoffY = y; this.peakY = y; this.airTime = 0;
    if (this.jumped) this.grabCool = 0.12;
  }

  // ───────────── rough walls ─────────────

  private roughWall(f: Vec3, dir: { x: number; z: number }, reach: number) {
    const hit = this.game.physics.raycast({ x: f.x, y: f.y + 1.1, z: f.z }, { x: dir.x, y: 0, z: dir.z }, reach, Layer.World);
    if (!hit || Math.abs(hit.normal.y) > 0.35 || isLadder(hit.tag)) return null;
    if (hit.tag.surface && SMOOTH_SURFACES.has(hit.tag.surface)) return null;
    const l = Math.hypot(hit.normal.x, hit.normal.z);
    return { nx: hit.normal.x / l, nz: hit.normal.z / l, distance: hit.distance };
  }

  private tryWall(f: Vec3, dir: { x: number; z: number }): boolean {
    const w = this.roughWall(f, dir, T.radius + 0.25);
    if (!w || w.nx * dir.x + w.nz * dir.z > -0.7) return false;
    this._mode = 'climbing';
    this.wall = { nx: w.nx, nz: w.nz };
    this.vel = { x: 0, y: 0, z: 0 };
    return true;
  }

  private stepClimb(dt: number) {
    const f = this.position, w = this.wish(), input = this.game.input;
    const inX = -this.wall.nx, inZ = -this.wall.nz;
    const drop = () => { this._mode = 'foot'; this.grabCool = 0.1; this.resetAirAt(f.y); };
    if (input.pressed('jump')) return this.kickOff(f);
    if (input.pressed('crouch') || (w.m > 0.2 ? w.x * inX + w.z * inZ < 0.2 : !input.down('jump'))) return drop();
    const l = findLedge(this.game.physics, f, { x: inX, z: inZ }, { minRise: 0.08, maxRise: T.airReach, reach: T.radius + 0.35, skipLadders: true });
    if (l) { this.takeLedge(l, f, 0, { x: inX, z: inZ }, false); return; }
    const wall = this.roughWall(f, { x: inX, z: inZ }, T.radius + 0.35);
    if (!wall || this.climbed >= T.climbExtra || this.stamina <= 0.01) { this.climbed = Math.max(this.climbed, T.climbExtra); return drop(); }
    this.wall = { nx: wall.nx, nz: wall.nz };
    this.vel = { x: 0, y: T.climbSpeed, z: 0 };
    const gap = wall.distance - (T.radius + 0.04);
    const r = this.body.move({ x: inX * gap * 0.3, y: T.climbSpeed * dt, z: inZ * gap * 0.3 }, { snap: 0, stepHeight: 0 });
    this.climbed += T.climbSpeed * dt;
    if (r.delta.y < T.climbSpeed * dt * 0.2) this.climbed += 0.05;
    this.grounded = false;
    this.takeoffY = this.peakY = this.position.y;
    this.pace(dt * 2.6, 'climb');
  }

  private resetAirAt(y: number) { this.takeoffY = y; this.peakY = y; this.airTime = 0; this.grounded = false; this.vel = { x: 0, y: 0, z: 0 }; }

  /** Push off a wall, ladder or trunk: away from it, or where he looks if that is not into it. */
  private kickOff(f: Vec3) {
    const s = -Math.sin(this.yaw), c = -Math.cos(this.yaw);
    const out = s * this.wall.nx + c * this.wall.nz;
    let x = this.wall.nx, z = this.wall.nz;
    if (out > -0.35) { x = s + this.wall.nx * 0.45; z = c + this.wall.nz * 0.45; }
    const l = Math.hypot(x, z) || 1;
    this._mode = 'foot';
    this.resetAirAt(f.y);
    this.vel = { x: (x / l) * 5.2, y: JUMP_SPEED * 0.9, z: (z / l) * 5.2 };
    this.jumped = true; this.buffer = 0; this.coyote = 0;
    this.climbed = T.climbExtra; // no climbing up between two walls for ever
    this.ladderCool = 0.4; this.grabCool = 0.15;
  }

  // ───────────── ladders ─────────────

  private tryLadder(f: Vec3, dir: { x: number; z: number }, pushing: boolean): boolean {
    const ph = this.game.physics;
    const chest = { x: f.x, y: f.y + Math.min(0.9, this.body.height * 0.7), z: f.z };
    if (pushing) {
      const l = findLadder(ph, chest, dir, T.radius + (this.grounded && !this.sprinting ? 0.75 : 0.25));
      if (l && l.nx * dir.x + l.nz * dir.z < -0.55) {
        // From a roof, the head of a ladder that goes down the outside.
        const out = { x: l.point.x + dir.x * 0.5, y: chest.y, z: l.point.z + dir.z * 0.5 };
        const below = ph.raycast(out, { x: 0, y: -1, z: 0 }, 60, Layer.World);
        if (this.grounded && below && below.distance > 0.02 && below.point.y < f.y - 1.8) {
          if (this.sprinting) return false;
          const to = { x: l.point.x + dir.x * 0.46, y: f.y - 1.1, z: l.point.z + dir.z * 0.46 };
          if (blocked(ph, { ...to, y: to.y + 0.03 }, T.radius - 0.03, T.height)) return false;
          this.begin({ kind: 'descend', t: 0, dur: 0.55, from: f, peakY: f.y + 0.7, to, exit: { x: 0, y: 0, z: 0 }, crouch: false, ladder: { nx: dir.x, nz: dir.z } });
          this.yaw = Math.atan2(dir.x, dir.z); // turn to face the rungs
          return true;
        }
        if (l.distance <= T.radius + 0.25) return this.onLadder(l.nx, l.nz);
      }
    }
    // Stepping off an edge above a ladder without jumping: he catches the top of it.
    if (!this.grounded && !this.jumped && this.airTime > 0.03 && this.airTime < 0.5) {
      const s = Math.hypot(this.vel.x, this.vel.z);
      if (s > 0.2 && s < 5) {
        const back = { x: -this.vel.x / s, z: -this.vel.z / s };
        const l = findLadder(ph, { x: f.x, y: f.y + 0.1, z: f.z }, back, 0.8);
        if (l) { this.yaw = Math.atan2(l.nx, l.nz); return this.onLadder(l.nx, l.nz); }
      }
    }
    return false;
  }

  private onLadder(nx: number, nz: number): boolean {
    if (!this.stand(T.height)) return false;
    this._mode = 'ladder'; this.wall = { nx, nz }; this.crouching = false; this.sprinting = false;
    this.vel = { x: 0, y: 0, z: 0 }; this.grounded = false; this.buffer = 0;
    return true;
  }

  private stepLadder(dt: number) {
    const f = this.position, input = this.game.input, ph = this.game.physics;
    if (this.buffer > 0) return this.kickOff(f);
    const dir = { x: -this.wall.nx, z: -this.wall.nz };
    const high = findLadder(ph, { x: f.x, y: f.y + 1.1, z: f.z }, dir, 0.95);
    const low = findLadder(ph, { x: f.x, y: f.y + 0.15, z: f.z }, dir, 0.95);
    const hold = high ?? low;
    // Forward is up when he faces the rungs, and the other way when he has turned from them.
    const facing = -Math.sin(this.yaw) * dir.x - Math.cos(this.yaw) * dir.z;
    let v = input.move.y * (facing < -0.3 ? -1 : 1);
    if (input.pressed('crouch') || !hold) { this._mode = 'foot'; this.ladderCool = 0.4; this.resetAirAt(f.y); return; }
    this.wall = { nx: hold.nx, nz: hold.nz };
    if (v > 0.1) {
      const l = findLedge(ph, f, dir, { minRise: 0.05, maxRise: 1.45, reach: 1.0 });
      if (l && this.takeLedge(l, f, 0, dir, false)) return;
      if (!high) v = 0;
    }
    const vy = v * T.ladderSpeed;
    const gap = hold.distance - (T.radius + 0.05);
    // Round a trunk with A and D.
    const side = input.move.x * 1.1 * dt;
    const r = this.body.move({ x: dir.x * gap * 0.3 - dir.z * side, y: vy * dt, z: dir.z * gap * 0.3 + dir.x * side }, { snap: 0, stepHeight: 0 });
    this.vel = { x: 0, y: vy, z: 0 };
    this.takeoffY = this.peakY = this.position.y;
    this.pace(Math.abs(vy) * dt * 1.6, 'ladder');
    if (vy < -0.1 && r.grounded) { this._mode = 'foot'; this.grounded = true; this.ladderCool = 0.5; this.resetAir(); return; }
    if (vy > 0.1 && r.delta.y < vy * dt * 0.2) {
      const l = findLedge(ph, f, dir, { minRise: 0.05, maxRise: T.mantleStand, reach: 1.0 });
      if (l) this.takeLedge(l, f, 0, dir, false);
    }
  }

  // ───────────── water ─────────────

  private splash(f: Vec3, level: number) {
    const at = { x: f.x, y: level, z: f.z };
    this.game.look.burst('splash', at, { count: 24 });
    this.game.audio.play('splash', { at });
    this.game.events.emit('noise', { at, radius: 14, kind: 'splash' });
  }

  private enterWater(sub: number) {
    const f = this.position;
    if (this.vel.y < -2.5) this.splash(f, f.y + sub);
    this.stand(T.height);
    this._mode = 'swimming'; this.crouching = false; this.sprinting = false; this.slideT = 0; this.rollT = 0;
    this.vel.x *= 0.5; this.vel.z *= 0.5;
  }

  private stepSwim(dt: number) {
    const f = this.position, water = this.waterHere(f), w = this.wish();
    if (!water) { this._mode = 'foot'; this.resetAirAt(f.y); return; }
    const dir = w.m > 0.2 ? { x: w.x / Math.hypot(w.x, w.z), z: w.z / Math.hypot(w.x, w.z) } : { x: -Math.sin(this.yaw), z: -Math.cos(this.yaw) };
    const jump = this.buffer > 0;
    if ((jump || w.m > 0.4) && water.sub > 0.7) {
      const l = findLedge(this.game.physics, f, dir, { minRise: 0.3, maxRise: jump ? 3.3 : T.floatDepth + 0.7, reach: T.radius + (jump ? 0.7 : 0.3), skipLadders: true });
      // Only onto something out of deep water.
      if (l && water.level - l.stand.y < 0.8) { this.takeLedge(l, f, 0, dir, false); return; }
    }
    if (w.m > 0.3 && this.ladderCool <= 0 && this.tryLadder(f, dir, true)) return;
    const k = 1 - Math.exp(-6 * dt);
    this.vel.x += (w.x * T.swim - this.vel.x) * k;
    this.vel.z += (w.z * T.swim - this.vel.z) * k;
    const wantY = clamp((water.sub - T.floatDepth) * 3.5, -2, 2.6);
    this.vel.y += (wantY - this.vel.y) * (1 - Math.exp(-(this.vel.y < -3 ? 5 : 9) * dt));
    const flow = water.flow ?? { x: 0, z: 0 };
    const want = { x: (this.vel.x + flow.x) * dt, y: this.vel.y * dt, z: (this.vel.z + flow.z) * dt };
    const r = this.body.move(want, { snap: 0, stepHeight: T.stepUp });
    if (r.hitWall && Math.hypot(r.delta.x, r.delta.z) < Math.hypot(want.x, want.z) * 0.85) { this.vel.x = r.delta.x / dt - flow.x; this.vel.z = r.delta.z / dt - flow.z; }
    this.pace((0.35 + Math.hypot(this.vel.x, this.vel.z) * 0.35) * dt, 'swim_stroke');
    this.grounded = r.grounded;
    this.takeoffY = this.peakY = this.position.y;
    const now = this.waterHere(this.position);
    if (!now || (r.grounded && now.sub < T.swimDepth - 0.02)) { this._mode = 'foot'; this.wasInWater = true; this.vel.y = 0; this.resetAir(); }
  }

  // ───────────── mounts and boats ─────────────

  private tryVehicleNear() {
    const p = this.position;
    const pick = <A extends { id: number; position: Vec3 }>(list: A[]) =>
      list.map((a) => ({ a, d: Math.hypot(a.position.x - p.x, a.position.z - p.z) })).sort((x, y) => x.d - y.d)[0]?.a;
    const d = pick(this.game.animals.near(p, 2.2, 'donkey') as { id: number; position: Vec3 }[]);
    if (d && this.ride(d.id)) return;
    const b = pick(this.game.boats.near(p, 3.2) as { id: number; position: Vec3 }[]);
    if (b) this.boardBoat(b.id);
  }

  private beginRide(id: number) {
    if (this._mode === 'riding') return;
    this.enterVehicle('riding'); this.mount = id;
    if (!this.toldReins) { this.toldReins = true; this.game.ui.toast('W A S D to ride, Shift to gallop, E to get down', 'info'); }
  }
  private beginBoat(id: number) {
    if (this._mode === 'boating') return;
    this.enterVehicle('boating'); this.boat = id;
  }
  private enterVehicle(mode: 'riding' | 'boating') {
    this.script = null; this.stand(T.height);
    this._mode = mode; this.crouching = false; this.sprinting = false; this.slideT = 0; this.rollT = 0; this.buffer = 0;
    this.vehicle.speed = 0; this.vehicleFresh = true; this.upT = 0;
  }
  private vehicleFresh = false;
  /** Seconds since he got on. */
  private upT = 0; private toldReins = false;

  private stepVehicle(dt: number) {
    const { input, animals, boats } = this.game;
    const riding = this._mode === 'riding';
    this.upT += dt;
    // E gets down, but not in the first moment: he taps twice to be sure. Space does not: it is the key that breaks a grip,
    // and the man whose donkey this is will have hold of him.
    if (!this.vehicleFresh && (!riding || this.upT > T.settleInSaddle) && input.pressed('use')) { this.leaveVehicle(); return; }
    const m = input.move;
    const r = riding ? animals.drive(m.y, m.x, input.down('sprint'), dt) : boats.drive(m.y, m.x, dt);
    if (!r || !r.position) { this.leaveVehicle(); return; }
    // The view turns with the beast or the boat; the player looks about freely from there.
    if (this.vehicleFresh) { this.vehicleFresh = false; if (riding) this.yaw = r.yaw; }
    else this.yaw += wrapAngle(r.yaw - this.vehicle.yaw);
    this.vehicle.yaw = r.yaw; this.vehicle.speed = r.speed;
    const f = this.position;
    // Seated: a saddle about 1.1 m up puts the eye at 1.9 m. In a boat he stands on the deck.
    const to = { x: r.position.x, y: r.position.y - (riding ? 0.82 : 0), z: r.position.z };
    this.vel = { x: (to.x - f.x) / dt, y: 0, z: (to.z - f.z) / dt };
    this.setFeet(to);
    this.grounded = true;
    const sp = Math.abs(r.speed);
    this.stride += dt * (riding ? 1.2 + sp * 0.32 : 0);
    this.vehicle.gait = riding ? Math.sin(this.stride * Math.PI * 2) * clamp(sp / 8.5, 0, 1) * 0.045 : Math.sin(this.game.tick * 0.02) * 0.02;
    this.takeoffY = this.peakY = to.y;
  }

  /** Get off, telling the module that owns the thing. */
  private leaveVehicle() {
    if (this._mode === 'riding') {
      this.endVehicle();
      this.game.animals.dismount();
    } else if (this._mode === 'boating') {
      const at = this.game.boats.leave();
      if (this._mode === 'boating') this.endVehicle(at);
      else if (at) this.placeBeside(at);
    }
  }

  private endVehicle(at?: Vec3 | null) {
    const boat = this._mode === 'boating';
    this._mode = 'foot';
    this.mount = null; this.boat = null; this.vehicle.gait = 0;
    this.vel = { x: 0, y: 0, z: 0 };
    const f = this.position;
    if (at) this.placeBeside(at);
    else {
      const y = this.vehicle.yaw, left = { x: -Math.cos(y), z: Math.sin(y) }, fwd = { x: -Math.sin(y), z: -Math.cos(y) };
      const d = boat ? 1.8 : 0.95;
      const tries = [left, { x: -left.x, z: -left.z }, { x: -fwd.x * 1.5, z: -fwd.z * 1.5 }, { x: fwd.x * 1.5, z: fwd.z * 1.5 }];
      if (!tries.some((t) => this.settleAt({ x: f.x + t.x * d, y: f.y, z: f.z + t.z * d }, 1.4, 2.5))) this.placeBeside(f);
    }
    this.grounded = false;
    this.resetAir();
  }

  private placeBeside(at: Vec3) {
    if (this.settleAt(at, 1.2, 3)) return;
    if (!this.unstuckFrom(at)) this.setFeet({ x: at.x, y: at.y + 0.05, z: at.z });
  }

  /** Put the feet on the floor at a point if a man can stand there. */
  private settleAt(p: Vec3, up: number, down: number): boolean {
    const ph = this.game.physics;
    const g = ph.raycast({ x: p.x, y: p.y + up, z: p.z }, { x: 0, y: -1, z: 0 }, up + down, Layer.World);
    if (!g || g.distance < 1e-3 || g.normal.y < 0.6) return false;
    const y = g.point.y + 0.03;
    if (blocked(ph, { x: p.x, y: y + 0.04, z: p.z }, T.radius - 0.02, this.body.height)) return false;
    // Not through a wall from where he is.
    const f = this.position, d = Math.hypot(p.x - f.x, p.z - f.z);
    if (d > 0.1 && d < 4 && ph.raycast({ x: f.x, y: f.y + 1, z: f.z }, { x: p.x - f.x, y: 0, z: p.z - f.z }, d, Layer.World)) return false;
    this.setFeet({ x: p.x, y, z: p.z });
    return true;
  }

  // ───────────── the rest ─────────────

  private stepStamina(dt: number) {
    const moving = Math.hypot(this.vel.x, this.vel.z) > 0.5;
    if (this._mode === 'climbing') { this.breath -= dt / T.climbStamina; this.restT = 0; }
    else if (this.sprinting && this._mode === 'foot' && !this.exhausted && !this.script) { this.breath -= dt / T.sprintStamina; this.restT = 0; }
    else if (!this.script) {
      this.restT += dt;
      if (this.restT > 0.35) this.breath += (dt / T.refill) * (moving ? 0.6 : 1) * (this.exhausted && this.sprinting ? 0.4 : 1);
    }
    this.breath = clamp(this.breath, 0, 1);
    if (this.breath <= 0) this.exhausted = true;
    else if (this.breath > T.exhaustedUntil) this.exhausted = false;
  }

  private onTerrain(f: Vec3) { return f.y < this.game.city.heightAt(f.x, f.z) + 0.6; }

  private groundSurface(p: Vec3): Surface {
    const tag = this.ground;
    if (tag && tag.surface && tag.part !== 'ground') return tag.surface;
    if (this.onTerrain(p)) return this.game.city.surfaceAt(p.x, p.z) ?? tag?.surface ?? 'dust';
    return tag?.surface ?? 'dust';
  }

  /** Advance the stride of hands on rungs, walls or water, with a sound to each reach. */
  private pace(d: number, sound: string) {
    const n = Math.floor(this.stride);
    this.stride += d;
    if (Math.floor(this.stride) !== n) this.game.audio.play(sound, { at: this.position, volume: 0.5 });
    this.lastStep = Math.floor(this.stride);
  }

  private emitStep(at: Vec3, surface: Surface, loud: number) {
    const wet = this.waterHere(at);
    this.game.events.emit('footstep', { at, surface: wet && wet.sub > 0.05 ? 'water' : surface, loud });
  }

  private footsteps(a: Vec3, b: Vec3) {
    if (this.script || !this.grounded || this._mode !== 'foot' || this.rollT > 0) return;
    const d = Math.hypot(b.x - a.x, b.z - a.z);
    if (d < 0.004 || d > 1) return;
    const v = d / DT;
    this.stride += d / (0.75 + 0.18 * v);
    const n = Math.floor(this.stride);
    if (n === this.lastStep) return;
    this.lastStep = n;
    const loud = this.crouching ? 0.15 : this.sprinting ? 1 : 0.45;
    this.emitStep(b, this.groundSurface(b), loud);
    if (this.sprinting && n % 3 === 0) this.game.events.emit('noise', { at: b, radius: 9, kind: 'running' });
  }

  /** People are not walls: he slides off them instead of through them. */
  private softPush(f: Vec3) {
    for (const n of this.game.npcs.near(f, 0.62)) {
      if (n.state === 'down') continue;
      const dx = f.x - n.position.x, dz = f.z - n.position.z, d = Math.hypot(dx, dz);
      if (d > 0.6 || d < 0.01 || Math.abs(f.y - n.position.y) > 1.5) continue;
      const nx = dx / d, nz = dz / d, into = -(this.vel.x * nx + this.vel.z * nz);
      const push = (0.6 - d) * 5;
      const cut = Math.max(0, into) * 0.55 + push;
      this.vel.x += nx * cut; this.vel.z += nz * cut;
    }
  }

  private steps10(p: Vec3) {
    if (this.game.tick % 10 !== 0) return;
    const g = this.game;
    const low = this.crouching || this._mode === 'swimming';
    this.visibility = visibilityOf({
      daylight: g.clock.daylight, moonAge: g.clock.moonAge, crouching: low,
      reeds: this.onTerrain(p) && (g.city.surfaceAt(p.x, p.z) === 'reed' || (g.city.coverAt?.(p.x, p.z) ?? 0) > 0.4),
      crowd: g.npcs.near(p, 4).length,
    });
  }

  private blockedAt(f: Vec3) {
    return blocked(this.game.physics, { x: f.x, y: f.y + 0.12, z: f.z }, T.radius * 0.72, Math.max(0.5, this.body.height - 0.2));
  }

  private unstick(dt: number, a: Vec3, b: Vec3) {
    const g = this.game;
    // Through the floor of the world.
    if (b.y < g.city.heightAt(b.x, b.z) - 8 && !g.physics.raycast({ x: b.x, y: b.y + 0.5, z: b.z }, { x: 0, y: -1, z: 0 }, 300, Layer.World)) {
      this.teleport(this.safe); return;
    }
    // Hanging in a crack: no floor under him, no fall either. Let him jump out.
    if (!this.grounded && this.airTime > 0.3 && Math.abs(b.y - a.y) < 0.002) {
      this.wedgeT += dt;
      if (this.wedgeT > 0.12) { this.coyote = T.coyote; this.vel.y = 0; this.climbed = 0; this.takeoffY = this.peakY = b.y; }
      if (this.wedgeT > 3 && !g.input.down('jump')) { this.wedgeT = 0; this.unstuckFrom(b); }
    } else this.wedgeT = 0;
    if (g.tick % 6 !== 0) return;
    if (this.blockedAt(b)) {
      this.stuckT += 6 * dt;
      if (this.stuckT >= 0.2) { this.stuckT = 0; if (!this.unstuckFrom(b)) this.teleport(this.safe); }
    } else {
      this.stuckT = 0;
      if (this.grounded) this.safe = b;
    }
  }

  /** Nearest free standing place round a point. */
  private unstuckFrom(p: Vec3): boolean {
    const ph = this.game.physics;
    for (const up of [0, 0.4, 1, 2]) for (const r of up ? [0, 0.4, 0.8] : [0.25, 0.5, 0.9, 1.4]) for (let i = 0; i < (r ? 8 : 1); i++) {
      const a = (i / 8) * Math.PI * 2;
      const q = { x: p.x + Math.cos(a) * r, y: p.y + up, z: p.z + Math.sin(a) * r };
      const g = ph.raycast({ x: q.x, y: q.y + 0.6, z: q.z }, { x: 0, y: -1, z: 0 }, 4, Layer.World);
      if (!g || g.distance < 1e-3) continue;
      const y = Math.max(g.point.y + 0.03, q.y);
      if (blocked(ph, { x: q.x, y: y + 0.04, z: q.z }, T.radius - 0.02, this.body.height)) continue;
      this.setFeet({ x: q.x, y, z: q.z });
      return true;
    }
    // Deep inside something solid: out by the top.
    const top = ph.raycast({ x: p.x, y: p.y + 60, z: p.z }, { x: 0, y: -1, z: 0 }, 64, Layer.World);
    if (!top || top.distance < 1e-3 || top.point.y < p.y - 0.5) return false;
    this.setFeet({ x: p.x, y: top.point.y + 0.03, z: p.z });
    this.grounded = false; this.vel = { x: 0, y: 0, z: 0 };
    this.resetAir();
    return true;
  }

  private safeSpot(): Vec3 { return this.grounded && !this.script && this._mode === 'foot' ? this.position : { ...this.safe }; }
}

