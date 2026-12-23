import { appendFileSync } from 'node:fs';
const L=(x:any)=>appendFileSync('/tmp/claude-1000/s/038360846410/scratchpad/dbg.txt',x+'\n');
import { it } from 'vitest';
import { initRapier } from '../src/physics/world';
import { world } from './player-harness';
it('dbg', async () => { await initRapier(); const w = world();
 for (const z0 of [6,-7]) { w.at(22,0,z0); w.hold('forward','sprint'); const out:string[]=[];
 for (let i=0;i<75;i++){ w.step(); const p=w.local(); out.push(`${p.z.toFixed(2)},${p.y.toFixed(2)},${w.speed().toFixed(1)},${w.player.mode[0]}${w.player.motion.kind[0]}`);} L(out.join(' ')); } 
 w.at(57,-1,-10); w.step(30); const O={x:0,y:150,z:0}; const shore = { x: 62, y: O.y + 1.2, z: - 10 };
 w.game.boats = { near: () => [{ id: 9, position: w.player.position }], board: () => true, leave: () => { w.game.events.emit('boat-left', { boat: 9 }); return shore; }, drive: () => ({ position: { x: O.x + 57, y: O.y, z: O.z - 10 }, yaw: 0, speed: 0 }) } as any;
 w.press('use'); w.step(10); w.hold('use'); for(let i=0;i<12;i++){w.step(); L(JSON.stringify(w.local())+w.player.mode+w.player.grounded);}
});