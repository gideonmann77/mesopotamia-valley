// Person → figure spec (docs/client/README.md §2.8): pure data that one renderer draws on the map
// and, at 6× in three-quarter bust, as the dialogue portrait. Silhouette, not colour, carries
// class, sex, age and role, so figures read in greyscale.
//
// Townspeople are built from their `looks` tokens exactly (`figureFromLooks`): build, age, sex,
// garment, cloth colour and trim, head, beard and what they carry; only what the tokens leave open
// (skin and hair tone, pose, the idle gesture's timing) is seeded from the person's id, so each is
// the same person every day. Principals have no looks: they are drawn from their role
// (`figureSpec`), a little richer (sandals, a fringe), as before. Every person has an idle act
// drawn from what he carries and his work (`act`). Pure.

import { fnv1a, frange, pick, rngFor } from "../rng.ts";
import type { TokenName } from "../palette.ts";
import type { Looks } from "../api.ts";

export type Dress = "tunic_shawl" | "pleated" | "loincloth" | "robe" | "flounced" | "kilt" | "long_robe" | "short_tunic" | "tunic";
export type Head = "turban" | "bare_long" | "curls" | "headband" | "shaven" | "cap_hair" | "veil";
export type Carry =
  | "none" | "staff" | "basket_head" | "load" | "jar" | "axe" | "toy" | "ladle" | "tablet" | "lamp"
  | "net" | "pole" | "rope" | "tools" | "bread" | "spear";
/** What a person does while he stands (§2.8 idle): drawn by the renderer, frozen in reduced motion. */
export type Act = "mend" | "carry" | "grind" | "haul" | "lean" | "write" | "play" | "sweep" | "pray" | "weigh" | "call" | "dig" | "pole" | "stir" | "beg" | "music" | "rest";

export interface FigureSpec {
  key: string;
  sex: "m" | "f";
  scale: number;
  /** body width and height factors from the build (1 = an average adult) */
  girth: number;
  height: number;
  dress: Dress;
  head: Head;
  beard: boolean;
  /** cloth colour token */
  cloth: TokenName;
  /** a fringe, border or sash in a second cloth colour */
  trim: TokenName | null;
  skin: TokenName;
  hair: TokenName;
  jewel: 0 | 1 | 2 | 3;
  feet: "bare" | "sandals";
  carry: Carry;
  seal: boolean;
  shield: boolean;
  stoop: boolean;
  cloak: boolean;
  hairLock: boolean;
  /** idle gesture of the role */
  gesture: "weigh" | "point" | "nod" | "stir" | "pray" | "adjust" | "look";
  /** the idle act (§2.8): what he is seen doing while he stands */
  act: Act;
  /** walking speed in tiles per second */
  speed: number;
}

const PLAIN: TokenName[] = ["wool-cream", "wool-brown", "reed-dry"];
/** the palette's cloth colours (§2.8 `colour`, `trim`) */
export const CLOTH: readonly TokenName[] = ["wool-cream", "wool-brown", "reed-dry", "madder", "ochre"];

interface RoleLook {
  dressM?: Dress[];
  dressF?: Dress[];
  head?: Head[];
  carry?: Carry;
  rich?: boolean;
  seal?: boolean;
  sandals?: boolean;
  shield?: boolean;
  noBeard?: boolean;
  stoop?: boolean;
  child?: boolean;
  gesture?: FigureSpec["gesture"];
}

const ROLES: Record<string, RoleLook> = {
  general: { dressM: ["long_robe"], carry: "staff", rich: true, seal: true, sandals: true, gesture: "point" },
  soldier: { dressM: ["kilt"], carry: "axe", shield: true, head: ["bare_long", "turban"], gesture: "look" },
  scribe: { dressM: ["tunic_shawl"], carry: "tablet", seal: true, sandals: true, rich: true, gesture: "nod" },
  toll_inspector: { dressM: ["long_robe"], carry: "staff", seal: true, sandals: true, rich: true, gesture: "weigh" },
  lender: { dressM: ["tunic_shawl"], seal: true, sandals: true, rich: true, gesture: "weigh" },
  ward_overseer: { dressM: ["tunic_shawl"], carry: "staff", seal: true, rich: true, stoop: true, gesture: "nod" },
  mason: { dressM: ["pleated"], gesture: "point" },
  labourer: { dressM: ["loincloth"], carry: "load", gesture: "adjust" },
  landlord: { dressM: ["tunic_shawl"], seal: true, rich: true, gesture: "nod" },
  farmer: { dressM: ["pleated", "loincloth"], gesture: "look" },
  fisherman: { dressM: ["loincloth"], gesture: "adjust" },
  widow: { dressF: ["robe"], head: ["headband"], stoop: true, carry: "staff", rich: true, gesture: "pray" },
  priest: { dressM: ["pleated"], head: ["shaven"], noBeard: true, rich: true, gesture: "pray" },
  temple_official: { dressM: ["long_robe"], seal: true, sandals: true, rich: true, gesture: "nod" },
  collector: { dressM: ["tunic_shawl"], carry: "staff", gesture: "point" },
  merchant: { dressM: ["tunic_shawl"], seal: true, sandals: true, rich: true, gesture: "weigh" },
  tavern_keeper: { dressF: ["flounced", "robe"], carry: "ladle", gesture: "stir" },
  baker: { dressF: ["robe"], gesture: "stir" },
  smith: { dressM: ["loincloth", "pleated"], gesture: "adjust" },
  diviner: { dressM: ["long_robe"], head: ["shaven"], noBeard: true, rich: true, gesture: "pray" },
  student: { dressM: ["short_tunic"], carry: "tablet", noBeard: true, gesture: "look" },
  gatekeeper: { dressM: ["kilt"], carry: "staff", gesture: "look" },
  spinner: { dressF: ["robe"], gesture: "adjust" },
  child: { dressM: ["short_tunic"], dressF: ["short_tunic"], carry: "toy", child: true, noBeard: true, gesture: "look" },
  refugee: { dressF: ["robe"], dressM: ["pleated"], gesture: "look" },
  pledge: { dressM: ["loincloth"], gesture: "adjust" },
  slave: { dressF: ["robe"], dressM: ["loincloth"], carry: "jar", gesture: "adjust" },
};

/** The player's shawl band (§3): `moon` blue, which no other figure wears. */
export const PLAYER_TRIM: TokenName = "moon";

const SKIN: TokenName[] = ["terracotta", "clay-tablet", "baked-brick", "palm-trunk"];
const HAIR: TokenName[] = ["bitumen", "haematite", "palm-trunk", "mudbrick-deep"];

export interface PersonLike { id: string; role: string; sex: "m" | "f"; class: string;
  /** his place among the principals of his role in his district (townsfolk.ts), so no two dress alike */
  variant?: number }

/** A principal, drawn from his role (§2.8: a principal's `looks` is null), a little richer than the town. */
export function figureSpec(p: PersonLike): FigureSpec {
  const r = rngFor(`figure:${p.id}`);
  const look = ROLES[p.role] ?? {};
  const f = p.sex === "f";
  const dress: Dress = pick(r, (f ? look.dressF : look.dressM) ?? (f ? ["robe", "flounced"] : ["tunic_shawl", "pleated"]) as Dress[]);
  const head: Head = look.head ? pick(r, look.head) : f ? pick(r, ["curls", "headband"] as Head[]) : pick(r, ["turban", "bare_long", "turban"] as Head[]);
  const rich = !!look.rich && p.class === "awilum";
  // two principals of one role (two merchants, two temple officials) never dress alike: the cloth
  // and the trim come from different bits of the id's hash
  const k = fnv1a(p.id);
  // `variant` numbers the principals of a district: cloth, then build, then trim follow it, so
  // no two of them look alike; without one (a test, the player) the id's hash stands in
  const v = p.variant ?? k % 18;
  const cloth = PLAIN[v % PLAIN.length];
  const build = Math.floor(v / PLAIN.length) % 3;
  const trim: TokenName | null = rich ? (["madder", "ochre"] as TokenName[])[Math.floor(v / 9) % 2] : null;
  const spec: FigureSpec = {
    key: p.id,
    sex: p.sex,
    scale: look.child ? 0.65 : 1,
    girth: [1, 1.15, 0.9][build],
    height: [1, 0.95, 1.06][build],
    dress: look.child ? "short_tunic" : dress,
    head: look.child ? (f ? "curls" : "cap_hair") : head,
    beard: !f && !look.noBeard && !look.child,
    cloth,
    trim,
    skin: pick(r, SKIN.slice(0, 3)),
    hair: pick(r, HAIR.slice(0, 3)),
    jewel: (f ? 1 + Math.floor(r() * 3) : rich ? 1 : 0) as FigureSpec["jewel"],
    feet: look.sandals ? "sandals" : "bare",
    carry: look.carry ?? "none",
    seal: !!look.seal,
    shield: !!look.shield,
    stoop: !!look.stoop,
    cloak: false,
    hairLock: false,
    gesture: look.gesture ?? "look",
    act: "rest",
    speed: look.stoop ? 1.4 : look.child ? 2.6 : frange(r, 1.8, 2.3),
  };
  spec.act = actFor(spec, p.role, p.role, "");
  return spec;
}

const BUILD: Record<string, [number, number]> = {
  lean: [0.86, 1.02], stout: [1.18, 0.96], small: [0.92, 0.9], tall: [0.96, 1.1], broad: [1.24, 1.0], stooped: [0.95, 0.94], heavy: [1.3, 0.98], medium: [1, 1],
};
const GARMENT: Record<string, Dress> = { loincloth: "loincloth", tunic: "tunic", fringed_tunic: "tunic_shawl", flounced_robe: "flounced", kilt: "kilt" };
const CARRY: Record<string, Carry> = {
  staff: "staff", basket: "basket_head", jar: "jar", net: "net", pole: "pole", rope: "rope", tablet: "tablet", tools: "tools",
  bread: "bread", spear: "spear", axe: "axe", toy: "toy", none: "none", seal: "none",
};
const ROLE_GESTURE: Record<string, FigureSpec["gesture"]> = { merchant: "weigh", lender: "weigh", priest: "pray", diviner: "pray", elder: "nod", widow: "pray", cook: "stir", brewer: "stir", baker: "stir", tavern_keeper: "stir", mason: "point" };
const cloth = (t: string | null | undefined, fallback: TokenName): TokenName => (t && (CLOTH as readonly string[]).includes(t) ? (t as TokenName) : fallback);

/** A townsperson, from his `looks` tokens exactly (§2.8). `title` and `activity` choose his idle act. */
export function figureFromLooks(id: string, k: Looks & { class?: string }, role: string, activity = role, title = ""): FigureSpec {
  const r = rngFor(`figure:${id}`);
  const f = k.sex === "f";
  const [girth, height] = BUILD[k.build] ?? [1, 1];
  const child = k.age === "child";
  const youth = k.age === "youth";
  const old = k.age === "old";
  let dress: Dress = k.garment === "robe" ? (f ? "robe" : "long_robe") : k.garment === "cloak" ? (f ? "robe" : "tunic") : GARMENT[k.garment] ?? (f ? "robe" : "tunic");
  if (child && (dress === "long_robe" || dress === "tunic")) dress = "short_tunic";
  const headOf: Record<string, Head> = { shaven: "shaven", turban: "turban", headband: "headband", cloth: "veil", hair_lock: "shaven", long_hair: f ? "curls" : "bare_long", bare_hair: f ? "curls" : child ? "cap_hair" : pick(r, ["bare_long", "cap_hair"] as Head[]) };
  const head = headOf[k.head] ?? (f ? "curls" : "bare_long");
  let carry = CARRY[k.carried] ?? "none";
  // a porter with nothing in his hands carries a load on his back (§2.8 parts: "load on back with tumpline")
  if (carry === "none" && (activity === "porter" || role === "porter")) carry = "load";
  const skin = pick(r, SKIN);
  const spec: FigureSpec = {
    key: id,
    sex: k.sex,
    scale: child ? 0.65 : youth ? 0.88 : 1,
    girth,
    height,
    dress,
    head,
    beard: !!k.beard && !f && !child,
    cloth: cloth(k.colour, "wool-cream"),
    trim: k.trim ? cloth(k.trim, "wool-brown") : null,
    skin,
    hair: old ? "whitewash-smoked" : pick(r, HAIR),
    jewel: (f ? 1 + Math.floor(r() * 3) : k.trim === "madder" ? 1 : 0) as FigureSpec["jewel"],
    feet: k.class === "awilum" ? "sandals" : "bare",
    carry,
    seal: k.carried === "seal",
    shield: false,
    stoop: k.build === "stooped" || (old && r() < 0.5),
    cloak: k.garment === "cloak",
    hairLock: k.head === "hair_lock",
    gesture: ROLE_GESTURE[role] ?? "look",
    act: "rest",
    speed: old ? 1.4 : child ? 2.6 : frange(r, 1.8, 2.3),
  };
  spec.act = actFor(spec, role, activity, title);
  return spec;
}

/** The idle act (§2.8): from what he carries first, then his work and his title. */
export function actFor(s: Pick<FigureSpec, "carry" | "scale" | "sex">, role: string, activity: string, title: string): Act {
  const t = `${title} ${activity} ${role}`.toLowerCase();
  if (/sweep/.test(t)) return "sweep";
  if (/grinder|quern/.test(t)) return "grind";
  if (/musician|lament|singer/.test(t)) return "music";
  if (/beggar/.test(t)) return "beg";
  switch (s.carry) {
    case "net": return "mend";
    case "rope": return "haul";
    case "spear": return "lean";
    case "tablet": return "write";
    case "toy": return "play";
    case "pole": return "pole";
    case "load": case "basket_head": case "jar": case "bread": return "carry";
    case "tools": return /farmer|gardener|labourer|reed/.test(t) ? "dig" : "weigh";
    case "staff": return "lean";
    case "ladle": return "stir";
  }
  if (s.scale < 0.7) return "play";
  if (/priest|diviner|exorcist|purifier/.test(t)) return "pray";
  if (/merchant|lender|seller|trader|agent/.test(t)) return "weigh";
  if (/cook|brew|baker|tavern/.test(t)) return "stir";
  if (/herald|crier|collector/.test(t)) return "call";
  return "rest";
}

/** The figure of anyone the client draws: from his looks when he has them, else from his role. */
export function figureFor(w: { id: string; role: string; sex: "m" | "f"; class: string; looks: Looks | null; title?: string; variant?: number }, activity = w.role): FigureSpec {
  return w.looks ? figureFromLooks(w.id, { ...w.looks, class: w.class }, w.role, activity, w.title ?? "") : figureSpec(w);
}

/** What a figure looks like, as one string: two people with the same signature would look alike. */
export function signature(s: FigureSpec): string {
  return [s.sex, s.scale, s.girth, s.height, s.dress, s.head, s.beard, s.cloth, s.trim, s.skin, s.hair, s.carry, s.seal, s.stoop, s.cloak, s.shield, s.hairLock].join("|");
}

/**
 * What makes two figures look alike at a glance on the map (§2.8 "two neighbours never look
 * alike"): silhouette, dress, head, cloth and what is carried — not skin or hair tone.
 */
export function likeness(s: FigureSpec): string {
  return [s.sex, s.scale, s.girth, s.height, s.dress, s.head, s.beard, s.cloth, s.trim, s.carry, s.stoop, s.cloak, s.hairLock, s.hair === "whitewash-smoked"].join("|");
}

/** C4: people idle at least every 6 s. */
export const IDLE_MAX_S = 6;
/** C4: people turn to face the player within 2 tiles. */
export const FACE_RANGE_TILES = 2;
/** Seconds until the k-th idle gesture of a person (2-6 s, seeded). */
export const idleDelay = (id: string, k: number) => 2 + rngFor(`idle:${id}:${k}`)() * (IDLE_MAX_S - 2);

/** The player: a merchant from the north, with a shawl band in `moon` blue, a colour no other figure wears (§3). */
export const PLAYER_SPEC: FigureSpec = { ...figureSpec({ id: "player", role: "merchant", sex: "m", class: "awilum" }), cloth: "wool-cream", trim: PLAYER_TRIM, carry: "load", head: "turban" };
/** The boatman who brings him down the canal in the opening (a named townsperson, §2.8). */
export const OPENING_BOATMAN = "person.beja";
