import RAPIER from '@dimforge/rapier3d-compat';
import {
  Layer, type CharacterBody, type ColliderTag, type DynamicBody, type Game, type MoveResult,
  type PhysicsApi, type RayHit, type ShapeDesc, type System, type Vec3,
} from '../core/api';

/**
 * The physics world (docs/v2/architecture.md "Physics"): Rapier behind PhysicsApi.
 * Static colliders carry a ColliderTag; dynamic bodies are loose props; the player is a
 * kinematic capsule moved by Rapier's character controller.
 */

type Q = { x: number; y: number; z: number; w: number };

const ALL = 0xffff;
/** Rapier interaction groups: membership in the high 16 bits, filter in the low 16. */
const groups = (member: number, filter: number) => ((member & 0xffff) << 16) | (filter & 0xffff);

function quatY(rotY: number): Q {
  return { x: 0, y: Math.sin(rotY / 2), z: 0, w: Math.cos(rotY / 2) };
}

export async function initRapier() {
  await RAPIER.init();
}

export class Physics implements PhysicsApi, System {
  readonly name = 'physics';
  readonly world: RAPIER.World;
  readonly rapier = RAPIER;
  private tags = new Map<number, ColliderTag>();
  private dynamics = new Map<number, Dyn>();
  private nextDyn = 1;
  private controller: RAPIER.KinematicCharacterController;

  constructor() {
    this.world = new RAPIER.World({ x: 0, y: -9.81 * 1.6, z: 0 });
    this.world.timestep = 1 / 60;
    // After every step Rapier's JavaScript side looks through all colliders, one call into the wasm and one lookup each,
    // for the pieces of torn soft bodies. There are no soft bodies here and 14 000 colliders: nine tenths of the step.
    // What is made and removed through `World` is entered and struck off at once, without this.
    (this.world as unknown as { mapNewSoftBodies(): void }).mapNewSoftBodies = () => {};
    this.controller = this.world.createCharacterController(0.02);
    this.controller.setUp({ x: 0, y: 1, z: 0 });
    this.controller.setMaxSlopeClimbAngle((50 * Math.PI) / 180);
    this.controller.setMinSlopeSlideAngle((58 * Math.PI) / 180);
    this.controller.setSlideEnabled(true);
    this.controller.setApplyImpulsesToDynamicBodies(true);
    this.controller.setCharacterMass(75);
  }

  init(game: Game) { game.physics = this; }
  fixedUpdate(dt: number) { this.step(dt); }

  tagOf(handle: number): ColliderTag { return this.tags.get(handle) ?? { layer: Layer.World }; }

  private finish(desc: RAPIER.ColliderDesc, tag: ColliderTag): number {
    const member = tag.layer | Layer.World;
    desc.setCollisionGroups(groups(member, ALL));
    desc.setFriction(0.9);
    const c = this.world.createCollider(desc);
    this.tags.set(c.handle, tag);
    return c.handle;
  }

  addStaticBox(center: Vec3, half: Vec3, rotY: number, tag: ColliderTag): number {
    return this.addStaticBoxQ(center, half, quatY(rotY), tag);
  }
  addStaticBoxQ(center: Vec3, half: Vec3, q: Q, tag: ColliderTag): number {
    const d = RAPIER.ColliderDesc.cuboid(half.x, half.y, half.z)
      .setTranslation(center.x, center.y, center.z).setRotation(q);
    return this.finish(d, tag);
  }
  addStaticCylinder(center: Vec3, halfHeight: number, radius: number, tag: ColliderTag): number {
    const d = RAPIER.ColliderDesc.cylinder(halfHeight, radius).setTranslation(center.x, center.y, center.z);
    return this.finish(d, tag);
  }
  addStaticTrimesh(vertices: Float32Array, indices: Uint32Array, tag: ColliderTag): number {
    return this.finish(RAPIER.ColliderDesc.trimesh(vertices, indices), tag);
  }
  /**
   * `heights` is row-major by z then x: heights[iz * n + ix] is the height at
   * x = center.x - size/2 + ix * size/(n-1), z likewise. (Converted to Rapier's column-major.)
   */
  addHeightfield(center: Vec3, size: number, n: number, heights: Float32Array, tag: ColliderTag): number {
    const cells = n - 1;
    const h = new Float32Array(n * n);
    for (let ix = 0; ix < n; ix++) for (let iz = 0; iz < n; iz++) h[ix * n + iz] = heights[iz * n + ix]!;
    const d = RAPIER.ColliderDesc.heightfield(cells, cells, h, { x: size, y: 1, z: size })
      .setTranslation(center.x, center.y, center.z);
    return this.finish(d, tag);
  }
  removeStatic(handle: number) {
    const c = this.world.getCollider(handle);
    if (c) this.world.removeCollider(c, false);
    this.tags.delete(handle);
  }

  addDynamic(shape: ShapeDesc, position: Vec3, mass: number, tag: ColliderTag,
             opts: { friction?: number; restitution?: number; linearDamping?: number; angularDamping?: number; canSleep?: boolean } = {}): DynamicBody {
    const bd = RAPIER.RigidBodyDesc.dynamic().setTranslation(position.x, position.y, position.z)
      .setLinearDamping(opts.linearDamping ?? 0.2).setAngularDamping(opts.angularDamping ?? 0.6)
      .setCanSleep(opts.canSleep ?? true).setCcdEnabled(false);
    const body = this.world.createRigidBody(bd);
    let cd: RAPIER.ColliderDesc;
    switch (shape.kind) {
      case 'box': cd = RAPIER.ColliderDesc.cuboid(shape.hx, shape.hy, shape.hz); break;
      case 'cylinder': cd = RAPIER.ColliderDesc.cylinder(shape.halfHeight, shape.radius); break;
      case 'ball': cd = RAPIER.ColliderDesc.ball(shape.radius); break;
      case 'capsule': cd = RAPIER.ColliderDesc.capsule(shape.halfHeight, shape.radius); break;
    }
    cd.setMass(mass).setFriction(opts.friction ?? 0.8).setRestitution(opts.restitution ?? 0.1)
      .setCollisionGroups(groups(Layer.Prop, Layer.World | Layer.Prop | Layer.Player));
    const col = this.world.createCollider(cd, body);
    const id = this.nextDyn++;
    const t = { ...tag, layer: Layer.Prop, ref: tag.ref ?? id };
    this.tags.set(col.handle, t);
    const dyn = new Dyn(id, body, col, this);
    this.dynamics.set(id, dyn);
    return dyn;
  }
  /** @internal */
  dropDynamic(d: Dyn) {
    this.tags.delete(d.col.handle);
    this.dynamics.delete(d.id);
    this.world.removeRigidBody(d.body);
  }

  createCharacter(position: Vec3, radius: number, height: number): CharacterBody {
    return new Char(this, this.controller, position, radius, height);
  }

  private filterGroups(mask: number) { return groups(ALL, mask); }

  raycast(origin: Vec3, dir: Vec3, maxDist: number, mask = Layer.World | Layer.Prop): RayHit | null {
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const d = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
    const hit = this.world.castRayAndGetNormal(new RAPIER.Ray(origin, d), maxDist, true, undefined, this.filterGroups(mask));
    if (!hit) return null;
    const t = hit.timeOfImpact;
    return {
      point: { x: origin.x + d.x * t, y: origin.y + d.y * t, z: origin.z + d.z * t },
      normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
      distance: t, tag: this.tagOf(hit.collider.handle), handle: hit.collider.handle,
    };
  }

  spherecast(origin: Vec3, radius: number, dir: Vec3, maxDist: number, mask = Layer.World | Layer.Prop): RayHit | null {
    const len = Math.hypot(dir.x, dir.y, dir.z) || 1;
    const d = { x: dir.x / len, y: dir.y / len, z: dir.z / len };
    const hit = this.world.castShape(origin, { x: 0, y: 0, z: 0, w: 1 }, d, new RAPIER.Ball(radius), 0, maxDist, true, undefined, this.filterGroups(mask));
    if (!hit) return null;
    const t = hit.time_of_impact;
    return {
      point: { x: origin.x + d.x * t, y: origin.y + d.y * t, z: origin.z + d.z * t },
      normal: { x: hit.normal1.x, y: hit.normal1.y, z: hit.normal1.z },
      distance: t, tag: this.tagOf(hit.collider.handle), handle: hit.collider.handle,
    };
  }

  capsuleBlocked(feet: Vec3, radius: number, height: number, mask = Layer.World): boolean {
    const half = Math.max(0.01, height / 2 - radius);
    const pos = { x: feet.x, y: feet.y + height / 2, z: feet.z };
    let blocked = false;
    this.world.intersectionsWithShape(pos, { x: 0, y: 0, z: 0, w: 1 }, new RAPIER.Capsule(half, radius),
      () => { blocked = true; return false; }, undefined, this.filterGroups(mask));
    return blocked;
  }

  dynamicsNear(p: Vec3, radius: number): DynamicBody[] {
    const out: DynamicBody[] = [];
    const r2 = radius * radius;
    for (const d of this.dynamics.values()) {
      const t = d.body.translation();
      const dx = t.x - p.x, dy = t.y - p.y, dz = t.z - p.z;
      if (dx * dx + dy * dy + dz * dz <= r2) out.push(d);
    }
    return out;
  }

  step(dt: number) {
    this.world.timestep = dt;
    this.world.step();
  }
}

class Dyn implements DynamicBody {
  constructor(readonly id: number, readonly body: RAPIER.RigidBody, readonly col: RAPIER.Collider, private phys: Physics) {}
  get position() { return this.body.translation(); }
  get quaternion() { return this.body.rotation(); }
  get sleeping() { return this.body.isSleeping(); }
  linvel() { return this.body.linvel(); }
  setTransform(p: Vec3, q?: Q) {
    if (this.body.isKinematic()) { this.body.setNextKinematicTranslation(p); if (q) this.body.setNextKinematicRotation(q); }
    else { this.body.setTranslation(p, true); if (q) this.body.setRotation(q, true); }
  }
  setLinvel(v: Vec3) { this.body.setLinvel(v, true); }
  setAngvel(v: Vec3) { this.body.setAngvel(v, true); }
  applyImpulse(v: Vec3) { this.body.applyImpulse(v, true); }
  setKinematic(k: boolean) {
    this.body.setBodyType(k ? RAPIER.RigidBodyType.KinematicPositionBased : RAPIER.RigidBodyType.Dynamic, true);
    // Carried things must not push the player around.
    this.regroup();
  }
  private blocks = true;
  setBlocksPlayer(b: boolean) { if (b !== this.blocks) { this.blocks = b; this.regroup(); } }
  private regroup() {
    this.col.setCollisionGroups(this.body.isKinematic() ? groups(Layer.Prop, 0) : groups(Layer.Prop, Layer.World | Layer.Prop | (this.blocks ? Layer.Player : 0)));
  }
  remove() { this.phys.dropDynamic(this); }
}

class Char implements CharacterBody {
  private col: RAPIER.Collider;
  private _height: number;
  constructor(private phys: Physics, private ctl: RAPIER.KinematicCharacterController, position: Vec3,
              readonly radius: number, height: number) {
    this._height = height;
    this.col = this.make(position, height);
  }
  private make(center: Vec3, height: number) {
    const half = Math.max(0.01, height / 2 - this.radius);
    const d = RAPIER.ColliderDesc.capsule(half, this.radius).setTranslation(center.x, center.y, center.z)
      .setCollisionGroups(groups(Layer.Player, Layer.World | Layer.Prop));
    return this.phys.world.createCollider(d);
  }
  get position() { return this.col.translation(); }
  get height() { return this._height; }
  setPosition(p: Vec3) { this.col.setTranslation(p); }
  setHeight(height: number) {
    if (Math.abs(height - this._height) < 1e-4) return;
    const p = this.col.translation();
    const feetY = p.y - this._height / 2;
    this.phys.world.removeCollider(this.col, false);
    this._height = height;
    this.col = this.make({ x: p.x, y: feetY + height / 2, z: p.z }, height);
  }
  move(desired: Vec3, opts: { stepHeight?: number; snap?: number; ignoreProps?: boolean } = {}): MoveResult {
    const ctl = this.ctl;
    const step = opts.stepHeight ?? 0.45;
    if (step > 0) ctl.enableAutostep(step, 0.2, false); else ctl.disableAutostep();
    const snap = opts.snap ?? 0.3;
    if (snap > 0) ctl.enableSnapToGround(snap); else ctl.disableSnapToGround();
    const filter = groups(Layer.Player, opts.ignoreProps ? Layer.World : Layer.World | Layer.Prop);
    ctl.computeColliderMovement(this.col, desired, undefined, filter);
    const m = ctl.computedMovement();
    const p = this.col.translation();
    this.col.setTranslation({ x: p.x + m.x, y: p.y + m.y, z: p.z + m.z });
    const grounded = ctl.computedGrounded();
    let hitWall = false, wallNormal: Vec3 | undefined, ground: MoveResult['ground'];
    const n = ctl.numComputedCollisions();
    for (let i = 0; i < n; i++) {
      const c = ctl.computedCollision(i);
      if (!c) continue;
      const nrm = c.normal1;
      if (Math.abs(nrm.y) < 0.5) { hitWall = true; wallNormal = { x: nrm.x, y: nrm.y, z: nrm.z }; }
      else if (nrm.y > 0.5 && c.collider) ground = this.phys.tagOf(c.collider.handle);
    }
    if (grounded && !ground) {
      const feet = { x: p.x + m.x, y: p.y + m.y - this._height / 2 + 0.1, z: p.z + m.z };
      const hit = this.phys.raycast(feet, { x: 0, y: -1, z: 0 }, 0.6, Layer.World);
      if (hit) ground = hit.tag;
    }
    return { delta: { x: m.x, y: m.y, z: m.z }, grounded, ground, hitWall, wallNormal };
  }
  remove() { this.phys.world.removeCollider(this.col, false); }
}
