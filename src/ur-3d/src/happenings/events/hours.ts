import type { Mood } from '../director';
/** Likely between these hours, by so much. */
export const hours = (a: number, b: number, w = 1) => (m: Mood) => ((a <= b ? m.hour >= a && m.hour < b : m.hour >= a || m.hour < b) ? w : 0);
export const day = (w = 1) => hours(6.5, 18.5, w);
export const night = (w = 1) => hours(20, 4.5, w);
