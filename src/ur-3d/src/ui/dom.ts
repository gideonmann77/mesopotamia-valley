/** Small DOM helpers and the drawn marks shared by the HUD, the map and the journal. */
import type { Mark, Marker } from '../core/api';

type Child = Node | string | null | undefined | false;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  for (const c of children) if (c) el.append(c);
  return el;
}

const shown = new WeakMap<Element, string>();
/** Set text only when it differs from what we last set. */
export function setText(el: HTMLElement, s: string) {
  if (shown.get(el) === s) return;
  shown.set(el, s);
  el.textContent = s;
}
const styles = new WeakMap<Element, Record<string, string>>();
export function setStyle(el: HTMLElement | SVGElement, prop: string, v: string) {
  let r = styles.get(el);
  if (!r) styles.set(el, (r = {}));
  if (r[prop] === v) return;
  r[prop] = v;
  el.style.setProperty(prop, v);
}

export function svg(viewBox: string, inner: string, cls = ''): SVGSVGElement {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.setAttribute('viewBox', viewBox);
  el.setAttribute('aria-hidden', 'true');
  if (cls) el.setAttribute('class', cls);
  el.innerHTML = inner; // only ever constants from this module
  return el;
}

export type GlyphKind = Marker['kind'] | 'ziggurat' | 'gate';
/** Marks in a 16 × 16 box: the same shapes on the compass, over the world and on the map. */
export const GLYPH: Record<GlyphKind, { d: string; color: string; ink: string }> = {
  objective: { d: 'M8 0.5L15.5 8L8 15.5L0.5 8ZM8 5L5 8L8 11L11 8Z', color: '#ffc861', ink: '#9a4a12' },
  job: { d: 'M8 0.5L15.5 8L8 15.5L0.5 8ZM8 5L5 8L8 11L11 8Z', color: '#ffc861', ink: '#9a4a12' },
  giver: { d: 'M8 1L15 8L8 15L1 8ZM8 3.8L3.8 8L8 12.2L12.2 8ZM8 6L10 8L8 10L6 8Z', color: '#ffdf9e', ink: '#9a4a12' },
  home: { d: 'M1.5 14.5V4.5H3.5V3H5.5V4.5H10.5V3H12.5V4.5H14.5V14.5H10V9H6V14.5Z', color: '#f3e4c3', ink: '#2b231c' },
  donkey: { d: 'M4.2 0.5C5.8 1.5 6.6 3.4 6.8 5H9.2C9.4 3.4 10.2 1.5 11.8 0.5C12.8 2.4 12.4 4.8 11.4 6.4L10.8 11.6C10.6 14 9.6 15.5 8 15.5C6.4 15.5 5.4 14 5.2 11.6L4.6 6.4C3.6 4.8 3.2 2.4 4.2 0.5Z', color: '#dcc7a1', ink: '#4d3a26' },
  danger: { d: 'M8 0C11 4 12 7.5 11 11L9 13V16H7V13L5 11C4 7.5 5 4 8 0Z', color: '#ff7a55', ink: '#9e2a1c' },
  buyer: { d: 'M8 1.5A6.5 6.5 0 1 0 8 14.5A6.5 6.5 0 1 0 8 1.5ZM8 4.6A3.4 3.4 0 1 1 8 11.4A3.4 3.4 0 1 1 8 4.6Z', color: '#dfe5ea', ink: '#41505c' },
  place: { d: 'M8 4A4 4 0 1 0 8 12A4 4 0 1 0 8 4Z', color: '#f3e4c3', ink: '#2b231c' },
  waypoint: { d: 'M8 15.5L2.8 7.6A5.6 5.6 0 1 1 13.2 7.6ZM8 3A2.3 2.3 0 1 0 8 7.6A2.3 2.3 0 1 0 8 3Z', color: '#8fc7ff', ink: '#1f4f9a' },
  happening: { d: 'M8 0L9.8 4.6L14.6 2.6L12.2 7.2L16 10L11.2 10.6L11 15.6L8 11.8L5 15.6L4.8 10.6L0 10L3.8 7.2L1.4 2.6L6.2 4.6Z', color: '#ff9d6b', ink: '#a5391a' },
  tavern: { d: 'M5.4 1H10.6V3.6C13 5 13.8 7.4 13.4 10C13 12.8 11.2 15 8 15C4.8 15 3 12.8 2.6 10C2.2 7.4 3 5 5.4 3.6ZM4.6 8V9.6H11.4V8Z', color: '#eac07a', ink: '#7a4a14' },
  game: { d: 'M1 1H15V15H1ZM2.8 2.8V7.1H7.1V2.8ZM8.9 8.9V13.2H13.2V8.9Z', color: '#d9c8f0', ink: '#4b3a78' },
  race: { d: 'M1 2H5L10 8L5 14H1L6 8ZM7 2H10L15.5 8L10 14H7L12 8Z', color: '#b9e0a0', ink: '#3c6a24' },
  view: { d: 'M0.5 8Q8 -0.5 15.5 8Q8 16.5 0.5 8ZM8 4.8A3.2 3.2 0 1 0 8 11.2A3.2 3.2 0 1 0 8 4.8ZM8 6.6A1.4 1.4 0 1 1 8 9.4A1.4 1.4 0 1 1 8 6.6Z', color: '#a9dfe0', ink: '#1d6266' },
  ziggurat: { d: 'M0.5 14.5V10.5H3.2V6.8H5.6V3.2H10.4V6.8H12.8V10.5H15.5V14.5Z', color: '#e0966a', ink: '#7a3d20' },
  gate: { d: 'M1 14.5V2H5V4H11V2H15V14.5H10.5V9A2.5 2.5 0 0 0 5.5 9V14.5Z', color: '#f3e4c3', ink: '#3a2a1c' },
};
const paths = new Map<GlyphKind, Path2D>();
export function glyphPath(k: GlyphKind): Path2D {
  let p = paths.get(k);
  if (!p) paths.set(k, (p = new Path2D(GLYPH[k].d)));
  return p;
}
/** `onClay`: in the darker colour, to be read on the map's or the journal's ground. */
export function glyphSvg(k: GlyphKind, cls = '', onClay = false): SVGSVGElement {
  if (onClay) return svg('-1 -1 18 18', `<path fill-rule="evenodd" fill="${GLYPH[k].ink}" d="${GLYPH[k].d}"/>`, cls);
  return svg('-1 -1 18 18', `<path fill-rule="evenodd" fill="${GLYPH[k].color}" stroke="#140d07" stroke-opacity=".55" stroke-width="1.4" paint-order="stroke" d="${GLYPH[k].d}"/>`, cls);
}

/** Evidence marks: a full seal (attested), a half one (inferred), an empty ring (invented). */
export function markSvg(m: Mark): SVGSVGElement {
  const ring = '<circle cx="8" cy="8" r="5.6" fill="none" stroke="currentColor" stroke-width="1.6"/>';
  const fill = m === 'attested' ? '<circle cx="8" cy="8" r="5.6" fill="currentColor"/>' : m === 'inferred' ? '<path d="M8 2.4A5.6 5.6 0 0 1 8 13.6Z" fill="currentColor"/>' : '';
  return svg('0 0 16 16', ring + fill, `mark mark-${m}`);
}

/** The moon tonight: lit limb by its age (waxing lit on the right, as seen from Ur). */
export function moonSvg(age: number): SVGSVGElement {
  const t = (age / 29.53) * Math.PI * 2, r = 6.4, k = Math.max(-0.62, Math.min(0.62, Math.cos(t))) * r; // a sliver too thin to see is drawn wider
  if (age < 1 || age > 28.5) return svg('0 0 16 16', `<circle cx="8" cy="8" r="${r}" fill="#1d2436" fill-opacity=".75" stroke="#f3e4c3" stroke-opacity=".5" stroke-width=".6"/>`, 'moon');
  const waxing = age < 14.765;
  // Outer limb plus the terminator, an ellipse of half-width |k|.
  const limb = `M8 ${8 - r}A${r} ${r} 0 0 ${waxing ? 1 : 0} 8 ${8 + r}`;
  const term = `A${Math.abs(k).toFixed(2)} ${r} 0 0 ${(k > 0) === waxing ? 0 : 1} 8 ${8 - r}Z`;
  return svg('0 0 16 16', `<circle cx="8" cy="8" r="${r}" fill="#1d2436" fill-opacity=".75" stroke="#f3e4c3" stroke-opacity=".5" stroke-width=".6"/><path d="${limb}${term}" fill="#fbf0d2"/>`, 'moon');
}

/** A fine rule with a wedge impressed at its middle. */
export function rule(): HTMLElement {
  return h('div', 'rule', svg('0 0 30 10', '<path fill="currentColor" d="M15 1L20 3.4L16 4.6L15 10L14 4.6L10 3.4Z"/><path fill="currentColor" opacity=".55" d="M4 2.6L7.4 4.2L4.6 5L4 8.6L3.4 5L.6 4.2ZM26 2.6L29.4 4.2L26.6 5L26 8.6L25.4 5L22.6 4.2Z"/>'));
}

/** A tile of clay: fine grain and soft blotches, wrapped at the edges. */
export function clayTile(size = 256): HTMLCanvasElement {
  const c = h('canvas'); c.width = c.height = size;
  const g = c.getContext('2d', { willReadFrequently: true })!; // kept off the GPU: reading it back would wait for the whole scene
  for (let i = 0; i < 70; i++) {
    const x = Math.random() * size, y = Math.random() * size, r = 14 + Math.random() * 44, dark = Math.random() < 0.5;
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      const gr = g.createRadialGradient(x + ox, y + oy, 0, x + ox, y + oy, r);
      const col = dark ? '94,62,34' : '255,236,200';
      gr.addColorStop(0, `rgba(${col},.032)`); gr.addColorStop(1, `rgba(${col},0)`);
      g.fillStyle = gr; g.fillRect(x + ox - r, y + oy - r, r * 2, r * 2);
    }
  }
  for (let i = 0; i < 3600; i++) {
    g.fillStyle = Math.random() < 0.55 ? `rgba(82,52,28,${Math.random() * 0.13})` : `rgba(255,240,212,${Math.random() * 0.16})`;
    g.fillRect(Math.random() * size, Math.random() * size, 1 + Math.random(), 1);
  }
  return c;
}
