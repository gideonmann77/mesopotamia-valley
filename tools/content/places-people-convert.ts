// Renders docs/world/{districts,places,people,protagonist,calendar,goods}.md into
// src/back-to-ur/content/data/{districts,places,people,services,months,year_names,scenario}.json.
//
//   npx tsx tools/content/places-people-convert.ts            # all seven files
//   npx tsx tools/content/places-people-convert.ts places     # only the named kinds
//
// docs/ is the source of truth. Where a world value cannot be expressed in the schema it is kept
// in the entity's `note`, and the converter prints a line starting "NOTE" for it.

import { playerSource } from "./citations.ts";
import {
  WATCHES, type Watch, citation, fence, fieldTable, firstId, ids, markOf, noteText, plain, playDay,
  readWorld, roman, section, splitTop, stripParens, tableWith, tables, watchesOf, writeData,
  type Token, DIVINE, loadDivine, nameSigns,
} from "./places-people-lib.ts";

type Json = Record<string, unknown>;

const notes: string[] = [];
const say = (s: string) => notes.push(s);

// ---------------------------------------------------------------- districts

function districts(): Json[] {
  const doc = readWorld("districts.md");
  const top = tableWith(doc, "Id", "Name shown to the player", "What it is", "Modelled on", "Evidence");
  const links = tableWith(doc, "From", "Exit", "At", "To", "Exit", "At", "What the way is");
  const xy = (s: string) => s.replace(/[()]/g, "").split(",").map((n) => Number(n.trim()));
  return top.rows.map((r) => {
    const id = firstId(r[0], "district")!;
    const sec = section(doc, new RegExp("^## `" + id.replace(".", "\\.") + "`"));
    const map = fence(sec);
    const letters = tableWith(sec, "Letter", "Place", "Letter at", "Door at");
    const places: Record<string, string> = {};
    for (const l of letters.rows) {
      places[l[0]] = firstId(l[1], "place")!;
      const [x, y] = xy(l[2]);
      if (map[y]?.[x] !== l[0]) say(`WARN ${id}: letter ${l[0]} is not at ${l[2]} on the map`);
    }
    const exits: Json[] = [];
    for (const e of links.rows) {
      const from = firstId(e[0], "district"), to = firstId(e[3], "district");
      if (from === id) exits.push({ digit: e[1], at: xy(e[2]), to, to_digit: e[4] });
      if (to === id) exits.push({ digit: e[4], at: xy(e[5]), to: from, to_digit: e[1] });
    }
    exits.sort((a, b) => String(a.digit).localeCompare(String(b.digit)));
    for (const e of exits) {
      const [x, y] = e.at as number[];
      if (map[y]?.[x] !== e.digit) say(`WARN ${id}: exit ${e.digit} is not at (${x}, ${y}) on the map`);
    }
    const widths = new Set(map.map((l) => [...l].length));
    if (widths.size !== 1 || map.length !== 28 || !widths.has(40)) say(`WARN ${id}: map is not 40 × 28 (${[...widths]} × ${map.length})`);
    const prose = sec.split("\n").filter((l) => !l.startsWith("#") && !l.startsWith("|") && !l.startsWith("```") && !/^[~;.=&,+#%:'"$!0@\[\]^_ \-*A-K1-4]{40}$/.test(l)).join(" ").replace(/\s+/g, " ").trim();
    const name = plain(r[1]);
    return {
      id, name,
      outer: /outside the walls|outside it/.test(r[2]),
      map, places, exits,
      mark: markOf(r[4]),
      source: playerSource(plain(r[4])),
      note: noteText(`${r[2]}. Modelled on: ${r[3]}. ${prose}`),
    };
  });
}

// ---------------------------------------------------------------- places

const VERBS = ["talk", "buy", "sell", "weigh", "hire", "rent", "store", "lend", "borrow", "write", "read", "swear", "offer", "consult", "eat", "drink", "sleep", "work", "petition", "search", "learn"];

function actionsOf(s: string): string[] {
  const out: string[] = [];
  for (const part of splitTop(s, ",")) {
    for (const w of stripParens(part).split(/\s+and\s+|\s+/)) {
      if (VERBS.includes(w) && !out.includes(w)) out.push(w);
      else if (w && !VERBS.includes(w)) throw new Error(`unknown verb "${w}" in "${s}"`);
    }
  }
  return out;
}

interface Goods { good: string; sells: boolean; buys: boolean }

const ROMAN_N: Record<string, number> = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10, XI: 11, XII: 12 };

function goodsOf(s: string, id: string, extra: string[]): { goods: Goods[]; keeper: string | null } {
  const goods: Goods[] = [];
  let keeper: string | null = null;
  if (s === "—") return { goods, keeper };
  const km = s.match(/\(keeper `(person\.[a-z0-9_]+)`([^)]*)\)/);
  if (km) { keeper = km[1]; if (km[2].trim()) extra.push(`keeper ${km[1]}${km[2]}`); }
  for (const seg of splitTop(s.replace(/\(keeper [^)]*\)/, ""), ";")) {
    const m = seg.match(/^(SB|S|B)\s+(.*)$/);
    if (!m) { extra.push(`goods: ${noteText(seg)}`); say(`NOTE ${id}: goods "${seg}" has no S/B marker; kept in note`); continue; }
    // engine §3.2: "(months VI–VII)" and "at dawn" limit when the entry is traded
    const mm = m[2].match(/\(months ([IVX]+)–([IVX]+)\)/);
    const months = mm ? Array.from({ length: ROMAN_N[mm[2]] - ROMAN_N[mm[1]] + 1 }, (_, i) => ROMAN_N[mm[1]] + i) : undefined;
    const wm = m[2].match(/ at (dawn|morning|midday|afternoon|evening|night)$/);
    const rest = m[2].replace(/\(months [IVX]+–[IVX]+\)/, "").replace(/ at (dawn|morning|midday|afternoon|evening|night)$/, "");
    const tail = stripParens(rest).replace(/`[^`]+`|,/g, "").trim();
    const paren = rest.match(/\(([^)]*)\)/);
    if (tail || paren) {
      extra.push(`goods ${noteText(seg)}`);
      say(`NOTE ${id}: goods condition "${seg}" kept in note`);
    }
    for (const g of ids(m[2], "good|item")) {
      const prev = goods.find((x) => x.good === g);
      const sells = m[1].includes("S"), buys = m[1].includes("B");
      if (prev) { prev.sells ||= sells; prev.buys ||= buys; } else goods.push({ good: g, sells, buys, ...(months ? { months } : {}), ...(wm ? { watches: [wm[1]] } : {}) });
    }
  }
  return { goods, keeper };
}

function places(people: Json[] | null): Json[] {
  const doc = readWorld("places.md");
  // Door signs (engine §3.2 `sign`): the kind's sign, or the place's own trade where places.md names one
  const signPara = doc.slice(doc.indexOf("Door signs (`sign`"), doc.indexOf("(their gods are not")).replace(/\s+/g, " ");
  if (!signPara) throw new Error("places.md: no Door signs paragraph");
  const SIGN_BY_KIND: Record<string, string | null> = {};
  for (const m of signPara.matchAll(/((?:[a-z]+(?:, | and )?)+) `([a-z_]+)`[;.]/g)) {
    if (m[0].includes("place.")) continue;
    for (const k of m[1].split(/, | and /)) SIGN_BY_KIND[k.trim()] = m[2];
  }
  const none = signPara.match(/house `house`;\s+([a-z, ]+?) none\./);
  if (!none) throw new Error("places.md: Door signs paragraph lists no doorless kinds");
  for (const k of none[1].split(/, | and /)) SIGN_BY_KIND[k.replace(/^and /, "").trim()] = null;
  const SIGN_BY_PLACE: Record<string, string> = {};
  for (const m of signPara.matchAll(/((?:`place\.[a-z0-9_]+`(?:, |,? and )?)+) `([a-z_]+)`/g)) for (const id of ids(m[1], "place")) SIGN_BY_PLACE[id] = m[2];
  const machine = new Map(tableWith(doc, "Place", "Dress", "Fest.", "Goods", "Hire / rent", "Other terms").rows.map((r) => [firstId(r[0], "place")!, r]));
  const districtTables = new Map<string, string>();
  const dist = readWorld("districts.md");
  const letterOf = new Map<string, [string, string]>();
  for (const t of tables(dist)) if (t.header[0] === "Letter" && t.header[1] === "Place") {
    // the district of each letter table is found from the section it sits in
  }
  for (const d of tableWith(dist, "Id", "Name shown to the player").rows) {
    const did = firstId(d[0], "district")!;
    const sec = section(dist, new RegExp("^## `" + did.replace(".", "\\.") + "`"));
    for (const l of tableWith(sec, "Letter", "Place").rows) letterOf.set(firstId(l[1], "place")!, [did, l[0]]);
    districtTables.set(did, section(doc, new RegExp("^## `" + did.replace(".", "\\.") + "`")));
  }
  const roleOf = new Map((people ?? []).map((p) => [p.id as string, p.role as string]));
  const out: Json[] = [];
  for (const [did, sec] of districtTables) {
    const t = tableWith(sec, "Id", "Kind", "Name shown", "Who", "Open", "Actions", "Evidence");
    for (const r of t.rows) {
      const id = firstId(r[0], "place")!;
      const [district, letter] = letterOf.get(id) ?? [null, null];
      if (district !== did) say(`WARN ${id}: listed under ${did} in places.md but under ${district} in districts.md`);
      const m = machine.get(id);
      if (!m) throw new Error(`${id} has no machine-data row`);
      const extra: string[] = [];
      const nameM = r[2].match(/\*\*([^*]+)\*\*/);
      const name = nameM ? nameM[1] : plain(r[2]);
      const who = ids(r[3].split("Townspeople:")[0], "person").filter((p) => !people || people.some((q) => q.id === p)); // places.md Who: principals; townspeople listed after "Townspeople:" are for the reader
      const open = watchesOf(splitTop(r[4], ";")[0] ?? "");
      let actions = actionsOf(r[5]);
      const { goods, keeper } = goodsOf(m[3], id, extra);
      const terms: Json = {};
      if (goods.length) {
        terms.goods = goods;
        const k = keeper ?? who[0] ?? null;
        if (k) terms.keeper = k;
      }
      const hire = ids(m[4], "service");
      if (hire.length) terms.hire = hire;
      const hireExtra = stripParens(m[4]).replace(/`[^`]+`|,|—/g, "").trim();
      if (m[4].includes("(")) extra.push(`hire/rent ${noteText(m[4])}`);
      if (hireExtra) say(`NOTE ${id}: hire text "${hireExtra}"`);
      let field: Json | undefined, sealed: boolean | undefined;
      for (const seg of m[5] === "—" ? [] : splitTop(m[5], ";")) {
        let x: RegExpMatchArray | null;
        if (/^`standard_weights`$/.test(seg)) terms.standard_weights = true;
        else if (/^`stall`$/.test(seg)) terms.stall = true;
        else if (/^`water`$/.test(seg)) terms.water = true;
        else if (/^`school`$/.test(seg)) terms.school = true;
        else if (/^`sealed`$/.test(seg)) sealed = true;
        else if ((x = seg.match(/^`fees`: `(\w+)` (\d+)$/))) terms.fees = { [x[1]]: Number(x[2]) };
        else if (/^`remedies`:/.test(seg)) terms.remedies = ids(seg, "remedy");
        else if ((x = seg.match(/^`healer`: `(asu|ashipu)`$/))) terms.healer = x[1];
        else if ((x = seg.match(/^`field`: `yield_sila` (\d+)$/))) field = { yield_sila: Number(x[1]) };
        else if ((x = seg.match(/^`court`: venue `(\w+)`, days ([\d–, and]+), watches (.*)$/))) {
          const days = x[2].includes("–") ? range(x[2]) : x[2].split(/,| and /).map((n) => Number(n.trim())).filter(Boolean);
          terms.court = { venue: x[1], days, watches: [...x[3].matchAll(/`(\w+)`/g)].map((w) => w[1]) };
        } else if ((x = seg.match(/^(`court`: .*?watches (?:`\w+`(?:, )?)+); (.*)$/))) {
          throw new Error(`unparsed court: ${seg}`);
        } else { extra.push(`terms: ${noteText(seg)}`); say(`NOTE ${id}: term "${seg}" kept in note`); }
      }
      // check-content (§3.2): a verb whose engine actions need a term must have it
      const t2 = terms as { goods?: unknown; healer?: unknown; remedies?: unknown; school?: unknown; court?: unknown; hire?: unknown };
      const backed: Record<string, boolean> = {
        buy: !!t2.goods, sell: !!t2.goods, consult: !!(t2.healer || t2.remedies), swear: !!t2.court, hire: !!t2.hire, offer: !!t2.remedies,
        learn: !!(t2.school || who.some((w) => ["scribe", "tutor"].includes(roleOf.get(w) ?? ""))),
      };
      const dropped = actions.filter((a) => a in backed && !backed[a]);
      if (dropped.length) {
        actions = actions.filter((a) => !dropped.includes(a));
        extra.push(`verbs listed in places.md without a backing term (not rendered): ${dropped.join(", ")}`);
        say(`NOTE ${id}: verb(s) ${dropped.join(", ")} have no backing term; dropped (kept in note)`);
      }
      const ev = r[6];
      const mark = markOf(ev);
      const src = citation(ev);
      const p: Json = {
        id, name, district: did, letter, kind: r[1], who,
      };
      p.open = open;
      p.closed_on_festivals = m[2] === "yes";
      p.dress = Number(m[1]);
      p.actions = actions;
      if (!(id in SIGN_BY_PLACE) && !(r[1] in SIGN_BY_KIND)) throw new Error(`${id}: kind ${r[1]} has no door sign in places.md`);
      p.sign = SIGN_BY_PLACE[id] ?? SIGN_BY_KIND[r[1]];
      if (Object.keys(terms).length) p.terms = terms;
      if (field) p.field = field;
      if (sealed) p.sealed = sealed;
      p.mark = mark;
      if (src) p.source = playerSource(src);
      else if (mark !== "invented") throw new Error(`${id}: no citation in ${ev}`);
      p.note = noteText([
        `Name: ${r[2]}`, `Who: ${r[3]}`, `Open: ${r[4]}`, `Actions: ${r[5]}`, ...extra, `Evidence: ${ev}`,
      ].join(". "));
      out.push(p);
    }
  }
  return out;
}

function range(s: string): number[] {
  const [a, b] = s.split("–").map((n) => Number(n.trim()));
  return Array.from({ length: b - a + 1 }, (_, i) => a + i);
}

// ---------------------------------------------------------------- names written on tablets

/** protagonist.md's name table: the Meaning column, without quotation marks */
function meaningOf(name: string): string {
  const t = tableWith(readWorld("protagonist.md"), "Name", "Meaning (conv.)");
  const row = t.rows.find((r) => r[0].trim() === name);
  if (!row) throw new Error(`protagonist.md: no meaning for ${name}`);
  return row[1].trim().replace(/^"(.*)"$/, "$1");
}

const KING_TOKEN: Record<string, Token[]> = { "Samsu-iluna": ["sign.lugal", { unlisted: "sa-am-su-i-lu-na" }] };

/** engine §3.3: the name, DUMU and the father, ÌR, then the god's signs or LUGAL and the king's name. */
function sealSigns(name: Token[], father: string | null, formula: string): Token[] {
  const lord = formula.replace(/^servant of /, "");
  let tail: Token[];
  if (KING_TOKEN[lord]) tail = KING_TOKEN[lord];
  else {
    loadDivine();
    const d = DIVINE.find(([n]) => n === lord);
    if (!d) throw new Error(`no signs for the god ${lord}`);
    tail = d[1];
  }
  return [...name, ...(father ? ["sign.tur", ...nameSigns(father, "m")] : []), "sign.arad", ...tail];
}

// ---------------------------------------------------------------- people

interface Override { months?: number[]; days?: number[]; watch: Watch; place: string }

function where(s: string): string {
  const p = firstId(s, "place");
  if (p) return p;
  if (/^home\b/.test(s.trim())) return "home";
  if (/out in the marsh|unreachable|away/.test(s)) return "away";
  throw new Error(`cannot read a place from "${s}"`);
}

function daysIn(s: string): number[] | null {
  const m = s.match(/days? (\d+)(?:\s*[–-]\s*(\d+))?((?:,\s*\d+)*)/i);
  if (!m) return null;
  let written: number[];
  if (m[2]) written = Array.from({ length: Number(m[2]) - Number(m[1]) + 1 }, (_, i) => Number(m[1]) + i);
  else written = [Number(m[1]), ...(m[3] ? m[3].split(",").filter((x) => x.trim()).map(Number) : [])];
  return [...new Set(written.map(playDay))].sort();
}

function schedule(id: string, s: string, extra: string[]): { schedule: Record<string, string>; overrides: Override[] } {
  const sched: Record<string, string> = {};
  const overrides: Override[] = [];
  if (/^Never present/.test(s)) {
    for (const w of WATCHES) sched[w] = "away";
    return { schedule: sched, overrides };
  }
  // "watch: value; watch: value. Trailing sentences."
  const parts = splitTop(s, ";");
  const trailing: string[] = [];
  const last = parts[parts.length - 1];
  const dot = last.match(/^(night: [^.]*?)\.\s+(.*)$/);
  if (dot) { parts[parts.length - 1] = dot[1]; trailing.push(dot[2]); }
  for (const p of parts) {
    const m = p.match(/^(dawn|morning|midday|afternoon|evening|night): (.*)$/);
    if (!m) throw new Error(`${id}: cannot read schedule part "${p}"`);
    const w = m[1] as Watch;
    const v = m[2];
    const alt = v.match(/^(.*?) or (.*)$/);
    const inner = v.match(/^home \(days ([^:]+): (.*)\)$/);
    if (inner) {
      sched[w] = "home";
      overrides.push({ days: daysIn("days " + inner[1])!, watch: w, place: where(inner[2]) });
    } else if (alt) {
      const days = daysIn(alt[1]);
      if (days) {
        overrides.push({ days, watch: w, place: where(alt[1]) });
        sched[w] = where(alt[2]);
      } else {
        sched[w] = where(alt[1]);
        extra.push(`schedule ${w}: "${v}" has no condition; the first place is used`);
        say(`NOTE ${id}: ${w} "${v}" has no condition; first place used`);
      }
    } else {
      const days = /\(/.test(v) ? daysIn(v.slice(v.indexOf("("))) : null;
      if (days) {
        overrides.push({ days, watch: w, place: where(v) });
        sched[w] = "home";
        extra.push(`schedule ${w}: "${v}" names no place for other days; home is used`);
        say(`NOTE ${id}: ${w} "${v}" names no place for other days; home used`);
      } else sched[w] = where(v);
    }
  }
  for (const t of trailing.join(" ").split(/(?<=\.)\s+/).filter(Boolean)) {
    let x: RegExpMatchArray | null;
    if ((x = t.match(/^Months ([IVX]+)–([IVX]+): `(place\.[a-z0-9_]+)` from (\w+) to (\w+)\.$/))) {
      const months = Array.from({ length: roman(x[2]) - roman(x[1]) + 1 }, (_, i) => roman(x![1]) + i);
      const a = WATCHES.indexOf(x[4] as Watch), b = WATCHES.indexOf(x[5] as Watch);
      for (let i = a; i <= b; i++) overrides.push({ months, watch: WATCHES[i], place: x[3] });
    } else if ((x = t.match(/^Months ([IVX]+)–([IVX]+) of Si (\d+): absent\b[^.]*\.$/))) {
      // engine §3.3 from/until: a year-bound absence
      const from = { yearname: `yearname.si${x[3]}`, month: roman(x[1]), day: 1 }, until = { yearname: `yearname.si${x[3]}`, month: roman(x[2]), day: 22 };
      for (const w of WATCHES) overrides.push({ from, until, watch: w, place: "away" });
    } else if ((x = t.match(/^Before (\d+)\/([IVX]+)\/Si (\d+): lodges at `(place\.[a-z0-9_]+)`\.$/))) {
      const written = [1, 8, 15, 22].filter((n) => n < Number(x![1])).pop()!;
      const until = { yearname: `yearname.si${x[3]}`, month: roman(x[2]), day: written };
      for (const w of WATCHES) if (sched[w] === "home") overrides.push({ until, watch: w, place: x[4] });
    } else if ((x = t.match(/^Days (\d+(?:, \d+)*) from month ([IVX]+) of Si (\d+): `(place\.[a-z0-9_]+)` in the (\w+)\b[^.]*\.$/))) {
      overrides.push({ days: daysIn("days " + x[1])!, from: { yearname: `yearname.si${x[3]}`, month: roman(x[2]), day: 1 }, watch: x[5] as Watch, place: x[4] });
    } else if ((x = t.match(/^Days (\d+(?:, \d+)*): (?:rides out|absent)[^.]*absent all day\.$/))) {
      const days = daysIn("days " + x[1])!;
      for (const w of WATCHES) overrides.push({ days, watch: w, place: "away" });
    } else {
      extra.push(`schedule: ${t}`);
      say(`NOTE ${id}: schedule sentence not expressible (year-bound or unclear), kept in note: "${t}"`);
    }
  }
  return { schedule: sched, overrides };
}

function people(): Json[] {
  const doc = readWorld("people.md");
  const mt = tableWith(doc, "Id", "Role", "Sex", "Class", "Leader");
  const summary = new Map(tableWith(doc, "Id", "Name", "Class", "Faction", "Evidence").rows.map((r) => [firstId(r[0], "person")!, r]));
  const out: Json[] = [];
  for (const r of mt.rows) {
    const id = firstId(r[0], "person")!;
    const slug = id.slice("person.".length);
    const sec = section(doc, new RegExp("^### `" + id.replace(".", "\\.") + "`"));
    const heading = sec.split("\n")[0];
    const name = heading.replace(/^### `[^`]+` — /, "").split(", ")[0];
    // the heading's title ("courier and agent"): the words the operator's tools show; `role` is the systems' word
    const title = heading.replace(/^### `[^`]+` — /, "").split(", ").slice(1).join(", ").trim() || undefined;
    const f = fieldTable(sec);
    const sex = r[2] as "m" | "f";
    const [hon, pie, tem] = r[5].split("/").map((n) => Number(n.trim()));
    const hh = r[6].match(/^(\d+) \/ (\d+) \/ (\d+), (\d+), (\d+)$/);
    if (!hh) throw new Error(`${id}: household "${r[6]}"`);
    const father = r[10] === "—" ? null : r[10];
    const sealFormula = r[11] === "—" ? null : r[11].replace(/"/g, "");
    const ns = nameSigns(name.replace(/ the younger$/, ""), sex);
    const extra: string[] = [];
    const { schedule: sched, overrides } = schedule(id, f.get("Schedule")!, extra);
    const homeId = firstId(f.get("Home")!, "place");
    if (!homeId) throw new Error(`${id}: no home place`);
    const sum = summary.get(id)!;
    const faction = sum[3].split(" ")[0];
    const secretText = f.get("Secret")!;
    const secretMark = /^\*\*invented\*\*/.test(secretText) ? "invented" : markOf(sum[4]) === "invented" ? "invented" : "invented";
    const secretBody = plain(secretText.replace(/^\*\*invented\*\*:\s*/, ""));
    const numbered = secretBody.split(/;\s*(?=\(\d+\))/).map((x) => x.replace(/^\(\d+\)\s*/, "").trim());
    const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
    const secretParts = (secretBody.startsWith("(1)") ? numbered : [secretBody]).map(cap);
    const admits = (f.get("Admits, if pressed") ?? "").split(" / ").map((x) => plain(x).trim()).filter(Boolean);
    if (admits.length !== secretParts.length) throw new Error(`${id}: ${secretParts.length} secrets but ${admits.length} "Admits, if pressed" parts`);
    const secrets = secretParts.map((_, i, all) => ({
      id: all.length > 1 ? `${slug}_secret_${i + 1}` : `${slug}_secret`,
      text: admits[i],
      discover: ["talk", "rumour"],
      mark: secretMark,
    }));
    const knowsText = f.get("Knows")!;
    const knows = knowsText === "—" ? [] : splitTop(plain(knowsText), ";").map((t, i) => ({ fact: `fact_${i + 1}`, text: t }));
    const wants = f.get("Wants")!;
    const sexAge = f.get("Sex, age, class")!;
    const evidence = f.get("Evidence")!;
    const mark = markOf(sum[4]);
    const src = citation(evidence);
    const p: Json = {
      id, name, name_signs: ns, father, sex, class: r[3].replace(/`/g, ""), role: r[1].replace(/`/g, ""), ...(title ? { title } : {}),
      home: homeId, faction, leader: r[4] === "yes",
      schedule: Object.fromEntries(WATCHES.map((w) => [w, sched[w]])),
      schedule_overrides: overrides,
      traits: { honesty: hon, piety: pie, temper: tem },
      household: { income_grains: +hh[1], expenses_grains: +hh[2], savings_grains: +hh[3], barley_sila: +hh[4], harvest_income_grains: +hh[5] },
      seal: sealFormula ? { formula: sealFormula, signs: sealSigns(ns, father, sealFormula) } : null,
      secrets,
      weapon: r[7] === "—" ? null : r[7].replace(/`/g, ""),
      flight: r[8].replace(/`/g, ""),
      rebel_associate: r[9] === "yes",
      aims: wants === "—" ? "" : plain(wants),
      knows,
      public: { appearance: plain(f.get("Appearance") ?? (() => { throw new Error(`${id}: no Appearance row`); })()), bio: plain(f.get("Known in the city") ?? (() => { throw new Error(`${id}: no "Known in the city" row`); })()), ...(f.get("Greeting, first meeting") ? { greeting_first: plain(f.get("Greeting, first meeting")!) } : {}) },
      mark,
      ...(src && playerSource(src) ? { source: playerSource(src) } : {}),
      note: noteText([
        `Name and meaning: ${f.get("Name and meaning")}`, `Sex, age, class: ${sexAge}`, `Role: ${f.get("Role")}`, `Secret: ${secretText}`, `Home: ${f.get("Home")}`,
        `Schedule: ${f.get("Schedule")}`, ...extra, `Speech: ${f.get("Speech")}`, `Evidence: ${evidence}`,
      ].join(". ")),
    };
    out.push(p);
  }
  return out;
}

// ---------------------------------------------------------------- services

function services(): Json[] {
  const doc = readWorld("goods.md");
  const ev = new Map(tableWith(doc, "Id", "Service", "Price", "Source").rows.map((r) => [firstId(r[0], "service")!, r]));
  const md = section(doc, /^## Machine data/);
  const t = tableWith(md.slice(md.indexOf("**Services**")), "Id", "`kind`", "Price", "`per`");
  return t.rows.map((r) => {
    const id = firstId(r[0], "service")!;
    const e = ev.get(id);
    const newM = r[0].match(/\(new: ([^;]+); (invented)\)/);
    const s: Json = { id, name: e ? plain(stripParens(e[1])).replace(/, per year$/, "") : plain(newM![1]), kind: r[1].replace(/`/g, ""), per: r[3] };
    s.name = (s.name as string).charAt(0).toUpperCase() + (s.name as string).slice(1);
    const sila = r[2].match(/^(\d+) sila of barley \(`price_sila`\)$/);
    if (sila) s.price_sila = Number(sila[1]);
    else if (/^\d+$/.test(r[2])) s.price_grains = Number(r[2]);
    else throw new Error(`${id}: price "${r[2]}"`);
    if (e) {
      const src = e[3];
      s.mark = /^invented/.test(src) ? "invented" : /^derived/.test(src) ? "inferred" : "attested";
      if (playerSource(plain(src))) s.source = playerSource(plain(src));
      s.note = noteText(`${e[1]}; evidence price: ${e[2]}`);
    } else {
      s.mark = "invented";
      s.note = noteText(`${newM![1]}; new in goods.md machine data`);
    }
    return s;
  });
}

// ---------------------------------------------------------------- calendar

interface Doc { day: number; text: string; mark: string; source: string; spoiler: boolean }

function documented(row: string, spoiler: boolean, id: string): Doc[] {
  if (/^None/.test(row)) return [];
  const chunks: { day: number; text: string }[] = [];
  const re = /\*\*([^*]+)\*\*/g;
  const marks = [...row.matchAll(re)].filter((m) => /^\d+\/[IVX]+/.test(m[1]));
  if (!marks.length) chunks.push({ day: 1, text: row });
  else {
    if (marks[0].index! > 0) chunks.push({ day: 1, text: row.slice(0, marks[0].index).trim() });
    marks.forEach((m, i) => {
      const end = i + 1 < marks.length ? marks[i + 1].index! : row.length;
      const day = playDay(Number(m[1].match(/^(\d+)/)![1]));
      chunks.push({ day, text: row.slice(m.index!, end).trim() });
    });
  }
  // an undated sentence after a dated entry ("Month unknown in Si 10: ...") is its own entry on day 1
  const out: { day: number; text: string }[] = [];
  for (const c of chunks) {
    const k = c.text.search(/\)\.\s+Month unknown/);
    if (k >= 0) { out.push({ day: c.day, text: c.text.slice(0, k + 2) }); out.push({ day: 1, text: c.text.slice(k + 3).trim() }); }
    else out.push(c);
  }
  return out.map((c) => {
    const ev = [...c.text.matchAll(/\(([^()]*(?:attested|inferred|invented)[^()]*)\)/g)].pop();
    const evText = ev ? ev[1] : c.text;
    const mark = markOf(evText);
    let source = evText.includes(" — ") ? evText.slice(evText.indexOf(" — ") + 3) : evText;
    const tab = c.text.match(/\((UET [^;)]*|YOS [^;)]*)/);
    if (tab && !source.includes(tab[1])) source = `${source}; ${tab[1]}`;
    if (c.text.includes("`") || c.text.includes("**")) { /* plain below */ }
    // the player reads the event; its evidence note goes to `source` only
    const text = plain(c.text.replace(/ \(game: [^)]*\)/, "")).replace(/\s*\((?:[^()]*\([^()]*\))*[^()]*\b(?:attested|inferred|invented)\b[^()]*(?:\([^()]*\)[^()]*)*\)/g, "").replace(/\s+\./g, ".").trim();
    return { day: c.day, text, mark, source: playerSource(plain(source)), spoiler };
  }).map((d) => { if (d.text.length === 0) throw new Error(`${id}: empty documented entry`); return d; });
}

/** The player's line for each non-spoiler documented entry: the month's "Heard in the city" parts, in order (calendar.md Machine data). */
function heardInTheCity(docs: Doc[], heard: string | undefined, id: string): Doc[] {
  const shown = docs.filter((d) => !d.spoiler);
  if (!shown.length) return docs;
  const parts = (heard ?? "").split(" / ").map((x) => plain(x).trim()).filter(Boolean);
  if (parts.length !== shown.length) throw new Error(`${id}: ${shown.length} documented entries but ${parts.length} "Heard in the city" parts`);
  let i = 0;
  return docs.map((d) => (d.spoiler ? d : { ...d, text: parts[i++] }));
}

function months(): Json[] {
  const doc = readWorld("calendar.md");
  const md = section(doc, /^## Machine data/);
  const mt = new Map(tableWith(md, "Month", "`season`").rows.map((r) => [roman(r[0]), r]));
  const sec = section(doc, /^## The months/);
  const out: Json[] = [];
  for (const m of sec.matchAll(/^### `(month\.si(\d+)_(\d+))` — /gm)) {
    const id = m[1];
    const year = Number(m[2]), number = Number(m[3]);
    const f = fieldTable(section(sec, new RegExp("^### `" + id.replace(".", "\\.") + "`")));
    const row = mt.get(number)!;
    const flags = row[4] === "—" ? [] : row[4].split(",").map((x) => x.trim());
    const festivals = [{ rite: "rite.new_moon", day: 1 }, { rite: "rite.full_moon", day: 3 }];
    if (row[5] !== "—") for (const x of row[5].matchAll(/`(rite\.[a-z0-9_]+)` @ (\d)/g)) festivals.push({ rite: x[1], day: Number(x[2]) });
    const nameField = f.get("Name")!;
    const name = nameField.split(/ \(|;/)[0].trim();
    const yn = firstId(f.get("Year name")!, "yearname")!;
    out.push({
      id, yearname: yn, number, name,
      season: row[1],
      tags: row[2].split(",").map((x) => x.trim()),
      farm_work: plain(f.get("Farm work")!).replace(/\s*\((?:attested|inferred|invented|speculative)[^)]*\)/g, ""),
      weather_text: plain(f.get("Weather")!).replace(/\s*\((?:attested|inferred|invented|speculative)[^)]*\)/g, ""),
      weather: { rain_bp: Number(row[3]), cold: flags.includes("cold"), hot: flags.includes("hot"), flood: flags.includes("flood"), dust: flags.includes("dust") },
      festivals,
      documented: heardInTheCity(documented(f.get("Documented events")!, year === 12, id), f.get("Heard in the city"), id),
      mark: "inferred",
      source: playerSource("month names attested at Ur only for I, IV and VII, the others conventional; the weather inferred from the modern climate — R1740"),
      note: noteText([
        `Name: ${nameField}`, `Julian: ${f.get("Julian")}`, `Season: ${f.get("Season")}`,
        `River: ${f.get("River")}`, `Foods: ${f.get("Foods")}`, `Rites: ${f.get("Rites")}`,
        `Game events (invented): ${f.get("Game events (invented)")}`, `Rumours: ${f.get("Rumours")}`,
      ].join(". ")),
    });
  }
  return out;
}

const KINGS: [RegExp, string, Token[]][] = [
  [/^yearname\.si(\d+)$/, "samsu_iluna", [{ unlisted: "sa-am-su-i-lu-na" }, "sign.lugal"]],
  [/^yearname\.rimsin2_/, "rim_sin_ii", [{ unlisted: "ri-im-den.zu" }, "sign.lugal"]],
  [/^yearname\.iluni_(\d+)$/, "iluni", [{ unlisted: "i-lu-ni" }]],
];

function yearNames(): Json[] {
  const doc = readWorld("calendar.md");
  const t = tableWith(doc, "Id", "Used on tablets", "Formula (sense)", "Evidence");
  // "the rebel year (Si 9 = 1741)": the Samsu-iluna year of Rim-Sin II's formulas
  const rebelYear = Number(t.rows.map((r) => r[1].match(/rebel year \(Si (\d+)/)).find(Boolean)![1]);
  return t.rows.map((r) => {
    const id = firstId(r[0], "yearname")!;
    const k = KINGS.find(([re]) => re.test(id))!;
    const num = id.match(/(\d+)$/);
    const king = k[1];
    const year = king === "samsu_iluna" || king === "iluni" ? Number(num![1]) : 1;
    // si_equivalent: the Samsu-iluna year and month the name starts; from the dates in "Used on tablets"
    let si: { year: number; month_from: number };
    const dm = r[1].match(/(\d+)\/([IVX]+)(?:\/Si (\d+))?/);
    if (king === "samsu_iluna") si = { year, month_from: 1 };
    else if (king === "rim_sin_ii") si = { year: rebelYear, month_from: roman(dm![2]) };
    else si = { year: Number(dm![3]), month_from: roman(dm![2]) };
    const formula = r[2];
    const shown = formula.match(/shown as "([^"]+)"/i);
    const quoted = formula.match(/^"([^"]+)"/);
    const text = shown ? shown[1] : quoted ? quoted[1] : stripParens(formula).replace(/\s+\.\.\.\s+/g, " … ");
    const ev = r[3];
    return {
      id, king, year, si_equivalent: si, rebel: king !== "samsu_iluna", text: plain(text), signs: k[2],
      mark: markOf(ev), source: playerSource(plain(ev)),
      note: noteText(`Formula: ${formula}. Used on tablets: ${r[1]}. Year-name signs are not given in calendar.md: the king's name as an unlisted token, then LUGAL (stage-1 convention).`),
    };
  });
}

// ---------------------------------------------------------------- scenario

function scenario(): Json {
  const doc = readWorld("protagonist.md");
  const f = fieldTable(section(doc, /^## Machine data/));
  const pf = f.get("`player.name`, `father`")!.match(/^(.+), son of (.+)$/)!;
  const name = pf[1], father = pf[2];
  const allowed = f.get("`player.names_allowed`")!.split(",").map((x) => x.trim());
  const ns = nameSigns(name, "m");
  const sealFormula = f.get("`player.seal`")!.match(/^"([^"]+)"/)![1];
  const start = f.get("`start`")!;
  const goods: { good: string; qty: number }[] = [];
  for (const m of f.get("`start.goods`")!.matchAll(/`((?:good|item)\.[a-z0-9_]+)` (\d+)/g)) goods.push({ good: m[1], qty: Number(m[2]) });
  const store: { good: string; qty: number }[] = [];
  for (const m of f.get("`start.house_store`")!.matchAll(/`((?:good|item)\.[a-z0-9_]+)` (\d+)/g)) store.push({ good: m[1], qty: Number(m[2]) });
  const signsDoc = readWorld("signs.md");
  const tier1 = tables(section(signsDoc, /^## Tier 1/))[0].rows.map((r) => firstId(r[0], "sign")!);
  const tier2 = ids(f.get("`known_signs`")!, "sign");
  const st = f.get("`standing`")!;
  const standing = Object.fromEntries(["ward", "merchants", "temple", "garrison"].map((k) => [k, Number(st.match(new RegExp(k + " (-?\\d+)"))![1])]));
  const carried = f.get("`tablets`, carried")!;
  const notTablets = [
    `tablets carried: ${carried}`,
    `tablets at the house (the basket): ${f.get("`tablets`, at the house (the basket)")}`,
    `tablets pledged to Ili-ippalsam: ${f.get("`tablets`, pledged to Ili-ippalsam")}`,
    `tablets deposited at place.hendursag_chapel: ${f.get("`tablets`, deposited at `place.hendursag_chapel`")}`,
  ];
  return {
    mark: "invented",
    source: "protagonist.md machine data",
    note: noteText(
      "Only the tablet of the king is rendered as a tablet spec. The other starting tablets lack the slot values, days and parties a tablet spec needs (issue #6) and are kept here: " +
      notTablets.join(". ") +
      ".",
    ),
    player: {
      name,
      names_allowed: allowed,
      name_signs: ns,
      names_allowed_signs: Object.fromEntries(allowed.map((n) => [n, nameSigns(n, "m")])),
      names_allowed_meanings: Object.fromEntries(allowed.map((n) => [n, meaningOf(n)])),
      father,
      seal: { formula: sealFormula, signs: sealSigns(ns, father, sealFormula) },
      home: firstId(f.get("`player.home`")!, "place"),
    },
    start: {
      district: firstId(start, "district"),
      place: firstId(start, "place"),
      watch: start.match(/watch `(\w+)`/)![1],
      silver_grains: Number(f.get("`start.silver_grains`")!.match(/^([\d,]+)/)![1].replace(/,/g, "")),
      goods,
      donkey: f.get("`start.donkey`") === "true",
      garments: ids(f.get("`start.garments`")!, "item|good"),
      roof: Number(f.get("`start.roof`")!.match(/^(\d+)/)![1]),
      house_store: store,
    },
    known_signs: [...tier1, ...tier2],
    tablets: [
      {
        template: "tablet.kings_tablet",
        slots: { holder: "player", father, cargo: "good.tin" },
        date: { yearname: "yearname.si10", month: roman(carried.match(/([IVX]+)\/Si 10/)![1]), day: 15 },
        holder: "player",
        kept: "carried",
        envelope: { present: true, intact: true },
        condition: "intact",
        sealed_by: [{ formula: "servant of Samsu-iluna" }],
      },
    ],
    household: ids(f.get("`household`")!, "person"),
    standing,
  };
}

// ---------------------------------------------------------------- main

const ALL = ["districts", "places", "people", "services", "months", "year_names", "scenario"] as const;
const want = process.argv.slice(2).length ? process.argv.slice(2) : [...ALL];
const counts: string[] = [];
const ppl = people();
for (const k of want) {
  let v: unknown;
  switch (k) {
    case "districts": v = districts(); break;
    case "places": v = places(ppl); break;
    case "people": v = ppl; break;
    case "services": v = services(); break;
    case "months": v = months(); break;
    case "year_names": v = yearNames(); break;
    case "scenario": v = scenario(); break;
    default: throw new Error(`unknown kind ${k} (one of ${ALL.join(", ")})`);
  }
  writeData(`${k}.json`, v);
  counts.push(`${k}: ${Array.isArray(v) ? v.length : 1}`);
}
for (const n of notes) console.log(n);
console.log(`wrote ${counts.join(", ")}`);
