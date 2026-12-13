/* What each page is allowed to cost. Numbers are kilobytes of what travels over the wire (text counted as gzip),
   milliseconds and layout shift. They sit about a quarter above where the pages are today, so a change that adds a
   dependency, an unsized picture or a heavy script fails the check, while ordinary work does not.
   When a later feature really needs more (the 3D diamond), raise the number here and say why next to it. */

/** Which budget a route follows. */
export type Group = 'home' | 'listing' | 'piece' | 'light';

export const groupOf = (page: string): Group => {
  if (page === 'home') return 'home';
  if (page.startsWith('piece/')) return 'piece';
  if (['collection/', 'birthstones/'].includes(page) || page.startsWith('journal/')) return 'listing';
  return 'light';
};

export interface PageBudget {
  /** Whole visit, scrolled to the bottom. */
  totalKb: number;
  /** Before any scrolling. */
  firstScreenKb: number;
  imageKb: number;
  requests: number;
}

export const PAGE: Record<Group, PageBudget> = {
  /* Pictures raised on 12 Dec 2026 when the 2K photographs replaced the 600–1100 px ones: a phone at 3x now fetches the 1280 px
     journey pictures (wide files are encoded at a lower quality to keep this down). About 15% above the new measurement.
     Then 1080 and 935 on 13 Dec 2026: the hero shows its own ring while the room and the journey show the standing Solenne photo.
     Then 1100, 880 and 955 the same day: the hero ring became the Auro aquamarine, whose halo of small diamonds compresses less. */
  home: { totalKb: 1100, firstScreenKb: 880, imageKb: 955, requests: 48 },
  listing: { totalKb: 440, firstScreenKb: 440, imageKb: 290, requests: 30 },
  /* Then from 262 to 263 in stage 42: the language picker in the menu and the small loader that reads the visitor's choice (the translator itself is fetched only for a non-English choice). */
  /* Then 264 in stage 46: the security policy with its script hashes is written into the head of every page (about 0.5 KB).
     Then 265: the head script that keeps photographs from staying hidden and fades pages in browsers without page transitions.
     Then 266: the optical heading alignment and the stone-hue conversion for OKLCH frames.
     Then 274: the standing Solenne photo, shown in the pairing row, carries more detail than the flat one. */
  /* First screen of a piece raised from 260 to 262 in stage 38: the gift answers, share and bag code and the birthstone
     months added about 0.8 KB of script, which every page carries. */
  piece: { totalKb: 300, firstScreenKb: 274, imageKb: 150, requests: 16 },
  light: { totalKb: 275, firstScreenKb: 275, imageKb: 125, requests: 12 },
};

/** The same on every page: what blocks the first paint, and the lab metrics read inside the page. */
export const EVERY_PAGE = {
  /** Document, stylesheet, scripts and fonts together. */
  criticalKb: 175,
  scriptKb: 60,
  /* 16 until stage 36 (kinds of piece, bespoke price parts); 17 until stage 45, when the accessibility fixes (focus fill, scroll padding,
     size-guide tabs, phone step row) took it to 17.1 */
  stylesheetKb: 18,
  fontKb: 70,
  documentKb: 28,
  /** Core Web Vitals "good" is 2500 ms and 0.1; the lab runs here are tighter because they are not throttled. */
  lcpMs: 1500,
  cls: 0.02,
  blockingMs: 100,
} as const;

/** Checks that need no browser: the built folder itself. */
export const FILES = {
  /** One script file. Chunks that load later (the 3D view) are named lazy-* and follow `lazyScriptKb`. */
  scriptKb: 60,
  lazyScript: /(^|\/)lazy-[^/]*\.js$/,
  lazyScriptKb: 400,
  stylesheetKb: 18,
  fontKb: 30,
  documentKb: 28,
  /** One picture file. */
  imageKb: 300, // full-size 2K files are only fetched by very large or dense screens
  /** Everything in the built folder, as stored. */
  distMb: 24,
  /* 400 before the language files: the Persian font and its licence, the translator with its stylesheet, and the two dictionaries (about ten files). */
  /* 410 before the standing Solenne photo: the hero ring, the standing Solenne and the loose emerald each keep their own
     set of sizes; the journey reuses the Solenne and loose emerald photos. */
  files: 420,
} as const;
