// Rendering of tablet templates into sign lines (docs/engine/README.md §3.8).
// Owned by the tablets system; stage 1 provides slot rendering for new-game tablets, the view and
// check-content (the scenario's tablets must render).
//
// Two readings (§3.8): every slot renders to signs, a transliteration (for the template's `translit`
// line) and an English gloss (for its `translation` line). Names read the same in both; amounts read
// "20⅓ GÍN" / "20⅓ shekels" and the template supplies the commodity ("{amount} KÙ.BABBAR" / "{amount}
// of silver"); months read "11" / "XI"; a good reads its `written` form / its name; a `text` slot reads
// a name, or a Written value's two readings, or the template's `text_defaults`.
//
// Slots: persons by their name_signs; numbers by the signs that carry `numeral` (tens then units,
// sexagesimal above 59); fractions of a shekel by the signs that carry `fraction`; units by the sign
// that carries `unit` (or its `unit_seq`); dates by ITI + month numeral, U4 + day numeral, MU +
// the year name's signs. The date slots {day}, {month} and {yearname} are built in: they are filled
// from the tablet's date and need not be declared in `slots`. Everything that is not a learnable
// sign is an unlisted token (drawn as unlearnable wedges, §10.4).

import type { ContentIndex } from "./content_index.ts";
import type { ContentDate, SignToken, SlotValue, TabletTemplate, Written } from "./types/content.ts";
import type { TabletLine, TabletSign } from "./types/state.ts";

export interface Rendered {
  signs: TabletSign[];
  /** the slot as transliterated on the tablet */
  translit: string;
  /** the slot in English, for the translation */
  gloss: string;
  approximate: boolean;
}

const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII"];
const FRACTION_TEXT: Record<string, string> = { "1/3": "⅓", "2/3": "⅔", "5/6": "⅚" };
const UNIT_GLOSS: Record<string, [string, string]> = {
  mina: ["mina", "minas"], shekel: ["shekel", "shekels"], grain: ["grain", "grains"], gur: ["gur", "gur"], ban: ["ban", "ban"], sila: ["sila", "sila"],
};

export const BUILTIN_DATE_SLOTS = ["day", "month", "yearname"] as const;

/** Syllable count of an unlisted token: its parts separated by hyphens, dots or spaces. */
export function syllables(token: string): number {
  return token.split(/[-.\s]+/).filter((p) => p.length > 0).length || 1;
}

const tok = (t: SignToken): TabletSign => (typeof t === "string" ? { sign: t } : { unlisted: t.unlisted });

/** A number written with the numeral signs (tens then units; groups of 60 as the 60 sign). */
export function renderNumber(idx: ContentIndex, n: number): Rendered {
  const signs: TabletSign[] = [];
  let approximate = false;
  const put = (v: number) => {
    const s = idx.numeralSign.get(v);
    if (s) signs.push({ sign: s });
    else approximate = true;
  };
  let rest = n;
  const sixties = Math.floor(rest / 60);
  if (sixties > 0) {
    if (sixties > 9) approximate = true;
    for (let i = 0; i < Math.min(sixties, 9); i++) put(60);
    rest -= sixties * 60;
  }
  const tens = Math.floor(rest / 10) * 10;
  if (tens > 0) put(tens);
  if (rest % 10 > 0) put(rest % 10);
  if (n === 0) approximate = true;
  return { signs, translit: String(n), gloss: String(n), approximate };
}

/** The readings of each sign, lower case ("ud / u₄ / babbar / utu" → ud, u₄, babbar, utu). */
const readingsCache = new WeakMap<ContentIndex, Map<string, string>>();
function signByReading(idx: ContentIndex): Map<string, string> {
  let m = readingsCache.get(idx);
  if (!m) {
    m = new Map();
    for (const sg of idx.signs.values()) {
      if (sg.numeral !== undefined && sg.numeral !== null) continue;
      for (const r of String(sg.translit).split("/")) {
        const k = r.replace(/\(.*?\)/g, "").trim().toLowerCase();
        if (k && !/\d/.test(k) && !m.has(k)) m.set(k, sg.id);
      }
    }
    readingsCache.set(idx, m);
  }
  return m;
}

/**
 * The signs of a transliterated phrase: numbers by the number rule; a logogram or syllabic word whose
 * every part (between dots and hyphens) is a sign's reading, by those signs; any other word as one
 * unlisted token.
 */
export function writtenSigns(idx: ContentIndex, translit: string): { signs: TabletSign[]; approximate: boolean } {
  const byReading = signByReading(idx);
  const signs: TabletSign[] = [];
  let approximate = false;
  for (const word of translit.split(/\s+/).filter(Boolean)) {
    if (/^\d+$/.test(word)) {
      const r = renderNumber(idx, Number(word));
      signs.push(...r.signs);
      approximate ||= r.approximate;
      continue;
    }
    const parts = word.replace(/^ᵈ/, "").split(/[.-]/).filter(Boolean);
    const ids = parts.map((p) => byReading.get(p.toLowerCase()));
    if (parts.length > 0 && ids.every((x) => x)) {
      if (word.startsWith("ᵈ") && byReading.get("an")) signs.push({ sign: byReading.get("an")! });
      signs.push(...ids.map((x) => ({ sign: x! })));
    } else signs.push({ unlisted: word });
  }
  return { signs, approximate };
}

/** A Written value rendered: its signs from its transliteration, its gloss as given. */
export function renderWritten(idx: ContentIndex, w: Written): Rendered {
  const { signs, approximate } = writtenSigns(idx, w.translit);
  return { signs, translit: w.translit, gloss: w.gloss, approximate };
}

export const isWritten = (v: unknown): v is Written =>
  typeof v === "object" && v !== null && typeof (v as Written).translit === "string" && typeof (v as Written).gloss === "string";

function unitSigns(idx: ContentIndex, unit: string): { signs: TabletSign[]; ok: boolean } {
  const seq = idx.unitSeq.get(unit);
  return seq ? { signs: seq.map((s) => ({ sign: s })), ok: true } : { signs: [], ok: false };
}

const UNIT_TEXT: Record<string, string> = { mina: "MA.NA", shekel: "GÍN", grain: "ŠE", gur: "GUR", ban: "BÁN", sila: "SILA₃" };

function amount(idx: ContentIndex, parts: [number, string][], fraction: string | null, fractionUnit: string): Rendered {
  const signs: TabletSign[] = [];
  const translit: string[] = [];
  const gloss: string[] = [];
  let approximate = false;
  for (const [n, unit] of parts) {
    const isFracUnit = unit === fractionUnit && fraction;
    if (n === 0 && !isFracUnit) continue;
    let num = "";
    if (n > 0) {
      const r = renderNumber(idx, n);
      signs.push(...r.signs);
      approximate ||= r.approximate;
      num = String(n);
    }
    if (isFracUnit) {
      const f = idx.fractionSign.get(fraction);
      if (f) signs.push({ sign: f });
      else approximate = true;
      num += FRACTION_TEXT[fraction] ?? fraction;
    }
    const u = unitSigns(idx, unit);
    signs.push(...u.signs);
    approximate ||= !u.ok;
    translit.push(`${num} ${UNIT_TEXT[unit] ?? unit}`);
    const [one, many] = UNIT_GLOSS[unit] ?? [unit, unit];
    gloss.push(`${num} ${n > 1 ? many : one}`);
  }
  if (signs.length === 0) return renderNumber(idx, 0);
  return { signs, translit: translit.join(" "), gloss: gloss.join(" "), approximate };
}

/** Silver in grains: minas, shekels (with ⅓, ⅔ or ⅚), then the remaining grains. */
export function renderSilver(idx: ContentIndex, grains: number): Rendered {
  const minas = Math.floor(grains / 10800);
  const shekels = Math.floor((grains % 10800) / 180);
  let r = grains % 180;
  let fraction: string | null = null;
  if (r >= 150) { fraction = "5/6"; r -= 150; }
  else if (r >= 120) { fraction = "2/3"; r -= 120; }
  else if (r >= 60) { fraction = "1/3"; r -= 60; }
  return amount(idx, [[minas, "mina"], [shekels, "shekel"], [r, "grain"]], fraction, "shekel");
}

/** Barley in sila: gur, ban and sila where those signs exist; otherwise in sila. */
export function renderBarley(idx: ContentIndex, sila: number): Rendered {
  let rest = sila;
  const parts: [number, string][] = [];
  if (idx.unitSeq.has("gur")) { parts.push([Math.floor(rest / 300), "gur"]); rest %= 300; }
  if (idx.unitSeq.has("ban")) { parts.push([Math.floor(rest / 10), "ban"]); rest %= 10; }
  parts.push([rest, "sila"]);
  return amount(idx, parts, null, "");
}

/** A sum as a slot value in its two readings, without the commodity: "20⅓ GÍN" / "20⅓ shekels". */
export function sumWritten(idx: ContentIndex, kind: "silver" | "barley", n: number): Written {
  const r = kind === "silver" ? renderSilver(idx, n) : renderBarley(idx, n);
  return { translit: r.translit, gloss: r.gloss };
}

/** A sum with its commodity, for a text slot that names a thing: "20⅓ GÍN KÙ.BABBAR" / "20⅓ shekels of silver". */
export function sumOfWritten(idx: ContentIndex, kind: "silver" | "barley", n: number): Written {
  const w = sumWritten(idx, kind, n);
  return kind === "silver" ? { translit: `${w.translit} KÙ.BABBAR`, gloss: `${w.gloss} of silver` } : { translit: `${w.translit} ŠE`, gloss: `${w.gloss} of barley` };
}

/** Silver as the commodity of a receipt's {good} slot. */
export const SILVER_WRITTEN: Written = { translit: "KÙ.BABBAR", gloss: "silver" };

export interface PlayerName {
  name: string;
  name_signs: SignToken[];
}

/** A name in both readings. */
const named = (signs: TabletSign[], name: string): Rendered => ({ signs, translit: name, gloss: name, approximate: false });

/** Render one slot value according to its declared type. */
function renderSlot(
  idx: ContentIndex, template: TabletTemplate, name: string, type: string, value: SlotValue | undefined, date: ContentDate,
  player: PlayerName | null, errors: string[],
): Rendered {
  const unlisted = (text: string): Rendered => named([{ unlisted: text }], text);
  if (name === "day" && type === "builtin") return renderNumber(idx, date.day);
  if (name === "month" && type === "builtin") return { ...renderNumber(idx, date.month), gloss: ROMAN[date.month] ?? String(date.month) };
  if (name === "yearname" && type === "builtin") {
    const yn = idx.yearNames.get(date.yearname);
    if (!yn) { errors.push(`date: unknown year name "${date.yearname}"`); return unlisted(date.yearname); }
    const translit = yn.signs.map((t) => (typeof t === "string" ? String(idx.signs.get(t)?.translit ?? t).split("/")[0].trim().toUpperCase() : t.unlisted)).join(" ");
    // a variant the record notes in brackets is the historian's, not the scribe's
    return { signs: yn.signs.map(tok), translit, gloss: yn.text.replace(/\s*\([^)]*\)/g, ""), approximate: false };
  }
  if (isWritten(value)) return renderWritten(idx, value);
  if (value === undefined) {
    const d = type === "text" ? template.text_defaults?.[name] : undefined;
    if (d) return renderWritten(idx, d);
    errors.push(`slot ${name} has no value`);
    return unlisted(name);
  }
  switch (type) {
    case "person": {
      if (value === "player") {
        if (!player) return unlisted("player");
        return named(player.name_signs.map(tok), player.name);
      }
      const p = idx.people.get(String(value));
      if (!p) {
        if (String(value).startsWith("person.")) errors.push(`slot ${name}: unknown person "${value}"`);
        return unlisted(String(value));
      }
      // "the younger" is English: a scribe writes the name and TUR, "the small one"
      return { ...named(p.name_signs.map(tok), p.name), translit: p.name.replace(/ the younger$/, " TUR") };
    }
    case "sum_silver":
      if (typeof value !== "number") { errors.push(`slot ${name}: expected grains`); return unlisted(String(value)); }
      return renderSilver(idx, value);
    case "sum_barley":
      if (typeof value !== "number") { errors.push(`slot ${name}: expected sila`); return unlisted(String(value)); }
      return renderBarley(idx, value);
    case "month":
      if (typeof value !== "number") { errors.push(`slot ${name}: expected a month number`); return unlisted(String(value)); }
      return { ...renderNumber(idx, value), gloss: ROMAN[value] ?? String(value) };
    case "good": {
      const g = idx.goods.get(String(value));
      if (!g) { errors.push(`slot ${name}: unknown good "${value}"`); return unlisted(String(value)); }
      const gloss = g.name.replace(/^(a|an|the) /i, "").replace(/^./, (c) => c.toLowerCase());
      return renderWritten(idx, { translit: g.written, gloss });
    }
    case "place": {
      const pl = idx.places.get(String(value));
      if (!pl) { errors.push(`slot ${name}: unknown place "${value}"`); return unlisted(String(value)); }
      return unlisted(pl.name);
    }
    case "date": {
      const yn = idx.yearNames.get(String(value));
      return unlisted(yn ? yn.text : String(value));
    }
    default:
      // a text slot given a plain string holds a name (a father's name, a witness's)
      return unlisted(String(value));
  }
}

const SLOT_RE = /\{([a-z0-9_]+)\}/g;

/** Render a template with slot values and a date into tablet lines. Never throws: errors are listed. */
export function renderTablet(
  idx: ContentIndex, template: TabletTemplate, slots: Record<string, SlotValue>, date: ContentDate,
  player: PlayerName | null,
): { lines: TabletLine[]; errors: string[] } {
  const errors: string[] = [];
  const cache = new Map<string, Rendered>();
  const slotType = (name: string) =>
    template.slots[name] ?? ((BUILTIN_DATE_SLOTS as readonly string[]).includes(name) ? "builtin" : undefined);
  const get = (name: string): Rendered => {
    let r = cache.get(name);
    if (!r) {
      const type = slotType(name);
      if (type === undefined) {
        errors.push(`slot {${name}} is not declared`);
        r = { signs: [{ unlisted: name }], translit: name, gloss: name, approximate: false };
      } else r = renderSlot(idx, template, name, type, slots[name], date, player, errors);
      cache.set(name, r);
    }
    return r;
  };
  for (const name of Object.keys(template.slots)) get(name);
  const lines: TabletLine[] = template.lines.map((line) => {
    const signs: TabletSign[] = [];
    let approximate = false;
    for (const t of line.signs) {
      if (typeof t === "string" && t.startsWith("{")) {
        const r = get(t.slice(1, -1));
        signs.push(...r.signs);
        approximate ||= r.approximate;
      } else {
        if (typeof t === "string" && !idx.signs.has(t)) errors.push(`unknown sign "${t}"`);
        signs.push(tok(t));
      }
    }
    let translitT = line.translit;
    let translationT = line.translation;
    // "{p} DUMU {father}": a woman is DUMU.MUNUS, "daughter of"; a parent nobody knows is left out
    for (const m of line.translit.matchAll(/\{([a-z0-9_]+)\} DUMU \{([a-z0-9_]+)\}/g)) {
      const [, who, father] = m;
      const v = slots[who];
      const person = v === "player" ? null : idx.people.get(String(v));
      if (person?.sex === "f") {
        translitT = translitT.replace(`{${who}} DUMU {${father}}`, `{${who}} DUMU.MUNUS {${father}}`);
        translationT = translationT.replace(`{${who}}, son of {${father}}`, `{${who}}, daughter of {${father}}`);
      }
      const f = slots[father];
      if (f === "—" || f === "" ) {
        translitT = translitT.replace(/ DUMU(\.MUNUS)? \{[a-z0-9_]+\}/, (x) => (x.includes(`{${father}}`) ? "" : x));
        translationT = translationT.replace(new RegExp(`, (son|daughter) of \\{${father}\\}`), "");
      }
    }
    const fill = (s: string, reading: "translit" | "gloss") => s.replace(SLOT_RE, (_, n: string) => get(n)[reading]);
    const translation = fill(translationT, "gloss").replace(/^./, (c) => c.toUpperCase());
    const out: TabletLine = { side: line.side, fact: line.fact, signs, translit: fill(translitT, "translit"), translation };
    if (approximate) out.approximate = true;
    return out;
  });
  return { lines, errors };
}
