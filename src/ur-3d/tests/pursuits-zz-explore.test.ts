import { appendFileSync } from 'node:fs';
const console = { log: (...a: any[]) => appendFileSync('/tmp/claude-1000/s/038360846410/scratchpad/explore.txt', a.join(' ') + '\n') };
import { it } from 'vitest';
import { theCity } from './jobs-fake';
it('explore', () => {
  const c = theCity(), p = c.plan, cnt = (f: (x: any) => string, a: any[]) => { const m: any = {}; for (const x of a) m[f(x)] = (m[f(x)] ?? 0) + 1; return m; };
  console.log(JSON.stringify(cnt((b) => b.kind + (b.ruined ? '!' : ''), p.buildings)));
  console.log(JSON.stringify(cnt((b) => b.district + (b.ruined ? '!' : ''), p.buildings)));
  console.log(JSON.stringify(cnt((b) => b.kind + ':' + (b.what ?? ''), p.anchors)));
  console.log(JSON.stringify(cnt((b) => b.district ?? '', p.anchors.filter((a) => a.kind === 'game_board'))));
  for (const b of p.buildings) if (!b.size || b.kind === 'tavern' || (b.kind==='house' && b.place)) console.log(b.id, b.kind, b.district, b.place ?? '', b.name ?? '', b.x.toFixed(0), b.z.toFixed(0), 'h', b.hx.toFixed(1), b.hz.toFixed(1), 'y', b.baseY.toFixed(1), '+', b.height.toFixed(1), b.access, b.ruined ? 'ruin' : '');
  for (const l of p.landmarks) console.log('L', l.id, l.x | 0, l.y | 0, l.z | 0);
  for (const w of p.water) console.log('W', w.id, w.kind, w.level, w.depth);
  for (const b of c.bridges ?? []) console.log('B', b.name, JSON.stringify(b.a), JSON.stringify(b.b), b.width, b.water);
  for (const d of p.districts) console.log('D', d.id, d.name, d.kind, '|', d.blurb);
});
