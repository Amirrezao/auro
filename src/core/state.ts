import { app } from './store';
import { storedLang } from './lang';
import { CUTNAME, METALS, SIZES, STONES, byId, esc, resolve } from '../data/catalogue';
import type {
  BagExtras,
  BagItem,
  BespokeState,
  Checkout,
  Cut,
  Filters,
  MetalKey,
  Order,
  PieceType,
  Selection,
  ShipKey,
} from '../types';

/** Pieces viewed most recently, newest first. */
export let recent: string[] = [];
try {
  recent = JSON.parse(localStorage.getItem('auro-recent') || '[]').filter(byId);
} catch (e) {}
export function seen(id: string) {
  recent = [id, ...recent.filter(x => x !== id)].slice(0, 8);
  try {
    localStorage.setItem('auro-recent', JSON.stringify(recent));
  } catch (e) {}
}
app.dark = false;
app.light = 'day';
try {
  app.dark = localStorage.getItem('auro-theme') === 'dark';
} catch (e) {}
export function applyTheme() {
  document.body.classList.toggle('dark', app.dark);
  const b = document.getElementById('themebtn');
  if (b) {
    b.setAttribute('aria-pressed', String(app.dark));
    b.setAttribute('aria-label', app.dark ? 'Switch to light mode' : 'Switch to dark mode');
  }
}

/* ---------- state ---------- */
const load = <T>(k: string, d: T): T => {
  try {
    return JSON.parse(localStorage.getItem(k)!) || d;
  } catch (e) {
    return d;
  }
};
const store = (k: string, v: unknown) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch (e) {}
};
app.bag = load<BagItem[]>('auro-bag', []).filter(
  i => i && (i.id === 'bespoke' ? i.cfg && STONES[i.cfg.stone] : byId(i.id)),
);
/** Ids of saved pieces. */
export const saved = load<string[]>('auro-saved', []).filter(byId);
export const save = () => {
  store('auro-bag', app.bag);
  store('auro-saved', saved);
  keep();
};
/** Everything stored that another page or tab may have changed, as one string to compare. */
export function snapshot() {
  try {
    return ['auro-bag', 'auro-saved', 'auro-recent', 'auro-cur', 'auro-theme']
      .map(k => localStorage.getItem(k))
      .concat(['auro-bagx', 'auro-checkout', 'auro-order'].map(k => sessionStorage.getItem(k)))
      .join('|');
  } catch (e) {
    return '';
  }
}
/** Reads stored state again after the page comes back from the browser's memory or another tab changes it. */
export function reload() {
  app.bag = load<BagItem[]>('auro-bag', []).filter(
    i => i && (i.id === 'bespoke' ? i.cfg && STONES[i.cfg.stone] : byId(i.id)),
  );
  saved.splice(0, saved.length, ...load<string[]>('auro-saved', []).filter(byId));
  recent = load<string[]>('auro-recent', []).filter(byId);
  app.bx = sload<BagExtras>('auro-bagx', app.bx);
  app.co = sload<Checkout>('auro-checkout', app.co);
  app.lastOrder = sload<Order | null>('auro-order', null);
  try {
    app.dark = localStorage.getItem('auro-theme') === 'dark';
    const c = localStorage.getItem('auro-cur');
    if (c === 'GBP' || c === 'USD' || c === 'EUR') app.cur = c;
    app.lang = storedLang();
  } catch (e) {}
}
/** True when this visitor's own state changes what a page shows, compared with the page as written at build time. */
export const personal = (current?: string) =>
  app.bag.length > 0 || saved.length > 0 || app.cur !== 'GBP' || recent.some(id => id !== current);
export const count = () => app.bag.reduce((n, i) => n + i.qty, 0);
/* ---------- state that follows the visitor from page to page ---------- */
/** For this tab only: an order in progress and the order just placed. */
const sload = <T>(k: string, d: T): T => {
  try {
    return JSON.parse(sessionStorage.getItem(k)!) ?? d;
  } catch (e) {
    return d;
  }
};
const sstore = (k: string, v: unknown) => {
  try {
    sessionStorage.setItem(k, JSON.stringify(v));
  } catch (e) {}
};
export const DEFAULT_FILTERS: Filters = { type: 'all', stone: 'all', sort: 'featured', max: 9000 };
/** Collection filters live in the address, so a filtered view can be shared and survives a reload. */
export function filtersFromURL(search: string): Filters {
  const q = new URLSearchParams(search);
  const max = Number(q.get('max'));
  return {
    type: q.get('type') || 'all',
    stone: q.get('stone') || 'all',
    sort: q.get('sort') || 'featured',
    max: max >= 1500 && max <= 9000 ? max : 9000,
  } as Filters;
}
export function filtersQuery(f: Filters) {
  const q = new URLSearchParams();
  for (const k of ['type', 'stone', 'sort', 'max'] as const)
    if (f[k] !== DEFAULT_FILTERS[k]) q.set(k, String(f[k]));
  const s = q.toString();
  return s ? '?' + s : '';
}
app.flt = typeof location === 'undefined' ? { ...DEFAULT_FILTERS } : filtersFromURL(location.search);
/** Options picked on the product page and in the quick-look window. */
export const selections: Record<string, Selection> = { pdp: {} as Selection, quick: {} as Selection };
export const BS_DEFAULT: BespokeState = {
  type: 'ring',
  cut: 'oval',
  stone: 'ruby',
  metal: 'yellow',
  halo: false,
  ct: 1.5,
  size: 'N',
};
export const bespokeDesign: BespokeState = { ...BS_DEFAULT };
/** How the bespoke stage is showing the design: the drawing, or the 3D view (busy while it starts). */
export const bsUI: { mode: 'drawing' | '3d'; busy: boolean } = { mode: 'drawing', busy: false };
/** A design lives in the address (only the choices that differ from the default), so it can be shared, kept as a
    bookmark and comes back after a reload. Anything that is not a real choice is ignored. */
export function bsFromURL(search: string): BespokeState {
  const q = new URLSearchParams(search);
  const d = { ...BS_DEFAULT };
  const type = q.get('piece') as PieceType | null;
  if (type && ['ring', 'pendant', 'earrings'].includes(type)) {
    d.type = type;
    const Z = SIZES[type];
    d.size = Z ? Z.v[Z.d] : null;
  }
  const cut = q.get('cut') as Cut | null;
  if (cut && cut in CUTNAME) d.cut = cut;
  const stone = q.get('stone');
  if (stone && stone in STONES) d.stone = stone;
  const metal = q.get('metal') as MetalKey | null;
  if (metal && metal in METALS) d.metal = metal;
  const ct = Number(q.get('ct'));
  if (ct >= 0.5 && ct <= 3) d.ct = Math.round(ct * 10) / 10;
  const size = q.get('size');
  const Z = SIZES[d.type];
  if (size && Z?.v.includes(size)) d.size = size;
  d.halo = q.get('halo') === '1' && d.cut !== 'emerald' && d.type !== 'earrings';
  return d;
}
export function bsQuery(b: BespokeState = bespokeDesign) {
  const q = new URLSearchParams();
  if (b.type !== BS_DEFAULT.type) q.set('piece', b.type);
  for (const k of ['cut', 'stone', 'metal'] as const) if (b[k] !== BS_DEFAULT[k]) q.set(k, b[k]);
  if (b.ct !== BS_DEFAULT.ct) q.set('ct', b.ct.toFixed(1));
  if (b.halo) q.set('halo', '1');
  const Z = SIZES[b.type];
  if (b.size && Z && b.size !== Z.v[Z.d]) q.set('size', b.size);
  const s = q.toString();
  return s ? '?' + s : '';
}
if (typeof location !== 'undefined' && /\/bespoke\/?(index\.html)?$/.test(location.pathname))
  Object.assign(bespokeDesign, bsFromURL(location.search));
/** The four Cs explorer: cut, colour and clarity grades, and carat weight. */
export const c4: Record<'cut' | 'col' | 'cla' | 'ct', number> = { cut: 3, col: 2, cla: 2, ct: 1 };
app.bx = sload<BagExtras>('auro-bagx', { promo: false, gift: false, note: '' });
app.co = sload<Checkout>('auro-checkout', { step: 1, d: { ship: 'courier' } });
app.lastOrder = sload<Order | null>('auro-order', null);
try {
  const c = localStorage.getItem('auro-cur');
  if (c === 'GBP' || c === 'USD' || c === 'EUR') app.cur = c;
} catch (e) {}
/** Writes what this tab needs on the next page: bag extras, checkout progress, the last order and the currency. */
export function keep() {
  sstore('auro-bagx', app.bx);
  sstore('auro-checkout', app.co);
  sstore('auro-order', app.lastOrder);
  try {
    localStorage.setItem('auro-cur', app.cur);
  } catch (e) {}
}
export const SHIP: Record<ShipKey, { name: string; note: string; cost: number }> = {
  courier: { name: 'Insured courier', note: '2 to 4 working days, signature required', cost: 0 },
  hand: { name: 'Next-day delivery by hand', note: 'Central London only', cost: 35 },
};
export function totals() {
  const sub = app.bag.reduce((n, i) => n + resolve(i).price * i.qty, 0),
    disc = app.bx.promo ? Math.round(sub * 0.1) : 0,
    ship = SHIP[app.co.d.ship].cost;
  return { sub, disc, ship, total: sub - disc + ship };
}
const keyOf = (i: BagItem) => [i.id, i.metal, i.size, i.engr || '', JSON.stringify(i.cfg || 0)].join('|');
export function addItem(it: BagItem) {
  const k = app.bag.find(i => keyOf(i) === keyOf(it));
  k ? (k.qty = Math.min(9, k.qty + it.qty)) : app.bag.push(it);
}
export const optText = (i: BagItem) =>
  METALS[i.metal].name +
  (i.size ? ', ' + (resolve(i).type === 'ring' ? 'size ' : '') + i.size : '') +
  (i.engr ? ', engraved “' + esc(i.engr) + '”' : '');
