/* Shared data shapes used across the store. */

export type PieceType = 'ring' | 'pendant' | 'earrings' | 'bracelet';
export type Cut = 'round' | 'oval' | 'cushion' | 'pear' | 'emerald';
/** Birthstones also include a smooth cabochon (moonstone). */
export type BirthCut = Cut | 'cab';
export type MetalKey = 'yellow' | 'white' | 'rose';
export type CurrencyCode = 'GBP' | 'USD' | 'EUR';
export type ShipKey = 'courier' | 'hand';

/** Colour recipe for drawing a stone (HSL plus sparkle strength). */
export interface StoneColour {
  name?: string;
  h: number;
  s: number;
  l: number;
  amp: number;
  fire?: number;
}

/** A stone sold in the collection. */
export interface Stone extends StoneColour {
  name: string;
  rate: number;
  note: string;
}

export interface Metal {
  name: string;
  /** Four flat tones: light, mid, dark, highlight. */
  c: string[];
  /** Seven-stop gradient for polished bands. */
  g: string[];
  dk: string;
  lt: string;
}

export interface SizeScale {
  label: string;
  unit: string;
  v: string[];
  /** Index of the default size. */
  d: number;
}

/** A piece of jewellery, from the collection or built in the bespoke studio. */
export interface Piece {
  id: string;
  name: string;
  type: PieceType;
  cut: Cut;
  stone: string;
  metal: MetalKey;
  ct: string;
  price: number;
  setting: string;
  desc?: string;
  halo?: number;
  pave?: number;
  bespoke?: number;
  scale?: number;
}

/** The choices made in the bespoke studio. */
export interface BespokeConfig {
  type: PieceType;
  cut: Cut;
  stone: string;
  metal: MetalKey;
  halo: boolean;
  ct: number;
}

export interface BespokeState extends BespokeConfig {
  size: string | null;
}

export interface BagItem {
  id: string;
  metal: MetalKey;
  size: string | null;
  qty: number;
  engr: string;
  cfg?: BespokeConfig;
}

/** The options picked on a product page or in the quick-look window. */
export interface Selection {
  id: string;
  metal: MetalKey;
  size: string | null;
  qty: number;
  engr: string;
  velvet?: boolean;
}

export interface Filters {
  type: string;
  stone: string;
  sort: string;
  max: number;
}

export interface BagExtras {
  promo: boolean;
  gift: boolean;
  note: string;
}

export interface CheckoutData {
  ship: ShipKey;
  [field: string]: string;
}

export interface Checkout {
  step: number;
  d: CheckoutData;
}

export interface Order {
  no: string;
  name: string;
  email: string;
  items: BagItem[];
  total: number;
  ship: string;
}

export interface GiftAnswers {
  step: number;
  who?: string;
  occ?: string;
  budget?: string;
  col?: string;
  /** a second set of three pieces is showing */
  more?: number;
  [key: string]: string | number | undefined;
}

export interface BirthMonth {
  m: string;
  s: string;
  n: string;
  cut: BirthCut;
  t: string;
  hd: string;
  sim?: string[];
  /** other stones the trade list accepts for the month (Jewelers of America) */
  also?: string[];
}

export interface JournalEntry {
  slug: string;
  title: string;
  dek: string;
  date: string;
  /** what kind of piece of writing: shown above the title */
  kind: string;
  /** the key points, shown before the text */
  sum: string[];
  img: string;
  /** Hue of the frame behind the cover picture. */
  h: number;
  /** Pieces shown under the article. */
  pieces: string[];
}
