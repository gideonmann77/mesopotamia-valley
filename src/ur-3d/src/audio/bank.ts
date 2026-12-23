import { RECIPES, render, renderSpeech, type SpeechKey } from './recipes';

/**
 * Finished sounds as AudioBuffers. Short ones are computed the first time they are asked for
 * (a millisecond or so); the rest ahead of time in a worker, or a few at a time on the main
 * thread where workers cannot run.
 */
export class Bank {
  private map = new Map<string, AudioBuffer>();
  private files = new Map<string, AudioBuffer[]>();
  private asked = new Set<string>();
  private queue: [string, number][] = [];
  private worker: Worker | null = null;
  private disposed = false;

  constructor(private ctx: BaseAudioContext, useWorker: boolean) {
    if (!useWorker) return;
    try {
      const w = new Worker(new URL('./render.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = (e: MessageEvent<{ name: string; take: number; data: Float32Array; sr: number }>) => { const m = e.data; this.store(`${m.name}#${m.take}`, m.data, m.sr); };
      w.onerror = () => { // fall back to computing here
        w.terminate(); if (this.worker === w) this.worker = null;
        for (const k of this.asked) if (!this.map.has(k)) { const i = k.lastIndexOf('#'); this.queue.push([k.slice(0, i), Number(k.slice(i + 1))]); }
      };
      this.worker = w;
    } catch { this.worker = null; }
  }

  private store(key: string, data: Float32Array, sr: number): AudioBuffer {
    const b = this.ctx.createBuffer(1, data.length, sr);
    b.getChannelData(0).set(data);
    this.map.set(key, b);
    return b;
  }

  /** Ask for a sound to be made ready. */
  want(name: string, take = 0) {
    const key = `${name}#${take}`;
    if (this.asked.has(key) || this.map.has(key) || !Object.hasOwn(RECIPES, name)) return;
    this.asked.add(key);
    if (this.worker) this.worker.postMessage({ name, take }); else this.queue.push([name, take]);
  }
  /** The beds, one take of everything, and every take of what is heard most or costs most. */
  wantAll() {
    const names = Object.keys(RECIPES), all = (n: string) => RECIPES[n]!.heavy || RECIPES[n]!.bus === 'voice' || n.startsWith('footstep');
    for (const n of names) if (RECIPES[n]!.loop) this.want(n);
    for (const n of names) this.want(n);
    for (const n of names) if (all(n)) for (let t = 1; t < RECIPES[n]!.variants; t++) this.want(n, t);
  }
  /** Without a worker: make one waiting sound. Call now and then. */
  pump() {
    const q = this.queue.shift();
    if (q) this.get(q[0], q[1], true);
  }

  /** The sound, or null if it is a long one that is not ready yet (it will be). */
  get(name: string, take: number, force = false): AudioBuffer | null {
    const q = Object.hasOwn(RECIPES, name) ? RECIPES[name]! : null;
    if (!q) return null;
    const extra = this.files.get(name), n = q.variants + (extra?.length ?? 0), k = take % n;
    if (k >= q.variants) return extra![k - q.variants]!;
    const hit = this.map.get(`${name}#${k}`);
    if (hit) return hit;
    if (q.heavy && !force) { this.want(name, k); return null; }
    const s = render(name, k)!;
    return this.store(`${name}#${k}`, s.data, s.sr);
  }
  /** Sounds ready to play. */
  get size() { return this.map.size; }
  takes(name: string): number { return (RECIPES[name]?.variants ?? 1) + (this.files.get(name)?.length ?? 0); }

  speech(k: SpeechKey): AudioBuffer {
    // Children's voices do not differ by sex here.
    const key = `speech:${k.age === 'child' ? 'f' : k.sex}:${k.age}:${k.shout}:${k.syl}#${k.take}`;
    const hit = this.map.get(key);
    if (hit) return hit;
    const s = renderSpeech(k.age === 'child' ? { ...k, sex: 'f' } : k);
    return this.store(key, s.data, s.sr);
  }

  /** Recorded takes from public/audio, added to the synthesized ones if they load and decode. */
  async loadFiles(base: string) {
    for (const [name, q] of Object.entries(RECIPES)) for (const f of q.files ?? []) {
      try {
        const res = await fetch(base + f); if (!res.ok) continue;
        const b = await this.ctx.decodeAudioData(await res.arrayBuffer());
        if (this.disposed) return;
        // Bring the recording to the recipe's level.
        let p = 0; for (let c = 0; c < b.numberOfChannels; c++) for (const v of b.getChannelData(c)) p = Math.max(p, Math.abs(v));
        const g = p > 0 ? Math.pow(10, q.db / 20) / p : 1;
        for (let c = 0; c < b.numberOfChannels; c++) { const d = b.getChannelData(c); for (let i = 0; i < d.length; i++) d[i]! *= g; }
        this.files.set(name, [...(this.files.get(name) ?? []), b]);
      } catch { /* the synthesized takes serve */ }
    }
  }
  dispose() { this.disposed = true; this.worker?.terminate(); this.worker = null; this.map.clear(); this.files.clear(); this.queue.length = 0; }
}
