// Put pictures side by side with their names under them, to judge many at once.
//   node tools/render-sheet.mjs --out sheet.png [--cols 3] [--width 640] a.png b.png …
import { chromium } from 'playwright';
import { readFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
const args = process.argv.slice(2), o = { out: 'sheet.png', cols: '3', width: '640' }, files = [];
for (let i = 0; i < args.length; i++) if (args[i].startsWith('--')) o[args[i].slice(2)] = args[++i]; else files.push(args[i]);
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: o.cols * o.width, height: 100 } });
await p.setContent(`<body style="margin:0;background:#222;display:grid;grid-template-columns:repeat(${o.cols},${o.width}px)">` + files.map((f) => `<div style="position:relative"><img style="width:100%;display:block" src="data:image/png;base64,${readFileSync(f).toString('base64')}"><span style="position:absolute;left:4px;top:2px;font:bold 15px sans-serif;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000">${basename(dirname(f))}/${basename(f, '.png')}</span></div>`).join(''));
await p.screenshot({ path: o.out, fullPage: true }); await b.close(); console.log(o.out);
