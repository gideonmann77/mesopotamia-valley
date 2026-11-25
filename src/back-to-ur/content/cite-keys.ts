// Citation keys (docs/world/artifacts.md "Citation keys", engine §3.22): the identifiers a source
// line names — tablet publications ("UET 5 411"), museum numbers ("BM 131321"), CDLI numbers
// ("P415289") and law paragraphs ("LH 116") — read out of the plain-words source lines the
// converters render. The converter uses it to give each original the keys it answers to; the
// bundle and the client use it to find the originals behind a record mark. Pure: no I/O, so the
// browser bundle can import it.

/** Series cited by volume and number ("UET 5 411", "AbB 12 21", "UET 6/2 401"). */
const SERIES2 = "UET|YOS|AbB|BIN|CT|TCL|CUSAS|OECT";
/** Series and museum prefixes cited by one number ("TS 58", "BM 131321", "YBC 5429"). */
const SERIES1 = "TS|SCT|SVJAD|MAH|NBC|BM|YBC|CBS|IM|LIH|AO|VA";
/** Law collections, by short form or written out as the source lines write them. */
const LAW_SHORT: Record<string, string> = {
  "Hammurabi": "LH", "Eshnunna": "LE", "Ur-Namma": "LU", "Lipit-Ištar": "LI", "Lipit-Ishtar": "LI", "Ammi-ṣaduqa": "AṢ",
};

const NUM_LIST = String.raw`\d+(?:\s*[–-]\s*\d+)?(?:\s*,\s*\d+(?:\s*[–-]\s*\d+)?)*`;
const RE = new RegExp([
  String.raw`\b(?<s2>${SERIES2})\s+(?<v2>\d+(?:\/\d+)?)\s*,?\s+(?<n2>\d+)\b(?![\/:.]\d)`,
  String.raw`\b(?<s1>${SERIES1})\s+(?<n1>\d+)\b(?![\/.,]\d)`,
  String.raw`\bUM\s+(?<um>\d+-\d+-\d+)\b`,
  String.raw`\bP(?<p>\d{6})\b`,
  String.raw`\b(?<law>LH|LE|LU|LI|AṢ)\s*§§?\s*(?<ln>${NUM_LIST})`,
  String.raw`\b[Tt]he (?:Laws|Edict) of (?<lawname>Hammurabi|Eshnunna|Ur-Namma|Lipit-Ištar|Lipit-Ishtar|Ammi-ṣaduqa)\s*§§?\s*(?<lln>${NUM_LIST})`,
].join("|"), "g");

/**
 * What may follow a volume-and-number citation and continue it: ", 356" (same volume), "; 12 6"
 * (another volume of the same series), with "= BM 97128 (P510529)" equations skipped between.
 */
const CONT = new RegExp(String.raw`^(?:\s*=\s*(?:${SERIES1})\s+\d+(?:\s*\(\[?P\d{6}[^)]*\))?)*\s*[,;]\s*(?:and\s+)?(?<a>\d+)(?:\s+(?<b>\d+))?\b(?![\/.–-]|:\d|\s*(?:pp?\.|BCE|ff\b))`);

/** One key in its standard spelling: single spaces, no leading zeros, no comma after a volume. */
export function normKey(k: string): string {
  return k.replace(/,/g, " ").replace(/\s+/g, " ").trim().replace(/\b0+(\d)/g, "$1");
}

function expand(list: string): number[] {
  const out: number[] = [];
  for (const part of list.split(",")) {
    const m = /(\d+)(?:\s*[–-]\s*(\d+))?/.exec(part);
    if (!m) continue;
    const a = Number(m[1]), b = m[2] ? Number(m[2]) : a;
    for (let i = a; i <= Math.min(b, a + 60); i++) out.push(i);
  }
  return out;
}

/** The citation keys a text names, in the order it names them, each once. */
export function citeKeys(text: string): string[] {
  const found: { at: number; key: string }[] = [];
  for (const m of text.matchAll(RE)) {
    const g = m.groups ?? {};
    const at = m.index ?? 0;
    const add = (k: string, pos = at) => found.push({ at: pos, key: normKey(k) });
    if (g.s2) {
      add(`${g.s2} ${g.v2} ${g.n2}`);
      // a list continues the series: "YOS 12 354, 356", "AbB 12 5 = BM 97128; 12 6 = BM 97212"
      let pos = at + m[0].length;
      let vol = g.v2;
      for (let c = CONT.exec(text.slice(pos)); c; c = CONT.exec(text.slice(pos))) {
        const end = pos + c[0].length;
        if (c.groups?.b) { vol = c.groups.a; add(`${g.s2} ${vol} ${c.groups.b}`, end); }
        else add(`${g.s2} ${vol} ${c.groups?.a}`, end);
        pos = end;
      }
    } else if (g.s1) add(`${g.s1} ${g.n1}`);
    else if (g.um) add(`UM ${g.um}`);
    else if (g.p) add(`P${g.p}`);
    else if (g.law) for (const n of expand(g.ln)) add(`${g.law} ${n}`);
    else if (g.lawname) for (const n of expand(g.lln)) add(`${LAW_SHORT[g.lawname]} ${n}`);
  }
  const out: string[] = [];
  for (const f of found.sort((a, b) => a.at - b.at)) if (!out.includes(f.key)) out.push(f.key);
  return out;
}
