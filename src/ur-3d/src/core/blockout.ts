import * as THREE from 'three';
import { Layer, type Building, type CityApi, type CityPlan, type Game, type PlayerApi, type System, type Vec3 } from './api';

/**
 * A stand-in city and player so the game boots before the real modules exist:
 * a flat plain, a few blocks, a walking camera. Replaced in main.ts by src/city and
 * src/player; kept for tests of other modules in isolation.
 */
export class BlockoutCity implements System {
  readonly name = 'city';
  init(game: Game) {
    const buildings: Building[] = [];
    let id = 0;
    for (let i = -3; i <= 3; i++) for (let j = -3; j <= 3; j++) {
      if (i === 0 && j === 0) continue;
      const storeys = ((i * 7 + j * 13) & 3) === 0 ? 2 : 1;
      buildings.push({
        id: id++, kind: 'house', district: 'old_quarter', x: i * 14, z: j * 15 + 60, hx: 5, hz: 6, rot: 0,
        baseY: 0, height: storeys === 2 ? 6.5 : 3.4, storeys, doors: [], seed: id, access: 'private',
      });
    }
    const plan: CityPlan = {
      seed: 1, trueNorth: 0, extent: 400,
      districts: [{ id: 'old_quarter', name: 'Old quarter', outline: [{ x: -400, z: -400 }, { x: 400, z: -400 }, { x: 400, z: 400 }, { x: -400, z: 400 }], kind: 'quarter', blurb: '' }],
      buildings, nodes: [{ id: 0, x: 0, z: 60, y: 0, district: 'old_quarter' }], edges: [], landmarks: [], water: [], anchors: [],
      wall: { line: [], height: 8, thickness: 25, gates: [], breaches: [] },
      start: { x: 0, y: 0, z: 30, yaw: Math.PI }, home: 0,
    };
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(800, 800).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0xb69a6b }));
    game.scene.add(ground);
    game.physics.addStaticBox({ x: 0, y: -0.5, z: 0 }, { x: 400, y: 0.5, z: 400 }, 0, { layer: Layer.World, surface: 'dust', part: 'ground' });
    const mat = new THREE.MeshLambertMaterial({ color: 0xc9ac7c });
    for (const b of buildings) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(b.hx * 2, b.height, b.hz * 2), mat);
      m.position.set(b.x, b.height / 2, b.z);
      game.scene.add(m);
      game.physics.addStaticBox({ x: b.x, y: b.height / 2, z: b.z }, { x: b.hx, y: b.height / 2, z: b.hz }, 0, { layer: Layer.World, surface: 'mudbrick', building: b.id, part: 'wall' });
    }
    // A stand-in ziggurat at the origin.
    const zig = new THREE.Mesh(new THREE.BoxGeometry(62.5, 11, 43), new THREE.MeshLambertMaterial({ color: 0xa5673f }));
    zig.position.set(0, 5.5, 0); zig.rotation.y = -(145 - 90) * Math.PI / 180;
    game.scene.add(zig);
    game.scene.add(new THREE.HemisphereLight(0xcfe2ff, 0x7a6a50, 1.1));
    const sun = new THREE.DirectionalLight(0xfff0d0, 2.2); sun.position.set(-200, 300, 100); game.scene.add(sun);
    game.scene.background = new THREE.Color(0x9fc4e8);

    const at = (x: number, z: number) => buildings.findIndex((b) => Math.abs(x - b.x) <= b.hx && Math.abs(z - b.z) <= b.hz);
    const api: CityApi = {
      plan,
      heightAt: () => 0,
      topAt: (x, z) => { const i = at(x, z); return i < 0 ? 0 : buildings[i]!.height; },
      surfaceAt: () => 'dust',
      districtAt: () => 'old_quarter',
      buildingAt: at,
      buildingsNear: (x, z, r) => buildings.filter((b) => Math.hypot(b.x - x, b.z - z) <= r),
      waterAt: () => null,
      walkable: (x, z) => at(x, z) < 0,
      findPath: (a, b) => ({ points: [{ x: a.x, y: 0, z: a.z }, { x: b.x, y: 0, z: b.z }], length: Math.hypot(a.x - b.x, a.z - b.z) }),
      nearestNode: () => plan.nodes[0]!,
      randomStreetPoint: (rand) => ({ x: (rand() - 0.5) * 80, y: 0, z: 60 + (rand() - 0.5) * 80 }),
      anchors: () => [],
      place: () => null,
      landmark: () => null,
    };
    game.city = api;
  }
}

/** The plainest walker: WASD, mouse, jump. No climbing. */
export class BlockoutPlayer implements System, PlayerApi {
  readonly name = 'player';
  private game!: Game;
  private body!: ReturnType<Game['physics']['createCharacter']>;
  private vel = { x: 0, y: 0, z: 0 };
  yaw = 0; pitch = 0; health = 100;
  grounded = false;
  readonly mode = 'foot' as const;
  readonly crouching = false; readonly sprinting = false; readonly stamina = 1; readonly visibility = 1;
  readonly mount = null; readonly boat = null; readonly thirdPerson = false;
  private H = 1.75;

  init(game: Game) {
    this.game = game;
    const s = game.city.plan.start;
    this.body = game.physics.createCharacter({ x: s.x, y: s.y + this.H / 2 + 0.05, z: s.z }, 0.3, this.H);
    this.yaw = s.yaw;
    game.player = this;
  }
  get position(): Vec3 { const p = this.body.position; return { x: p.x, y: p.y - this.H / 2, z: p.z }; }
  get velocity(): Vec3 { return this.vel; }
  get eye(): Vec3 { const p = this.body.position; return { x: p.x, y: p.y + this.H / 2 - 0.12, z: p.z }; }
  forward(): Vec3 { const cp = Math.cos(this.pitch); return { x: -Math.sin(this.yaw) * cp, y: Math.sin(this.pitch), z: -Math.cos(this.yaw) * cp }; }
  teleport(p: Vec3, yaw?: number) { this.body.setPosition({ x: p.x, y: p.y + this.H / 2 + 0.02, z: p.z }); this.vel = { x: 0, y: 0, z: 0 }; if (yaw !== undefined) this.yaw = yaw; }
  impulse(v: Vec3) { this.vel.x += v.x; this.vel.y += v.y; this.vel.z += v.z; }
  damage(a: number) { this.health = Math.max(0, this.health - a); }
  setMode() { /* blockout: none */ }

  fixedUpdate(dt: number) {
    const inp = this.game.input;
    const look = inp.consumeLook();
    this.yaw += look.yaw;
    this.pitch = Math.max(-1.5, Math.min(1.5, this.pitch + look.pitch));
    const speed = inp.down('sprint') ? 7.5 : 4.2;
    const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
    const wx = (-sin * inp.move.y + cos * inp.move.x) * speed;
    const wz = (-cos * inp.move.y - sin * inp.move.x) * speed;
    const k = this.grounded ? 14 : 3;
    this.vel.x += (wx - this.vel.x) * Math.min(1, k * dt);
    this.vel.z += (wz - this.vel.z) * Math.min(1, k * dt);
    this.vel.y -= 22 * dt;
    if (this.grounded && inp.pressed('jump')) this.vel.y = 7.2;
    const r = this.body.move({ x: this.vel.x * dt, y: this.vel.y * dt, z: this.vel.z * dt }, { snap: this.vel.y > 0 ? 0 : 0.3 });
    this.grounded = r.grounded;
    if (r.grounded && this.vel.y < 0) this.vel.y = -1;
  }
  update() {
    const e = this.eye;
    this.game.camera.position.set(e.x, e.y, e.z);
    this.game.camera.rotation.set(this.pitch, this.yaw, 0);
  }
}
