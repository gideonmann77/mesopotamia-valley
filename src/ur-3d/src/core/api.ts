/**
 * The contract between the modules of Streets of Ur (docs/v2/architecture.md).
 *
 * Every module talks to the others only through the interfaces in this file and the
 * event bus. A module never imports another module's implementation files.
 *
 * Units: metres, seconds, radians. Y is up. The origin is the centre of the ziggurat at
 * the level of the surrounding plain. +X is true east, +Z is true south (north is -Z), so
 * `CityPlan.trueNorth` is 0. The monuments stand turned on a bearing of 145° (city.md).
 * Yaw 0 looks along -Z (north); yaw grows counter-clockwise seen from above (toward -X, west).
 *
 * RULE FOR EDITING THIS FILE: additive only. Add optional members or new interfaces;
 * never rename or remove what is here without the integrator.
 */
import type * as THREE from 'three';

// ───────────────────────────── basics ─────────────────────────────

export interface Vec2 { x: number; z: number }
export interface Vec3 { x: number; y: number; z: number }

/** Evidence mark, as version 1 (docs/README.md "Evidence marks"). */
export type Mark = 'attested' | 'inferred' | 'invented';

/** A module with a life cycle. Registered in main.ts in dependency order. */
export interface System {
  readonly name: string;
  /** Called once, in registration order, after every system is constructed. */
  init?(game: Game): void | Promise<void>;
  /** Fixed-step simulation, always dt = 1/60 s. All rules run here. */
  fixedUpdate?(dt: number): void;
  /** Once per rendered frame before drawing. `dt` is real frame time (clamped), in seconds. */
  update?(dt: number): void;
  dispose?(): void;
}

// ───────────────────────────── events ─────────────────────────────

export type CrimeKind =
  | 'theft'          // took something that was not his
  | 'damage'         // broke property
  | 'shove'          // pushed someone over
  | 'assault'        // struck someone
  | 'trespass'       // somewhere he may not be (a house court, the precinct)
  | 'sacrilege'      // the ziggurat stair, the Giparu, a shrine's goods
  | 'animal_theft'   // rode off on, or loosed, another man's animal
  | 'boat_theft'
  | 'evading'        // ran from the watch
  | 'smuggling';

export interface CrimeEvent {
  kind: CrimeKind;
  at: Vec3;
  /** Silver value of the loss in grains (180 grains = 1 shekel), if any. */
  value?: number;
  /** The person wronged, if any. */
  victim?: NpcId;
  /** Free text for the codex/judgment, e.g. "a jar of sesame oil". */
  what?: string;
  /** Who did it (absent = the player). What others do is seen and cried over, but is not held against him. */
  by?: 'player' | NpcId;
}

/** Every event on the bus. Add new ones here; keep payloads plain data. */
export interface GameEvents {
  /** The player did something the city may object to (before witnesses are counted). */
  crime: CrimeEvent;
  /** Someone saw it and raised the cry. */
  'crime-witnessed': CrimeEvent & { witness: NpcId };
  'heat-changed': { level: number; previous: number };
  /** The watch laid hands on the player. */
  'player-arrested': { fines: number; crimes: CrimeEvent[];
    /** What the judges said, line by line, for the banner (ui); without it the crimes are listed. */
    judgment?: { lines?: { text: string; grains?: number }[]; taken?: string; days?: number; beaten?: boolean } };
  'player-down': { cause: string };
  'player-respawned': { at: Vec3 };
  'district-entered': { district: string; previous: string | null };
  'place-entered': { place: string };
  'place-left': { place: string };
  'prop-broken': { propId: number; kind: string; at: Vec3; owner?: NpcId; value: number };
  'prop-taken': { propId: number; kind: string; at: Vec3; owner?: NpcId; value: number };
  /** He paid the owner for what he broke. */
  'damage-paid': { owner: NpcId; value: number };
  'npc-shoved': { npc: NpcId; by: 'player' | NpcId };
  'npc-struck': { npc: NpcId; by: 'player' | NpcId; damage: number };
  'npc-down': { npc: NpcId };
  'npc-spoke': { npc: NpcId; text: string };
  /** A chaser held the player within arm's reach for long enough: he has him. The heat rules decide what follows. */
  /** Two men have him: it is over (docs/v2/play.md §5 "Caught"). */
  'player-seized': { by: NpcId };
  /** One man has laid hold of him, and he may still break free. */
  'player-grabbed': { by: NpcId };
  'player-loose': { by: NpcId; how: 'broke' | 'shoved' | 'lost' };
  /** A bystander who saw the player shows a searcher where he went. */
  'player-pointed-out': { by: NpcId; to: NpcId; at: Vec3 };
  /** A chaser changed phase: lost sight, began to search, saw him again, gave up. */
  'chase-phase': { npc: NpcId; phase: 'pursue' | 'lost' | 'search' | 'ended' };
  'animal-mounted': { animal: number };
  'animal-dismounted': { animal: number };
  'boat-boarded': { boat: number };
  'boat-left': { boat: number };
  'job-offered': { job: string };
  'job-started': { job: string };
  'job-step': { job: string; step: string };
  'job-completed': { job: string };
  'job-failed': { job: string; reason: string };
  'discovered': { id: string };
  'silver-changed': { grains: number; delta: number; why: string };
  'item-changed': { item: string; qty: number; delta: number };
  'hour': { hour: number; day: number };
  'day-started': { day: number };
  /** The weather of the day, told at dawn: rain leaves the lanes muddy until evening. */
  'weather': { rain: boolean; mud: boolean };
  /** Something began or ended in the street without the player's doing (src/happenings). `outcome`: 'done', 'joined', 'left', 'late'. */
  'happening': { id: string; phase: 'began' | 'ended'; at: Vec3; outcome?: string };
  'night-fell': { day: number };
  'slept': { day: number };
  'footstep': { at: Vec3; surface: Surface; loud: number };
  'noise': { at: Vec3; radius: number; kind: string };
  'game-saved': Record<string, never>;
  'game-loaded': Record<string, never>;
  'paused': { paused: boolean };
  /** From a high place he has seen how the land lies: the map may show this much of it. */
  'map-revealed': { x: number; z: number; radius: number };
  'settings-changed': Record<string, never>;
}

export interface EventBus {
  on<K extends keyof GameEvents>(type: K, fn: (e: GameEvents[K]) => void): () => void;
  emit<K extends keyof GameEvents>(type: K, e: GameEvents[K]): void;
}

// ───────────────────────────── input ─────────────────────────────

/** Logical actions. Bindings live in core/input.ts. */
export type Action =
  | 'forward' | 'back' | 'left' | 'right'
  | 'sprint' | 'jump' | 'crouch'
  | 'use'        // E: talk, take, mount, open, accept
  | 'strike'     // left mouse: punch / use what is in the hands
  | 'throw'      // right mouse: throw / shove when empty-handed
  | 'drop'       // G
  | 'whistle'    // Q: call your donkey; hail
  | 'camera'     // V: first / third person
  | 'map'        // M
  | 'journal'    // Tab / J
  | 'pause';     // Esc / P

export interface InputApi {
  /** True while held. */
  down(a: Action): boolean;
  /** True only on the fixed step in which it went down. */
  pressed(a: Action): boolean;
  released(a: Action): boolean;
  /** Movement intent in [-1,1]: x = strafe right, y = forward. Keyboard or stick. */
  readonly move: { x: number; y: number };
  /** Look delta in radians accumulated since last consumed; consumer zeroes it. */
  consumeLook(): { yaw: number; pitch: number };
  /** Whether the pointer is locked (play) or free (menus). */
  readonly locked: boolean;
  requestLock(): void;
  exitLock(): void;
  /** For tools: inject input without a device. */
  setVirtual(a: Action, down: boolean): void;
  addVirtualLook(yaw: number, pitch: number): void;
}

// ───────────────────────────── time ─────────────────────────────

export interface ClockApi {
  /** Hours since midnight, [0, 24). */
  readonly hour: number;
  /** Day of the game, starting at 1. Day 1 is the 1st of month VIII, Samsu-iluna 10. */
  readonly day: number;
  /** Month number I..XII as 1..12 and day of month 1..30 (docs/world/calendar.md). */
  readonly month: number;
  readonly dayOfMonth: number;
  /** Moon age in days since first crescent, [0, 29.53). Months begin at the first crescent. */
  readonly moonAge: number;
  /** 0 at midnight, 1 at noon: a smooth daylight factor for lighting and schedules. */
  readonly daylight: number;
  /** Game seconds per real second. Default 48 (a full day in 30 minutes). */
  timeScale: number;
  /** Total game seconds elapsed. */
  readonly elapsed: number;
  /** Jump the clock forward to the next occurrence of `hour`. */
  skipTo(hour: number): void;
  /** Tools: set absolute time. */
  set(day: number, hour: number): void;
  isNight(): boolean;
}

// ───────────────────────────── physics ─────────────────────────────

export type Surface =
  | 'dust' | 'mudbrick' | 'bakedbrick' | 'plaster' | 'reed' | 'wood'
  | 'water' | 'mud' | 'field' | 'grass' | 'stone' | 'bitumen';

/** Collision groups (bit flags). */
export const enum Layer {
  World = 1,       // ground, buildings, walls: static
  Prop = 2,        // dynamic loose things
  Player = 4,
  Npc = 8,
  Sensor = 16,
  Water = 32,
  Climbable = 64,  // ladders, palm trunks (extra tag on World colliders)
}

export interface ColliderTag {
  layer: number;
  surface?: Surface;
  /** Owning building index in CityPlan.buildings, if a wall or roof. */
  building?: number;
  /** A prop id (PropsApi) or other owner-defined id. */
  ref?: number;
  /** 'roof' | 'wall' | 'ground' | 'stair' | 'ladder' | 'parapet' | free text. */
  part?: string;
}

export interface RayHit {
  point: Vec3;
  normal: Vec3;
  distance: number;
  tag: ColliderTag;
  /** Rapier collider handle, for advanced use. */
  handle: number;
}

export interface MoveResult {
  /** The movement actually applied. */
  delta: Vec3;
  grounded: boolean;
  /** Tag of what is under the feet, when grounded. */
  ground?: ColliderTag;
  /** True if the capsule hit something sideways this step. */
  hitWall: boolean;
  wallNormal?: Vec3;
}

/** A kinematic capsule that slides along the world: the player, and nothing else by default. */
export interface CharacterBody {
  readonly position: Vec3;          // centre of the capsule
  setPosition(p: Vec3): void;
  /** Change the capsule (crouch). Total height includes the caps. */
  setHeight(height: number): void;
  readonly height: number;
  readonly radius: number;
  /** Try to move by `desired`; slides, steps up to `stepHeight`, snaps to ground. */
  move(desired: Vec3, opts?: { stepHeight?: number; snap?: number; ignoreProps?: boolean }): MoveResult;
  remove(): void;
}

export interface DynamicBody {
  readonly id: number;
  readonly position: Vec3;
  readonly quaternion: { x: number; y: number; z: number; w: number };
  readonly sleeping: boolean;
  linvel(): Vec3;
  setTransform(p: Vec3, q?: { x: number; y: number; z: number; w: number }): void;
  setLinvel(v: Vec3): void;
  setAngvel(v: Vec3): void;
  applyImpulse(v: Vec3): void;
  /** Kinematic while carried; dynamic when let go. */
  setKinematic(k: boolean): void;
  /** Whether the player bumps into it (default) or passes through; it still touches everything else. */
  setBlocksPlayer?(b: boolean): void;
  remove(): void;
}

export type ShapeDesc =
  | { kind: 'box'; hx: number; hy: number; hz: number }
  | { kind: 'cylinder'; halfHeight: number; radius: number }
  | { kind: 'ball'; radius: number }
  | { kind: 'capsule'; halfHeight: number; radius: number };

export interface PhysicsApi {
  /** Static geometry. All return a handle usable with removeStatic. */
  addStaticBox(center: Vec3, half: Vec3, rotY: number, tag: ColliderTag): number;
  /** A box with full rotation (ramps, stair flights, fallen beams). */
  addStaticBoxQ(center: Vec3, half: Vec3, q: { x: number; y: number; z: number; w: number }, tag: ColliderTag): number;
  addStaticCylinder(center: Vec3, halfHeight: number, radius: number, tag: ColliderTag): number;
  addStaticTrimesh(vertices: Float32Array, indices: Uint32Array, tag: ColliderTag): number;
  /** Terrain: a square grid of `n`×`n` heights covering size×size metres centred on `center`. */
  addHeightfield(center: Vec3, size: number, n: number, heights: Float32Array, tag: ColliderTag): number;
  removeStatic(handle: number): void;

  addDynamic(shape: ShapeDesc, position: Vec3, mass: number, tag: ColliderTag,
             opts?: { friction?: number; restitution?: number; linearDamping?: number; angularDamping?: number; canSleep?: boolean }): DynamicBody;

  createCharacter(position: Vec3, radius: number, height: number): CharacterBody;

  /** Nearest hit along a ray, or null. `mask` is an OR of Layer bits (default World|Prop). */
  raycast(origin: Vec3, dir: Vec3, maxDist: number, mask?: number): RayHit | null;
  /** Sweep a sphere; for ledge and clearance tests. */
  spherecast(origin: Vec3, radius: number, dir: Vec3, maxDist: number, mask?: number): RayHit | null;
  /** True if a capsule standing with its feet at `feet` would overlap anything in `mask`. */
  capsuleBlocked(feet: Vec3, radius: number, height: number, mask?: number): boolean;
  /** Dynamic bodies whose centre is within `radius`. */
  dynamicsNear(p: Vec3, radius: number): DynamicBody[];
  /** Step the simulation (called by the physics system itself). */
  step(dt: number): void;
}

// ───────────────────────────── city ─────────────────────────────

export type DistrictId = string; // v1 ids where they exist: see city.md

export type BuildingKind =
  | 'house' | 'big_house' | 'shop' | 'tavern' | 'chapel' | 'school' | 'bakery'
  | 'storehouse' | 'workshop' | 'ruin' | 'barracks' | 'gatehouse' | 'temple'
  | 'ziggurat' | 'palace' | 'hut' | 'reed_hut' | 'tower' | 'wall_segment';

export interface Door {
  /** Centre of the door at ground level, on the outer wall face. */
  x: number; z: number;
  /** Outward normal angle (radians, 0 = +X, counter-clockwise seen from above toward -Z). */
  facing: number;
  width: number;
  /** Open doorways can be walked through; closed ones are wall (with a door leaf drawn). */
  open: boolean;
}

/**
 * A building as the generator emits it. The footprint is an oriented rectangle; the house
 * builder turns it into rooms, a court, walls, roof and stairs (city.md "Houses").
 */
export interface Building {
  id: number;                // index in CityPlan.buildings
  kind: BuildingKind;
  district: DistrictId;
  /** Centre, half-sizes and rotation about Y of the footprint. */
  x: number; z: number; hx: number; hz: number; rot: number;
  /** Ground level under it (the mound rises). */
  baseY: number;
  /** Height of the roof surface above baseY; parapets add to it. */
  height: number;
  storeys: 1 | 2;
  /** Open central court (hx, hz half sizes, centred offsets in the building's frame), if any. */
  court?: { ox: number; oz: number; hx: number; hz: number };
  doors: Door[];
  /** A v1 place id (docs/world/places.md) when this is a named place. */
  place?: string;
  /** Name for the map and the codex. */
  name?: string;
  /** Roof can be reached from inside by stair or ladder at this local point. */
  stair?: { ox: number; oz: number };
  /** Damaged in the war of year 10: burnt, roofless or fallen in. */
  ruined?: boolean;
  /** Visual seed for plaster tone, wear, details. */
  seed: number;
  /** Trespass class: public (anyone), private (a house: trespass in the court), sacred. */
  access: 'public' | 'private' | 'sacred';
  /** Plot class (city.md §6); absent for monuments and huts. */
  size?: 'linear' | 'court' | 'large' | 'commercial';
  /** A roof loft (rugbum): offsets and half sizes in the building's frame, height above the roof. Counted by topAt. */
  loft?: { ox: number; oz: number; hx: number; hz: number; height: number };
  /** Ground-floor rooms are open, furnished and walkable (all named places and about 150 others). */
  enterable?: boolean;
  /** Steps down from the street into the door (0–6), about 0.2 m each: the floor (baseY) lies that far below the street. */
  stepsDown?: number;
  /** Houses with the same block number share party walls. */
  block?: number;
}

export interface StreetNode { id: number; x: number; z: number; y: number; district: DistrictId }
export interface StreetEdge {
  a: number; b: number;
  /** Clear width in metres. Lanes are 1.5–3 m, main streets up to 6–8 m. */
  width: number;
  name?: string;
  kind: 'lane' | 'street' | 'processional' | 'quay' | 'causeway' | 'path' | 'bridge' | 'gate' | 'stair';
}

export interface District {
  id: DistrictId;
  name: string;
  /** Outline polygon, grid coordinates. */
  outline: Vec2[];
  kind: 'quarter' | 'precinct' | 'harbour' | 'quay' | 'rampart' | 'fields' | 'grove' | 'marsh' | 'river';
  blurb: string;
}

export interface Landmark {
  id: string;
  name: string;
  /** v1 place id if there is one. */
  place?: string;
  x: number; z: number; y: number;
  /** Shown on the map from the start (the ziggurat) or only once found. */
  known: boolean;
  mark: Mark;
  codex?: string;
}

export interface WaterBody {
  id: string;
  kind: 'river' | 'canal' | 'harbour' | 'marsh' | 'pool';
  outline: Vec2[];
  /** Surface level (y) and depth in metres. Deeper than 1.2 m means swimming. */
  level: number;
  depth: number;
  /** Current, m/s in grid coordinates. */
  flow?: Vec2;
}

/** Where things and people may be put: stalls, moorings, hitching posts, spots to stand. */
export interface Anchor {
  id: string;
  kind: 'stall' | 'mooring' | 'hitch' | 'stand' | 'seat' | 'well' | 'oven' | 'shrine'
      | 'gate_post' | 'bed' | 'work' | 'ladder' | 'prop_cluster' | 'tree' | 'fire' | 'game_board';
  x: number; y: number; z: number; rot: number;
  district: DistrictId;
  /** v1 place id this anchor belongs to, if any. */
  place?: string;
  /** Free-form: stall goods, tree species, prop cluster type. */
  what?: string;
  /** Index of the building it is inside or against, if any. */
  building?: number;
  /** For round open places and groups: radius in metres. */
  radius?: number;
  /** Moorings: where the boat floats (the anchor itself is on the water's edge) and how deep it is there, metres. */
  berth?: { x: number; z: number; depth: number };
}

export interface CityPlan {
  seed: number;
  /** Angle from grid north (-Z) to true north, radians, positive clockwise seen from above. */
  trueNorth: number;
  /** Half-size of the playable square in metres. The world is [-extent, extent]². */
  extent: number;
  districts: District[];
  buildings: Building[];
  nodes: StreetNode[];
  edges: StreetEdge[];
  landmarks: Landmark[];
  water: WaterBody[];
  anchors: Anchor[];
  /** City wall centre line (closed loop) with gaps described by `gates` and `breaches`. */
  wall: { line: Vec2[]; height: number; thickness: number;
          gates: { id: string; name: string; x: number; z: number; rot: number; width: number }[];
          breaches: { x: number; z: number; width: number }[] };
  /** Where the game starts: the roof of the family house. */
  start: { x: number; y: number; z: number; yaw: number };
  /** The player's own house. */
  home: number;
}

export interface NavPath { points: Vec3[]; length: number }

/** A bridge: its deck runs level across `width`, from bank to bank, top at a.y … b.y. */
export interface BridgeInfo { id: number; name?: string; a: Vec3; b: Vec3; width: number; water: string }
/** A straight run of the wall on the rampart's crest between two openings; stand it on heightAt. */
export interface WallRun { a: Vec2; b: Vec2; thickness: number; height: number; /** Unit vector away from the city. */ out: Vec2 }
/** A built quay: the line where its face meets the water, land on the left of travel when `landLeft`. */
export interface QuayInfo { id: string; name: string; line: Vec2[]; /** Level of its top. */ top: number; water: string; landLeft: boolean }

export interface CityApi {
  readonly plan: CityPlan;
  /** Ground (terrain) height at a point: not roofs. */
  heightAt(x: number, z: number): number;
  /** Highest walkable surface at a point (roof if over a building, else ground). */
  topAt(x: number, z: number): number;
  surfaceAt(x: number, z: number): Surface;
  districtAt(x: number, z: number): DistrictId | null;
  /** Index of the building whose footprint contains the point, or -1. */
  buildingAt(x: number, z: number): number;
  /** Buildings whose centre lies within `radius`. */
  buildingsNear(x: number, z: number, radius: number): Building[];
  /** Water body at the point, or null. */
  waterAt(x: number, z: number): WaterBody | null;
  /** Depth of the water at a point, metres; 0 where it is dry. (`WaterBody.depth` is only the body's greatest.) */
  depthAt?(x: number, z: number): number;
  /** 0..1: how well the plants at a point hide a man (standing reeds). Set by the scenery module; > 0.4 counts as 'in the reeds'. */
  coverAt?(x: number, z: number): number;
  /** True where a person on foot may stand at ground level (street, square, field: not inside walls or water). */
  walkable(x: number, z: number): boolean;
  /** Street-graph routing for people and animals. Null when unreachable. */
  findPath(from: Vec2, to: Vec2): NavPath | null;
  nearestNode(x: number, z: number): StreetNode;
  /** A random point on a street in the district (or anywhere), by the caller's rng. */
  randomStreetPoint(rand: () => number, district?: DistrictId): Vec3;
  anchors(kind?: Anchor['kind'], district?: DistrictId): Anchor[];
  /** Put in, take out or move an anchor after the plan is made, keeping `anchors()` right. (One pushed onto `plan.anchors` directly is seen too.) */
  addAnchor?(a: Anchor): void;
  removeAnchor?(a: Anchor | string): void;
  moveAnchor?(a: Anchor, to: Partial<Pick<Anchor, 'x' | 'y' | 'z' | 'rot' | 'district' | 'building'>>): void;
  /** The building and door for a v1 place id. */
  place(id: string): { building: Building; door: Door | null; anchor: Vec3 } | null;
  landmark(id: string): Landmark | null;
  /**
   * For the modules that build the real things: take away the stand-in mesh and colliders of
   * every building the filter accepts. Call it in `init` for the buildings you take over.
   */
  releasePlaceholders?(filter: (b: Building) => boolean): void;
  /** The same for the stand-in wall on the rampart and the stand-in bridges (mesh and colliders). */
  releaseWorks?(what: 'wall' | 'bridges'): void;
  readonly bridges?: readonly BridgeInfo[];
  readonly wallRuns?: readonly WallRun[];
  readonly quays?: readonly QuayInfo[];
  /** Ids of buildings that share a wall with this one (roofs one can step to), by nearness. */
  neighbours?(building: number): number[];
  /** Set by the monuments: is this spot in or by a closed building open to anyone (a gate hall), or closed though the plan does not say so? Null = judge by the building. */
  zoneAt?(p: Vec3): 'open' | 'closed' | null;
}

// ───────────────────────────── player ─────────────────────────────

export type PlayerMode =
  | 'foot' | 'climbing' | 'mantling' | 'ladder' | 'swimming' | 'riding' | 'boating'
  | 'sliding' | 'down' | 'seized' | 'sleeping' | 'cutscene';

export interface PlayerApi {
  /** Feet position. */
  readonly position: Vec3;
  readonly velocity: Vec3;
  /** Eye position (camera) in first person. */
  readonly eye: Vec3;
  yaw: number;
  pitch: number;
  readonly mode: PlayerMode;
  readonly grounded: boolean;
  readonly crouching: boolean;
  readonly sprinting: boolean;
  /** 0..1 */
  readonly stamina: number;
  /** 0..100 */
  health: number;
  /** Unit vector the player is looking along. */
  forward(): Vec3;
  teleport(p: Vec3, yaw?: number): void;
  /** Push the player (a blow, a donkey's kick). */
  impulse(v: Vec3): void;
  damage(amount: number, cause: string): void;
  /** Freeze control (arrest, sleep, cutscene) and release it. */
  setMode(mode: PlayerMode): void;
  /** 0 hidden … 1 in plain view: light, crouch, reeds, crowd. Used by perception. */
  readonly visibility: number;
  /** What the player is on/in. */
  readonly mount: number | null;
  readonly boat: number | null;
  /** True for the frame's camera in third person. */
  readonly thirdPerson: boolean;
  /**
   * What the body is doing beyond its mode, for whoever draws or voices it. `t` runs 0..1 through
   * the action; `stride` counts steps taken (its fraction is the phase of the walk cycle).
   */
  readonly motion?: { kind: 'none' | 'mantle' | 'vault' | 'roll' | 'stumble' | 'strike' | 'shove'; t: number; stride: number };
  /** 0..1 while a throw is drawn back (for the HUD and the held thing's pose). */
  readonly throwCharge?: number;
  /** Mount an animal / board a boat and take the reins: calls animals.mount / boats.board. False if refused. */
  ride?(animal: number): boolean;
  boardBoat?(boat: number): boolean;
  /** What is left of his pace while somebody holds him, 0..1 (1 = free). Set by the grapple rules. */
  hindered?: number;
  /** 0 sober … 1 very drunk: a mild sway of the view. Set by the needs rules. */
  tipsy?: number;
  /** Something in his hand (the sling) uses the strike key: the bare hand does not cuff. Set by the pursuits. */
  armed?: boolean;
  /** While riding: breath left in the beast, 0..1; `stamina` then gives the same. */
  readonly mountWind?: number;
  /** Food and drink: stamina back to full. */
  restoreStamina?(): void;
}

// ───────────────────────────── things in the world ─────────────────────────────

/** Something the player can press E on. The nearest one in view shows its prompt. */
export interface Interactable {
  id: string;
  /** World position of the prompt and the reach test. */
  position: Vec3 | (() => Vec3);
  /** Reach in metres (default 2.2). */
  radius?: number;
  /** Text after the key, e.g. "Talk to Ea-nāṣir". Return null to hide it for now. */
  prompt: () => string | null;
  /** Hold time in seconds; 0 or absent = tap. */
  hold?: number;
  onUse: () => void;
  /**
   * What he looks at is offered; this only settles near ties (default 0). Below 0 it is a
   * fallback, offered when nothing that is looked at is (src/player/README.md).
   */
  priority?: number;
  /** Rough radius in metres, so that a big thing need not be looked at in its middle (default 0.15). */
  size?: number;
  /** Offered only when looked at to within this many degrees (default: anywhere in front of him). */
  aim?: number;
}

export interface InteractApi {
  add(i: Interactable): void;
  remove(id: string): void;
  /** The one currently offered to the player, if any. */
  readonly current: Interactable | null;
  /** 0..1 progress of a hold-to-confirm on `current`, for the HUD. */
  readonly holdProgress?: number;
}

export type PropKind =
  | 'jar' | 'pot' | 'bowl' | 'storage_jar' | 'basket' | 'sack' | 'crate' | 'stool' | 'table'
  | 'fish' | 'bread' | 'dates' | 'onions' | 'tablet' | 'beer_jug' | 'bundle_reeds' | 'bundle_wool'
  | 'ingot' | 'lamp' | 'brick' | 'stick' | 'cloth' | 'chicken_cage' | 'quern' | 'stone' | 'net' | 'oar';

export interface PropDef {
  kind: PropKind;
  position: Vec3;
  rotY?: number;
  /** Who owns it: taking or breaking it is then a crime against them. Null = ownerless. */
  owner?: NpcId | null;
  /** v1 good id when it is trade goods (docs/world/goods.md), for buying, selling, stealing. */
  good?: string;
  /** Value in grains of silver. */
  value?: number;
  /** Stays fixed until disturbed (stall goods), to save physics. Default true. */
  asleep?: boolean;
  /** `position` is where its foot stands. What to call it ("jar of oil"); default the kind's own name. */
  name?: string;
  /** Offered for sale: the prompt shows the price and the owner can be paid. Default false. */
  forSale?: boolean;
  /** What is in it; it spills when it breaks. */
  holds?: 'oil' | 'beer' | 'water' | 'barley' | 'dates';
  /** Which model: an index or tag (src/props/models.ts), e.g. a basket's 'dates', a stick's 'club'. */
  variant?: number | string;
}

export interface Prop {
  id: number;
  kind: PropKind;
  owner: NpcId | null;
  good?: string;
  value: number;
  readonly position: Vec3;
  readonly broken: boolean;
  readonly held: boolean;
  /** "jar of oil", when it has a name of its own. */
  readonly name?: string;
  readonly forSale?: boolean;
}

export interface PropsApi {
  spawn(def: PropDef): Prop;
  get(id: number): Prop | null;
  near(p: Vec3, radius: number): Prop[];
  /** Break it now (shards, sound, event). */
  smash(id: number, impulse?: Vec3): void;
  remove(id: number): void;
  /** What the player holds in his hands, if anything. */
  readonly held: Prop | null;
  /** Put a prop in the player's hands / let it go with a velocity. */
  hold(id: number): void;
  release(velocity?: Vec3): void;
  /** An upright storage jar big enough to hide in. */
  canHideIn?(id: number): boolean;
  /** As if the player pressed E on it: small goods go to the bag, others to the hands. */
  pickUp?(id: number): void;
}

// ───────────────────────────── people and animals ─────────────────────────────

export type NpcId = number;

export type NpcRole =
  | 'townsperson' | 'vendor' | 'porter' | 'priest' | 'scribe' | 'child' | 'beggar'
  | 'watch'       // ward watchmen: sticks, they chase and seize
  | 'soldier'     // rēdû of the garrison: spear and shield, they come at higher heat
  | 'boatman' | 'farmer' | 'fisher' | 'herder' | 'slave' | 'merchant' | 'alewife';

export type NpcState =
  | 'idle' | 'walking' | 'working' | 'talking' | 'fleeing' | 'chasing' | 'fighting'
  | 'cowering' | 'stunned' | 'down' | 'following' | 'gawking' | 'sleeping' | 'searching';

/** How a person looks (drives the character builder). All optional; sensible defaults. */
export interface Looks {
  sex: 'm' | 'f';
  age: 'child' | 'young' | 'adult' | 'old';
  /** 0..1 light to dark, within the range of the region. */
  skin?: number;
  build?: 'slight' | 'medium' | 'heavy';
  height?: number; // metres
  hair?: 'shaven' | 'short' | 'long' | 'bun' | 'braid' | 'abbuttu' | 'covered';
  beard?: 'none' | 'short' | 'long';
  /** Main garment. */
  dress?: 'kilt' | 'wrap' | 'robe' | 'fringed_robe' | 'shawl_dress' | 'tunic' | 'loincloth' | 'soldier' | 'priest';
  /** Garment colour as hex, mostly natural wool tones. */
  cloth?: number;
  trim?: number;
  headgear?: 'none' | 'cap' | 'headband' | 'turban' | 'helmet' | 'veil';
  carries?: 'none' | 'staff' | 'spear' | 'stick' | 'basket' | 'jar' | 'tablet' | 'sack' | 'net' | 'hoe';
}

export interface Npc {
  readonly id: NpcId;
  /** v1 person id (docs/world/people.md, townspeople*.md) or null for the nameless (animals aside, there are few). */
  readonly person: string | null;
  readonly name: string;
  readonly role: NpcRole;
  readonly looks: Looks;
  readonly position: Vec3;
  readonly yaw: number;
  readonly state: NpcState;
  readonly district: DistrictId | null;
  /** 0..100 */
  readonly health: number;
  /** True when simulated in full (near the player); false when abstract (far away). */
  readonly active: boolean;
  /** How this person feels about the player, -100..100. */
  regard: number;
  /** The player has exchanged words with this person: his name is known. */
  met?: boolean;
  /** Inside a house: not drawn, sees nothing. */
  readonly indoors?: boolean;
  /** Data of the person (class for fines, home, work), also for invented people. */
  readonly data?: PersonData;
  /** He plays a part (a job's or a street scene's) and has no ordinary day just now. */
  readonly scripted?: boolean;
}

export type NpcOrder =
  | { kind: 'default' }                                  // back to their own day
  | { kind: 'goto'; to: Vec3; run?: boolean; then?: NpcOrder }
  | { kind: 'follow'; target: 'player' | NpcId; distance?: number; run?: boolean }
  | { kind: 'flee'; from: 'player' | Vec3; to?: Vec3; run?: boolean }
  /** `search`: seconds spent searching once out of sight (default 25). `leash`: gives up this far from where he began. */
  | { kind: 'chase'; target: 'player' | NpcId; search?: number; leash?: number }
  | { kind: 'stay'; at?: Vec3; face?: number; anim?: string }
  | { kind: 'fight'; target: 'player' | NpcId }
  | { kind: 'route'; points: Vec3[]; run?: boolean; loop?: boolean };  // may leave the street graph (roofs)

export interface SpawnNpc {
  person?: string;
  name?: string;
  role: NpcRole;
  looks?: Partial<Looks>;
  position: Vec3;
  yaw?: number;
  /** Kept in full simulation regardless of distance (job actors). */
  pinned?: boolean;
  /** Does not take part in the ordinary day (job actors). */
  scripted?: boolean;
  speed?: number;
}

export interface NpcApi {
  readonly all: readonly Npc[];
  get(id: NpcId): Npc | null;
  byPerson(person: string): Npc | null;
  near(p: Vec3, radius: number, filter?: (n: Npc) => boolean): Npc[];
  spawn(def: SpawnNpc): Npc;
  despawn(id: NpcId): void;
  order(id: NpcId, order: NpcOrder): void;
  /** Speak a line: a subtitle near the speaker and a voice blip. */
  say(id: NpcId, text: string, opts?: { shout?: boolean; seconds?: number;
    /** Talk of the street, not meant for the player: it hangs over the speaker's head instead of at the bottom of the screen. */
    ambient?: boolean }): void;
  /** Player-inflicted effects. */
  shove(id: NpcId, dir: Vec3, force: number): void;
  strike(id: NpcId, damage: number, dir: Vec3): void;
  /** Knocked over by someone other than the player, or by nobody (his own id: he slipped). No crime. */
  shoveFrom?(id: NpcId, dir: Vec3, force: number, by: 'player' | NpcId): void;
  /** Who keeps this stall (by anchor id), whether or not he stands there now; null = nobody, it is shut. */
  keeperOf?(stall: string): NpcId | null;
  /** The player has made good what he broke: this person forgives most of it and leaves off. */
  appease?(id: NpcId): void;
  /** The player tore himself out of this man's hands: he staggers and cannot grab for so many seconds. No crime. */
  loosen?(id: NpcId, seconds: number): void;
  /** Can this person see that point right now (range, cone, walls, light)? */
  canSee(id: NpcId, p: Vec3, visibility?: number): boolean;
  /** Count of people on duty of a role currently chasing the player. */
  pursuers(): Npc[];
  /** What the player calls this person: the name once met, "a porter" before. */
  label?(id: NpcId): string;
  /** The order a person is under now (heat and jobs check it before giving another). */
  orderOf?(id: NpcId): NpcOrder;
  /** Does this person see the player right now (cached for a fraction of a second)? */
  seesPlayer?(id: NpcId): boolean;
  /** Everyone whose home is this building, there or not. */
  residentsOf?(building: number): Npc[];
}

export type AnimalKind = 'donkey' | 'sheep' | 'goat' | 'ox' | 'dog' | 'pig' | 'goose' | 'duck' | 'pigeon' | 'cat';

export interface Animal {
  readonly id: number;
  readonly kind: AnimalKind;
  readonly position: Vec3;
  readonly yaw: number;
  owner: NpcId | null;
  /** Tied to a hitching anchor; loosing it makes it wander or bolt. */
  tethered: boolean;
  /** The player's own donkey answers the whistle. */
  mine: boolean;
  readonly ridden: boolean;
}

export interface AnimalsApi {
  readonly all: readonly Animal[];
  near(p: Vec3, radius: number, kind?: AnimalKind): Animal[];
  spawn(kind: AnimalKind, position: Vec3, opts?: { owner?: NpcId | null; tethered?: boolean; mine?: boolean; yaw?: number }): Animal;
  /** Frighten animals within radius: they bolt away from `from`. */
  startle(from: Vec3, radius: number): void;
  loose(id: number): void;
  /** Riding: the player system drives the animal through these. */
  mount(id: number): boolean;
  dismount(): void;
  /** While ridden: desired throttle -1..1 and steer -1..1; returns the saddle position and yaw. */
  drive(throttle: number, steer: number, gallop: boolean, dt: number): { position: Vec3; yaw: number; speed: number };
  /** What the donkey carries (at most two loads); `load` is false when full. */
  loads?(id: number): readonly string[];
  load?(id: number, what: string): boolean;
  unload?(id: number, what?: string): string | null;
  /** Take an animal out of the world (sold, handed over). */
  remove?(id: number): void;
  /** Breath left in the ridden donkey, 0..1. */
  readonly wind?: number;
  /** The animal of this id, while there is one. */
  get?(id: number): Animal | null;
  /**
   * Led on a halter or driven in line: the caller says each fixed step where it goes and how fast it walks there.
   * False once it is no longer in hand (frightened loose, ridden off, gone); null lets it go to its own devices.
   */
  lead?(id: number, at: { x: number; z: number; yaw: number; speed: number } | null): boolean;
  /** What it visibly carries (not the player's `loads`); null for nothing. */
  pack?(id: number, what: PackKind | null): void;
  /** Bolt: at the gallop along a heading for so many seconds, whatever frightened it. */
  bolt?(id: number, heading: number, seconds: number): void;
  /** Walk there by the streets at a pace, m/s, and wait. */
  send?(id: number, to: Vec3, pace?: number): void;
  /** Make one flock of these, to be driven; `drive` moves its goal and says where its middle is. A flock ends with its last beast. */
  flock?(ids: readonly number[]): { drive(goal: Vec2 | null, pace?: number): Vec2 | null };
}
export type PackKind = 'panniers' | 'jars' | 'reeds' | 'bricks' | 'sacks';

export interface Boat {
  readonly id: number;
  readonly kind: 'coracle' | 'reed_boat' | 'cargo_boat';
  readonly position: Vec3;
  readonly yaw: number;
  owner: NpcId | null;
  moored: boolean;
  /** The player's own: taking it is no theft. */
  mine?: boolean;
  /** Drawn up or stranded on the mud: scenery to climb on, not to board. */
  readonly beached?: boolean;
}

export interface BoatsApi {
  readonly all: readonly Boat[];
  near(p: Vec3, radius: number): Boat[];
  spawn(kind: Boat['kind'], position: Vec3, yaw: number, opts?: { owner?: NpcId | null; moored?: boolean }): Boat;
  board(id: number): boolean;
  leave(): Vec3 | null;
  /** While aboard: push with the pole (-1..1), steer (-1..1). Returns deck position and yaw. */
  drive(push: number, steer: number, dt: number): { position: Vec3; yaw: number; speed: number };
  /** What the boat carries (at most six loads); `load` is false when full. */
  loads?(id: number): readonly string[];
  load?(id: number, what: string): boolean;
  unload?(id: number, what?: string): string | null;
  remove?(id: number): void;
  /**
   * Under way with a crew aboard: the caller says each fixed step where it should be; near the player the hull
   * eases there, gives way to other hulls and makes a wake. False once the player has taken it; null lets it drift.
   */
  pilot?(id: number, at: { x: number; z: number; yaw: number; speed: number } | null): boolean;
  /** Where a man stands in it: the poler, one at the stern oar, one in the bow. `y` is his feet. */
  crewSpot?(id: number, who: 'pole' | 'stern' | 'bow' | 'side', out: Vec3): Vec3;
  /** Let fall the mooring rope (true) or make fast where it lies (false). */
  castOff?(id: number, off: boolean): void;
}

// ───────────────────────────── rules of play ─────────────────────────────

export interface HeatApi {
  /** 0 = nobody cares … 5 = the garrison is out. */
  readonly level: number;
  /** 0..1 progress of the current level decaying / "searching" state. */
  readonly cooling: number;
  /** True while at least one pursuer can see the player. */
  readonly seen: boolean;
  /** Crimes since last clean slate, for the judges. */
  readonly record: readonly CrimeEvent[];
  /** Raise directly (jobs, cheats). */
  add(points: number, why: string): void;
  clear(): void;
  /** A blow or a shove at this man is no crime (a thief in the act, one of a gang) until this is taken back. */
  fair?(npc: NpcId, on: boolean): void;
  /** Pay off the watchman in reach: true if accepted. */
  bribe(): boolean;
  /** At level 3 and above the gate-keepers will not let the player through. */
  readonly gatesBarred?: boolean;
  /** Raw points behind the level (play.md §5). */
  readonly points?: number;
  /** While one man has hold of him: who, and how much of the grip is left (1 fast … 0 loose). */
  readonly struggle?: { by: NpcId; left: number } | null;
}

/** Prices and selling (play.md §6). Prices are whole grains. */
export interface TradeApi {
  /** What `qty` units cost him ('buy', the default) or bring him ('sell') there, that month (default: now). */
  price(goodId: string, districtId?: DistrictId | null, month?: number, side?: 'buy' | 'sell', qty?: number): number;
  /** People who want it, best price for one unit first. Stolen goods: only the fence. */
  buyersFor(goodId: string, stolen?: boolean): { npc: NpcId; price: number }[];
  /** Sell from the bag. False if they will not have it. */
  sell(npcId: NpcId, goodId: string, qty: number): boolean;
  /** This person will not deal with the player at all (regard too low). */
  refuses(npcId: NpcId): boolean;
  /** How many units of this good in the bag are stolen. */
  stolenQty(goodId: string): number;
}

export interface WalletApi {
  /** Silver in grains (še). 180 grains = 1 shekel; 60 shekels = 1 mina. */
  readonly grains: number;
  add(grains: number, why: string): void;
  /** False (and nothing happens) if he has not got it. */
  pay(grains: number, why: string): boolean;
  /** "2 shekels 30 grains" etc. */
  format(grains: number): string;
  /** Carried goods by v1 good id, in that good's own unit. */
  readonly items: ReadonlyMap<string, number>;
  give(item: string, qty: number): void;
  take(item: string, qty: number): boolean;
  has(item: string, qty?: number): boolean;
}

export type JobState = 'hidden' | 'available' | 'active' | 'done' | 'failed';

export interface JobInfo {
  id: string;
  title: string;
  /** v1 person id of the giver. */
  giver: string;
  /** v1 job / hook id this is drawn from, if any. */
  source?: string;
  blurb: string;
  state: JobState;
  /** Current objective line, when active. */
  objective?: string;
}

export interface JobsApi {
  readonly all: readonly JobInfo[];
  readonly active: JobInfo | null;
  start(id: string): boolean;
  abandon(): void;
  /** Tools. */
  complete(id: string): void;
}

export interface CodexEntry {
  id: string;
  title: string;
  text: string;
  mark: Mark;
  source?: string;
  topic: string;
  /** How it is found in the world (src/content/README.md). */
  trigger?: CodexTrigger;
  /** Things found (`CodexApi.addEntry`): where in the city, in words, and on which day. */
  where?: string;
  day?: number;
}

export interface CodexApi {
  /** Record a discovery (idempotent). Shows a small unobtrusive notice the first time. */
  discover(id: string): void;
  has(id: string): boolean;
  readonly found: readonly CodexEntry[];
  readonly total: number;
  entry(id: string): CodexEntry | null;
  /** Notes on the game itself (evidence marks, calendar, prices): in the journal from the start, never found, not in `total`. */
  readonly about?: readonly CodexEntry[];
  /** v1 person ids the player has met (they have spoken near him). */
  readonly met?: ReadonlySet<string>;
  /** Put in an entry that is not version 1's (the lost things he finds), already found. Idempotent; no notice; not counted in `total`. */
  addEntry?(e: CodexEntry): void;
  /** What `addEntry` put in, in the order found; kept in the save. Not part of `found`. */
  readonly kept?: readonly CodexEntry[];
  /** How many of those there are to find in the city, for the counter. Set by whoever hides them. */
  keptOf?: number;
}

// ───────────────────────────── screen and sound ─────────────────────────────

export interface Marker {
  id: string;
  position: Vec3 | (() => Vec3);
  kind: 'job' | 'objective' | 'giver' | 'home' | 'donkey' | 'danger' | 'place' | 'buyer'
    | 'waypoint' | 'happening' | 'tavern' | 'game' | 'race' | 'view';
  label?: string;
}

/** Something to do in the city just now, for the "Things to do" list, the map and the compass. */
export interface Lead {
  id: string;
  /** `today`: a feast or a market; `count`: how many are left here, with nowhere to point to. */
  kind: 'giver' | 'happening' | 'tavern' | 'game' | 'race' | 'view' | 'today' | 'count';
  title: string;
  /** Who, or what about it. */
  note?: string;
  /** Where; without it, it cannot be made the waypoint. */
  at?: Vec3 | (() => Vec3 | null);
}

export interface UiApi {
  /** A line of speech at the bottom, for what is said to the player or in his job: "Ea-nāṣir: The copper is good copper." */
  subtitle(speaker: string, text: string, seconds?: number): void;
  /** A line of the street, hung over the head of him who says it (`NpcApi.say` with `ambient`). */
  overhead?(npc: NpcId, speaker: string, text: string, seconds?: number): void;
  /** A short notice at the side: "+12 grains", "Learned: the mīšarum". */
  toast(text: string, kind?: 'info' | 'good' | 'bad' | 'codex'): void;
  /** Big centred card: job passed/failed, arrested, day title. */
  banner(title: string, sub?: string, seconds?: number): void;
  /** Current objective under the compass, or null to clear. */
  objective(text: string | null): void;
  addMarker(m: Marker): void;
  removeMarker(id: string): void;
  /** Whoever knows of things to do says so here; asked about once a second and when a list is opened. */
  leads?(source: string, list: () => Lead[]): void;
  /** The one place the player means to go, on the compass and the map until he is there; null to clear it. */
  waypoint?(lead: Lead | null): void;
  readonly heading?: Lead | null;
  /** Fade to black and back around `during`. */
  fade(seconds: number, during?: () => void | Promise<void>): Promise<void>;
  /** True when a full-screen panel (map, journal, pause) has the pointer. */
  readonly modal: boolean;
}

export interface AudioApi {
  /** One-shot by name; positional when `at` is given. Unknown names are ignored. */
  play(name: string, opts?: { at?: Vec3; volume?: number; pitch?: number }): void;
  /** A person's voice blip for a line of speech, pitched by sex and age. */
  voice(at: Vec3, looks: Pick<Looks, 'sex' | 'age'>, shout?: boolean,
        /** Who speaks (keeps their own pitch, and is not voiced twice) and what (sets the length). */
        opts?: { id?: NpcId; text?: string }): void;
  setMaster(volume: number): void;
  /** Music/ambience intensity hint 0..1 from the heat system. */
  setTension(t: number): void;
}

// ───────────────────────────── content ─────────────────────────────

/** A person from version 1's content, reduced to what version 2 uses. */
export interface PersonData {
  id: string;
  name: string;
  /** "principal" people give the larger jobs. */
  tier: 'principal' | 'townsperson';
  role: NpcRole;
  /** One line: who they are. */
  line: string;
  district: DistrictId;
  /** v1 place ids. */
  home?: string;
  work?: string;
  looks: Partial<Looks>;
  /** Hours [from, to) at work; otherwise at home or about. */
  hours?: [number, number];
  /** Short lines they may say in passing. */
  barks: string[];
  /** News they tell of themselves or neighbours (v1 storyline beats, shortened). */
  gossip: string[];
  mark: Mark;
  /** legal class: awīlum, muškēnum, wardum. Drives fines (LH). */
  class: 'awilum' | 'muskenum' | 'wardum';
  /** What people call them: "the coppersmith", "the ward's night watchman". */
  title?: string;
  /** Where they are in each of the six watches: 'home', 'away' (not in the city), a place id or a spot id (places.json). */
  schedule?: { watch: Watch; at: string }[];
  /** Not in Ur before this game day (a very large number: never seen). */
  awayUntil?: number;
  /** Lines that replace `barks`/`gossip` from a game day on, oldest first. */
  later?: { day: number; barks: string[]; gossip: string[] }[];
}

export interface GoodData {
  id: string;
  name: string;
  unit: string;
  /** Base price per unit in grains of silver. */
  price: number;
  /** The prop that stands for one unit of it in the world. */
  prop: PropKind;
  mark: Mark;
  /** How many units one prop holds (a sack of 60 sila). Default 1. The prop's price is price × lot. */
  lot?: number;
  /** What one prop of it is called: "sack of barley". */
  lotName?: string;
  /** One prop is too much for a man: needs a donkey or a boat. */
  bulk?: boolean;
  /** Live animals: the prop is then the sale tablet, and this is what walks. */
  animal?: AnimalKind;
  /** Price multiplier by month I..XII (index 0..11), if it varies. */
  season?: number[];
  /** Districts where it is sold / where someone buys it, and the v1 places. */
  where?: DistrictId[];
  wanted?: DistrictId[];
  sellers?: string[];
  buyers?: string[];
  /** Food and drink: 0..60 each (v1 units). */
  food?: { satiety: number; thirst: number };
}

/** The six watches of the day (v1): dawn 5–8, morning 8–11, midday 11–14, afternoon 14–17, evening 17–21, night 21–5. */
export type Watch = 'dawn' | 'morning' | 'midday' | 'afternoon' | 'evening' | 'night';

/** How a codex entry is found. `ref`: a place, person or district id, 'anchor:<kind>', 'role:<role>', or an occasion name. */
export interface CodexTrigger {
  kind: 'enter_place' | 'enter_district' | 'meet' | 'see' | 'do' | 'overhear' | 'start';
  ref?: string;
}

/** A v1 place, or a spot (kind 'spot') where people stand. */
export interface PlaceData {
  id: string;
  name: string;
  district: DistrictId;
  kind: string;
  mark: Mark;
  blurb: string;
  /** Rough metres from the middle of v1's district map (+x east, +z south; v1 tile = 2.75 m). */
  x: number;
  z: number;
  /** Watches in which visitors are received (places only). */
  open?: Watch[];
}

/** A line of the judges' tariff. `game` amounts are what the game charges; `law*` what the law text says. */
export interface PenaltyData {
  id: string;
  crimes: CrimeKind[];
  title: string;
  /** value: multiple × the loss; fixed: `grains`; all_silver: everything he carries. */
  basis: 'value' | 'fixed' | 'all_silver';
  multiple?: number;
  lawMultiple?: number;
  grains?: number;
  lawGrains?: number;
  /** Applies only when the victim is of this class (or a superior), or the owner is the temple. */
  victim?: 'awilum' | 'muskenum' | 'wardum' | 'superior';
  owner?: 'temple';
  payTo?: 'owner';
  labourDays?: number;
  lashes?: number;
  healthTo?: number;
  /** What the law says, in one plain sentence. */
  law: string;
  /** e.g. "LH 203". */
  ref?: string;
  mark: Mark;
  gameMark: Mark;
}

export interface LawsData {
  note: string;
  penalties: PenaltyData[];
  /** v1's laws: citations for banners and the codex. */
  texts: { id: string; citation: string; text: string; mark: Mark; source: string }[];
}

export interface CalendarData {
  watches: { watch: Watch; from: number; to: number }[];
  months: {
    /** 1..12 */
    number: number;
    /** Akkadian name (the later standard form). */
    name: string;
    /** Sumerian name as written on tablets. */
    written: string;
    season: 'autumn' | 'winter' | 'spring' | 'summer';
    work: string;
    weather: { text: string; rainChance: number; cold: boolean; hot: boolean; flood: boolean; dust: boolean };
    festivals: { id: string; name: string; /** day of month */ day: number; /** v1 places; empty = the whole city */ places: string[]; public: boolean; mark: Mark }[];
    mark: Mark;
  }[];
}

/** Raw material for a job: v1's commission, errand or townsperson's request, public side only. */
export interface JobData {
  id: string;
  title: string;
  kind: 'commission' | 'errand' | 'request';
  /** Person id. */
  giver: string;
  /** play.md §7 kind it suggests. */
  action: 'chase' | 'tail' | 'carry' | 'retrieve' | 'escort' | 'run' | 'race' | 'brawl';
  places: string[];
  people: string[];
  /** What the giver says: 2–3 short spoken lines. */
  brief: string[];
  /** Plain instruction. */
  objective: string;
  carry?: { good: string; qty: number }[];
  /** Silver the player must bring, in grains. */
  needs?: number;
  /** grains; goods; percent of what is recovered; or a favour in kind. */
  reward: { grains?: number; goods?: { good: string; qty: number }[]; percent?: number; favour?: string };
  /** First game day it can be offered. */
  fromDay: number;
  mark: Mark;
}

export interface ContentApi {
  readonly people: readonly PersonData[];
  person(id: string): PersonData | null;
  readonly goods: readonly GoodData[];
  good(id: string): GoodData | null;
  readonly codex: readonly CodexEntry[];
  /** v1 places and spots by id (places first). */
  readonly places?: readonly PlaceData[];
  place?(id: string): PlaceData | null;
  readonly laws?: LawsData;
  readonly calendar?: CalendarData;
  readonly jobs?: readonly JobData[];
  job?(id: string): JobData | null;
  /** Price of one unit in grains in a month (1..12): base price × season. Not rounded. */
  priceOf?(good: string, month?: number): number;
  /** What this person says on a game day (`later` applied). */
  talk?(person: string, day: number): { barks: readonly string[]; gossip: readonly string[] };
  /** Where this person should be at an hour: a place/spot id, or 'away'; null if unknown. */
  whereAt?(person: string, hour: number): string | null;
}

// ───────────────────────────── shared look ─────────────────────────────

/** Named shared materials (render module). Builders ask for these; they never make their own. */
export type MaterialName =
  | 'plaster'        // mud plaster, the default house wall (vertex colours tint it)
  | 'plaster_white'  // gypsum whitewash: inner courts, shrines
  | 'mudbrick'       // bare sun-dried brick with courses
  | 'bakedbrick'     // red-brown kiln brick with black bitumen joints (ziggurat, quays, footings)
  | 'bitumen' | 'roof'  // roof = rolled mud over reed
  | 'reed' | 'reed_mat' | 'wood' | 'palm_trunk' | 'palm_leaf' | 'foliage'
  | 'dust'           // street and open ground
  | 'field' | 'field_green' | 'grass' | 'mud' | 'salt'
  | 'water' | 'cloth' | 'pottery' | 'copper' | 'stone' | 'rubble' | 'shadow_door' // dark doorway fill
  | 'rope' | 'wool' | 'basket' | 'flame';

export interface LookApi {
  /** A shared material. All support vertex colours (white = untinted) unless noted. */
  material(name: MaterialName): THREE.Material;
  /** The sun (or moon at night) as the scene's key light, for systems that need its direction. */
  readonly sunDir: THREE.Vector3;
  /** Current fog/haze colour, for far-distance fades. */
  readonly haze: THREE.Color;
  /** Register a mesh as a shadow caster/receiver under the active quality setting. */
  shadows(obj: THREE.Object3D, cast: boolean, receive: boolean): void;
  /** Burst of particles: dust puff, shards, splash, smoke, feathers, sparks. */
  burst(kind: 'dust' | 'shards' | 'splash' | 'smoke' | 'feathers' | 'sparks' | 'leaves' | 'flour',
        at: Vec3, opts?: { count?: number; color?: number; velocity?: Vec3; spread?: number }): void;
  /** A warm point of light (lamp, torch, oven). Returned handle removes it. Pooled: far ones are not real lights. */
  addLamp(at: Vec3, opts?: { color?: number; intensity?: number; radius?: number; flicker?: boolean }): { remove(): void; setPosition(p: Vec3): void };
  /** A standing plume of smoke (oven, kiln, hearth). Pooled: only the nearest are drawn. `size` metres, `rise` m/s. */
  addSmoke?(at: Vec3, opts?: { color?: number; size?: number; rise?: number; density?: number }): { remove(): void; setPosition(p: Vec3): void };
  /** Compile every shader now in the scene, so play does not stutter. Called once by the render system itself. */
  prewarm?(onProgress?: (done: number, phase: string) => void): Promise<void>;
  /** How it runs now (F3): frame times in ms over the last seconds, tier, what the governor left of the resolution, shader programs. */
  perf?(): { fps: number; p95: number; worst: number; tier: string; scale: number; pixels: [number, number]; calls: number; triangles: number; programs: number; waiting: number; gpu: string };
  /** Dust storm strength 0..1 (the shamal): closes the haze and yellows the light. */
  setStorm?(amount: number): void;
  /** Sun altitude in degrees, and how much moonlight there is (0 = moonless, 1 = full moon high). */
  readonly sunAltitude?: number;
  readonly moonlight?: number;
}

// ───────────────────────────── settings and save ─────────────────────────────

export interface Settings {
  quality: 'low' | 'medium' | 'high';
  /** Render scale 0.5..1. */
  resolution: number;
  shadows: boolean;
  post: boolean;
  /** Target number of fully simulated people. */
  crowd: number;
  fov: number;
  sensitivity: number;
  invertY: boolean;
  volume: number;
  /** Music volume 0..1 under the master (default 0.8). */
  music?: number;
  headBob: boolean;
  /** The tier is the machine's to choose (measured by the render system); false once the player has chosen one. */
  auto?: boolean;
  /** How much writing meets him in the city (src/prose): default 'full'. `?prose=` in the address goes before it. */
  prose?: 'off' | 'light' | 'full';
}

export interface SaveApi {
  /** Each system registers what it keeps. `load` is called with what `save` returned. */
  register(key: string, save: () => unknown, load: (data: any) => void): void;
  saveNow(): void;
  hasSave(): boolean;
  loadNow(): boolean;
  clear(): void;
}

// ───────────────────────────── the game ─────────────────────────────

/**
 * The one shared object. Core members exist from construction; module members are set by
 * their system's constructor or init and are safe to use from any `init` that runs later
 * (registration order in main.ts) and from every update.
 */
export interface Game {
  // core
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly renderer: THREE.WebGLRenderer;
  readonly events: EventBus;
  readonly input: InputApi;
  readonly clock: ClockApi;
  readonly settings: Settings;
  readonly save: SaveApi;
  /** 0 dry … 1 the lanes are mud: running on bare earth is slower. Set by the happenings (rain in the night). */
  mud?: number;
  /** Seeded generator for gameplay randomness (not Math.random). */
  readonly rand: () => number;
  /** True while the simulation is halted (pause menu, map). */
  paused: boolean;
  /** Fixed steps simulated so far. */
  readonly tick: number;

  // modules
  physics: PhysicsApi;
  city: CityApi;
  player: PlayerApi;
  interact: InteractApi;
  props: PropsApi;
  npcs: NpcApi;
  animals: AnimalsApi;
  boats: BoatsApi;
  heat: HeatApi;
  wallet: WalletApi;
  jobs: JobsApi;
  codex: CodexApi;
  ui: UiApi;
  audio: AudioApi;
  content: ContentApi;
  look: LookApi;
  /** Set by play/trade.ts. */
  trade?: TradeApi;

  /** If set (by the render system), called instead of renderer.render(scene, camera). */
  renderOverride: (() => void) | null;
  /** Tools: run `n` fixed steps at once, with no rendering in between. */
  stepManually(n: number): void;

  /** Look up a system by name (rarely needed). */
  system<T extends System = System>(name: string): T | null;
}
