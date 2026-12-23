import * as THREE from 'three';
import type { AnimalKind, Game, System } from '../core/api';
import { loadViews, type Views } from './models';
import { AnimState } from './vat';

/** `?ride_demo=zoo`: every kind in a row, each row one clip, to judge the models by eye. */
export class ZooSystem implements System {
  readonly name = 'zoo';
  private views!: Views;
  private items: { k: AnimalKind | 'far'; kind: AnimalKind; x: number; z: number; a: AnimState; yaw: number }[] = [];
  async init(game: Game) {
    const t0 = performance.now();
    this.views = await loadViews();
    console.info('[zoo] models', (performance.now() - t0).toFixed(0), 'ms');
    const kinds = Object.keys(this.views.kinds) as AnimalKind[];
    const add = (h: { mesh: THREE.Object3D } | null) => { if (h) { game.scene.add(h.mesh); game.look.shadows?.(h.mesh, true, true); } };
    for (const k of kinds) {
      const v = this.views.kinds[k]; add(v.near); add(v.far);
      console.info(`[zoo] ${k} ${v.near.model.triangles} tris far ${v.far?.model.triangles}`, Object.entries(v.near.model.clips).map(([n, c]) => `${n}:${c.speed.toFixed(2)}`).join(' '));
    }
    add(this.views.blanket); add(this.views.packs);
    const clips = ['idle', 'graze', 'walk', 'run', 'call', 'lie', 'jump', 'swim', 'fly', 'low'];
    let x = 0;
    for (const k of kinds) {
      const gap = k === 'donkey' || k === 'ox' ? 2.2 : k === 'cat' || k === 'pigeon' || k === 'duck' ? 0.7 : 1.2;
      x += gap / 2;
      clips.forEach((c, i) => {
        if (!this.views.kinds[k].near.model.clips[c]) return;
        const a = new AnimState(); a.clip = c; a.t = 0.15;
        this.items.push({ k, kind: k, x, z: i * 2.4, a, yaw: 1.4 });
      });
      x += gap / 2;
    }
    (window as any).__zoo = this;
  }
  update(dt: number) {
    const v = this.views, m = new THREE.Matrix4(), q = new THREE.Quaternion(), white = new THREE.Color(1, 1, 1);
    for (const k of Object.values(v.kinds)) k.near.begin();
    v.blanket.begin(); v.packs.begin();
    for (const i of this.items) {
      i.a.advance(dt);
      m.compose(new THREE.Vector3(i.x - 6, 0, i.z + 30), q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), i.yaw), new THREE.Vector3(1, 1, 1));
      v.kinds[i.kind].near.put(m, i.a, white);
      if (i.kind === 'donkey' && i.a.clip !== 'low') v.blanket.put(m, i.a, white);
      if (i.kind === 'donkey' && (i.a.clip === 'walk' || i.a.clip === "graze")) v.packs.put(m, i.a, white);
    }
    for (const k of Object.values(v.kinds)) k.near.end();
    v.blanket.end(); v.packs.end();
  }
}
