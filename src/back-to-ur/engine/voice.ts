// The voicing rule (docs/world/townspeople.md "Knows, spoken"; docs/engine/README.md §17.4.1): a
// `knows` item, written as a note of what a person knows, said in that person's own voice. Pure.

const IRREGULAR: Record<string, string> = { has: "have", is: "am", was: "was", does: "do", says: "say", goes: "go" };

/** "cuts" → "cut", "has" → "have", "watches" → "watch", "carries" → "carry"; a word that is not a
 *  third-person verb (no final s) is left as it is. */
export function firstPerson(verb: string): string {
  if (IRREGULAR[verb]) return IRREGULAR[verb];
  if (/ies$/.test(verb) && verb.length > 4) return verb.slice(0, -3) + "y";
  if (/(ch|sh|ss|x|z|o)es$/.test(verb)) return verb.slice(0, -2);
  if (/[^s]s$/.test(verb)) return verb.slice(0, -1);
  return verb;
}

const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The speaker as the subject of a clause, at a sentence's start or after ";" or ":" — his own name
 *  or He/She (by his sex) — becomes "I" and the next verb agrees; His/Her there becomes "My". */
const NOT_NOUN = /^(and|or|but|to|in|on|at|for|from|with|by|of|the|a|an|that|this|if|when|as|so|since|now|then|again|too|back|out|up|down|away|here|there|before|after|once|twice)$/i;
// a word followed by one of these is a noun in a list ("pins and blades of copper"), not a verb
const PREP = /^(of|and|or|to|from|for|by|with)$/i;

/** Inside a clause whose subject is now "I": "and knows who" → "and know who"; his → my; her NOUN → my NOUN.
 *  "him", and "her" before anything but a noun, are left: they are about someone else. */
export function restOfClause(clause: string, sex: "m" | "f"): string {
  // a second verb after and/or/but, or after a comma in a list of what he does ("grind grain, fetches water")
  let c = clause.replace(/(\b(?:and|or|but)|,(?: and| or)?) (\w+)(?=(\s+(\w+))?)/g, (m, cj: string, w: string, _x, next?: string) => {
    const verb = w === "has" || w === "is" || w === "does" || w === "says" || (/[^s]s$/.test(w) && !/ss$|us$|is$/.test(w));
    if (!verb || (next && PREP.test(next)) || next === undefined) return m;
    return `${cj} ${firstPerson(w)}`;
  });
  // after another man named in the clause ("I hold a boy as a pledge for his father's debt") "his" is his
  const other = sex === "m" ? c.search(/\b(a|the|one) (boy|man|son|brother|slave|servant)\b/) : -1;
  if (sex === "m") c = c.replace(/\bhimself\b/g, "myself").replace(/\bhis\b/g, (m, at: number) => (other >= 0 && at > other ? m : "my"));
  else c = c.replace(/\bherself\b/g, "myself").replace(/\bher (\w+)/g, (m, w: string) => (NOT_NOUN.test(w) ? m : `my ${w}`));
  return c;
}

function selfToFirst(text: string, name: string, sex: "m" | "f"): string {
  const he = sex === "f" ? "[Ss]he" : "[Hh]e";
  const his = sex === "f" ? "[Hh]er" : "[Hh]is";
  const lead = "(^|[;:.!?]\\s+)";
  // clause by clause: one whose subject is the speaker is said in the first person throughout
  const subj = new RegExp(`${lead}(?:${esc(name)}|${he})\\s+(\\w+)([^;:.!?]*)`, "g");
  let t = text.replace(subj, (_m, pre: string, verb: string, rest: string) => `${pre}I ${firstPerson(verb)}${restOfClause(rest, sex)}`);
  t = t.replace(new RegExp(`${lead}${his}\\s`, "g"), (_m, pre: string) => `${pre}My `);
  t = t.replace(new RegExp(`\\blike ${sex === "f" ? "her" : "him"}\\b`, "g"), "like me");
  return t;
}

const cap = (x: string) => x.charAt(0).toUpperCase() + x.slice(1);
const stripEnd = (x: string) => x.replace(/[.\s]+$/, "");

export function voiceKnows(text: string, name: string, sex: "m" | "f"): string {
  let t = text.trim();
  t = t.replace(/^That\s+/, "");
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^The price of (.+?):\s*(.+)$/))) t = `${cap(m[1])}? ${cap(m[2])}`;
  else if ((m = t.match(/^The law:\s*(.+)$/))) t = `The law says it: ${m[1]}`;
  else if ((m = t.match(/^The custom:\s*(.+)$/))) t = `It is the custom: ${m[1]}`;
  else if (/^(Which|What|Who|Where|How|Whose)\b/.test(t)) {
    const i = t.indexOf(":");
    if (i > 0) t = `${t.slice(0, i).trim()}? ${cap(t.slice(i + 1).trim())}`;
    else t = `${stripEnd(t)}? I can tell you that.`;
  }
  t = selfToFirst(cap(t), name, sex);
  return t;
}
