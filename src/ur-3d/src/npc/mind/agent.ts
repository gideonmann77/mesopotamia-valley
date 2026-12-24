import type {
  DistrictId, Looks, Npc, NpcId, NpcOrder, NpcRole, NpcState, PersonData, Vec3,
} from '../../core/api';
import { hash32, rng, type Rng } from '../../core/rng';
import type { AnimName, BodyHandle } from '../body/api';
import type { Route } from './route';
import type { Where } from './schedule';
import type { Yard } from './household';

/** Somewhere to be for a while, and what to do there. */
export interface Stop {
  x: number; y: number; z: number;
  /** Yaw to face; undefined = as he came. */
  face?: number;
  pose: AnimName;
  state: NpcState;
  secs: number;
  carry?: Looks['carries'];
  indoors?: boolean;
  speed?: number;
}

export type ReactKind =
  | 'stumble' | 'hit' | 'down' | 'getup'            // the body has no choice
  | 'gawk' | 'cower' | 'panic' | 'jeer' | 'talk' | 'flatten' | 'alert' | 'angry';

export interface React { kind: ReactKind; until: number; x: number; z: number; point?: boolean }

/** A move the feet do not make on the ground: up a wall, across a lane, down off a roof. */
export interface Hop { kind: 'climb' | 'jump' | 'drop'; a: Vec3; b: Vec3; t: number; dur: number; roof: boolean }

export interface Chase {
  phase: 'pursue' | 'lost' | 'search';
  seenT: number;
  at: Vec3;
  since: number;
  searchEnd: number;
  held: number;
  ox: number; oz: number;
  nextAsk: number;
  asked: boolean;
  /** When he took it up: he calls on the player to stand before he runs. */
  start: number;
}

/** Work as the city lets him do it. */
export interface Post {
  kind: 'stand' | 'stall' | 'haul' | 'field' | 'beat' | 'inside';
  pts: Vec3[];
  face?: number;
  what?: string;
  /** Only passing the time there. */
  idle?: boolean;
}

export class Agent implements Npc {
  readonly person: string | null;
  name: string;
  readonly role: NpcRole;
  readonly looks: Looks;
  readonly position: Vec3;
  readonly data?: PersonData;
  yaw = 0;
  state: NpcState = 'idle';
  district: DistrictId | null = null;
  health = 100;
  active = false;
  regard = 0;
  /** What he holds against the player for the goods of this one incident, and when it last grew (react.ts, resent). */
  grudge = 0; grudgeAt = -1e9;
  met = false;
  indoors = false;

  /** Key for saving and seeding: the person id, or the name. */
  readonly key: string;
  readonly seed: number;
  readonly rand: Rng;
  /** 0 timid … 1 bold. */
  readonly brave: number;
  /** Own pace, 0.88 … 1.12. */
  readonly fit: number;
  slot = 0;
  pinned = false;
  scripted = false;
  speed?: number;

  // motion
  vx = 0; vz = 0;
  kx = 0; kz = 0;
  onRoof = false;
  fall = 0;
  hop: Hop | null = null;
  slide = 1;
  route: Route | null = null;
  routeTo: Vec3 = { x: NaN, y: 0, z: NaN };
  routeAt = -1e9;
  stuckT = 0; stuckN = 0; mx = 0; mz = 0;
  clearAt = -1e9; clear = false;
  /** Squared distance to the player, refreshed with the tiers. */
  d2 = Infinity;

  // orders
  order: NpcOrder = { kind: 'default' };
  orderAt = 0;
  chase: Chase | null = null;
  swingAt = 0; swinging = false;
  calmAt = 0;
  /** Thrown off: no laying hold of anyone before this. */
  grabAt = 0;

  // reactions
  react: React | null = null;
  after: 'fight' | 'panic' | 'angry' | 'seeoff' | 'grudge' | null = null;
  falls = false;
  reactedAt = -1e9;
  hurtDay = -1;

  // the day
  where: Where | null = null;
  phase: 'go' | 'do' = 'do';
  stop: Stop | null = null;
  until = 0;
  leg = 0;
  /** The well, stall or seat he has a place at (id), so that no more than a few crowd one. */
  claim: string | null = null;
  thinkAt = 0;
  home: Vec3 = { x: 0, y: 0, z: 0 };
  homeKnown = false;
  /** Index of the house he lives in, or -1. */
  homeId = -1;
  /** In a court, a room or on a roof at home, off the streets. */
  yard: Yard | null = null;
  /** Where he works now, and the place it belongs to ('' = his own trade's, as the city allows). */
  post: Post | null = null;
  postAt = '';
  readonly posts = new Map<string, Post | null>();
  /** Place in the file of the evening procession; -1 = none. */
  file = -1;
  partner: Agent | null = null;
  chatAt = 0;
  callAt = 0;
  /** How long the player has stood in his road. */
  blockT = 0;
  greetedDay = -1;

  // underfoot (footing.ts): when and where last looked, and how far the floor lies above the plan's ground
  /** Long enough in the chase to be short of breath. */
  winded = false;
  footT = -1e9; footX = 0; footZ = 0; footPlan = 0; footLift = 0; footSlope = false;

  // eyes
  losT = -1e9; losX = 0; losY = 0; losZ = 0; los = false;
  seesT = -1e9; seesX = 0; seesZ = 0; sees = false;
  sawPlayerT = -1e9; sawX = 0; sawY = 0; sawZ = 0;

  // looks
  pose: AnimName = 'idle';
  once: AnimName | null = null; onceUntil = 0; onceNew = false;
  carry: Looks['carries'];
  body: BodyHandle | null = null;
  bodyAnim: AnimName | null = null; bodySpeed = 1; bodyCarry: Looks['carries'];
  bodyLast = 0;
  dx = 0; dy = 0; dz = 0; dyaw = 0;

  constructor(readonly id: NpcId, o: { person: string | null; name: string; role: NpcRole; looks: Looks; position: Vec3; seed: number; data?: PersonData }) {
    this.person = o.person; this.name = o.name; this.role = o.role; this.looks = o.looks; this.data = o.data;
    this.position = { x: o.position.x, y: o.position.y, z: o.position.z };
    this.key = o.person ?? o.data?.id ?? o.name;
    this.seed = hash32(o.seed, this.key);
    this.rand = rng(this.seed);
    this.brave = hash32(this.seed, 'brave') / 4294967296;
    this.fit = 0.88 + 0.24 * (hash32(this.seed, 'fit') / 4294967296);
    this.carry = this.bodyCarry = o.looks.carries ?? 'none';
  }

  get fighter() { return this.looks.sex === 'm' && (this.looks.age === 'young' || this.looks.age === 'adult') && this.role !== 'priest' && this.role !== 'beggar'; }
  get guard() { return this.role === 'watch' || this.role === 'soldier'; }
  /** Walking pace, m/s. */
  get walk() { return (this.looks.age === 'old' ? 0.95 : this.looks.age === 'child' ? 1.5 : 1.35) * this.fit * (this.hurtDay >= 0 ? 0.75 : 1); }
  /** Flat out, m/s; the player sprints at 7.4. */
  get run() {
    if (this.speed) return this.speed;
    if (this.role === 'watch') return this.chase && this.winded ? 6.05 : 6.4; // men of the ward, not runners: they tire
    if (this.role === 'soldier') return 6.65; // drilled men: he gains on them only while his breath lasts, and that slowly
    if (this.looks.age === 'old') return 3.2 * this.fit;
    if (this.looks.age === 'child') return 5.2 * this.fit;
    return (this.looks.sex === 'f' ? 4.8 : 5.4) * this.fit;
  }
}
