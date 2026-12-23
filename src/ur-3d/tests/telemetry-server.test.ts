// @ts-nocheck: this project has no types for Node, and this test is all Node
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { request } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createPlayServer } from '../tools/serve-play.mjs';

const base = mkdtempSync(join(tmpdir(), 'ur-serve-')), dir = join(base, 'site'), logdir = join(base, 'logs'), ID = '20261223-235958-01abff';
let server: any, port = 0; const said: string[] = [];
interface Answer { status: number; headers: Record<string, string>; body: Uint8Array & { toString(): string } }
/** By node:http, because fetch would tidy the path first. */
const ask = (method: string, path: string, body?: string, headers: Record<string, string> = {}) => new Promise<Answer>((done, fail) => {
  const r = request({ port, method, path, headers }, (res: any) => { const c: any[] = []; res.on('data', (d: any) => c.push(d)); res.on('end', () => done({ status: res.statusCode, headers: res.headers, body: (globalThis as any).Buffer.concat(c) })); });
  r.on('error', fail); r.end(body);
});

beforeAll(async () => {
  mkdirSync(join(dir, 'assets'), { recursive: true });
  writeFileSync(join(dir, 'index.html'), '<!doctype html>hello'); writeFileSync(join(dir, 'assets/main-abcd1234.js'), 'let a = 1;\n'.repeat(500)); writeFileSync(join(dir, '.env'), 'secret');
  writeFileSync(join(base, 'secret.txt'), 'secret'); symlinkSync(join(base, 'secret.txt'), join(dir, 'link.txt'));
  server = createPlayServer({ dir, logdir, maxBody: 1000, maxFile: 2500, log: (s: string) => said.push(s) });
  await new Promise<void>((r) => server.listen(0, '127.0.0.1', () => r())); port = server.address().port;
});
afterAll(() => { server.close(); rmSync(base, { recursive: true, force: true }); });

describe('serving', () => {
  it('the page: never cached, and its opening is logged', async () => {
    const r = await ask('GET', '/?seed=1'); expect(r.status).toBe(200); expect(r.headers['content-type']).toMatch('text/html'); expect(r.headers['cache-control']).toBe('no-store');
    expect(r.body.toString()).toContain('hello'); expect(said.some((s) => s.includes('page /?seed=1'))).toBe(true);
  });
  it('scripts: typed, squeezed when asked, kept by name', async () => {
    const plain = await ask('GET', '/assets/main-abcd1234.js'), br = await ask('GET', '/assets/main-abcd1234.js', undefined, { 'accept-encoding': 'gzip, br' });
    expect(plain.headers['content-type']).toMatch('text/javascript'); expect(plain.headers['content-encoding']).toBeUndefined(); expect(plain.headers['cache-control']).toMatch('immutable');
    expect(br.headers['content-encoding']).toBe('br'); expect(br.body.length).toBeLessThan(plain.body.length / 10);
    expect((await ask('GET', '/assets/main-abcd1234.js', undefined, { 'if-none-match': plain.headers.etag! })).status).toBe(304);
    expect((await ask('HEAD', '/assets/main-abcd1234.js')).body.length).toBe(0);
  });
  it('nothing outside the directory, by any spelling, and no hidden files', async () => {
    for (const p of ['/../secret.txt', '/%2e%2e/secret.txt', '/..%2fsecret.txt', '/assets/..%2f..%2fsecret.txt', '/..%5csecret.txt', '//etc/passwd', '/%2fetc%2fpasswd', '/link.txt', '/.env', '/assets', '/nothing', '/%00', '/%zz']) {
      const r = await ask('GET', p); expect([400, 404], p).toContain(r.status); expect(r.body.toString(), p).not.toContain('secret');
    }
  });
});

describe('the log', () => {
  it('appends lines to the session file', async () => {
    expect((await ask('POST', `/_log?s=${ID}`, '{"n":0}')).status).toBe(204); expect((await ask('POST', `/_log?s=${ID}`, '{"n":1}\n')).status).toBe(204);
    expect(readFileSync(join(logdir, ID + '.jsonl'), 'utf8')).toBe('{"n":0}\n{"n":1}\n');
  });
  it('refuses bad ids, other origins, other paths and methods', async () => {
    for (const s of ['', 'short', '..%2f..%2fetc%2fx', 'UPPERCASE1', 'a'.repeat(41), 'abcdefgh%0a', 'abcdefgh.x']) expect((await ask('POST', `/_log?s=${s}`, 'x')).status, s).toBe(400);
    expect((await ask('POST', `/_log?s=${ID}`, 'x', { origin: 'http://elsewhere.example' })).status).toBe(403);
    expect((await ask('POST', '/index.html', 'x')).status).toBe(405); expect((await ask('PUT', `/_log?s=${ID}`, 'x')).status).toBe(405); expect((await ask('DELETE', '/index.html')).status).toBe(405);
    expect(readdirSync(logdir)).toEqual([ID + '.jsonl']);
  });
  it('caps one body, announced or not, and the whole file', async () => {
    expect((await ask('POST', `/_log?s=${ID}`, 'x'.repeat(1001), { 'content-length': '1001' })).status).toBe(413);
    expect(await ask('POST', `/_log?s=${ID}`, 'x'.repeat(5000), { 'transfer-encoding': 'chunked' }).then((r) => r.status, () => 413)).toBe(413);
    const codes = await Promise.all([1, 2, 3, 4].map(() => ask('POST', '/_log?s=another-one', 'y'.repeat(900)).then((r) => r.status)));
    expect(codes.filter((c) => c === 204)).toHaveLength(2); expect(codes.filter((c) => c === 413)).toHaveLength(2);
    expect(readFileSync(join(logdir, 'another-one.jsonl'), 'utf8').length).toBe(1802);
  });
});
