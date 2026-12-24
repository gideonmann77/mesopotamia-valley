import type { Lead } from '../core/api';
import { metres, orderLeads } from './logic';
import { glyphSvg, h, type GlyphKind } from './dom';

const GLYPHS: Record<Lead['kind'], GlyphKind> = { giver: 'giver', happening: 'happening', tavern: 'tavern', game: 'game', race: 'race', view: 'view', today: 'ziggurat', count: 'place' };

/** "Things to do": the same list on the map and at the head of the journal. Picking one sets the compass to it. */
export function todoList(leads: readonly Lead[], me: { x: number; z: number }, heading: Lead | null, where: (l: Lead) => string, pick: (l: Lead | null) => void): HTMLElement {
  const rows = orderLeads(leads, me, heading?.id).map(({ lead: l, dist }) => {
    const on = heading?.id === l.id, note = [l.note, where(l)].filter(Boolean).join(' · ');
    const b = h('button', on ? 'on' : '', glyphSvg(GLYPHS[l.kind], '', true), h('b', '', l.title), dist === null ? null : h('span', 'far', on ? `going · ${metres(dist)}` : metres(dist)), note ? h('span', 'note', note) : null);
    if (l.at) b.addEventListener('click', () => pick(on ? null : l)); else b.disabled = true;
    return b;
  });
  return h('section', 'todo', h('h4', '', 'Things to do'), ...(rows.length ? rows : [h('p', 'by', 'Nothing just now. Go about; somebody will call.')]));
}
