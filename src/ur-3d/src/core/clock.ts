import type { ClockApi, EventBus } from './api';

/**
 * World time (docs/v2/play.md "Time"). Day 1 is the 1st of month VIII of Samsu-iluna 10.
 * Months are 30 days here (the real ones alternated 29/30); the moon's age follows the day
 * of the month because a month begins at the first visible crescent.
 */
export const START_MONTH = 8;
export const DAYS_PER_MONTH = 30;
export const SYNODIC = 29.53;

export class Clock implements ClockApi {
  timeScale = 48;
  private seconds: number;
  private lastHour: number;
  private wasNight: boolean;

  constructor(private events: EventBus, startHour = 5.6) {
    this.seconds = startHour * 3600;
    this.lastHour = Math.floor(startHour);
    this.wasNight = this.isNight();
  }

  get elapsed() { return this.seconds; }
  get hour() { return (this.seconds / 3600) % 24; }
  get day() { return Math.floor(this.seconds / 86400) + 1; }
  get month() { return ((START_MONTH - 1 + Math.floor((this.day - 1) / DAYS_PER_MONTH)) % 12) + 1; }
  get dayOfMonth() { return ((this.day - 1) % DAYS_PER_MONTH) + 1; }
  /** First crescent is seen at dusk about 1.2 days after conjunction; day 1 of the month has age ~1.2. */
  get moonAge() { return ((this.dayOfMonth - 1 + this.hour / 24 + 1.2) % SYNODIC); }
  get daylight() {
    // Smooth: 0 through the night, rising across dawn (5–7) and falling across dusk (17–19).
    const h = this.hour;
    const up = smooth((h - 5) / 2), down = 1 - smooth((h - 17.2) / 2);
    return Math.max(0, Math.min(up, down));
  }
  isNight() { const h = this.hour; return h < 5.5 || h >= 18.7; }

  advance(realDt: number) {
    const prevDay = this.day;
    this.seconds += realDt * this.timeScale;
    this.fire(prevDay);
  }

  skipTo(hour: number) {
    const prevDay = this.day;
    const now = this.hour;
    let dh = hour - now;
    if (dh <= 0) dh += 24;
    this.seconds += dh * 3600;
    this.fire(prevDay, true);
  }

  set(day: number, hour: number) {
    this.seconds = (day - 1) * 86400 + hour * 3600;
    this.lastHour = Math.floor(hour);
    this.wasNight = this.isNight();
  }

  private fire(prevDay: number, jumped = false) {
    const h = Math.floor(this.hour);
    if (h !== this.lastHour || jumped) {
      this.lastHour = h;
      this.events.emit('hour', { hour: h, day: this.day });
    }
    if (this.day !== prevDay) this.events.emit('day-started', { day: this.day });
    const night = this.isNight();
    if (night && !this.wasNight) this.events.emit('night-fell', { day: this.day });
    this.wasNight = night;
  }

  toJSON() { return { seconds: this.seconds }; }
  fromJSON(d: { seconds: number }) { this.seconds = d.seconds; this.lastHour = Math.floor(this.hour); this.wasNight = this.isNight(); }
}

function smooth(t: number) { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); }
