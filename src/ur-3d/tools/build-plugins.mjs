// What the build does beyond bundling (vite.config.ts): rapier's wasm as a file, and squeezed copies.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { brotliCompressSync, constants, gzipSync } from 'node:zlib';

/**
 * Rapier's "compat" package carries its wasm as base64 inside the script: 4.1 MB that must be downloaded, parsed and
 * decoded before anything runs. In a build it becomes a file of its own, compiled by the browser as it arrives.
 */
export const rapierWasm = () => ({
  name: 'ur:rapier-wasm', apply: 'build', enforce: 'pre',
  transform(code, id) {
    if (!/rapier3d-compat[\\/]dist[\\/]rapier\.mjs/.test(id)) return;
    let ref = '';
    const out = code.replace(/\w+\.toByteArray\("(AGFzbQ[^"]+)"\)\.buffer/, (_, b64) => {
      ref = this.emitFile({ type: 'asset', name: 'rapier.wasm', source: Buffer.from(b64, 'base64') });
      return `new URL(import.meta.ROLLUP_FILE_URL_${ref})`;
    });
    if (!ref) this.error('the wasm was not found in rapier.mjs: has the package changed?');
    return { code: out, map: null };
  },
  // Asked for beside the scripts, not after them.
  transformIndexHtml: { order: 'post', handler(_, ctx) {
    const f = Object.keys(ctx.bundle ?? {}).find((n) => n.endsWith('.wasm'));
    return f ? [{ tag: 'link', attrs: { rel: 'preload', href: './' + f, as: 'fetch', crossorigin: true }, injectTo: 'head' }] : [];
  } },
});

/** Squeezed copies beside the files (`x.js.br`, `x.js.gz`), for servers that look for them. */
export const squeezed = () => {
  let dir = '';
  return {
    name: 'ur:squeezed', apply: 'build', enforce: 'post',
    configResolved(c) { dir = resolve(c.root, c.build.outDir); },
    closeBundle() {
      if (!existsSync(dir)) return; // the build failed: let its own error be seen
      for (const f of readdirSync(dir, { recursive: true, encoding: 'utf8' })) {
        if (!/\.(js|css|html|wasm|bin|glb|json|svg)$/.test(f)) continue;
        const p = join(dir, f), b = readFileSync(p); if (b.length < 1024) continue;
        const br = brotliCompressSync(b, { params: { [constants.BROTLI_PARAM_QUALITY]: 11, [constants.BROTLI_PARAM_SIZE_HINT]: b.length } });
        if (br.length < b.length * 0.95) { writeFileSync(p + '.br', br); writeFileSync(p + '.gz', gzipSync(b, { level: 9 })); }
      }
    },
  };
};
