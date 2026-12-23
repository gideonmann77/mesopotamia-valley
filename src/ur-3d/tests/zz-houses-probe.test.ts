import { it } from 'vitest';
import { generatePlan } from '../src/city/plan'; import { City } from '../src/city/queries';
it('probe', () => {
  const plan = generatePlan(1740), c = new City(plan), bs = plan.buildings;
  const cnt: any = {}; for (const b of bs) cnt[b.kind + (b.district==='precinct'?'*':'')+(b.court?'+c':'')] = (cnt[b.kind + (b.district==='precinct'?'*':'')+(b.court?'+c':'')]??0)+1; console.log(bs.length, cnt);
  console.log('enterable', bs.filter(b=>b.enterable).length, 'open', bs.filter(b=>b.doors[0]?.open && !b.enterable).length, 'stairs', bs.filter(b=>b.stair&&b.enterable).length);
  const q = (a:number[]) => { a.sort((x,y)=>x-y); return [0,.02,.1,.25,.5,.75,.9,.98,1].map(p=>+a[Math.min(a.length-1,Math.floor(p*a.length))].toFixed(2)); };
  const H = bs.filter(b=>b.block!==undefined);
  console.log('hx', q(H.map(b=>b.hx)), 'hz', q(H.map(b=>b.hz)), 'court hx', q(H.filter(b=>b.court).map(b=>b.court!.hx)), 'hz', q(H.filter(b=>b.court).map(b=>b.court!.hz)));
  console.log('band', q(H.filter(b=>b.court).flatMap(b=>[b.hx-b.court!.hx-Math.abs(b.court!.ox), b.hz-b.court!.hz-Math.abs(b.court!.oz)])));
  // terrain poke above the floor inside
  const poke = (b:any,m:number)=>{let w=0;for(let i=0;i<=10;i++)for(let j=0;j<=10;j++){const x=(i/5-1)*(b.hx-m),z=(j/5-1)*(b.hz-m),cs=Math.cos(b.rot),s=Math.sin(b.rot);w=Math.max(w,c.ground.height(b.x+x*cs+z*s,b.z-x*s+z*cs)-b.baseY);}return w;};
  const E=bs.filter(b=>b.enterable&&b.district!=='precinct');
  console.log('poke at .5', q(E.map(b=>poke(b,.5))), 'at .8', q(E.map(b=>poke(b,.8))), 'at 2.3 all', q(H.map(b=>poke(b,2.3))));
  const st:any={}; for(const b of bs) st[b.stepsDown??0]=(st[b.stepsDown??0]??0)+1; console.log('steps',st);
  const sill=(b:any)=>{const d=b.doors[0];return c.ground.height(d.x+Math.cos(d.facing)*.4,d.z-Math.sin(d.facing)*.4)-b.baseY;}; console.log('street over floor', q(E.filter(b=>b.doors[0]).map(sill)));
  console.log('nb', q(H.map(b=>c.neighbours(b.id).length)), 'rot differs', H.filter(b=>c.neighbours(b.id).some(i=>{const d=Math.abs(Math.sin(2*(bs[i].rot-b.rot)));return d>.01;})).length);
  console.log('ladders', plan.anchors.filter(a=>a.kind==='ladder').length, bs[plan.home], plan.start);
  console.log(E.filter(b=>b.place).map(b=>[b.place,b.kind,(b.hx*2).toFixed(1),(b.hz*2).toFixed(1),b.court?(b.court.hx*2).toFixed(1)+'x'+(b.court.hz*2).toFixed(1):'-',b.storeys,b.stair?'s':'']).join(' ')).length;
  for (const b of E.filter(b=>b.place)) console.log(b.place!.slice(6),b.kind,(b.hx*2).toFixed(1),(b.hz*2).toFixed(1),b.court?(b.court.hx*2).toFixed(1)+'x'+(b.court.hz*2).toFixed(1):'-',b.storeys,b.stair?'s':'');
}, 60000);
