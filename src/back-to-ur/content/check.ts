// check-content (docs/engine/README.md §3.18): ten checks over a content directory.
// Output lines: `ERROR|WARN <file> <id> <field>: <message>`, then
// `checked <F> files, <N> entities: <E> errors, <W> warnings`.

import { buildIndex } from "../engine/content_index.ts";
import { monthId, WATCHES, type Watch } from "../engine/calendar.ts";
import { isTrigger, TRIGGERS } from "../engine/triggers.ts";
import { renderTablet } from "../engine/tablet_render.ts";
import { DOMAIN_TOKEN_RE } from "../engine/leak.ts";
import { DOMAIN_IDS, CONTENT_FILES, type ContentSet, type DomainId, type RemedyKind, type ContentKind } from "../engine/types/content.ts";
import { DEFAULT_CONTENT_DIR, loadContent, type CheckName, type Problem } from "./loader.ts";
import { glyphFor } from "./unicode.ts";
import { buildBundle } from "./bundle.ts";
import { checkArtifacts, webArtifactsDir } from "./artifact-check.ts";
// the district grid's place regions and door fronts, as the client draws them (pure; #54)
import { idx as cellIdx, parseDistrict } from "../web/src/map/grid.ts";
import { newGame } from "../engine/newgame.ts";
import { townWhere } from "../engine/schedule.ts";
import { dateOfDay, dayOfDate, romanMonth } from "../engine/calendar.ts";

export const CHECK_NAMES: CheckName[] = ["schema", "references", "unicode", "maps", "schedules", "marks", "goods", "templates", "jobs", "coverage", "townspeople", "artifacts"];

export interface CheckReport {
  files: number;
  entities: number;
  counts: Record<string, number>;
  errors: Problem[];
  warnings: Problem[];
  checks: Record<CheckName, { checked: number; errors: number }>;
}

export const formatProblem = (p: Problem) => `${p.level} ${p.file} ${p.id} ${p.field}: ${p.message}`;
export const summaryLine = (r: CheckReport) =>
  `checked ${r.files} files, ${r.entities} entities: ${r.errors.length} errors, ${r.warnings.length} warnings`;

/** §14.4: the domain each remedy kind may touch. */
export const REMEDY_KIND_DOMAIN: Record<RemedyKind, DomainId | null> = {
  personal_offering: "personal_god",
  kispum: "family_dead",
  purification: "sickness_enki",
  divination: "dreams_ningal",
  dream_reading: "dreams_ningal",
  offering: null,
  other: null,
};
/** §14.4: amulets and their domains. */
export const AMULET_DOMAIN: Record<string, DomainId> = {
  "item.amulet_lamma": "personal_god",
  "item.amulet_enki": "sickness_enki",
  "item.amulet_dead": "family_dead",
};
/** §3.8 deferred words: never given a sign id or a code point. */
export const DEFERRED_WORDS = ["KIŠIB", "ŠÁM", "KAM", "DI.KU₅", "NA₄"];
const FORTUNE_ROWS = ["F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "N1", "dream_good", "dream_bad"];
const SLOT_RE = /\{([a-z0-9_]+)\}/g;

class Collector {
  errors: Problem[] = [];
  warnings: Problem[] = [];
  checks = Object.fromEntries(CHECK_NAMES.map((n) => [n, { checked: 0, errors: 0 }])) as CheckReport["checks"];
  err(check: CheckName, file: string, id: string, field: string, message: string) {
    this.errors.push({ level: "ERROR", file, id, field, message, check });
    this.checks[check].errors++;
  }
  warn(check: CheckName, file: string, id: string, field: string, message: string) {
    this.warnings.push({ level: "WARN", file, id, field, message, check });
  }
  count(check: CheckName, n = 1) {
    this.checks[check].checked += n;
  }
}

const F = CONTENT_FILES;

export function checkContent(dir?: string): CheckReport {
  const { content, problems, raw } = loadContent(dir);
  const c = new Collector();
  // 1. schema
  c.count("schema", Object.keys(CONTENT_FILES).length);
  for (const p of problems) c.err("schema", p.file, p.id, p.field, p.message);
  const schemaBroken = new Set(problems.map((p) => p.file));
  const ok = (k: ContentKind) => raw[k] !== undefined && !schemaBroken.has(CONTENT_FILES[k]);
  const allOk = (Object.keys(CONTENT_FILES) as ContentKind[]).every(ok);

  checkReferences(c, content, ok);
  checkUnicode(c, content, ok);
  if (ok("districts") && ok("legend") && ok("places")) checkMaps(c, content);
  if (ok("people")) checkSchedules(c, content);
  checkMarks(c, content, ok);
  if (ok("goods")) checkGoods(c, content);
  if (ok("tablet_templates") && ok("signs")) checkTemplates(c, content);
  if (ok("jobs")) checkJobs(c, content);
  if (allOk) checkCoverage(c, content);
  if (ok("townspeople") && ok("spots") && ok("people") && ok("places") && ok("districts") && ok("legend")) checkTownspeople(c, content);
  // 12. artifacts (§3.22), when artifacts.json is present
  if (content.artifacts) {
    c.count("artifacts", content.artifacts.length);
    const ids = new Set<string>();
    for (const v of Object.values(raw)) if (Array.isArray(v)) for (const e of v) if (e && typeof e.id === "string") ids.add(e.id);
    for (const p of checkArtifacts(content.artifacts, webArtifactsDir(dir ?? DEFAULT_CONTENT_DIR), ids)) {
      if (p.level === "ERROR") c.err("artifacts", "artifacts.json", p.id, p.field, p.message);
      else c.warn("artifacts", "artifacts.json", p.id, p.field, p.message);
    }
  }

  const counts = {} as Record<string, number>;
  for (const k of Object.keys(CONTENT_FILES) as ContentKind[]) {
    const v = raw[k];
    counts[k] = Array.isArray(v) ? v.length : k === "legend" && v && typeof v === "object" ? Object.keys(v).length : v ? 1 : 0;
  }
  const entities = Object.values(counts).reduce((a, b) => a + b, 0);
  return { files: Object.keys(CONTENT_FILES).length, entities, counts, errors: c.errors, warnings: c.warnings, checks: c.checks };
}

// ---------- 2. references ----------

function checkReferences(c: Collector, s: ContentSet, ok: (k: ContentKind) => boolean): void {
  const seen = new Map<string, string>();
  const kinds: [ContentKind, { id: string }[]][] = [
    ["districts", s.districts], ["places", s.places], ["people", s.people], ["goods", s.goods], ["services", s.services],
    ["months", s.months], ["rites", s.rites], ["year_names", s.year_names], ["signs", s.signs],
    ["tablet_templates", s.tablet_templates], ["jobs", s.jobs], ["codex", s.codex], ["laws", s.laws], ["powers", s.powers],
    ["remedies", s.remedies], ["events", s.events], ["rumours", s.rumours], ["lessons", s.lessons],
    ["townspeople", s.townspeople], ["spots", s.spots],
  ];
  for (const [k, list] of kinds) {
    if (!ok(k)) continue;
    for (const e of list) {
      c.count("references");
      const prev = seen.get(e.id);
      if (prev) c.err("references", F[k], e.id, "id", `duplicate id "${e.id}" (also in ${prev})`);
      else seen.set(e.id, F[k]);
    }
  }
  const idx = buildIndex(s);
  const has = (id: string) => seen.has(id);
  const kindOf = (id: string) => id.split(".")[0];
  const ref = (file: string, owner: string, field: string, id: string | null | undefined, kind: string, allowed: string[] = []) => {
    if (id === null || id === undefined || allowed.includes(id)) return;
    if (!has(id) || !kind.split("|").some((k) => kindOf(id) === k)) c.err("references", file, owner, field, `unknown ${kind.replace(/\|/g, " or ")} "${id}"`);
  };
  const signRef = (file: string, owner: string, field: string, t: unknown) => {
    if (typeof t === "string" && !t.startsWith("{")) ref(file, owner, field, t, "sign");
  };
  const dateRef = (file: string, owner: string, field: string, d: { yearname?: string } | undefined) => {
    if (d && d.yearname) ref(file, owner, field, d.yearname, "yearname");
  };
  const triggerRef = (file: string, owner: string, field: string, t: string) => {
    if (!isTrigger(t)) c.err("references", file, owner, field, `"${t}" is not a §16 trigger`);
    else {
      const target = t.includes(":") ? t.slice(t.indexOf(":") + 1) : null;
      if (target) ref(file, owner, field, target, t.startsWith("first_enter:") ? "place" : "person");
    }
  };
  if (ok("districts")) for (const d of s.districts) {
    for (const [letter, p] of Object.entries(d.places)) {
      ref(F.districts, d.id, `places.${letter}`, p, "place");
      const pl = idx.places.get(p);
      if (pl && (pl.district !== d.id || pl.letter !== letter)) c.err("references", F.districts, d.id, `places.${letter}`, `place "${p}" says it is ${pl.district} letter ${pl.letter}`);
    }
    d.exits.forEach((e, i) => ref(F.districts, d.id, `exits[${i}].to`, e.to, "district"));
  }
  if (ok("places")) for (const p of s.places) {
    ref(F.places, p.id, "district", p.district, "district");
    const d = idx.districts.get(p.district);
    if (d && d.places[p.letter] !== p.id) c.err("references", F.places, p.id, "letter", `${p.district} does not map letter ${p.letter} to this place`);
    p.who.forEach((w) => ref(F.places, p.id, "who", w, "person"));
    ref(F.places, p.id, "owner", p.owner, "person");
    const t = p.terms ?? {};
    ref(F.places, p.id, "terms.keeper", t.keeper, "person");
    (t.goods ?? []).forEach((g) => ref(F.places, p.id, "terms.goods", g.good, "good|item"));
    (t.hire ?? []).forEach((h) => ref(F.places, p.id, "terms.hire", h, "service"));
    (t.remedies ?? []).forEach((r) => ref(F.places, p.id, "terms.remedies", r, "remedy"));
    const needs: [string, boolean, string][] = [
      ["buy", !!t.goods, "goods"], ["sell", !!t.goods, "goods"], ["consult", !!(t.healer || t.remedies), "healer or remedies"],
      ["learn", !!(t.school || p.who.some((w) => ["scribe", "tutor"].includes(idx.people.get(w)?.role ?? ""))), "school or a tutor in who"],
      ["swear", !!t.court, "court"], ["hire", !!t.hire, "hire"], ["offer", !!t.remedies, "remedies"],
    ];
    for (const [verb, present, term] of needs) if (p.actions.includes(verb as never) && !present) c.err("references", F.places, p.id, "actions", `verb ${verb} needs the term ${term}`);
  }
  if (ok("people")) for (const p of s.people) {
    ref(F.people, p.id, "home", p.home, "place");
    p.name_signs.forEach((t) => signRef(F.people, p.id, "name_signs", t));
    p.seal?.signs.forEach((t) => signRef(F.people, p.id, "seal.signs", t));
    ref(F.people, p.id, "weapon", p.weapon, "good|item");
    for (const [w, pl] of Object.entries(p.schedule)) ref(F.people, p.id, `schedule.${w}`, pl, "place", ["home", "away"]);
    p.schedule_overrides.forEach((o, i) => {
      ref(F.people, p.id, `schedule_overrides[${i}].place`, o.place, "place", ["home", "away"]);
      dateRef(F.people, p.id, `schedule_overrides[${i}].from`, o.from);
      dateRef(F.people, p.id, `schedule_overrides[${i}].until`, o.until);
    });
  }
  if (ok("months")) for (const m of s.months) {
    ref(F.months, m.id, "yearname", m.yearname, "yearname");
    m.festivals.forEach((f) => ref(F.months, m.id, "festivals", f.rite, "rite"));
  }
  if (ok("rites")) for (const r of s.rites) {
    ref(F.rites, r.id, "deity", r.deity, "power");
    if (Array.isArray(r.places)) r.places.forEach((p) => ref(F.rites, r.id, "places", p, "place|district"));
  }
  if (ok("year_names")) for (const y of s.year_names) y.signs.forEach((t) => signRef(F.year_names, y.id, "signs", t));
  if (ok("signs")) for (const sg of s.signs) (sg.unit_seq ?? []).forEach((t) => ref(F.signs, sg.id, "unit_seq", t, "sign"));
  if (ok("tablet_templates")) for (const t of s.tablet_templates) t.lines.forEach((l, i) => l.signs.forEach((x) => signRef(F.tablet_templates, t.id, `lines[${i}].signs`, x)));
  if (ok("jobs")) for (const j of s.jobs) {
    ref(F.jobs, j.id, "giver", j.giver, "person");
    if (j.claim?.against && !j.claim.against.startsWith("role:")) ref(F.jobs, j.id, "claim.against", j.claim.against, "person");
    ref(F.jobs, j.id, "claim.subject", j.claim?.subject ?? null, "person|good|item|place");
    ref(F.jobs, j.id, "template", j.template ?? null, "tablet");
    (j.laws ?? []).forEach((l) => ref(F.jobs, j.id, "laws", l, "law"));
    (j.marks ?? []).forEach((m) => ref(F.jobs, j.id, "marks", m, "person|place"));
    (j.clues ?? []).forEach((cl, i) => ref(F.jobs, j.id, `clues[${i}].target`, cl.target, "person|place|tablet"));
    if (j.reward && "goods" in j.reward) j.reward.goods.forEach((g) => ref(F.jobs, j.id, "reward.goods", g.good, "good|item"));
    if (j.available) {
      dateRef(F.jobs, j.id, "available.from", j.available.from);
      dateRef(F.jobs, j.id, "available.until", j.available.until);
      ref(F.jobs, j.id, "available.district", j.available.district, "district");
    }
    if (j.offer_on) triggerRef(F.jobs, j.id, "offer_on", j.offer_on);
  }
  if (ok("codex")) for (const e of s.codex) if (!["start", "ask", "ending"].includes(e.unlock)) triggerRef(F.codex, e.id, "unlock", e.unlock);
  if (ok("powers")) for (const p of s.powers) p.places.forEach((pl) => ref(F.powers, p.id, "places", pl, "place"));
  if (ok("remedies")) for (const r of s.remedies) {
    ref(F.remedies, r.id, "deity", r.deity, "power");
    (r.places ?? []).forEach((p) => ref(F.remedies, r.id, "places", p, "place"));
    r.cost.goods.forEach((g) => ref(F.remedies, r.id, "cost.goods", g.good, "good|item"));
  }
  if (ok("events")) for (const e of s.events) {
    ref(F.events, e.id, "where", e.where ?? null, "place|district");
    dateRef(F.events, e.id, "date", e.date);
    if (typeof e.effect === "object" && "price_shock" in e.effect) ref(F.events, e.id, "effect", e.effect.price_shock.good, "good|item");
    if (typeof e.effect === "object" && "unlock_codex" in e.effect) ref(F.events, e.id, "effect", e.effect.unlock_codex, "codex");
  }
  if (ok("rumours")) for (const r of s.rumours) {
    ref(F.rumours, r.id, "about", r.about, "person|place");
    dateRef(F.rumours, r.id, "from", r.from);
  }
  if (ok("lessons")) for (const l of s.lessons) {
    triggerRef(F.lessons, l.id, "trigger", l.trigger);
    if (l.speaker.startsWith("person.")) ref(F.lessons, l.id, "speaker", l.speaker, "person");
    l.codex.forEach((x) => ref(F.lessons, l.id, "codex", x, "codex"));
  }
  if (ok("scenario")) {
    const sc = s.scenario;
    const file = F.scenario;
    ref(file, "scenario", "player.home", sc.player.home, "place");
    sc.player.name_signs.forEach((t) => signRef(file, "scenario", "player.name_signs", t));
    for (const [n, signs] of Object.entries(sc.player.names_allowed_signs ?? {})) {
      if (!sc.player.names_allowed.includes(n)) c.err("references", file, "scenario", "player.names_allowed_signs", `"${n}" is not in names_allowed`);
      signs.forEach((t) => signRef(file, "scenario", "player.names_allowed_signs", t));
    }
    sc.player.seal.signs.forEach((t) => signRef(file, "scenario", "player.seal.signs", t));
    ref(file, "scenario", "start.district", sc.start.district, "district");
    ref(file, "scenario", "start.place", sc.start.place, "place");
    const sp = sc.start.place ? idx.places.get(sc.start.place) : null;
    if (sp && sp.district !== sc.start.district) c.err("references", file, "scenario", "start.place", `${sc.start.place} is not in ${sc.start.district}`);
    [...sc.start.goods, ...sc.start.house_store].forEach((g) => ref(file, "scenario", "start.goods", g.good, "good|item"));
    sc.start.garments.forEach((g) => ref(file, "scenario", "start.garments", g, "good|item"));
    sc.known_signs.forEach((k) => ref(file, "scenario", "known_signs", k, "sign"));
    sc.household.forEach((h) => ref(file, "scenario", "household", h, "person"));
    sc.tablets.forEach((t, i) => {
      ref(file, "scenario", `tablets[${i}].template`, t.template, "tablet");
      dateRef(file, "scenario", `tablets[${i}].date`, t.date);
      ref(file, "scenario", `tablets[${i}].holder`, t.holder, "person", ["player"]);
      ref(file, "scenario", `tablets[${i}].at`, t.at, "place");
      (t.witnesses ?? []).forEach((w) => ref(file, "scenario", `tablets[${i}].witnesses`, w, "person"));
      (t.sealed_by ?? []).forEach((w) => typeof w === "string" && ref(file, "scenario", `tablets[${i}].sealed_by`, w, "person", ["player"]));
      Object.values(t.parties ?? {}).forEach((w) => ref(file, "scenario", `tablets[${i}].parties`, w, "person", ["player"]));
      if ((t.kept === "chapel" || t.kept === "person") && !t.at) c.err("references", file, "scenario", `tablets[${i}].at`, `a tablet kept at a ${t.kept} needs "at"`);
    });
  }
}

// ---------- 3. unicode ----------

function checkUnicode(c: Collector, s: ContentSet, ok: (k: ContentKind) => boolean): void {
  if (!ok("signs")) return;
  const bundle = buildBundle(s);
  const bundled = new Map((bundle.signs as { id: string; glyph: string }[]).map((x) => [x.id, x.glyph]));
  for (const sg of s.signs) {
    c.count("unicode");
    const g = glyphFor(sg.unicode_names);
    for (const e of g.errors) c.err("unicode", F.signs, sg.id, "unicode_names", e);
    if (g.errors.length === 0 && bundled.get(sg.id) !== g.glyph) c.err("unicode", F.signs, sg.id, "glyph", "the bundled glyph differs from the resolved characters");
    const tr = sg.translit.toUpperCase();
    if (DEFERRED_WORDS.some((w) => w.toUpperCase() === tr)) c.err("templates", F.signs, sg.id, "translit", `deferred word ${sg.translit} must not have a sign id`);
  }
}

// ---------- 4. maps ----------

function checkMaps(c: Collector, s: ContentSet): void {
  const idx = buildIndex(s);
  for (const d of s.districts) {
    c.count("maps");
    const e = (field: string, msg: string) => c.err("maps", F.districts, d.id, field, msg);
    const width = d.map[0]?.length ?? 0;
    let ragged = false;
    d.map.forEach((row, y) => {
      if (row.length !== width) { e("map", `row ${y} has width ${row.length}, not ${width}`); ragged = true; }
    });
    if (width < 16 || width > 96) e("map", `width ${width} outside 16–96`);
    if (d.map.length < 12 || d.map.length > 64) e("map", `height ${d.map.length} outside 12–64`);
    if (ragged) continue;
    const exitDigits = new Map(d.exits.map((x) => [x.digit, x]));
    const at = (x: number, y: number) => (y >= 0 && y < d.map.length && x >= 0 && x < width ? d.map[y][x] : undefined);
    const used = new Set<string>();
    d.map.forEach((row, y) => [...row].forEach((ch, x) => {
      used.add(ch);
      if (s.legend[ch] || d.places[ch] || exitDigits.has(ch)) return;
      e("map", `character "${ch}" at (${x}, ${y}) is not in the legend, places or exits`);
    }));
    for (const letter of Object.keys(d.places)) if (!used.has(letter)) e(`places.${letter}`, `place letter ${letter} is not on the map`);
    for (const x of d.exits) {
      if (!used.has(x.digit)) e("exits", `exit digit ${x.digit} is not on the map`);
      if (at(x.at[0], x.at[1]) !== x.digit) e("exits", `exit ${x.digit} at (${x.at[0]}, ${x.at[1]}) does not hold its digit`);
      const other = idx.districts.get(x.to);
      const back = other?.exits.find((o) => o.digit === x.to_digit);
      if (other && (!back || back.to !== d.id || back.to_digit !== x.digit || (back.mode ?? "walk") !== (x.mode ?? "walk") || (back.moments ?? 6) !== (x.moments ?? 6))) {
        e("exits", `exit ${x.digit} to ${x.to} exit ${x.to_digit} is not symmetric (same mode and moments both ways)`);
      }
    }
    // reachability: every place letter and exit from every exit, over walk yes|slow (and letters, digits)
    const passable = (ch: string | undefined) =>
      ch !== undefined && (exitDigits.has(ch) || !!d.places[ch] || ["yes", "slow"].includes(s.legend[ch]?.walk ?? ""));
    const targets: [string, number, number][] = [];
    d.map.forEach((row, y) => [...row].forEach((ch, x) => { if (d.places[ch] || exitDigits.has(ch)) targets.push([ch, x, y]); }));
    for (const ex of d.exits) {
      const [sx, sy] = ex.at;
      if (at(sx, sy) !== ex.digit) continue;
      const seen = new Set<string>([`${sx},${sy}`]);
      const queue: [number, number][] = [[sx, sy]];
      while (queue.length) {
        const [x, y] = queue.shift()!;
        for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const nx = x + dx, ny = y + dy, k = `${nx},${ny}`;
          if (!seen.has(k) && passable(at(nx, ny))) { seen.add(k); queue.push([nx, ny]); }
        }
      }
      for (const [ch, x, y] of targets) if (!seen.has(`${x},${y}`)) e("map", `${d.places[ch] ?? `exit ${ch}`} at (${x}, ${y}) is unreachable from exit ${ex.digit}`);
    }
  }
  // the district graph is connected by walk exits
  if (s.districts.length > 0) {
    const seen = new Set([s.districts[0].id]);
    const queue = [s.districts[0].id];
    while (queue.length) {
      const d = idx.districts.get(queue.shift()!);
      for (const x of d?.exits ?? []) if ((x.mode ?? "walk") === "walk" && !seen.has(x.to) && idx.districts.has(x.to)) { seen.add(x.to); queue.push(x.to); }
    }
    for (const d of s.districts) if (!seen.has(d.id)) c.err("maps", F.districts, d.id, "exits", "not connected to the other districts by walk exits");
  }
}

// ---------- 5. schedules ----------

function checkSchedules(c: Collector, s: ContentSet): void {
  const watches = ["dawn", "morning", "midday", "afternoon", "evening", "night"];
  for (const p of s.people) {
    c.count("schedules");
    for (const w of watches) if (!(w in p.schedule)) c.err("schedules", F.people, p.id, "schedule", `watch ${w} missing`);
  }
}

// ---------- 6. marks ----------

function checkMarks(c: Collector, s: ContentSet, ok: (k: ContentKind) => boolean): void {
  const need = (file: string, id: string, field: string, x: { mark?: string; source?: string }) => {
    c.count("marks");
    if ((x.mark === "attested" || x.mark === "inferred") && !(x.source && x.source.trim())) {
      c.err("marks", file, id, field, `required for mark ${x.mark}`);
    }
  };
  const arrays: ContentKind[] = ["districts", "places", "people", "goods", "services", "months", "rites", "year_names", "signs", "tablet_templates", "jobs", "codex", "laws", "powers", "remedies", "events", "rumours", "lessons"];
  for (const k of arrays) {
    if (!ok(k)) continue;
    for (const e of s[k] as unknown as { id: string; mark: string; source?: string }[]) need(F[k], e.id, "source", e);
  }
  if (ok("legend")) for (const [ch, e] of Object.entries(s.legend)) need(F.legend, JSON.stringify(ch), "source", e);
  if (ok("months")) for (const m of s.months) m.documented.forEach((d, i) => need(F.months, m.id, `documented[${i}].source`, d));
  if (ok("scenario") && s.scenario.mark) need(F.scenario, "scenario", "source", s.scenario);
}

// ---------- 7. goods ----------

function checkGoods(c: Collector, s: ContentSet): void {
  for (const g of s.goods) {
    c.count("goods");
    if (g.seasonal.length !== 12) c.err("goods", F.goods, g.id, "seasonal", `${g.seasonal.length} values, not 12`);
    const want = AMULET_DOMAIN[g.id];
    if (g.amulet && want && g.amulet.domain !== want) c.err("goods", F.goods, g.id, "amulet.domain", `domain ${g.amulet.domain} does not match §14.4 (${want})`);
  }
  const barley = s.goods.find((g) => g.id === "good.barley");
  const anchor = [400, 400, 400, 400, 400, 660, 660, 660, 660, 660, 660, 660];
  if (!barley) c.warn("goods", F.goods, "good.barley", "-", "barley anchor: good.barley is missing");
  else if (barley.base_price_grains !== 180 || barley.price_qty !== 300 || JSON.stringify(barley.seasonal) !== JSON.stringify(anchor)) {
    c.warn("goods", F.goods, "good.barley", "base_price_grains", "barley anchor: expected 180 grains per 300 sila, seasonal 400 in I–V and 660 in VI–XII (§3.4)");
  }
}

// ---------- 8. templates ----------

function checkTemplates(c: Collector, s: ContentSet): void {
  const builtins = ["day", "month", "yearname"];
  for (const t of s.tablet_templates) {
    c.count("templates");
    const declared = new Set([...Object.keys(t.slots), ...builtins]);
    t.lines.forEach((l, i) => {
      const used = [...l.translit.matchAll(SLOT_RE), ...l.translation.matchAll(SLOT_RE)].map((m) => m[1]);
      for (const x of l.signs) if (typeof x === "string" && x.startsWith("{")) used.push(x.slice(1, -1));
      for (const u of new Set(used)) if (!declared.has(u)) c.err("templates", F.tablet_templates, t.id, `lines[${i}]`, `slot {${u}} is not declared`);
      const words = l.translit.split(/\s+/);
      const unlisted = l.signs.filter((x): x is { unlisted: string } => typeof x === "object").map((x) => x.unlisted.toUpperCase());
      for (const w of DEFERRED_WORDS) {
        if (words.some((x) => x.toUpperCase() === w.toUpperCase()) && !unlisted.includes(w.toUpperCase())) {
          c.err("templates", F.tablet_templates, t.id, `lines[${i}].signs`, `deferred word ${w} has no unlisted token (it must never have a sign id)`);
        }
      }
    });
  }
}

// ---------- 9. jobs ----------

function checkJobs(c: Collector, s: ContentSet): void {
  const idx = buildIndex(s);
  for (const j of s.jobs) {
    c.count("jobs");
    const e = (field: string, msg: string) => c.err("jobs", F.jobs, j.id, field, msg);
    if (j.mode === "errand") {
      if (!j.goal) e("goal", "errand has no goal");
      continue;
    }
    const w = j.truth_weights;
    if (!w) { e("truth_weights", "missing"); continue; }
    const sum = w.sound + w.void + w.false;
    if (sum !== 1000) e("truth_weights", `weights sum to ${sum}, not 1000`);
    if (j.mode === "debt") {
      if (w.void > 0 && !(j.void_reasons ?? []).length) e("void_reasons", "a debt job with void weight needs at least one void reason");
      if (w.false > 0 && !(j.false_kinds ?? []).length) e("false_kinds", "a debt job with false weight needs at least one false kind");
      const tpl = j.template ? idx.templates.get(j.template) : undefined;
      if (!tpl) e("template", "a debt job needs a template");
      else {
        if (!tpl.lines.some((l) => l.fact === "party")) e("template", `${tpl.id} has no party line`);
        if (!tpl.lines.some((l) => l.fact === "sum")) e("template", `${tpl.id} has no sum line`);
      }
    }
    if (j.mode === "scripted") {
      const live = (["sound", "void", "false"] as const).filter((v) => w[v] > 0);
      for (const v of live) {
        if (!j.variants?.[v]) e("variants", `no variant text for ${v}`);
        if (!(j.clues ?? []).some((cl) => cl.texts[v] || cl.texts.all)) e("clues", `no clue for ${v}`);
      }
      // §3.9: a careful player can tell the variants apart — every pair differs in at least one row
      const said = (cl: NonNullable<typeof j.clues>[number], v: string) => (cl.texts as Record<string, string | undefined>)[v] ?? cl.texts.all ?? "";
      for (let a = 0; a < live.length; a++) for (let b = a + 1; b < live.length; b++) {
        if (!(j.clues ?? []).some((cl) => said(cl, live[a]) !== said(cl, live[b]))) e("clues", `no clue tells ${live[a]} from ${live[b]}`);
      }
    }
    if (j.tablet_date && !j.template) e("tablet_date", "no template for a tablet date");
    // §3.9, §18.1: the giver must be met in available.district at some watch
    const d = j.available?.district;
    if (d && !giverMeetable(idx, j.giver, d)) e("available.district", `the giver ${j.giver} is never where he can be met in ${d}`);
  }
}

/** Whether a person's schedule (any watch, any override) puts him where the player can meet him in a district (§5.4). */
function giverMeetable(idx: ReturnType<typeof buildIndex>, personId: string, district: string): boolean {
  const p = idx.people.get(personId);
  if (!p) return false;
  const at = (where: string, watch: Watch): boolean => {
    const placeId = where === "home" ? p.home : where;
    const place = idx.places.get(placeId);
    if (!place || place.district !== district) return false;
    return place.open.includes(watch) || !(place.who.includes(personId) || p.home === placeId);
  };
  if (WATCHES.some((w) => at(p.schedule[w], w))) return true;
  return p.schedule_overrides.some((o) => at(o.place, o.watch));
}

// ---------- 10. coverage ----------

function checkCoverage(c: Collector, s: ContentSet): void {
  const idx = buildIndex(s);
  const cov = (file: string, id: string, field: string, msg: string) => c.err("coverage", file, id, field, msg);
  for (const row of FORTUNE_ROWS) {
    c.count("coverage");
    const n = s.events.filter((e) => e.kind === "fortune" && e.row === row).length;
    if (n < 2) cov(F.events, row, "row", `fortune row ${row} has ${n} text${n === 1 ? "" : "s"}, needs at least 2`);
  }
  const lessonTriggers = new Set(s.lessons.map((l) => l.trigger));
  for (const l of s.lessons) {
    c.count("coverage");
    if (s.lessons.filter((x) => x.trigger === l.trigger).length > 1) cov(F.lessons, l.id, "trigger", `more than one lesson for trigger ${l.trigger}`);
  }
  const silent = TRIGGERS.filter((t) => !lessonTriggers.has(t));
  if (silent.length) c.warn("coverage", F.lessons, "-", "trigger", `triggers without a lesson (silent): ${silent.join(", ")}`);
  c.count("coverage");
  const coda = idx.codex.get("codex.coda");
  if (!coda) cov(F.codex, "codex.coda", "-", "codex.coda is missing");
  else if (!coda.spoiler || coda.unlock !== "ending") cov(F.codex, "codex.coda", "spoiler", "codex.coda must be a spoiler unlocked at the ending");
  for (const e of s.codex) if (e.spoiler && e.unlock !== "ending") cov(F.codex, e.id, "unlock", "a spoiler entry must unlock at the ending");
  // months: every month from VIII Si 10 to III Si 12 (§3.5)
  for (let k = 7; k < 27; k++) {
    const year = 10 + Math.floor(k / 12), number = (k % 12) + 1, id = monthId(year, number);
    c.count("coverage");
    const m = idx.months.get(id);
    if (!m) cov(F.months, id, "-", `${id} is missing`);
    else if (m.number !== number) cov(F.months, id, "number", `expected ${number}`);
  }
  // year names (§3.6)
  c.count("coverage");
  for (const y of [10, 11, 12]) if (!s.year_names.some((x) => x.king === "samsu_iluna" && x.year === y)) cov(F.year_names, `si${y}`, "-", `the Samsu-iluna year ${y} name is missing`);
  if (!s.year_names.some((x) => x.king === "iluni")) cov(F.year_names, "-", "-", "the Iluni year name is missing");
  if (s.year_names.filter((x) => x.king === "rim_sin_ii").length < 2) cov(F.year_names, "-", "-", "both Rim-Sin II formulas are required");
  // remedy domains (§14.4)
  for (const r of s.remedies) {
    c.count("coverage");
    const want = REMEDY_KIND_DOMAIN[r.kind];
    if (r.domain !== want) cov(F.remedies, r.id, "domain", `domain ${r.domain} does not match §14.4 (${want})`);
    if ((r.kind === "divination" || r.kind === "dream_reading") && !(r.answers?.some((a) => a.valence === "favourable") && r.answers?.some((a) => a.valence === "unfavourable"))) {
      cov(F.remedies, r.id, "answers", "divination needs at least one favourable and one unfavourable answer");
    }
  }
  // domain ids appear only in remedy.domain and good.amulet.domain (§17.5)
  const domainRe = DOMAIN_TOKEN_RE;
  const scan = (file: string, list: { id: string }[], strip?: (e: any) => any) => {
    for (const e of list) {
      const text = JSON.stringify(strip ? strip(e) : e);
      const m = domainRe.exec(text);
      if (m) cov(file, e.id, "-", `domain id ${m[1]} may appear only in remedy.domain and good.amulet.domain`);
    }
  };
  const kinds: [string, { id: string }[]][] = [
    [F.districts, s.districts], [F.places, s.places], [F.people, s.people], [F.services, s.services], [F.months, s.months],
    [F.rites, s.rites], [F.year_names, s.year_names], [F.signs, s.signs], [F.tablet_templates, s.tablet_templates], [F.jobs, s.jobs],
    [F.codex, s.codex], [F.laws, s.laws], [F.powers, s.powers], [F.events, s.events], [F.rumours, s.rumours], [F.lessons, s.lessons],
  ];
  for (const [file, list] of kinds) scan(file, list);
  scan(F.goods, s.goods, (g) => ({ ...g, amulet: g.amulet ? { ...g.amulet, domain: null } : g.amulet }));
  scan(F.remedies, s.remedies, (r) => ({ ...r, domain: null }));
  scan(F.scenario, [{ id: "scenario", ...s.scenario }]);
  // the scenario's tablets render (§3.18 check 10)
  const sc = s.scenario;
  sc.tablets.forEach((t, i) => {
    c.count("coverage");
    const tpl = idx.templates.get(t.template);
    if (!tpl) return;
    const r = renderTablet(idx, tpl, t.slots, t.date, { name: sc.player.name, name_signs: sc.player.name_signs });
    for (const msg of r.errors) cov(F.scenario, "scenario", `tablets[${i}]`, msg);
  });
  // names allowed at New game (§3.16)
  if (!sc.player.names_allowed.length) c.warn("coverage", F.scenario, "scenario", "player.names_allowed", "no alternative names");
}

// ---------- 11. townspeople (§3.18 check 11, §24) ----------

/** A content date as an ordinal for ordering (year, month, played day). */
export function dateOrdinal(d: { yearname: string; month: number; day: number }): number {
  const y = Number((/si(\d+)$/.exec(d.yearname) ?? ["", "0"])[1]);
  const pd = d.day === 1 ? 1 : d.day <= 8 ? 2 : d.day <= 15 ? 3 : 4;
  return (y * 12 + d.month) * 4 + pd;
}
const GAME_START = dateOrdinal({ yearname: "yearname.si10", month: 8, day: 1 });
/** the last day the game can reach: 22/II/Si 12 (§15) */
const GAME_END = dateOrdinal({ yearname: "yearname.si12", month: 2, day: 22 });
const fmtDate = (d: { yearname: string; month: number; day: number }) => `${d.day}/${["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII"][d.month]}/Si ${(/si(\d+)$/.exec(d.yearname) ?? ["", "?"])[1]}`;

/** The months (1–12) a beat spans, for where a good is sold in it. */
function monthsOfBeat(b: { from: { yearname: string; month: number; day: number }; until: { yearname: string; month: number; day: number } | null }): Set<number> {
  const out = new Set<number>();
  const end = b.until ?? { yearname: "yearname.si12", month: 2, day: 22 };
  const ord = (d: { yearname: string; month: number }) => Number((/si(\d+)$/.exec(d.yearname) ?? ["", "0"])[1]) * 12 + d.month;
  for (let o = ord(b.from); o <= ord(end); o++) out.add(((o - 1) % 12) + 1);
  return out;
}
const SAVINGS: Record<string, number> = { awilum: 1800, mushkenum: 540, wardum: 0 };

/** §24.5 / §3.18 check 11: one request's fields, labels, ids, obtainability, reachability and means. */
function checkRequest(c: Collector, s: ContentSet, p: ContentSet["townspeople"][number], b: ContentSet["townspeople"][number]["beats"][number], i: number, _gone: number[]): void {
  const T = F.townspeople, f = `beats[${i}].hook`;
  const h = b.hook!;
  const e = (m: string) => c.err("townspeople", T, p.id, f, m);
  const has = (list: { id: string }[], id: string) => list.some((x) => x.id === id);
  if (h.kind === "talk") { if (!h.reason) e("a talk hook has no reason"); return; }
  if (!h.label) e("no label");
  else if (h.label.length > 60) e("the label is longer than 60 characters");
  if (!h.goal) e("no goal");
  if (h.remedy && !has(s.remedies, h.remedy)) e(`unknown remedy "${h.remedy}"`);
  if (h.service && !has(s.services, h.service)) e(`unknown service "${h.service}"`);
  if (h.law && !has(s.laws, h.law)) e(`unknown law "${h.law}"`);
  if (h.place && !s.places.some((x) => x.id === h.place) && !s.spots.some((x) => x.id === h.place)) e(`unknown place or spot "${h.place}"`);
  for (const g of [h.reward_goods?.good, h.favour_goods?.good]) if (g && !has(s.goods, g)) e(`unknown good "${g}"`);
  for (const k of h.knows ?? []) {
    const kind = k.split(".")[0];
    if (kind === "rumour" || kind === "report") { if (!has(s.rumours, k)) e(`unknown rumour "${k}"`); }
    else if (kind === "codex") { const cx = s.codex.find((x) => x.id === k); if (!cx) e(`unknown codex entry "${k}"`); else if (cx.spoiler) e(`${k} is a spoiler and cannot be known`); }
    else if (kind === "lesson") { if (!has(s.lessons, k)) e(`unknown lesson "${k}"`); }
    else e(`"${k}" cannot be known`);
  }
  // needs per kind
  const needs: Record<string, () => boolean> = {
    give: () => !!(h.grains || (h.good && h.qty)), bring: () => !!(h.good && h.qty), cite: () => !!h.knows?.length,
    deliver: () => !!(h.target || h.place), read: () => !!h.mode && !!h.tier, hire: () => !!(h.service || h.grains),
    shelter: () => !!((h.good && h.qty) || h.target), vouch: () => !!(h.venue || h.target), escort: () => !!h.place,
    work: () => !!h.watches, rite: () => !!(h.rite || h.remedy),
  };
  const what: Record<string, string> = { give: "grains or a good", bring: "a good and a quantity", cite: "something to know", deliver: "a target or a place", read: "a mode and a tier", hire: "a service or grains", shelter: "goods or a person", vouch: "a venue or a target", escort: "a place", work: "watches", rite: "a rite or a remedy" };
  if (needs[h.kind] && !needs[h.kind]()) e(`${h.kind} needs ${what[h.kind]}`);
  // #54: a price and a payee
  if (h.kind === "trade" && h.grains !== undefined && h.grains <= 0) e(`a trade at ${h.grains} grains`);
  if (h.kind === "redeem" && !h.target) e("a redeem names nobody to pay");
  if (h.kind === "redeem" && !(h.grains && h.grains > 0)) e("a redeem at no price");
  for (const by of h.needs?.by ?? []) if (!s.people.some((x) => x.id === by) && !s.townspeople.some((x) => x.id === by)) e(`needs.by names unknown person "${by}"`);
  // bring / give / shelter goods: obtainable in the window (sold somewhere then)
  if ((h.kind === "bring" || h.kind === "give" || h.kind === "shelter") && h.good && has(s.goods, h.good)) {
    const months = monthsOfBeat(b);
    const sold = s.places.some((pl) => (pl.terms?.goods ?? []).some((g) => g.good === h.good && g.sells && (!g.months || g.months.some((m) => months.has(m)))));
    if (!sold) e(`${h.good} is not obtainable in the hook's window (no place sells it then)`);
  }
  // targets in the city in the window
  if (h.target && (h.kind === "deliver" || h.kind === "errand" || h.kind === "find" || h.kind === "persuade" || h.kind === "vouch" || h.kind === "give")) {
    const t = s.townspeople.find((x) => x.id === h.target);
    if (t) {
      const start = dateOrdinal(b.from), end = b.until ? dateOrdinal(b.until) : GAME_END;
      const goneAt = [t.at_end.fate !== "stays" && t.at_end.date ? t.at_end.date : null,
        ...t.beats.flatMap((x) => x.changes.filter((ch) => ch.person === t.id && (ch.kind === "death" || ch.kind === "flight") && !ch.if).map((ch) => ch.date))]
        .filter((d): d is NonNullable<typeof d> => d !== null).map(dateOrdinal);
      const arrives = t.beats.length ? dateOrdinal(t.beats[0].from) : GAME_START;
      if (goneAt.some((g) => g <= start) || arrives > end) e(`the target ${h.target} is not in the city in the hook's window`);
    }
  }
  // means
  const savings = SAVINGS[p.class] ?? 0;
  if (p.class === "wardum" && (h.reward_grains || (h.kind === "work" && h.grains))) e("a wardum pays in favours or goods, not silver");
  else {
    if (h.reward_grains && h.reward_grains > savings) e(`reward_grains ${h.reward_grains} exceeds his savings (${savings})`);
    if (h.kind === "deliver" && h.grains && h.grains > savings) e(`deliver grains ${h.grains} exceeds his savings (${savings})`);
  }
}

function checkTownspeople(c: Collector, s: ContentSet): void {
  const T = F.townspeople, S = F.spots;
  const persons = new Set([...s.people.map((p) => p.id), ...s.townspeople.map((p) => p.id)]);
  const places = new Map(s.places.map((p) => [p.id, p]));
  const spots = new Map(s.spots.map((x) => [x.id, x]));
  const where = (v: string) => v === "home" || v === "away" || places.has(v) || spots.has(v);
  // spots: on a street tile of their district, not a door, one spot per tile
  const tile = new Map<string, string>();
  for (const sp of s.spots) {
    c.count("townspeople");
    const d = s.districts.find((x) => x.id === sp.district);
    if (!d) { c.err("townspeople", S, sp.id, "district", `unknown district "${sp.district}"`); continue; }
    const ch = d.map[sp.y]?.[sp.x];
    const leg = ch === undefined ? undefined : s.legend[ch];
    if (!leg || !(leg.walk === "yes" || leg.walk === "slow") || leg.tile === "door") c.err("townspeople", S, sp.id, "x", `(${sp.x}, ${sp.y}) is not a street tile`);
    else {
      // #54: a free street tile — not a place's floor, not the street tile a door opens onto
      const g = parseDistrict(d, s.legend);
      const floor = g.regionOf[cellIdx(g, sp.x, sp.y)];
      const front = [...g.places.values()].find((pl) => pl.door && pl.front.x === sp.x && pl.front.y === sp.y);
      if (floor) c.err("townspeople", S, sp.id, "x", `(${sp.x}, ${sp.y}) is on the floor of ${floor}`);
      else if (front) c.err("townspeople", S, sp.id, "x", `(${sp.x}, ${sp.y}) is in front of the door of ${front.id}`);
    }
    const key = `${sp.district}:${sp.x},${sp.y}`;
    const prev = tile.get(key);
    if (prev) c.err("townspeople", S, sp.id, "x", `(${sp.x}, ${sp.y}) is also ${prev}`);
    else tile.set(key, sp.id);
  }
  c.checks.townspeople.checked -= s.spots.length;
  const names = new Map<string, { id: string; father: string | null }[]>();
  for (const p of [...s.people, ...s.townspeople]) {
    const list = names.get(p.name) ?? [];
    list.push({ id: p.id, father: p.father });
    names.set(p.name, list);
  }
  const atSpot = new Map<string, string[]>();
  for (const p of s.townspeople) {
    c.count("townspeople");
    const ref = (field: string, id: string | undefined, kind: "person" | "where" | "job" | "rite" | "good") => {
      if (id === undefined) return;
      const okRef = kind === "person" ? persons.has(id) : kind === "where" ? where(id) : kind === "job" ? s.jobs.some((j) => j.id === id) : kind === "rite" ? s.rites.some((r) => r.id === id) : s.goods.some((g) => g.id === id);
      if (!okRef) c.err("townspeople", T, p.id, field, `unknown ${kind === "where" ? "place or spot" : kind} "${id}"`);
    };
    ref("home", p.home, "where");
    if (!s.districts.some((d) => d.id === p.district)) c.err("townspeople", T, p.id, "district", `unknown district "${p.district}"`);
    for (const [w, v] of Object.entries(p.schedule)) {
      ref(`schedule.${w}`, v, "where");
      const pl = places.get(v);
      if (pl && v !== p.home && !pl.open.includes(w as never)) c.err("townspeople", T, p.id, `schedule.${w}`, `${v} is closed at ${w}`);
      if (v.startsWith("spot.")) { const k = `${v}@${w}`; atSpot.set(k, [...(atSpot.get(k) ?? []), p.id]); }
    }
    for (const o of p.schedule_overrides) ref("schedule_overrides", o.place, "where");
    for (const t of p.ties) if ("person" in t) ref("ties", t.person, "person");
    // beats: ordered, no gap, no overlap, from the start to the end (or until he is gone)
    const bs = p.beats;
    // a first beat after 1/VIII/Si 10 is allowed: before it he is not yet in Ur (§24.2)
    if (bs.length && dateOrdinal(bs[0].from) < GAME_START) c.err("townspeople", T, p.id, "beats", "the first beat begins before 1/VIII/Si 10");
    for (let i = 1; i < bs.length; i++) {
      const prevEnd = bs[i - 1].until;
      if (prevEnd === null || dateOrdinal(bs[i].from) <= dateOrdinal(prevEnd)) c.err("townspeople", T, p.id, "beats", `beat ${i + 1} begins before beat ${i} ends`);
      else if (dateOrdinal(bs[i].from) !== dateOrdinal(prevEnd) + 1) c.err("townspeople", T, p.id, "beats", `a gap before beat ${i + 1} (after ${fmtDate(prevEnd)})`);
    }
    const last = bs[bs.length - 1];
    const gone = [p.at_end.fate !== "stays" && p.at_end.date ? p.at_end.date : null,
      ...bs.flatMap((b) => b.changes.filter((ch) => ch.person === p.id && (ch.kind === "death" || ch.kind === "flight") && !ch.if).map((ch) => ch.date))]
      .filter((d): d is NonNullable<typeof d> => d !== null).map(dateOrdinal);
    if (last && last.until !== null && dateOrdinal(last.until) < GAME_END && !gone.some((g) => g <= dateOrdinal(last.until!) + 1)) {
      c.err("townspeople", T, p.id, "beats", "the beats end before the game ends and he is not gone");
    }
    bs.forEach((b, i) => {
      for (const ch of b.changes) { ref(`beats[${i}].changes`, ch.person, "person"); if (ch.with) ref(`beats[${i}].changes`, ch.with, "person"); if (ch.home) ref(`beats[${i}].changes`, ch.home, "where"); }
      const h = b.hook;
      if (h) {
        ref(`beats[${i}].hook`, h.target, "person");
        ref(`beats[${i}].hook`, h.job, "job");
        ref(`beats[${i}].hook`, h.rite, "rite");
        ref(`beats[${i}].hook`, h.good, "good");
        checkRequest(c, s, p, b, i, gone);
      }
    });
    // §24.5: every person has at least one request the player can do (a warning, not an error)
    if (!bs.some((b) => b.hook && b.hook.kind !== "talk")) c.warn("townspeople", T, p.id, "beats", "no request the player can do (every hook is talk or none)");
    // names: two living people share a name only as homonyms named with different fathers
    const same = (names.get(p.name) ?? []).filter((x) => x.id !== p.id);
    for (const o of same) {
      if (!(p.father && o.father && p.father !== o.father)) c.err("townspeople", T, p.id, "name", `"${p.name}" is also the name of ${o.id}`);
    }
  }
  // the player's names are borne by nobody drawn (§3.18 check 11, issue #53)
  // compared without diacritics and without "son of …" / "the …", so Sîn-uselli is Sîn-uṣelli
  const fold = (n: string) => n.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ṣ/g, "s").replace(/ṭ/g, "t").replace(/š/g, "sh").replace(/ḫ/g, "h")
    .toLowerCase().split(/ (?:son|daughter|the|of|wife)\b/)[0].trim();
  const drawn = new Map<string, string>();
  for (const p of [...s.people, ...s.townspeople]) if (p.father && !drawn.has(fold(p.father))) drawn.set(fold(p.father), `${p.id}'s father`);
  for (const p of [...s.people, ...s.townspeople]) drawn.set(fold(p.name), p.id);
  for (const n of s.scenario.player.names_allowed ?? []) {
    const who = drawn.get(fold(n));
    if (who) c.err("townspeople", F.scenario, "-", "player.names_allowed", `"${n}" is the name of ${who}`);
  }
  for (const [k, ids] of atSpot) if (ids.length > 1) {
    const [spot, w] = k.split("@");
    c.err("townspeople", S, spot, "-", `${spot} at ${w}: ${ids.join(" and ")} stand on one spot`);
  }
  sharedSpotsOnAnyDay(c, s, new Set([...atSpot].filter(([, ids]) => ids.length > 1).map(([k]) => k)));
  // #54: no two drawn people of one district look alike (all nine tokens equal)
  const byLooks = new Map<string, string>();
  for (const p of s.townspeople) {
    const k = `${p.district}|${JSON.stringify(p.looks)}`;
    const twin = byLooks.get(k);
    if (twin) c.err("townspeople", T, p.id, "looks", `the same looks as ${twin}`);
    else byLooks.set(k, p.id);
    // world townspeople.md: a person drawn with the slave's lock says so under Looks, and is drawn with it
    const a = p.public.appearance;
    if (/\b(abbuttum|slave'?s lock|single lock at the back)\b/i.test(a) && !/\bno (?:hair-?)?lock\b|\bgrown (?:long )?over\b/i.test(a) && p.looks.head !== "hair_lock") {
      c.err("townspeople", T, p.id, "looks", `the Looks line names the slave's lock but head is "${p.looks.head}"`);
    }
  }
}

/**
 * #54: no two people on one spot at one watch on any playable day, by the engine's own rules for
 * where a townsperson is (§24.2: hours, day-of-month and month overrides, festivals, storylines in
 * a fresh game). Pairs already reported under the plain hours are not repeated.
 */
function sharedSpotsOnAnyDay(c: Collector, s: ContentSet, reported: Set<string>): void {
  let ix: ReturnType<typeof buildIndex>, state: ReturnType<typeof newGame>["state"];
  try { ix = buildIndex(s); state = newGame(ix, 1).state; } catch { return; }
  const last = dayOfDate({ year: 12, month: 2, day: 4 });
  const seen = new Set<string>();
  for (let d = 0; d <= last; d++) for (const w of WATCHES) {
    const at = new Map<string, string[]>();
    for (const p of s.townspeople) {
      const x = townWhere(ix, state, p.id, d, w);
      if (x.spot) at.set(x.spot, [...(at.get(x.spot) ?? []), p.id]);
    }
    for (const [spot, ids] of at) {
      if (ids.length < 2 || reported.has(`${spot}@${w}`)) continue;
      const key = `${spot}@${w}@${[...ids].sort().join(",")}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const dt = dateOfDay(d);
      c.err("townspeople", F.spots, spot, "-", `${spot} at ${w} on ${[1, 8, 15, 22][dt.day - 1]}/${romanMonth(dt.month)}/Si ${dt.year}: ${[...ids].sort().join(" and ")} stand on one spot`);
    }
  }
}
