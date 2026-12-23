// Serves a build of the game to play, and writes down the sessions it sends back (src/telemetry).
//   node tools/serve-play.mjs [--dir /home/ubuntu/ur-play] [--port 5190] [--logdir /home/ubuntu/ur-play-logs]
// `POST /_log?s=<session id>` appends the body to <logdir>/<session id>.jsonl; nothing else can be written.
import { createServer } from 'node:http';
import { appendFile, mkdir, readFile, realpath, stat } from 'node:fs/promises';
import { extname, join, resolve, sep } from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { brotliCompress, constants, gzip } from 'node:zlib';

export const MIME = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.map': 'application/json', '.wasm': 'application/wasm', '.bin': 'application/octet-stream', '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.ico': 'image/x-icon',
  '.ogg': 'audio/ogg', '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.woff2': 'font/woff2', '.md': 'text/plain; charset=utf-8', '.txt': 'text/plain; charset=utf-8',
};
const PACKED = new Set(['.html', '.js', '.mjs', '.css', '.json', '.map', '.wasm', '.bin', '.glb', '.gltf', '.svg', '.md', '.txt']);
export const SESSION = /^[a-z0-9-]{8,40}$/;
const br = promisify(brotliCompress), gz = promisify(gzip);

/** An http.Server, not yet listening. The limits can be set for tests. */
export function createPlayServer({ dir, logdir, maxBody = 256 * 1024, maxFile = 50 * 1024 * 1024, log = console.log }) {
  const root = resolve(dir), logs = resolve(logdir);
  /** Squeezed files by path, encoding and date: a page is squeezed once per build. */
  const packed = new Map();
  /** Session files are written one body after another. */
  let queue = Promise.resolve();

  function refuse(res, code, text) { res.writeHead(code, { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }); res.end(text + '\n'); }

  async function append(req, res, url) {
    const id = url.searchParams.get('s') ?? '';
    if (!SESSION.test(id)) { req.resume(); return refuse(res, 400, 'bad session id'); }
    // Another site open in the same browser has no business here.
    const origin = req.headers.origin;
    if (origin && origin !== 'null' && new URL(origin).host !== req.headers.host) { req.resume(); return refuse(res, 403, 'wrong origin'); }
    const parts = []; let size = 0;
    if (Number(req.headers['content-length'] ?? 0) > maxBody) { req.resume(); return refuse(res, 413, 'too much at once'); }
    for await (const c of req) { size += c.length; if (size > maxBody) { refuse(res, 413, 'too much at once'); req.destroy(); return; } parts.push(c); }
    if (!size) return refuse(res, 400, 'empty');
    if (parts.at(-1).at(-1) !== 10) { parts.push(Buffer.from('\n')); size++; }
    const file = join(logs, id + '.jsonl');
    const done = queue.then(async () => {
      await mkdir(logs, { recursive: true });
      const have = await stat(file).then((s) => s.size, () => 0);
      if (have + size > maxFile) return false;
      if (!have) log(`${stamp()} session ${id} begins`);
      await appendFile(file, Buffer.concat(parts));
      return true;
    });
    queue = done.catch(() => {});
    if (!(await done)) return refuse(res, 413, 'the session file is full');
    res.writeHead(204, { 'cache-control': 'no-store' }); res.end();
  }

  async function serve(req, res, url) {
    let path;
    try { path = decodeURIComponent(url.pathname); } catch { return refuse(res, 400, 'bad path'); }
    if (path.includes('\0') || path.includes('\\')) return refuse(res, 400, 'bad path');
    if (path.endsWith('/')) path += 'index.html';
    let file = resolve(root, '.' + path), st;
    try {
      // The real place of the file, links followed, must be under the real root; hidden files are nobody's business.
      const base = await realpath(root);
      file = await realpath(file);
      if (!file.startsWith(base + sep) || file.slice(base.length).split(sep).some((p) => p.startsWith('.'))) return refuse(res, 404, 'not found');
      st = await stat(file);
      if (!st.isFile()) return refuse(res, 404, 'not found');
    } catch { return refuse(res, 404, 'not found'); }
    const ext = extname(file).toLowerCase(), page = ext === '.html', tag = `"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
    if (page && req.method === 'GET') log(`${stamp()} page ${url.pathname}${url.search} from ${req.socket.remoteAddress} ${req.headers['user-agent'] ?? ''}`);
    const head = {
      'content-type': MIME[ext] ?? 'application/octet-stream', 'x-content-type-options': 'nosniff', 'last-modified': st.mtime.toUTCString(), etag: tag, vary: 'accept-encoding',
      // Vite puts a hash in the names under assets/; everything else is asked for again, and answered 304.
      'cache-control': page ? 'no-store' : /[/\\]assets[/\\].*-[\w-]{8}\.\w+$/.test(file) ? 'public, max-age=31536000, immutable' : 'no-cache',
    };
    if (!page && req.headers['if-none-match'] === tag) { res.writeHead(304, head); return res.end(); }
    let body = await readFile(file);
    const takes = String(req.headers['accept-encoding'] ?? ''), enc = !PACKED.has(ext) || body.length < 1024 ? null : /\bbr\b/.test(takes) ? 'br' : /\bgzip\b/.test(takes) ? 'gzip' : null;
    if (enc) {
      const key = `${enc}:${file}`, old = packed.get(key);
      if (old?.tag === tag) body = old.body;
      else {
        body = enc === 'br' ? await br(body, { params: { [constants.BROTLI_PARAM_QUALITY]: 5 } }) : await gz(body);
        packed.set(key, { tag, body });
      }
      head['content-encoding'] = enc;
    }
    head['content-length'] = body.length;
    res.writeHead(200, head); res.end(req.method === 'HEAD' ? undefined : body);
  }

  return createServer((req, res) => {
    (async () => {
      let url; try { url = new URL(req.url, 'http://x'); } catch { return refuse(res, 400, 'bad request'); }
      if (req.method === 'POST' && url.pathname === '/_log') return append(req, res, url);
      if (req.method !== 'GET' && req.method !== 'HEAD') { req.resume(); res.setHeader('allow', 'GET, HEAD'); return refuse(res, 405, 'not allowed'); }
      return serve(req, res, url);
    })().catch((e) => { log(`${stamp()} ${req.method} ${req.url}: ${e.message}`); if (!res.headersSent) refuse(res, 500, 'error'); else res.destroy(); });
  });
}
const stamp = () => new Date().toISOString().slice(0, 19).replace('T', ' ');

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2), opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
  const dir = opt('dir', '/home/ubuntu/ur-play'), port = Number(opt('port', 5190)), logdir = opt('logdir', '/home/ubuntu/ur-play-logs');
  const server = createPlayServer({ dir, logdir });
  server.on('error', (e) => { console.error(e.message); process.exit(1); });
  server.listen(port, '0.0.0.0', () => console.log(`${stamp()} ${dir} on port ${port}, sessions in ${logdir}`));
}
