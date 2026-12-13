/* How much work each frame of the stone may cost, and a governor that picks the level from measured frame times.
   The stone traces light through every pixel, so the price of a frame depends on the device and on the size of the
   picture. The governor starts from what the device suggests, steps down when frames run late, and now and then tries
   one step up when frames keep pace with the screen. If the step up does not hold, it goes back and leaves that level
   alone for a while, twice as long after each failure: without that pause it would flick between two levels. It never changes more than once per window
   of frames and ignores the frames just after a change, which are slow while the new shader is prepared. */

export interface Level {
  /** red, green and blue each followed along their own path */
  spectral: boolean;
  bounces: number;
  /** largest number of device pixels per CSS pixel */
  dpr: number;
  /** glow and star filter */
  post: boolean;
}

export const LEVELS: Level[] = [
  { spectral: true, bounces: 5, dpr: 1.5, post: true },
  { spectral: false, bounces: 6, dpr: 1.5, post: true },
  { spectral: false, bounces: 6, dpr: 1.25, post: true },
  { spectral: false, bounces: 5, dpr: 1, post: true },
  { spectral: false, bounces: 4, dpr: 0.85, post: false },
];

export interface Hints {
  finePointer: boolean;
  cores: number;
  /** device memory in GB where the browser says */
  memory?: number;
}

/** where to start before anything has been measured */
export function startLevel(h: Hints): number {
  if (h.finePointer && h.cores >= 8 && (h.memory ?? 8) >= 8) return 0;
  if (h.finePointer) return 1;
  return (h.memory ?? 4) <= 2 || h.cores <= 4 ? 3 : 2;
}

const WINDOW = 45; /* frames per judgement */
const SETTLE = 20; /* frames ignored after a change */

export class Governor {
  level: number;
  private times: number[] = [];
  private skip = SETTLE;
  private fastWindows = 0;
  /** level → time (ms) before which it may not be tried again */
  private banned = new Map<number, number>();
  /** level → how many trials of it have failed: each failure doubles the wait */
  private fails = new Map<number, number>();
  /** set while a step up is on trial: the level to return to if it fails */
  private trial: number | null = null;
  private vsync = 16.7;
  private now: () => number;
  readonly fixed: boolean;
  constructor(start: number, now: () => number = () => performance.now(), fixed = false) {
    this.level = Math.max(0, Math.min(LEVELS.length - 1, start));
    this.now = now;
    this.fixed = fixed;
  }

  /** Feed the time since the previous frame (ms). Returns the new level when it changes, otherwise null. */
  frame(dt: number): number | null {
    if (this.fixed) return null;
    /* a long gap is a hidden tab or a stall, not the stone's cost */
    if (dt > 250) {
      this.times = [];
      return null;
    }
    if (this.skip > 0) {
      this.skip--;
      return null;
    }
    this.times.push(dt);
    if (this.times.length < WINDOW) return null;
    const sorted = [...this.times].sort((a, b) => a - b);
    this.times = [];
    const median = sorted[sorted.length >> 1];
    /* the screen's own pace: the quickest frames seen (120 Hz screens included). It drifts up only very slowly, so a
       run of slow frames is never mistaken for the screen's pace */
    this.vsync = Math.max(6, Math.min(this.vsync * 1.02, sorted[Math.floor(sorted.length * 0.1)]));
    const slow = median > Math.max(this.vsync * 1.4, 20);
    const keeping = median <= this.vsync * 1.15;

    if (slow) {
      this.fastWindows = 0;
      if (this.trial !== null) {
        /* the step up did not hold: go back and leave that level alone, half a minute the first time, then twice as
           long after each further failure */
        const n = (this.fails.get(this.level) ?? 0) + 1;
        this.fails.set(this.level, n);
        this.banned.set(this.level, this.now() + 30000 * 2 ** (n - 1));
        return this.go(this.trial);
      }
      if (this.level < LEVELS.length - 1) return this.go(this.level + 1);
      return null;
    }
    if (this.trial !== null && keeping) this.trial = null; /* the trial held */
    if (keeping) {
      this.fastWindows++;
      const up = this.level - 1;
      if (this.fastWindows >= 3 && up >= 0 && (this.banned.get(up) ?? 0) <= this.now()) {
        this.fastWindows = 0;
        const from = this.level;
        const r = this.go(up);
        this.trial = from;
        return r;
      }
    } else this.fastWindows = 0;
    return null;
  }

  private go(level: number): number {
    this.level = level;
    this.trial = null;
    this.skip = SETTLE;
    this.times = [];
    return level;
  }
}
