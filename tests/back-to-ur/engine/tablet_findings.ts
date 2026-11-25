// The two-readings check of a tablet's lines (engine §3.8), shared by the fast and slow tablet tests.
import type { ContentSet } from "../../../src/back-to-ur/engine/types/content.ts";
import type { TabletLine } from "../../../src/back-to-ur/engine/types/state.ts";

export function tabletFindings(content: ContentSet): (where: string, lines: TabletLine[]) => string[] {
  /** English words of the templates' translations and of the goods' names: none may stand in a transliteration. */
  const ENGLISH = new Set<string>(["the", "of", "a", "an", "and", "or", "to", "by", "for", "with", "his", "her", "year", "month", "day", "shekel", "shekels", "grains", "sila", "silver", "barley", "house", "field", "seal", "son", "before"]);
  for (const t of content.tablet_templates) for (const l of t.lines) for (const w of l.translation.replace(/\{[a-z_0-9]+\}/g, " ").split(/[^A-Za-z]+/)) if (w.length > 1) ENGLISH.add(w.toLowerCase());
  for (const g of content.goods) for (const w of g.name.split(/[^A-Za-z]+/)) if (w.length > 2) ENGLISH.add(w.toLowerCase());
  /** Akkadian words that happen to be spelled like English ones: the templates' own transliterations. */
  for (const t of content.tablet_templates) for (const l of t.lines) for (const w of l.translit.replace(/\{[a-z_0-9]+\}/g, " ").split(/[\s;,:]+/)) ENGLISH.delete(w.toLowerCase());

  return function findings(where: string, lines: TabletLine[]): string[] {
    const out: string[] = [];
    for (const [i, l] of lines.entries()) {
      const at = `${where} line ${i + 1}`;
      for (const w of l.translit.split(/[\s;,:()]+/)) {
        if (/^[A-Za-z]+$/.test(w) && ENGLISH.has(w.toLowerCase())) out.push(`${at}: English word "${w}" in "${l.translit}"`);
      }
      if (/\b(GÍN|GUR|SILA₃|MA\.NA) \1\b/.test(l.translit)) out.push(`${at}: doubled unit in "${l.translit}"`);
      if (l.signs.length > 0 && l.translit.trim() === "") out.push(`${at}: signs shown with no transliteration`);
      if (/[{}]/.test(l.translit + l.translation)) out.push(`${at}: unfilled slot in "${l.translit}" / "${l.translation}"`);
      if (/\(|\)|\s\/\s|\bor:/.test(l.translation)) out.push(`${at}: alternative or note in the translation "${l.translation}"`);
      if (/\s\/\s/.test(l.translit)) out.push(`${at}: alternative in the transliteration "${l.translit}"`);
      if (/[A-ZŠ]{2,}/.test(l.translation.replace(/\b(I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)\b/g, ""))) out.push(`${at}: a logogram in the translation "${l.translation}"`);
    }
    return out;
  };
}
