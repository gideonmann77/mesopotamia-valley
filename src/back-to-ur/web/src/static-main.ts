// The static build's entry (docs/static/README.md §2): load the content set, build the engine's
// index, answer the page's /api requests in the page, then start the unchanged client.

import { buildIndex } from "../../engine/index.ts";
import type { ContentSet } from "../../engine/types/content.ts";
import { LocalServer, installLocalServer } from "./local/server.ts";

/** localStorage, or a Storage kept in memory when the browser refuses it (private modes). */
function storage(): Storage {
  try {
    const s = window.localStorage;
    s.setItem("mesopotamia-valley:probe", "1");
    s.removeItem("mesopotamia-valley:probe");
    return s;
  } catch {
    const m = new Map<string, string>();
    return {
      get length() { return m.size; },
      key: (i: number) => [...m.keys()][i] ?? null,
      getItem: (k: string) => m.get(k) ?? null,
      setItem: (k: string, v: string) => void m.set(k, String(v)),
      removeItem: (k: string) => void m.delete(k),
      clear: () => m.clear(),
    };
  }
}

const set = (await (await fetch("content-set.json")).json()) as ContentSet;
installLocalServer(new LocalServer(buildIndex(set), storage()));
await import("./main.ts");
