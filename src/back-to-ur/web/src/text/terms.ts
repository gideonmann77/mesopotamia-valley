// Term markup and first-use gloss (docs/client/README.md §9). Content marks an Akkadian or
// Sumerian term in running text as *term* (the convention used throughout the world texts). The
// first use in a game is shown in italic with the plain-English gloss in parentheses; later uses
// keep a dotted underline with the gloss on hover and focus. First use is remembered per game in
// storage; without storage every use is glossed. Pure apart from the storage adapter.

export type Segment = { kind: "text"; text: string } | { kind: "term"; text: string; gloss?: string; first?: boolean };

export interface KV {
  get(k: string): string | null;
  set(k: string, v: string): void;
}

export const memoryStorage = (): KV => {
  const m = new Map<string, string>();
  return { get: (k) => m.get(k) ?? null, set: (k, v) => void m.set(k, v) };
};

/** localStorage when it works, else null (every use glossed). */
export function browserStorage(): KV | null {
  try {
    const s = globalThis.localStorage;
    const probe = "__ur_probe";
    s.setItem(probe, "1");
    s.removeItem(probe);
    return { get: (k) => s.getItem(k), set: (k, v) => s.setItem(k, v) };
  } catch {
    return null;
  }
}

export function parseTerms(s: string): Segment[] {
  const out: Segment[] = [];
  const re = /\*([^*\n]+)\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ kind: "text", text: s.slice(last, m.index) });
    out.push({ kind: "term", text: m[1] });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ kind: "text", text: s.slice(last) });
  return out;
}

export class Glossary {
  constructor(private glosses: Record<string, string>, private store: KV | null, private gameId: string) {}

  private key() { return `ur.terms.${this.gameId}`; }

  private seen(): Set<string> {
    if (!this.store) return new Set();
    try {
      return new Set(JSON.parse(this.store.get(this.key()) ?? "[]") as string[]);
    } catch {
      return new Set();
    }
  }

  render(s: string): Segment[] {
    const seen = this.seen();
    const out = parseTerms(s).map((seg) => {
      if (seg.kind !== "term") return seg;
      const gloss = this.glosses[seg.text];
      if (!gloss) return seg;
      const first = !this.store || !seen.has(seg.text);
      seen.add(seg.text);
      return { kind: "term" as const, text: seg.text, gloss, first };
    });
    if (this.store) {
      try {
        this.store.set(this.key(), JSON.stringify([...seen]));
      } catch {
        /* storage full or blocked: glossing every use is the fallback */
      }
    }
    return out;
  }
}
