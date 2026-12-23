import { hash32 } from '../../core/rng';
import type { Entry, Note, Piece, ProseKind } from '../types';

export const pieceId = (kind: ProseKind, text: string) => `${kind}.${(hash32('prose', text) >>> 0).toString(36)}`;
/** The wording is ours; the thing it speaks of rests on evidence. */
export const I = (t: string, source: string, more: Partial<Note> = {}): Note => ({ t, mark: 'inferred', source, ...more });
/** The thing itself is in the record. */
export const A = (t: string, source: string, more: Partial<Note> = {}): Note => ({ t, mark: 'attested', source, ...more });
/** Not before he has done this job (the opening is where he hears that his mother is dead). */
export const after = (job: string, t: string): Note => ({ t, after: job });
export const before = (job: string, t: string): Note => ({ t, before: job });
export const HOME = 'opening', TABLET = 'job.partnership_dissolved', OATH = 'job.partnership_oath';

export function piece<K extends ProseKind>(kind: K, trigger: string, e: Entry): Piece & { kind: K } {
  const n: Note = typeof e === 'string' ? { t: e } : e;
  const p: Piece & { kind: K } = { id: pieceId(kind, n.t), kind, mark: n.mark ?? 'invented', trigger, text: n.t };
  if (n.source) p.source = n.source;
  if (n.title) p.title = n.title;
  if (n.after) p.after = n.after;
  if (n.before) p.before = n.before;
  return p;
}
export function pool<K extends ProseKind>(kind: K, by: Record<string, Entry[]>): (Piece & { kind: K })[] {
  return Object.entries(by).flatMap(([trigger, list]) => list.map((e) => piece(kind, trigger, e)));
}
