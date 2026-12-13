import type { Lang } from '../i18n/types';
import type { BagExtras, BagItem, Checkout, CurrencyCode, Filters, GiftAnswers, Order } from '../types';

/**
 * Values that several modules both read and change. They live on one object so any module
 * can update them (an imported variable cannot be reassigned from outside its own module).
 * Each owning module sets the starting value when it loads.
 */
export interface AppState {
  cur: CurrencyCode;
  /** The language the visitor chose; the pages themselves are written in English. */
  lang: Lang;
  bMonth: number;
  dark: boolean;
  /** Lighting on the product page: daylight or candlelight. */
  light: 'day' | 'candle';
  bag: BagItem[];
  flt: Filters;
  bx: BagExtras;
  co: Checkout;
  lastOrder: Order | null;
  gf: GiftAnswers;
  /** Watches the steps of the rough-to-ring story. */
  jObs: IntersectionObserver | null;
}

export const app = {} as AppState;
