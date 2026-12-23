import { it } from 'vitest';
import { generatePlan } from '../src/city/plan';
import { City } from '../src/city/queries';
import { Session } from 'node:inspector/promises';
it('prof', async () => {
  const s = new Session(); s.connect(); generatePlan(1);
  await s.post('Profiler.enable'); await s.post('Profiler.start');
  let a = 0, b = 0; for (let i = 0; i < 4; i++) { let t = performance.now(); const p = generatePlan(1740); a += performance.now() - t; t = performance.now(); new City(p); b += performance.now() - t; }
  const { profile } = await s.post('Profiler.stop') as any;
  const self = new Map<string, number>(), by = new Map(profile.nodes.map((n: any) => [n.id, n]));
  profile.samples.forEach((id: number, i: number) => { const n: any = by.get(id), k = n.callFrame.functionName + ' ' + n.callFrame.url.split('/').pop() + ':' + n.callFrame.lineNumber; self.set(k, (self.get(k) ?? 0) + profile.timeDeltas[i] / 4000); });
  console.log('plan', a / 4, 'api', b / 4, '\n' + [...self].sort((a, b) => b[1] - a[1]).slice(0, 24).map(([k, v]) => v.toFixed(0) + ' ' + k).join('\n'));
}, 60000);
