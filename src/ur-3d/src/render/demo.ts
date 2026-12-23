import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Game, MaterialName } from '../core/api';

/**
 * ?render_demo=1 — a corner of a city in every material, to judge the light by. Stands at
 * x = 700 on the blockout plain. Not part of the game.
 */
export function buildDemo(game: Game) {
  const root = new THREE.Group(), X = 700, look = game.look; root.name = 'render demo';
  const parts = new Map<MaterialName, THREE.BufferGeometry[]>();
  const put = (m: MaterialName, g: THREE.BufferGeometry, x: number, y: number, z: number, ry = 0, tint: [number, number, number] = [1, 1, 1], foot = 0) => {
    g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv');
    const p = g.attributes.position!, c = new Float32Array(p.count * 3); g.computeBoundingBox(); const y0 = g.boundingBox!.min.y;
    for (let i = 0; i < p.count; i++) { const k = foot && p.getY(i) - y0 < 0.01 ? 1 - foot : 1; c.set(tint.map((t) => t * k), i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(c, 3));
    g.rotateY(ry); g.translate(X + x, y, z);
    (parts.get(m) ?? parts.set(m, []).get(m)!).push(g);
  };
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0);
  const cyl = (r: number, h: number, r2 = r, n = 14) => new THREE.CylinderGeometry(r2, r, h, n).translate(0, h / 2, 0);
  const house = (x: number, z: number, w: number, d: number, h: number, ry = 0, t: [number, number, number] = [1, 1, 1], m: MaterialName = 'plaster') => {
    const at = (dx: number, dz: number): [number, number] => [x + dx * Math.cos(ry) + dz * Math.sin(ry), z - dx * Math.sin(ry) + dz * Math.cos(ry)];
    put(m, box(w, h - 0.4, d), x, 0.4, z, ry, t, 0.25); put('bakedbrick', box(w + 0.06, 0.4, d + 0.06), x, 0, z, ry);
    put('roof', new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), x, h + 0.02, z, ry);
    for (const [dx, dz, a, b] of [[0, d / 2 - 0.15, w, 0.3], [0, -d / 2 + 0.15, w, 0.3], [w / 2 - 0.15, 0, 0.3, d], [-w / 2 + 0.15, 0, 0.3, d]] as const) put(m, box(a, 0.6, b), at(dx, dz)[0], h, at(dx, dz)[1], ry, t);
    const [ex, ez] = at(w * 0.2, d / 2 + 0.03); put('shadow_door', box(0.85, 1.75, 0.04), ex, 0, ez, ry); put('wood', box(1.2, 0.14, 0.3), ex, 1.75, ez, ry);
    for (let i = -3; i <= 3; i++) { const [px, pz] = at((i * w) / 7.5, d / 2 + 0.2); put('palm_trunk', cyl(0.07, 0.5, 0.07, 8).rotateX(Math.PI / 2), px, h - 0.25, pz - 0.25, ry); }
  };
  const g = new THREE.PlaneGeometry(700, 700, 60, 60).rotateX(-Math.PI / 2).toNonIndexed(); g.deleteAttribute('uv'); g.translate(X, 0, 0);
  const ground = new THREE.Mesh(g, look.material('dust')); look.shadows(ground, false, true); root.add(ground);
  game.physics.addStaticBox({ x: X, y: -0.5, z: 0 }, { x: 350, y: 0.5, z: 350 }, 0, { layer: 1, surface: 'dust', part: 'ground' });

  // A lane running north, houses either side.
  let s = 7; const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  for (let i = 0; i < 9; i++) for (const side of [-1, 1]) {
    const w = 8 + r() * 4, z = 22 - i * 9.5, h = r() < 0.25 ? 6.4 : 3.3 + r() * 0.4, k = 0.88 + r() * 0.22;
    house(side * (1.7 + w / 2), z, w, 9.3, h, side > 0 ? 0 : Math.PI, [k, k * (0.97 + r() * 0.05), k * (0.93 + r() * 0.08)], i === 2 && side > 0 ? 'plaster_white' : i === 4 && side < 0 ? 'mudbrick' : 'plaster');
  }
  house(-24, 34, 9, 9, 3.6, 0.6); house(24, 36, 10, 9, 3.4, -0.5, [1.05, 1, 0.95]);
  // The tower: battered, buttressed, turned on the temple's bearing.
  const tr = (-(145 - 90) * Math.PI) / 180, tier = (w: number, d: number, y: number, h: number, m: MaterialName) => {
    const t = new THREE.CylinderGeometry(0.7071 * 0.95, 0.7071, 1, 4, 1).rotateY(Math.PI / 4).toNonIndexed(); t.scale(w, h, d); t.translate(0, h / 2, 0); t.computeVertexNormals(); put(m, t, 0, y, -170, tr);
    for (let i = -5; i <= 5; i++) for (const f of [-1, 1]) { const b = box(w / 22, h * 0.98, 1.2); b.translate((i * w) / 11.6, 0, f * d * 0.489); put(m, b, 0, y, -170, tr); }
  };
  tier(62, 43, 0, 11, 'bakedbrick'); tier(40, 28, 11, 5.7, 'plaster'); tier(22, 16, 16.7, 2.9, 'plaster_white');
  for (let i = 0; i < 60; i++) { const b = box(3.2, 0.19 * (i + 1), 0.45); b.translate(0, 0, 21 + (60 - i) * 0.42); put('bakedbrick', b, 0, 0, -170, tr); }
  // Canal with banks
  const w = new THREE.PlaneGeometry(700, 26).rotateX(-Math.PI / 2); const wm = new THREE.Mesh(w, look.material('water')); wm.position.set(X, 0.12, 74); root.add(wm);
  put('mud', new THREE.PlaneGeometry(700, 5).rotateX(-Math.PI / 2 + 0.10), 0, 0.2, 59.5); put('grass', new THREE.PlaneGeometry(700, 40).rotateX(-Math.PI / 2), 0, 0.3, 107.5); put('field', new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), -60, 0.05, 36); put('field_green', new THREE.PlaneGeometry(60, 40).rotateX(-Math.PI / 2), -121, 0.05, 36); put('salt', new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), 62, 0.05, 36);
  // Palms
  for (let i = 0; i < 26; i++) {
    const x = -90 + i * 7.5 + r() * 4, z = 91 + r() * 10, h = 7 + r() * 5; put('palm_trunk', cyl(0.24, h, 0.17, 9), x, 0.2, z);
    for (let f = 0; f < 16; f++) {
      const L = 3 + r(), n = 5, pos: number[] = [], a = f * 2.4, e0 = 0.9 - (f / 16) * 1.5, sway: number[] = []; let px = 0, py = 0, e = e0;
      for (let k = 0; k < n; k++) { const qx = px + (Math.cos(e) * L) / n, qy = py + (Math.sin(e) * L) / n, w0 = 0.42 * Math.sin(((k + 0.25) / n) * 2.8), w1 = 0.42 * Math.sin(Math.min(((k + 1.25) / n) * 2.8, 3.1)); for (const sd of [-1, 1]) { const A = [px, py, 0], B = [qx, qy, 0], C = [qx - 0.1, qy - 0.18, sd * w1], D = [px - 0.1, py - 0.18, sd * w0]; pos.push(...A, ...B, ...C, ...A, ...C, ...D); const s0 = k / n, s1 = (k + 1) / n; sway.push(s0, s1, s1, s0, s1, s0); } px = qx; py = qy; e -= 0.42; }
      const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('sway', new THREE.Float32BufferAttribute(sway, 1)); lg.computeVertexNormals(); lg.rotateY(a); const t = 0.8 + r() * 0.4; put('palm_leaf', lg, x, h + 0.2, z, 0, [t, t, t]);
    }
  }
  // Things in the lane
  const mat = new THREE.PlaneGeometry(3.4, 2.6).rotateX(-Math.PI / 2 + 0.12); put('reed_mat', mat, 0, 3.0, 2); put('reed', cyl(0.22, 2.4, 0.2, 12), 1.3, 0, 7.5); put('reed', cyl(0.22, 2.3, 0.2, 12), 1.25, 0, 8);
  const jar = (x: number, z: number, k = 1) => put('pottery', new THREE.LatheGeometry([[0.02, 0], [0.12, 0.02], [0.24, 0.22], [0.27, 0.4], [0.2, 0.58], [0.1, 0.66], [0.13, 0.72]].map(([a, b]) => new THREE.Vector2(a! * k, b! * k)), 18), x, 0, z, r() * 6);
  jar(-1.3, 9); jar(-1.25, 9.7, 0.8); jar(-0.8, 9.3, 0.6); jar(1.2, 4.8, 1.2);
  put('basket', cyl(0.24, 0.3, 0.32, 16), -1.2, 0, 7.4); put('copper', new THREE.SphereGeometry(0.2, 20, 12, 0, 7, 0, 1.7).rotateX(Math.PI).translate(0, 0.2, 0), -1.1, 0.0, 6.6); put('wool', new THREE.SphereGeometry(0.25, 14, 10).scale(1, 0.7, 1), 1.2, 0.18, 6.3);
  put('cloth', new THREE.PlaneGeometry(1.4, 1.5, 12, 1).translate(0, 0, 0), -1.62, 1.6, 4.5, Math.PI / 2, [0.75, 0.3, 0.24]); put('cloth', new THREE.PlaneGeometry(1.2, 1.4), -1.62, 1.6, 2.9, Math.PI / 2);
  put('stone', box(0.5, 1.1, 0.35), 1.3, 0, 10); put('rubble', new THREE.ConeGeometry(1.4, 0.8, 9).translate(0, 0.4, 0), -7, 0, 30); put('bitumen', new THREE.SphereGeometry(1.4, 18, 8, 0, 7, 0, 1.6).scale(1, 0.5, 2.6), 9, 0.2, 57); put('rope', cyl(0.04, 1.6, 0.04, 8), 1.55, 1.2, 11);
  put('foliage', new THREE.IcosahedronGeometry(1.2, 2), 11, 1.6, 30); put('wood', cyl(0.12, 1.4, 0.1), 11, 0, 30);

  for (const [name, list] of parts) {
    const hasSway = name === 'palm_leaf'; for (const q of list) if (!hasSway) q.deleteAttribute('sway');
    const m = new THREE.Mesh(mergeGeometries(list), look.material(name)); m.name = 'demo ' + name;
    const flat = ['field', 'field_green', 'grass', 'mud', 'salt', 'shadow_door'].includes(name); look.shadows(m, !flat, name !== 'shadow_door'); root.add(m);
  }
  // Instanced, batched and skinned users of the same materials.
  const pot = new THREE.LatheGeometry([[0.02, 0], [0.1, 0.02], [0.16, 0.16], [0.1, 0.3], [0.12, 0.34]].map(([a, b]) => new THREE.Vector2(a, b)), 14); pot.deleteAttribute('uv');
  const inst = new THREE.InstancedMesh(pot, look.material('pottery'), 40), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  for (let i = 0; i < 40; i++) { const k = 0.7 + r() * 0.6; M.compose(new THREE.Vector3(X - 3 + (i % 8) * 0.45, 0.02, 31 + Math.floor(i / 8) * 0.45), q.setFromEuler(e.set(i % 5 === 0 ? 1.5 : 0, r() * 6, 0)), new THREE.Vector3(k, k, k)); inst.setMatrixAt(i, M); inst.setColorAt(i, new THREE.Color().setScalar(0.7 + r() * 0.5)); }
  look.shadows(inst, true, true); root.add(inst);
  const bat = new THREE.BatchedMesh(6, 2000, 6000, look.material('basket')), id = bat.addGeometry(new THREE.CylinderGeometry(0.28, 0.2, 0.3, 16)); 
  for (let i = 0; i < 6; i++) { const b = bat.addInstance(id); bat.setMatrixAt(b, M.makeTranslation(X + 1.6 + (i % 3) * 0.7, 0.15 + 0.31 * Math.floor(i / 3), 32)); }
  look.shadows(bat, true, true); root.add(bat);
  const bone = new THREE.Bone(), tip = new THREE.Bone(); bone.add(tip); tip.position.y = 0.8;
  const cg = new THREE.CylinderGeometry(0.22, 0.34, 1.6, 14, 8, true).translate(0, 0.8, 0), n = cg.attributes.position!.count, si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { si[i * 4 + 1] = 1; const w = cg.attributes.position!.getY(i) / 1.6; sw[i * 4] = 1 - w; sw[i * 4 + 1] = w; }
  cg.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); cg.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  const sk = new THREE.SkinnedMesh(cg, look.material('cloth').clone()); sk.add(bone); sk.bind(new THREE.Skeleton([bone, tip])); tip.rotation.z = 0.5; sk.position.set(X + 0.8, 0, 33); look.shadows(sk, true, true); root.add(sk);
  game.scene.add(root);
  for (let i = 0; i < 8; i++) look.addLamp({ x: X + (i & 1 ? 1.55 : -1.55), y: 1.9, z: 20 - i * 9.6 });
  look.addLamp({ x: X - 1.0, y: 0.45, z: 8.4 }, { radius: 2.5 });
  look.addLamp({ x: X - 8, y: 2.4, z: -140 }, { radius: 7, intensity: 2 }); look.addLamp({ x: X + 34, y: 2.4, z: -150 }, { radius: 7, intensity: 2 });
  for (let i = 0; i < 40; i++) look.addLamp({ x: X - 120 + r() * 240, y: 1.5 + r() * 3, z: -90 - r() * 160 });
  look.addSmoke?.({ x: X + 9, y: 3.6, z: 6 }); look.addSmoke?.({ x: X - 8, y: 3.6, z: -20 }, { size: 1 }); look.addSmoke?.({ x: X + 26, y: 11, z: -150 }, { size: 2.4, rise: 1.6 });
}
