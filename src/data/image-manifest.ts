/* Written by build/images.ts from assets/img. Do not edit by hand. */
export interface ImageInfo {
  /** Width and height of the source picture. */
  w: number;
  h: number;
  /** Widths that are built for it, smallest first; the last equals w. */
  widths: number[];
}

export const IMAGES = {
  'auro-ring': { w: 1995, h: 1701, widths: [420, 640, 960, 1280, 1600, 1995] },
  'aurore': { w: 1228, h: 1228, widths: [420, 640, 960, 1228] },
  'carmine': { w: 1347, h: 1347, widths: [420, 640, 960, 1347] },
  'cut-cushion': { w: 522, h: 522, widths: [420, 522] },
  'cut-emerald': { w: 520, h: 520, widths: [420, 520] },
  'cut-oval': { w: 573, h: 573, widths: [420, 573] },
  'cut-pear': { w: 610, h: 610, widths: [420, 610] },
  'cut-round': { w: 518, h: 518, widths: [420, 518] },
  'ember': { w: 1782, h: 1782, widths: [420, 640, 960, 1280, 1600, 1782] },
  'gem-poster': { w: 1000, h: 1000, widths: [420, 640, 1000] },
  'iris': { w: 1598, h: 1598, widths: [420, 640, 960, 1280, 1598] },
  'jardin': { w: 1719, h: 1719, widths: [420, 640, 960, 1280, 1719] },
  'journey-rough': { w: 1739, h: 1739, widths: [420, 640, 960, 1280, 1739] },
  'journey-setting': { w: 1450, h: 1450, widths: [420, 640, 960, 1280, 1450] },
  'lune': { w: 1833, h: 1833, widths: [420, 640, 960, 1280, 1600, 1833] },
  'marea': { w: 1320, h: 1320, widths: [420, 640, 960, 1320] },
  'parcel-papers': { w: 2304, h: 1728, widths: [420, 640, 960, 1280, 1600, 2000, 2304] },
  'riviere': { w: 1820, h: 1820, widths: [420, 640, 960, 1280, 1600, 1820] },
  'solenne': { w: 1854, h: 1854, widths: [420, 640, 960, 1280, 1600, 1854] },
  'stone-amethyst': { w: 1738, h: 1738, widths: [420, 640, 960, 1280, 1738] },
  'stone-aquamarine': { w: 1628, h: 1628, widths: [420, 640, 960, 1280, 1628] },
  'stone-citrine': { w: 1566, h: 1566, widths: [420, 640, 960, 1280, 1566] },
  'stone-diamond': { w: 1629, h: 1629, widths: [420, 640, 960, 1280, 1629] },
  'stone-emerald': { w: 2053, h: 2053, widths: [420, 640, 960, 1280, 1600, 2053] },
  'stone-garnet': { w: 1629, h: 1629, widths: [420, 640, 960, 1280, 1629] },
  'stone-moonstone': { w: 1954, h: 1954, widths: [420, 640, 960, 1280, 1600, 1954] },
  'stone-morganite': { w: 1736, h: 1736, widths: [420, 640, 960, 1280, 1736] },
  'stone-peridot': { w: 1848, h: 1848, widths: [420, 640, 960, 1280, 1600, 1848] },
  'stone-ruby': { w: 1362, h: 1362, widths: [420, 640, 960, 1362] },
  'stone-sapphire': { w: 1739, h: 1739, widths: [420, 640, 960, 1280, 1739] },
  'stone-tanzanite': { w: 1626, h: 1626, widths: [420, 640, 960, 1280, 1626] },
  'stone-tourmaline': { w: 1402, h: 1402, widths: [420, 640, 960, 1402] },
  'tide': { w: 1764, h: 1764, widths: [420, 640, 960, 1280, 1764] },
  'verdant': { w: 1910, h: 1910, widths: [420, 640, 960, 1280, 1600, 1910] },
  'vesper': { w: 1484, h: 1484, widths: [420, 640, 960, 1280, 1484] },
} as const satisfies Record<string, ImageInfo>;

export type ImageId = keyof typeof IMAGES;
