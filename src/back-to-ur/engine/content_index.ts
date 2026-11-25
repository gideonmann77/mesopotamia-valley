// Lookup index over a loaded content set. Built once per content set; never stored in state.

import type {
  CodexEntry, ContentSet, District, Good, Job, Lesson, Month, Person, Place, Remedy, Rite, Service, Sign,
  TabletTemplate, YearName, Power, Law, Rumour, Townsperson, Spot,
} from "./types/content.ts";

export interface ContentIndex {
  set: ContentSet;
  districts: Map<string, District>;
  places: Map<string, Place>;
  /** every person by id: the principals and the townspeople (§3.20) */
  people: Map<string, Person>;
  /** the townspeople by id (§3.20); not in `set.people`, the cast systems choose from */
  townspeople: Map<string, Townsperson>;
  /** §3.21 spots by id */
  spots: Map<string, Spot>;
  /** townspeople by district, in content order */
  townsByDistrict: Map<string, Townsperson[]>;
  /** each request (hook) id → its person and beat index (§24.5) */
  hooks: Map<string, { person: string; beat: number }>;
  goods: Map<string, Good>;
  services: Map<string, Service>;
  months: Map<string, Month>;
  rites: Map<string, Rite>;
  yearNames: Map<string, YearName>;
  signs: Map<string, Sign>;
  templates: Map<string, TabletTemplate>;
  jobs: Map<string, Job>;
  codex: Map<string, CodexEntry>;
  laws: Map<string, Law>;
  powers: Map<string, Power>;
  remedies: Map<string, Remedy>;
  rumours: Map<string, Rumour>;
  lessons: Map<string, Lesson>;
  /** lessons by trigger (at most one per trigger, §3.15) */
  lessonByTrigger: Map<string, Lesson>;
  /** sign id with numeral value n */
  numeralSign: Map<number, string>;
  /** sign id with fraction "1/3" | "2/3" | "5/6" */
  fractionSign: Map<string, string>;
  /** unit → sign sequence */
  unitSeq: Map<string, string[]>;
  /** places by district id */
  placesByDistrict: Map<string, Place[]>;
}

function byId<T extends { id: string }>(xs: T[]): Map<string, T> {
  const m = new Map<string, T>();
  for (const x of xs) if (x && typeof x.id === "string" && !m.has(x.id)) m.set(x.id, x);
  return m;
}

export function buildIndex(set: ContentSet): ContentIndex {
  const lessonByTrigger = new Map<string, Lesson>();
  for (const l of set.lessons) if (!lessonByTrigger.has(l.trigger)) lessonByTrigger.set(l.trigger, l);
  const numeralSign = new Map<number, string>();
  const fractionSign = new Map<string, string>();
  const unitSeq = new Map<string, string[]>();
  for (const s of set.signs) {
    if (s.numeral !== undefined && !numeralSign.has(s.numeral)) numeralSign.set(s.numeral, s.id);
    if (s.fraction !== undefined) fractionSign.set(s.fraction, s.id);
    if (s.unit !== undefined) unitSeq.set(s.unit, s.unit_seq ?? [s.id]);
  }
  const placesByDistrict = new Map<string, Place[]>();
  for (const p of set.places) {
    const list = placesByDistrict.get(p.district) ?? [];
    list.push(p);
    placesByDistrict.set(p.district, list);
  }
  const townspeople = byId(set.townspeople ?? []);
  const people = byId<Person>([...set.people, ...(set.townspeople ?? [])]);
  const townsByDistrict = new Map<string, Townsperson[]>();
  const hooks = new Map<string, { person: string; beat: number }>();
  for (const p of set.townspeople ?? []) {
    const list = townsByDistrict.get(p.district) ?? [];
    list.push(p);
    townsByDistrict.set(p.district, list);
    p.beats.forEach((b, i) => { if (b.hook) hooks.set(b.hook.id, { person: p.id, beat: i }); });
  }
  return {
    set,
    districts: byId(set.districts),
    places: byId(set.places),
    people,
    townspeople,
    spots: byId(set.spots ?? []),
    townsByDistrict,
    hooks,
    goods: byId(set.goods),
    services: byId(set.services),
    months: byId(set.months),
    rites: byId(set.rites),
    yearNames: byId(set.year_names),
    signs: byId(set.signs),
    templates: byId(set.tablet_templates),
    jobs: byId(set.jobs),
    codex: byId(set.codex),
    laws: byId(set.laws),
    powers: byId(set.powers),
    remedies: byId(set.remedies),
    rumours: byId(set.rumours),
    lessons: byId(set.lessons),
    lessonByTrigger,
    numeralSign,
    fractionSign,
    unitSeq,
    placesByDistrict,
  };
}
