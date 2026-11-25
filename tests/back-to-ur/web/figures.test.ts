// People as figure specs (§2.8): silhouette carries class, sex, age and role; colour is seeded
// per person within the role's limits. And the behaviour tables of C4 (idle, face the player).
import { describe, expect, it } from "vitest";
import { figureSpec, figureFor, figureFromLooks, signature, likeness, IDLE_MAX_S, FACE_RANGE_TILES, idleDelay, type FigureSpec } from "../../../src/back-to-ur/web/src/figures/spec.ts";
import { BUNDLE } from "./real.ts";
import { who } from "../../../src/back-to-ur/web/src/townsfolk.ts";
import { existsSync } from "node:fs";
import { WEB_SRC } from "./paths.ts";

const KNOWN_TWINS: string[][] = [["person.ana_pani_ilim", "person.shamash_mushallim"]];
const P = (role: string, sex: "m" | "f", cls = "awilum", id = `person.${role}_${sex}`) => figureSpec({ id, role, sex, class: cls });

describe("figure specs (§2.8)", () => {
  it("is deterministic per person", () => {
    expect(P("merchant", "m")).toEqual(P("merchant", "m"));
  });
  it("gives most adult men a beard, priests none and a shaven head", () => {
    expect(P("merchant", "m").beard).toBe(true);
    const pr = P("priest", "m");
    expect([pr.beard, pr.head]).toEqual([false, "shaven"]);
  });
  it("dresses women in ankle-length robes with curls or headbands", () => {
    const w = P("baker", "f", "mushkenum");
    expect(["robe", "flounced"]).toContain(w.dress);
    expect(["curls", "headband"]).toContain(w.head);
  });
  it("marks soldiers, officials, labourers, children, elders and slaves by silhouette", () => {
    const s = P("soldier", "m");
    expect([s.dress, s.carry, s.shield]).toEqual(["kilt", "axe", true]);
    const o = P("toll_inspector", "m");
    expect([o.dress, o.carry, o.seal, o.feet]).toEqual(["long_robe", "staff", true, "sandals"]);
    expect(P("labourer", "m", "mushkenum").dress).toBe("loincloth");
    const c = P("child", "m", "mushkenum");
    expect([c.scale, c.beard]).toEqual([0.65, false]);
    expect(P("widow", "f").stoop).toBe(true);
    expect(P("slave", "f", "wardum").hairLock).toBe(false);
    expect(P("merchant", "m").seal).toBe(true);
  });
  it("uses cloth only from the role's allowed colours", () => {
    const allowed = new Set(["wool-cream", "wool-brown", "reed-dry"]);
    for (let i = 0; i < 40; i++) {
      const f: FigureSpec = P("labourer", "m", "mushkenum", `person.x${i}`);
      expect(allowed.has(f.cloth)).toBe(true);
      expect(f.trim).toBeNull();
    }
    const rich = Array.from({ length: 30 }, (_, i) => P("merchant", "m", "awilum", `person.m${i}`).trim);
    expect(rich.every((t) => t === "madder" || t === "ochre")).toBe(true);
  });
});

const L = (o: Partial<Parameters<typeof figureFromLooks>[1]> = {}) => ({ build: "medium", age: "adult", sex: "m" as const, garment: "tunic", colour: "wool-cream", trim: null, head: "bare_hair", beard: true, carried: "none", ...o });

describe("figures from looks (§2.8: the world's tokens, exactly)", () => {
  it("dresses each garment token", () => {
    expect(figureFromLooks("person.a", L({ garment: "loincloth" }), "labourer").dress).toBe("loincloth");
    expect(figureFromLooks("person.a", L({ garment: "kilt" }), "soldier").dress).toBe("kilt");
    expect(figureFromLooks("person.a", L({ garment: "fringed_tunic" }), "merchant").dress).toBe("tunic_shawl");
    expect(figureFromLooks("person.a", L({ garment: "tunic" }), "merchant").dress).toBe("tunic");
    expect(figureFromLooks("person.a", L({ garment: "robe", sex: "f" }), "baker").dress).toBe("robe");
    expect(figureFromLooks("person.a", L({ garment: "robe" }), "elder").dress).toBe("long_robe");
    expect(figureFromLooks("person.a", L({ garment: "flounced_robe", sex: "f" }), "priest").dress).toBe("flounced");
    expect(figureFromLooks("person.a", L({ garment: "cloak" }), "merchant").cloak).toBe(true);
  });
  it("takes colour, trim, head, beard and what is carried from the tokens", () => {
    const f = figureFromLooks("person.a", L({ colour: "madder", trim: "ochre", head: "turban", beard: false, carried: "net" }), "fisherman");
    expect([f.cloth, f.trim, f.head, f.beard, f.carry]).toEqual(["madder", "ochre", "turban", false, "net"]);
    expect(figureFromLooks("person.a", L({ head: "shaven" }), "priest").head).toBe("shaven");
    expect(figureFromLooks("person.a", L({ head: "cloth", sex: "f" }), "widow").head).toBe("veil");
    const lock = figureFromLooks("person.a", L({ head: "hair_lock" }), "slave");
    expect([lock.head, lock.hairLock]).toEqual(["shaven", true]);
    expect(figureFromLooks("person.a", L({ carried: "seal" }), "merchant").seal).toBe(true);
    for (const c of ["staff", "jar", "pole", "rope", "tablet", "tools", "bread", "spear", "axe", "toy"]) expect(figureFromLooks("person.a", L({ carried: c }), "labourer").carry).toBe(c);
  });
  it("draws age and build: children small, youths smaller, the old stooped or grey, builds wider or taller", () => {
    expect(figureFromLooks("person.a", L({ age: "child" }), "child").scale).toBe(0.65);
    expect(figureFromLooks("person.a", L({ age: "youth" }), "child").scale).toBeLessThan(1);
    const old = figureFromLooks("person.a", L({ age: "old" }), "elder");
    expect(old.hair).toBe("whitewash-smoked");
    expect(figureFromLooks("person.a", L({ build: "stooped" }), "elder").stoop).toBe(true);
    expect(figureFromLooks("person.a", L({ build: "broad" }), "porter").girth).toBeGreaterThan(1);
    expect(figureFromLooks("person.a", L({ build: "tall" }), "porter").height).toBeGreaterThan(1);
    expect(figureFromLooks("person.a", L({ build: "small" }), "porter").height).toBeLessThan(1);
  });
  it("is the same person every day (deterministic by id)", () => {
    expect(figureFromLooks("person.a", L(), "porter")).toEqual(figureFromLooks("person.a", L(), "porter"));
  });
  it("draws principals from their role, a little richer", () => {
    const p = figureFor(who(BUNDLE, "person.ipiq_marduk")!, "toll_inspector");
    expect([p.dress, p.carry, p.seal, p.feet]).toEqual(["long_robe", "staff", true, "sandals"]);
  });
  it("never puts two people of one district in the same figure", () => {
    const everyone = [...BUNDLE.people, ...(BUNDLE.townspeople ?? [])].map((p) => who(BUNDLE, p.id)!);
    const byDistrict = new Map<string, string[]>();
    for (const w of everyone) {
      const sig = `${w.district}|${likeness(figureFor(w, w.role))}`;
      byDistrict.set(sig, [...(byDistrict.get(sig) ?? []), w.id]);
    }
    const clashes = [...byDistrict.values()].filter((x) => x.length > 1);
    // the one pair the world gives identical looks in one district (a content defect, filed) is
    // told apart only by what the tokens leave open (skin, hair)
    expect(clashes).toEqual(KNOWN_TWINS);
  });
  it("gives an idle act from what he carries and his work", () => {
    expect(figureFromLooks("person.a", L({ carried: "net" }), "fisherman", "fisherman").act).toBe("mend");
    expect(figureFromLooks("person.a", L({ carried: "rope", age: "child" }), "child", "child").act).toBe("haul");
    expect(figureFromLooks("person.a", L({ carried: "spear" }), "soldier", "soldier").act).toBe("lean");
    expect(figureFromLooks("person.a", L({ carried: "tablet" }), "scribe", "scribe").act).toBe("write");
    expect(figureFromLooks("person.a", L({ carried: "toy", age: "child" }), "child", "child").act).toBe("play");
    expect(figureFromLooks("person.a", L({ carried: "none" }), "porter", "porter").carry).toBe("load");
  });
});

describe("no anonymous figures (§2.8, overview pillar 9)", () => {
  it("has no passers module", () => {
    expect(existsSync(`${WEB_SRC}/ambient/passers.ts`)).toBe(false);
  });
});

describe("behaviour (C4)", () => {
  it("idles at least every 6 s, seeded between 2 and 6 s", () => {
    expect(IDLE_MAX_S).toBe(6);
    for (let k = 0; k < 50; k++) {
      const d = idleDelay("person.a", k);
      expect(d).toBeGreaterThanOrEqual(2);
      expect(d).toBeLessThanOrEqual(6);
    }
    expect(FACE_RANGE_TILES).toBe(2);
  });
});


