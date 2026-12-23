// Render sounds to WAV through the game's own mixer and check them by numbers, because
// nobody is listening. Starts its own dev server; needs no running game.
//   node tools/audio-render.mjs [--only name,name] [--scenes] [--sounds] [--port 5205]
// Writes shots/audio/<name>.wav and shots/audio/scene-<name>.wav; exit 1 if a check fails.
import { chromium } from 'playwright';
import { createServer } from 'vite';
import { mkdirSync, writeFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
const only = opt('only', '')?.split(',').filter(Boolean) ?? [];
const doSounds = !args.includes('--scenes') || args.includes('--sounds'), doScenes = !args.includes('--sounds') || args.includes('--scenes');
mkdirSync('shots/audio', { recursive: true });

const server = await createServer({ server: { port: Number(opt('port', '5205')), strictPort: true, hmr: false }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
let bad = 0;
try {
  const page = await browser.newPage();
  const base = `http://localhost:${server.config.server.port}/`;
  // A blank page on the same origin, so the modules can be imported without booting the game.
  await page.route(base + 'blank', (r) => r.fulfill({ contentType: 'text/html', body: '<!doctype html><title>audio</title>' }));
  await page.goto(base + 'blank');
  await page.evaluate(async () => {
    const [rec, mix, amb, mus, dsp, core] = await Promise.all(['recipes', 'mixer', 'ambience', 'music', 'dsp'].map((m) => import(/* @vite-ignore */ `/src/audio/${m}.ts`)).concat(import(/* @vite-ignore */ '/src/core/rng.ts')));
    const WARM = 0.3; // a compressor swallows whatever starts at the very first sample
    const pack = (b) => { // interleaved 16-bit, as base64
      const L = b.getChannelData(0), R = b.getChannelData(1), o = new Int16Array(L.length * 2);
      for (let i = 0; i < L.length; i++) { o[i * 2] = Math.max(-1, Math.min(1, L[i])) * 32767; o[i * 2 + 1] = Math.max(-1, Math.min(1, R[i])) * 32767; }
      const u = new Uint8Array(o.buffer); let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s);
    };
    const measure = (b) => {
      const L = b.getChannelData(0), R = b.getChannelData(1), m = new Float32Array(L.length); let nan = 0, pk = 0, e = 0;
      for (let i = 0; i < m.length; i++) { m[i] = (L[i] + R[i]) / 2; if (!Number.isFinite(m[i])) nan++; pk = Math.max(pk, Math.abs(L[i]), Math.abs(R[i])); e += (L[i] ** 2 + R[i] ** 2) / 2; }
      let end = m.length, from = 0; while (end > 0 && Math.abs(m[end - 1]) < 1e-4) end--; while (from < end && Math.abs(m[from]) < 1e-5) from++;
      const sp = dsp.spectrum(m.subarray(from, Math.max(end, from + 1)), b.sampleRate);
      return { dur: (end - from) / b.sampleRate, peak: dsp.toDb(pk), rms: dsp.toDb(Math.sqrt(e / m.length)), centroid: sp.centroid, lo: sp.band(0, 300), mid: sp.band(300, 3000), hi: sp.band(3000, 20000), nan };
    };
    window.R = {
      names: rec.NAMES.map((n) => ({ n, loop: !!rec.RECIPES[n].loop })),
      async sound(name, loop) {
        const ctx = new OfflineAudioContext(2, 44100 * (loop ? 6 : 7), 44100), m = new mix.Mixer(ctx, { rand: core.rng(1) });
        m.bank.pump(); m.bank.get(name, 0, true); for (let t = 1; t < m.bank.takes(name); t++) m.bank.get(name, t, true);
        if (loop) m.bed(name, 1); else m.play(name, { when: WARM });
        const b = await ctx.startRendering(); return { ...measure(b), wav: pack(b), live: m.live };
      },
      async speech(k) {
        const ctx = new OfflineAudioContext(2, 44100 * 4, 44100), m = new mix.Mixer(ctx, { rand: core.rng(1) });
        ctx.suspend(WARM).then(() => { m.speak({ syl: 6, take: 0, ...k }, { x: 0, y: 0, z: -2 }); ctx.resume(); }); const b = await ctx.startRendering(); return { ...measure(b), wav: pack(b), live: m.live };
      },
      /** The living soundscape: the ambience and music players driven as in the game, offline. */
      async scene(s, seconds) {
        const ctx = new OfflineAudioContext(2, 44100 * seconds, 44100), r = core.rng(7), m = new mix.Mixer(ctx, { rand: r });
        for (const n of rec.NAMES) if (rec.RECIPES[n].heavy) for (let t = 0; t < rec.RECIPES[n].variants; t++) m.bank.get(n, t, true);
        const a = new amb.Ambience(m, r), mu = new mus.Music(m, r), ear = { x: 0, y: 1.6, z: 0 }; let maxLive = 0;
        const full = { ear, hour: 10, place: { space: 'open', enclosure: 0.1, density: 0 }, kind: null, up: 0, crowd: 0, water: null, marsh: null, sites: [], fires: [], sellers: [], houses: [], schools: [], quays: [], animals: [], temple: { x: 120, y: 15, z: -200 }, tension: 0, ...s };
        const dt = 0.05, tick = () => { m.listener(ear, { x: 0, y: 0, z: -1 }, { x: 0, y: 1, z: 0 }); a.update(dt, full); mu.update(dt, full.hour, full.kind === 'precinct', full.tension); m.update(); maxLive = Math.max(maxLive, m.live); };
        for (let t = dt; t < seconds; t += dt) ctx.suspend(t).then(() => { tick(); ctx.resume(); });
        tick();
        const b = await ctx.startRendering(); return { ...measure(b), wav: pack(b), live: maxLive, played: m.played };
      },
    };
  });
  const save = (name, b64) => {
    const pcm = Buffer.from(b64, 'base64'), h = Buffer.alloc(44);
    h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(2, 22);
    h.writeUInt32LE(44100, 24); h.writeUInt32LE(176400, 28); h.writeUInt16LE(4, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40);
    writeFileSync(`shots/audio/${name}.wav`, Buffer.concat([h, pcm]));
  };
  const line = (name, m, checks) => {
    const fails = Object.entries({ nan: !m.nan, silent: m.peak > -45, clipping: m.peak < -0.5, ...checks }).filter(([, ok]) => !ok).map(([k]) => k);
    bad += fails.length ? 1 : 0;
    console.log(`${fails.length ? 'FAIL' : 'ok  '} ${name.padEnd(22)} ${m.dur.toFixed(2).padStart(6)}s  peak ${m.peak.toFixed(1).padStart(6)}  rms ${m.rms.toFixed(1).padStart(6)}  centroid ${m.centroid.toFixed(0).padStart(5)}  <300 ${m.lo.toFixed(2)}  300-3k ${m.mid.toFixed(2)}  >3k ${m.hi.toFixed(2)}${m.played === undefined ? '' : `  played ${m.played} live≤${m.live}`}  ${fails.join(' ')}`);
  };
  if (doSounds) {
    const expectOf = { pot_break: (m) => ({ short: m.dur < 1.2, bright: m.centroid > 2000, level: m.peak > -14 }), thud: (m) => ({ low: m.lo > 0.7 }), whistle: (m) => ({ pitch: m.mid > 0.7 }) };
    for (const { n, loop } of await page.evaluate(() => window.R.names)) {
      if (only.length && !only.includes(n)) continue;
      const m = await page.evaluate(([n, l]) => window.R.sound(n, l), [n, loop]); save(n, m.wav);
      line(n, m, { ...(loop ? { level: m.rms > -42 && m.rms < -22 } : {}), ...(expectOf[n]?.(m) ?? {}) });
    }
    if (!only.length) for (const sex of ['m', 'f']) for (const age of ['child', 'adult', 'old']) for (const shout of [false, true]) {
      const m = await page.evaluate((k) => window.R.speech(k), { sex, age, shout }), name = `voice_${sex}_${age}${shout ? '_shout' : ''}`; save(name, m.wav);
      line(name, m, { formants: m.mid > 0.35 });
    }
  }
  if (doScenes && !only.length) {
    const at = (x, z, y = 1) => ({ x, y, z });
    const scenes = {
      market_morning: { hour: 9, kind: 'quarter', place: { space: 'lane', enclosure: 0.4, density: 0.6 }, crowd: 18, sellers: [{ sound: 'cry_fish', at: at(6, -4) }, { sound: 'cry_bread', at: at(-9, 3) }], sites: [{ id: 's', sound: 'hammer_metal', at: at(22, 8) }], animals: [{ kind: 'donkey', at: at(10, 10) }], houses: [at(-10, -8)] },
      lane_dawn: { hour: 6, kind: 'quarter', place: { space: 'lane', enclosure: 0.6, density: 0.8 }, crowd: 3, houses: [at(8, 2), at(-7, 3)] },
      marsh_night: { hour: 22.6, kind: 'marsh', water: { at: at(6, 0, 0), d: 6, river: false }, marsh: { at: at(2, 2, 0), d: 2 } },
      river_noon: { hour: 13, kind: 'quay', water: { at: at(8, 0, 0), d: 8, river: true }, quays: [at(20, 5)], crowd: 4 },
      precinct_dusk: { hour: 18.6, kind: 'precinct', place: { space: 'court', enclosure: 0.6, density: 0.3 }, crowd: 4, temple: at(60, -60, 15), fires: [at(3, 1)] },
      roof_night: { hour: 1, kind: 'quarter', place: { space: 'roof', enclosure: 0.12, density: 0.8 }, up: 4 },
      chase: { hour: 15, kind: 'quarter', place: { space: 'lane', enclosure: 0.5, density: 0.7 }, crowd: 10, tension: 1 },
    };
    for (const [n, s] of Object.entries(scenes)) {
      const m = await page.evaluate(([s]) => window.R.scene(s, 24), [s]); save('scene-' + n, m.wav);
      line('scene-' + n, m, { level: m.rms > -42 && m.rms < (n === 'chase' ? -12 : -20), leak: m.live < 50 });
    }
  }
} finally { await browser.close(); await server.close(); }
console.log(bad ? `${bad} failed` : 'all sounds pass'); process.exit(bad ? 1 : 0);
