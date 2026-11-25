// §5.4 / §7: no box holds more than three lines. Speech is wrapped at a measure of `cols`
// characters (about 60 at body size on desktop, so ~180 characters a box) and paged; pages prefer
// to end at a sentence. Pure.

export const MAX_LINES = 3;

function wrap(words: string[], cols: number): string[] {
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if (!cur) cur = w;
    else if (cur.length + 1 + w.length <= cols) cur += " " + w;
    else {
      lines.push(cur);
      cur = w;
    }
  }
  if (cur) lines.push(cur);
  return lines;
}

/** Split text into pages of at most MAX_LINES wrapped lines (lines joined by "\n"). */
export function pageText(text: string, cols = 60): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const pages: string[] = [];
  let i = 0;
  while (i < words.length) {
    // the longest run of words that fits in three lines
    let n = 0;
    for (let k = i + 1; k <= words.length; k++) {
      if (wrap(words.slice(i, k), cols).length > MAX_LINES) break;
      n = k - i;
    }
    if (n === 0) n = 1;
    // prefer to end at a sentence if one ends in the second half of the run
    if (i + n < words.length) {
      for (let k = n; k > Math.floor(n / 2); k--) {
        if (/[.!?;:]["”’)]?$/.test(words[i + k - 1])) {
          n = k;
          break;
        }
      }
    }
    pages.push(wrap(words.slice(i, i + n), cols).join("\n"));
    i += n;
  }
  return pages.length ? pages : [""];
}
