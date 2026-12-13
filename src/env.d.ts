/* Browser features that are not in TypeScript's DOM library yet, or are vendor-specific. */
export {};

declare global {
  interface Window {
    /** Present in Chromium-based browsers. */
    chrome?: unknown;
    /** Older Safari name for AudioContext. */
    webkitAudioContext?: typeof AudioContext;
    /** Test hooks: set to 1 and the next WebGPU frame is copied here as a data URL. */
    __snap?: number | string;
    __gsnap?: number | string;
    /** Test hook: holds the WebGPU diamond at a fixed rotation. */
    __gemCtl?: { ry: number; rx: number };
  }
  /** Prioritised Task Scheduling API (Chromium). */
  var scheduler: { yield?: () => Promise<void> } | undefined;
}
