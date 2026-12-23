// Lay out the city of seed 1740 once and keep it: public/plan-1740.bin, read at boot (src/city/bake.ts).
// Run it after any change to src/city/plan; tests/city-bake.test.ts fails until you do.
//   node tools/bake-plan.mjs
import { createServer } from 'vite';
import { writeFileSync } from 'node:fs';

const vite = await createServer({ server: { middlewareMode: true, ws: false }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { generatePlan } = await vite.ssrLoadModule('/src/city/plan/index.ts'), { bakePlan } = await vite.ssrLoadModule('/src/city/bake.ts');
const file = await bakePlan(generatePlan(1740));
await vite.close();
writeFileSync(new URL('../public/plan-1740.bin', import.meta.url), file);
console.log(`public/plan-1740.bin ${(file.length / 1024).toFixed(0)} kB`);
