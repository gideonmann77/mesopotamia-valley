// Lesson triggers and codex unlocks (docs/engine/README.md §16, §3.10, §3.15).
// Any system calls fireTrigger(ctx, trigger) when the underlying event happens; each trigger fires
// once per game. A trigger with no lesson is silent but still unlocks codex entries keyed to it.

import type { Ctx } from "./context.ts";
import { emit } from "./context.ts";
import { isTrigger } from "./triggers.ts";

/** Unlock a codex entry (no-op if unknown, spoiler before the ending, or already unlocked). */
export function unlockCodex(ctx: Ctx, id: string): void {
  const e = ctx.idx.codex.get(id);
  const s = ctx.state;
  if (!e || s.codex.unlocked.includes(id)) return;
  if (e.spoiler && s.phase !== "ended") return;
  s.codex.unlocked.push(id);
  emit(ctx, "codex_unlocked", `New in the codex: ${e.title}.`, { codex: id });
  fireTrigger(ctx, "first_codex_entry");
}

/** Called once when a trigger first fires (e.g. errands offered on a trigger, §3.9 offer_on). */
export type TriggerListener = (ctx: Ctx, trigger: string) => void;
const listeners: { name: string; fn: TriggerListener }[] = [];

export function registerTriggerListener(name: string, fn: TriggerListener): void {
  if (listeners.some((l) => l.name === name)) throw new Error(`trigger listener ${name} registered twice`);
  listeners.push({ name, fn });
}

export function fireTrigger(ctx: Ctx, trigger: string): void {
  if (!isTrigger(trigger)) throw new Error(`fireTrigger: "${trigger}" is not a §16 trigger`);
  const s = ctx.state;
  if (s.lessons.fired.includes(trigger)) return;
  s.lessons.fired.push(trigger);
  const lesson = ctx.idx.lessonByTrigger.get(trigger);
  if (lesson) {
    s.lessons.pending.push({ id: lesson.id, trigger });
    emit(ctx, "lesson", lessonText(ctx, lesson.text), { lesson: lesson.id });
    for (const c of lesson.codex) unlockCodex(ctx, c);
  }
  for (const e of ctx.idx.set.codex) if (e.unlock === trigger) unlockCodex(ctx, e.id);
  for (const l of listeners) l.fn(ctx, trigger);
}

/** §16 a lesson's `{price:<good>}` slots, said as the trade view asks for one here and now. */
let priceOf: ((ctx: Ctx, good: string) => number | null) | null = null;
export function setLessonPrices(fn: (ctx: Ctx, good: string) => number | null): void { priceOf = fn; }
const SMALL = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
export function lessonText(ctx: Ctx, text: string): string {
  return text.replace(/\{price:([a-z]+\.[a-z0-9_]+)\}/g, (_, good: string) => {
    const g = priceOf?.(ctx, good) ?? null;
    if (g === null) return "a few grains";
    return `${g < SMALL.length ? SMALL[g] : g} grain${g === 1 ? "" : "s"}`;
  });
}
