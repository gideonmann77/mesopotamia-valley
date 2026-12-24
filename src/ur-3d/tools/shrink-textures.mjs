// The small set of the shared textures, for the low and medium tiers: public/textures/<name>.jpg → small/<name>.webp,
// at most 512 pixels. Run it after tools/bake-textures.mjs.   node tools/shrink-textures.mjs --sharp <path to sharp>
import { createRequire } from 'node:module';
import { mkdirSync, readdirSync } from 'node:fs';
import { resolve } from 'node:path';
const args = process.argv.slice(2), i = args.indexOf('--sharp'), sharp = createRequire(import.meta.url)(i >= 0 ? args[i + 1] : 'sharp');
const from = resolve(import.meta.dirname, '../public/textures'), to = from + '/small'; let sum = 0; mkdirSync(to, { recursive: true });
for (const f of readdirSync(from).filter((f) => f.endsWith('.jpg'))) {
  const { width } = await sharp(`${from}/${f}`).metadata();
  sum += (await sharp(`${from}/${f}`).resize(Math.min(512, width)).webp({ quality: f.includes('_n') ? 82 : 76, effort: 6, smartSubsample: true }).toFile(`${to}/${f.replace('.jpg', '.webp')}`)).size;
}
console.log(`${(sum / 1e6).toFixed(2)} MB in ${to}`);
