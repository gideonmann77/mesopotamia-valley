// @ts-nocheck  (reads the source tree with node's own modules, whose types the browser code does without)
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { ALIAS, RECIPES } from '../src/audio/recipes';
import { generatePlan } from '../src/city/plan';
import people from '../src/content/data/people.json';
import goods from '../src/content/data/goods.json';
import places from '../src/content/data/places.json';
import codex from '../src/content/data/codex.json';
import jobs from '../src/content/data/jobs.json';

/** What each module takes for granted about the others, checked over the source itself. */
const SRC = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const walk = (d: string): string[] => readdirSync(d).flatMap((f) => { const p = join(d, f); return statSync(p).isDirectory() ? walk(p) : /\.ts$/.test(f) && !/\.d\.ts$/.test(f) ? [p] : []; });
const files = walk(SRC).map((path) => ({ path: relative(SRC, path), text: readFileSync(path, 'utf8') }));
const read = (p: string) => files.find((f) => f.path === p)!.text;
/** Every match of a pattern's first group, with where it stands. */
function literals(re: RegExp, only: (path: string) => boolean = () => true) {
  const out: { value: string; at: string }[] = [];
  for (const f of files) {
    if (!only(f.path)) continue;
    f.text.split('\n').forEach((line, i) => { if (/^\s*(\*|\/\/|\/\*)/.test(line)) return; for (const m of line.matchAll(re)) out.push({ value: m[1]!, at: `${f.path}:${i + 1}` }); });
  }
  return out;
}
const unknown = (found: { value: string; at: string }[], known: Set<string>) => [...new Set(found.filter((l) => !known.has(l.value)).map((l) => `${l.value} (${l.at})`))];

const modules = readdirSync(SRC).filter((d) => statSync(join(SRC, d)).isDirectory() && !['core', 'physics', 'debug'].includes(d));
const MAIN = read('main.ts');
/** The ORDER comment of main.ts: name → number. */
const listed = new Map([...MAIN.slice(MAIN.indexOf('ORDER:'), MAIN.indexOf('*/', MAIN.indexOf('ORDER:'))).matchAll(/([a-z]+) (\d+)/g)].map((m) => [m[1]!, Number(m[2])]));

describe('the contract between the modules', () => {
  it('every module directory has an index.ts', () => {
    expect(modules.filter((m) => !files.some((f) => f.path === `${m}/index.ts`))).toEqual([]);
  });
  it.each(modules)('%s exports order and createSystems, and its order is the one main.ts lists', async (m) => {
    const text = files.find((f) => f.path === `${m}/index.ts`)?.text ?? '';
    expect(text).toMatch(/export (async )?function createSystems\s*\(\s*\)|export const createSystems/);
    const order = /export const order\s*(?::\s*number)?\s*=\s*(\d+)/.exec(text);
    expect(order, `${m}/index.ts has no "export const order = n"`).toBeTruthy();
    expect(Number(order![1])).toBe(listed.get(m));
  });
  it('orders are unique', () => {
    const seen = new Map<number, string>(), twice: string[] = [];
    for (const m of modules) { const n = Number(/export const order[^=]*=\s*(\d+)/.exec(files.find((f) => f.path === `${m}/index.ts`)?.text ?? '')?.[1]); if (seen.has(n)) twice.push(`${m} and ${seen.get(n)} are both ${n}`); seen.set(n, m); }
    expect(twice).toEqual([]);
  });

  const api = read('core/api.ts');
  it('render makes every material the contract names, and nobody asks for another', () => {
    const type = api.slice(api.indexOf('export type MaterialName'), api.indexOf('export interface LookApi'));
    const names = new Set([...type.replace(/\/\/.*$/gm, '').matchAll(/'([a-z_]+)'/g)].map((m) => m[1]!));
    expect(names.size).toBeGreaterThan(20);
    const lib = files.filter((f) => f.path.startsWith('render/')).map((f) => f.text).join('\n');
    expect([...names].filter((n) => !new RegExp(`\\b${n}\\b\\s*:|'${n}'`).test(lib))).toEqual([]);
    expect(unknown(literals(/\.material\('([^']+)'\)/g), names)).toEqual([]);
  });

  it('every sound asked for by name exists', () => {
    const known = new Set([...Object.keys(RECIPES), ...Object.keys(ALIAS)]);
    // `audio.play('x'` and, inside the audio module, `this.play('x'`.
    const asked = [...literals(/audio\??\.play\??\.?\(\s*'([^']+)'/g), ...literals(/\bthis\.play\(\s*'([^']+)'/g, (p) => p.startsWith('audio/'))].filter((l) => !l.value.endsWith('_'));
    expect(asked.length).toBeGreaterThan(20);
    expect(unknown(asked, known)).toEqual([]);
  });
  it('aliases point at real sounds', () => {
    expect(Object.entries(ALIAS).filter(([, to]) => !(to in RECIPES))).toEqual([]);
  });

  const events = new Set([...api.slice(api.indexOf('export interface GameEvents'), api.indexOf('export interface EventBus')).matchAll(/^ {2}'?([a-z-]+)'?: /gm)].map((m) => m[1]!));
  it('every event emitted or listened for is declared', () => {
    expect(events.size).toBeGreaterThan(30);
    expect(unknown(literals(/events\??\.(?:emit|on)\(\s*'([^']+)'/g), events)).toEqual([]);
  });

  const ids = (l: unknown) => (l as { id: string }[]).map((q) => q.id);
  const uses = (kind: string) => literals(new RegExp(`['"\`](${kind}\\.[a-z0-9_]+)['"\`]`, 'g'), (p) => !p.startsWith('content/') && !p.endsWith('/demo.ts'));
  it.each([['good', goods], ['person', people], ['place', places], ['codex', codex]] as const)('every %s id in the code is in the content', (kind, data) => {
    // (Not `item.` ids: keepsakes and job things have no price, and the UI names them from the id.)
    // Named places that version 1 did not have (Ea-nāṣir's house) are the plan's own.
    const own = kind === 'place' ? [...ids(data), ...generatePlan(1740).buildings.flatMap((b) => b.place ?? [])] : ids(data);
    expect(unknown(uses(kind), new Set(own))).toEqual([]);
  });
  it('every person, place and good the job data names exists', () => {
    const p = new Set(ids(people)), pl = new Set(ids(places)), g = new Set(ids(goods)), bad: string[] = [];
    for (const j of jobs as any[]) {
      for (const x of [j.giver, ...(j.people ?? [])]) if (!p.has(x)) bad.push(`${j.id}: ${x}`);
      for (const x of j.places ?? []) if (!pl.has(x)) bad.push(`${j.id}: ${x}`);
      for (const x of [...(j.carry ?? []), ...(j.reward?.goods ?? [])]) if (!g.has(x.good)) bad.push(`${j.id}: ${x.good}`);
    }
    expect(bad).toEqual([]);
  });
  it('another seed gives another city round the same monuments', () => {
    const fixed = (q: { kind: string; district: string; place?: string }) => ['ziggurat', 'palace', 'gatehouse'].includes(q.kind) || q.kind === 'temple' && (q.district === 'precinct' || q.place === 'place.enki_temple');
    const [a, b] = [1740, 7].map((n) => generatePlan(n)), big = (p: typeof a) => p!.buildings.filter((q) => fixed(q)).map((q) => [q.kind, q.place ?? '', q.x.toFixed(1), q.z.toFixed(1)].join(' ')).sort();
    expect(big(a).length).toBeGreaterThan(8);
    expect(big(b)).toEqual(big(a));
    const houses = (p: typeof a) => JSON.stringify(p!.buildings.filter((q) => q.kind === 'house').map((q) => [q.x, q.z]));
    expect(houses(b)).not.toBe(houses(a));
  }, 60000);
  it('no module imports another module', () => {
    const bad: string[] = [];
    for (const f of files) {
      const own = f.path.split('/')[0]!; if (!f.path.includes('/') || own === 'core') continue;
      for (const m of f.text.matchAll(/from '(\.\.?\/[^']+)'/g)) { const to = join(dirname(f.path), m[1]!).split('/')[0]!; if (to !== own && to !== 'core') bad.push(`${f.path} → ${m[1]}`); }
    }
    expect(bad).toEqual([]);
  });
  it('rules never use Math.random', () => {
    expect(literals(/(Math\.random)\(/g, (p) => /^(play|jobs|npc\/mind|city|player|animals|boats|core)\//.test(p)).map((l) => l.at)).toEqual([]);
  });
});
