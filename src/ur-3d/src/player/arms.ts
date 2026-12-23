import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { PropKind } from '../core/api';
import { approach, clamp, lerp } from './motion';

/** His own arms as he sees them: brown forearms, the end of a woollen sleeve, hands that open and close. */
export type ArmsPose = 'rest' | 'run' | 'reach' | 'hidden';
export interface ArmsView {
  pose: ArmsPose;
  /** Steps taken; its fraction is the phase of the walk. */
  stride: number; speed: number;
  /** Seconds since the last blow, shove and throw began. */
  strike: number; shove: number; thrown: number;
  left: boolean; charge: number;
  /** What he holds and where it is in the view (camera's frame, metres). */
  held: { kind: PropKind; x: number; y: number; z: number } | null;
}

/** How a thing is held: at both sides, by its side in the right hand, or by the end of its shaft. */
export interface Grip { how: 'both' | 'side' | 'shaft' | 'under' | 'flat'; half: number; up: number }
const BOTH: Partial<Record<PropKind, [number, number]>> = { storage_jar: [0.31, 0.2], basket: [0.21, 0.08], sack: [0.27, 0], crate: [0.28, 0], bundle_wool: [0.28, 0], chicken_cage: [0.28, 0.02], quern: [0.24, -0.02], net: [0.34, 0], stool: [0.18, 0.05] };
const SIDE: Partial<Record<PropKind, number>> = { jar: 0.13, pot: 0.13, bowl: 0.1, beer_jug: 0.11, bread: 0.11, cloth: 0.16, brick: 0.11, ingot: 0.08, onions: 0.13, dates: 0.1, fish: 0.1, lamp: 0.05, tablet: 0.035, stone: 0.055 };
const FLAT = new Set<PropKind>(['bread', 'fish', 'tablet', 'cloth', 'dates', 'onions', 'lamp', 'ingot', 'bowl']);
export function gripOf(kind: PropKind): Grip {
  const b = BOTH[kind];
  if (b) return { how: 'both', half: b[0], up: b[1] };
  if (kind === 'stick' || kind === 'oar') return { how: 'shaft', half: 0, up: 0 };
  if (kind === 'bundle_reeds') return { how: 'under', half: 0.17, up: 0 };
  return { how: FLAT.has(kind) ? 'flat' : 'side', half: SIDE[kind] ?? 0.1, up: 0 };
}

const SKIN = [0.21, 0.092, 0.046] as const, NAIL = [0.3, 0.155, 0.09] as const, WOOL = [0.38, 0.3, 0.19] as const, TRIM = [0.13, 0.065, 0.034] as const;
/** Where the shaft of a stick lies in the view (its long axis, forward end), as the props module holds it. */
const SHAFT = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0, Math.PI / 2 + 0.12, 0.42));
/** And of a short club, which is held as small things are. */
const HAFT = new THREE.Vector3(1, 0, 0).applyEuler(new THREE.Euler(0.12, 0.5, -0.08));

function tint(g: THREE.BufferGeometry, c: readonly [number, number, number], dark?: (x: number, y: number, z: number) => number): THREE.BufferGeometry {
  const p = g.getAttribute('position'), a = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) { const k = dark ? dark(p.getX(i), p.getY(i), p.getZ(i)) : 1; a[i * 3] = c[0] * k; a[i * 3 + 1] = c[1] * k; a[i * 3 + 2] = c[2] * k; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv');
  return g;
}
/** A round limb through rings [z, half width, half thickness, drop]; the wrist lies at the origin, the elbow along +z. */
function limb(rings: readonly (readonly [number, number, number, number?])[], n = 12): THREE.BufferGeometry {
  const pos: number[] = [], ix: number[] = [];
  for (const [z, w, h, y = 0] of rings) for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; pos.push(Math.cos(a) * w, y + Math.sin(a) * h, z); }
  for (let r = 0; r + 1 < rings.length; r++) for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); ix.push(a, b, a + n, b, b + n, a + n); }
  const cap = (r: number, turn: boolean) => { const c = pos.length / 3, q = rings[r]!; pos.push(0, q[3] ?? 0, q[0]); for (let i = 0; i < n; i++) { const a = r * n + i, b = r * n + ((i + 1) % n); if (turn) ix.push(c, b, a); else ix.push(c, a, b); } };
  cap(0, true); cap(rings.length - 1, false);
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2));
  return g;
}

/** The hand from the wrist forward (-z), palm down, the fingers bent by `curl` radians at each joint. */
function hand(side: number, curl: number): THREE.BufferGeometry {
  const parts = [tint(limb([[0.012, 0.027, 0.019], [-0.02, 0.034, 0.0165], [-0.06, 0.042, 0.0155], [-0.088, 0.041, 0.0135], [-0.096, 0.035, 0.009]]), SKIN, (_, y) => (y < -0.006 ? 1.25 : 1))];
  const m = new THREE.Matrix4(), t = new THREE.Matrix4(), r = new THREE.Matrix4();
  const digit = (at: THREE.Matrix4, lens: readonly number[], w: number, bend: number) => {
    m.copy(at);
    lens.forEach((l, k) => {
      const g = limb([[w * 0.7, w * 0.6, w * 0.6], [w * 0.2, w * 0.96, w * 0.94], [-l * 0.5, w * 0.95, w * 0.9], [-l, w * 0.93, w * 0.9], [-l - w * 0.6, w * 0.55, w * 0.5]], 8), tip = k === lens.length - 1;
      parts.push(tint(g.applyMatrix4(m), SKIN, () => 1));
      if (tip) { const nail = new THREE.BoxGeometry(w * 1.1, w * 0.25, l * 0.5); nail.translate(0, w * 0.82, -l * 0.75); parts.push(tint(nail.applyMatrix4(m), NAIL)); }
      m.multiply(t.makeTranslation(0, 0, -l)).multiply(r.makeRotationX(-bend));
    });
  };
  for (let i = 0; i < 4; i++) {
    const x = side * (i - 1.5) * 0.0186, k = [0.92, 1, 0.95, 0.76][i]!; // index finger beside the thumb
    digit(new THREE.Matrix4().makeTranslation(x, 0, -0.088 + (i === 3 ? 0.008 : 0)).multiply(new THREE.Matrix4().makeRotationY(x * -1.2)).multiply(new THREE.Matrix4().makeRotationX(-curl)), [0.041 * k, 0.027 * k, 0.021 * k], 0.0114 - i * 0.0004, curl);
  }
  digit(new THREE.Matrix4().makeTranslation(-side * 0.032, -0.006, -0.026).multiply(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-0.25 - curl * 0.25, side * (0.55 - curl * 0.3), 0))), [0.04, 0.032, 0.023], 0.0115, 0.12 + curl * 0.35);
  // A porter's hands: broad, and read clearly at arm's length.
  return joined(parts).scale(1.2, 1.15, 1.12);
}
function joined(parts: THREE.BufferGeometry[]): THREE.BufferGeometry { const g = mergeGeometries(parts, false); for (const p of parts) p.dispose(); return g; }

const CURL = { open: 0.14, hold: 0.5, fist: 1.35 } as const;
type Fingers = keyof typeof CURL;

export class Arms {
  private root = new THREE.Group();
  /** Left, right: origin at the wrist, the elbow along +z. */
  readonly hands: THREE.Group[] = [];
  private fingers: Record<Fingers, THREE.Mesh>[] = [];
  private reach = 0; private hold = 0;
  private pos = new THREE.Vector3(); private to = new THREE.Vector3(); private up = new THREE.Vector3(); private z = new THREE.Vector3(); private x = new THREE.Vector3(); private y = new THREE.Vector3(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion();

  build(camera: THREE.Object3D) {
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }); mat.name = 'arms';
    for (const side of [-1, 1]) {
      const arm = new THREE.Group();
      const skin = tint(limb([[0.0, 0.0265, 0.019], [0.05, 0.028, 0.0225], [0.12, 0.036, 0.031], [0.2, 0.044, 0.039], [0.29, 0.047, 0.043]], 14), SKIN, (_x, y) => 1 + clamp(-y * 9, -0.12, 0.25));
      // The robe's wool ends short of the elbow, with a dark woven edge and a few folds.
      const fold = (g: THREE.BufferGeometry) => { const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getY(i), p.getX(i)), k = 1 + 0.07 * Math.sin(a * 5 + p.getZ(i) * 9); p.setX(i, p.getX(i) * k); p.setY(i, p.getY(i) * k); } g.computeVertexNormals(); return g; };
      const edge = tint(fold(limb([[0.196, 0.052, 0.049], [0.193, 0.063, 0.06], [0.216, 0.066, 0.063]], 20)), TRIM);
      const wool = tint(fold(limb([[0.216, 0.0655, 0.0625], [0.3, 0.071, 0.068], [0.45, 0.08, 0.078], [0.62, 0.088, 0.086]], 20)), WOOL, (x, y) => 0.92 + 0.14 * Math.sin(Math.atan2(y, x) * 5));
      const sleeve = new THREE.Mesh(joined([skin, edge, wool]), mat);
      arm.add(sleeve);
      const f = {} as Record<Fingers, THREE.Mesh>;
      for (const k of Object.keys(CURL) as Fingers[]) { f[k] = new THREE.Mesh(hand(side, CURL[k]), mat); arm.add(f[k]); }
      this.fingers.push(f); this.hands.push(arm); this.root.add(arm);
    }
    this.root.traverse((o) => { o.frustumCulled = false; });
    camera.add(this.root);
  }

  private show(i: number, k: Fingers) { const f = this.fingers[i]!; f.open.visible = k === 'open'; f.hold.visible = k === 'hold'; f.fist.visible = k === 'fist'; }

  /** The wrist at `p`, the elbow toward `e`, the back of the hand toward `up`. */
  private put(i: number, p: THREE.Vector3, ex: number, ey: number, ez: number, ux: number, uy: number, uz: number, k: number) {
    const a = this.hands[i]!;
    this.z.set(ex - p.x, ey - p.y, ez - p.z).normalize(); this.y.set(ux, uy, uz);
    this.x.crossVectors(this.y, this.z).normalize(); this.y.crossVectors(this.z, this.x);
    this.q.setFromRotationMatrix(this.m.makeBasis(this.x, this.y, this.z));
    a.position.lerp(p, k); a.quaternion.slerp(this.q, k);
  }

  draw(dt: number, v: ArmsView) {
    this.root.visible = v.pose !== 'hidden';
    if (!this.root.visible) { this.hold = 0; return; }
    if (v.held) { this.carry(dt, v, v.held); return; }
    this.hold = 0;
    // Drawn small and close: the same picture, and the hands never sink into the wall he climbs.
    this.root.scale.setScalar(0.4);
    this.reach = approach(this.reach, v.pose === 'reach' ? 1 : 0, 16, dt);
    const arc = (t: number, len: number) => (t < len ? Math.sin(Math.PI * Math.pow(t / len, 0.6)) : 0);
    const shove = arc(v.shove, 0.35), toss = v.thrown < 0.36 ? v.thrown / 0.36 : -1;
    // Walking and running he does not see his own hands: they come up only to do something.
    this.root.visible = this.reach > 0.02 || shove > 0 || toss >= 0 || arc(v.strike, 0.3) > 0;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, punch = toss < 0 && (side < 0) === v.left ? arc(v.strike, 0.3) : 0, act = Math.max(punch, shove), R = this.reach;
      const pull = Math.sin(v.stride * Math.PI) * side * R;
      // Out of view at rest; up and forward when used.
      const x = side * lerp(lerp(0.3, 0.23, R), shove > 0 ? 0.15 : 0.05, act), y = lerp(-0.72, 0.03 + pull * 0.07, R), z = lerp(-0.4, -0.52 - pull * 0.04, R);
      this.pos.set(x, lerp(y, -0.13, act), lerp(z, -0.72, act));
      let ex = side * lerp(0.4, 0.3, act), ey = lerp(-0.95, -0.5, Math.max(R, act)), ez = lerp(-0.02, -0.12, R);
      let ux = side * 0.25, uy = 1, uz = 0;
      if (R > 0.5 || shove > 0.2) { uy = 0.55; uz = 1; ux = 0; } // palms to the wall, or to his chest
      if (toss >= 0 && side > 0) { // over the shoulder and out
        const s = Math.min(1, toss * 1.9), d = Math.max(0, (toss - 0.53) / 0.47);
        this.pos.set(lerp(0.44, 0.1, s), lerp(lerp(0.2, -0.02, s), -0.42, d), lerp(-0.42, -0.78, s) + d * 0.3); ex = lerp(0.66, 0.42, s); ey = -0.4 - d * 0.3; ez = -0.12; ux = 0; uy = 1; uz = 0.4;
      }
      this.show(i, punch > 0 ? 'fist' : 'open');
      this.hands[i]!.visible = true;
      this.put(i, this.pos, ex, ey, ez, ux, uy, uz, 1);
    }
  }

  /** Hands on the thing itself, at its own size and distance. */
  private carry(dt: number, v: ArmsView, h: NonNullable<ArmsView['held']>) {
    const g = gripOf(h.kind), first = this.hold === 0;
    this.root.scale.setScalar(1);
    this.hold = Math.min(1, this.hold + dt / 0.14);
    const follow = 1 - Math.exp(-30 * dt), back = v.charge * 0.05;
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1, a = this.hands[i]!, k = first || !a.visible ? 1 : follow; // a hand that was out of sight is simply there
      a.visible = g.how === 'both' || side > 0;
      if (!a.visible) continue;
      this.show(i, g.how === 'shaft' ? 'fist' : g.how === 'flat' ? 'open' : 'hold');
      if (g.how === 'both') { // palms against its sides, thumbs over the rim
        this.pos.set(h.x + side * (g.half + 0.022), h.y + g.up - (1 - this.hold) * 0.1, h.z + 0.085 + back);
        this.put(i, this.pos, side * (g.half + 0.13), h.y + g.up - 0.3, h.z + 0.62, side, 0.35, 0, k);
      } else if (g.how === 'shaft') {
        // A long one points ahead, held below its middle; a club lies across, held by the haft. The hand closes round it, thumb to the head.
        const long = h.z < -0.54, d = long ? SHAFT : HAFT, at = long ? -0.12 * clamp((-0.3 - h.z) / 0.42, 0.25, 1.4) : -0.17;
        const e = this.to.set(long ? 0.18 : 0.3, -0.4, 0.3); e.addScaledVector(d, -e.dot(d)).normalize();
        this.up.crossVectors(d, e); // = z × x with x along -d
        this.pos.set(h.x, h.y, h.z).addScaledVector(d, at).addScaledVector(e, 0.095).addScaledVector(this.up, 0.022);
        this.put(i, this.pos, this.pos.x + e.x, this.pos.y + e.y, this.pos.z + e.z, this.up.x, this.up.y, this.up.z, k);
      } else if (g.how === 'under') {
        this.pos.set(h.x - 0.02, h.y - g.half - 0.03, h.z + 0.2);
        this.put(i, this.pos, h.x + 0.16, h.y - 0.42, h.z + 0.6, 0.2, -1, 0, k);
      } else if (g.how === 'flat') { // on the open hand
        this.pos.set(h.x + g.half * 0.45, h.y - 0.065 - (1 - this.hold) * 0.1, h.z + 0.13 + back);
        this.put(i, this.pos, h.x + 0.2, h.y - 0.3, h.z + 0.6, 0, -1, 0, k);
      } else {
        this.pos.set(h.x + g.half + 0.02, h.y - 0.02 - (1 - this.hold) * 0.1, h.z + 0.09 + back);
        this.put(i, this.pos, h.x + g.half + 0.1, h.y - 0.34, h.z + 0.45, 1, 0.3, 0, k);
      }
    }
  }
}
