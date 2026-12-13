import { byId, esc } from '../data/catalogue';
import { jBySlug } from '../data/journal';

/* Names and parents of pages for the back link. Pure, so it also runs when pages are written at build time. */
const NAVL: Record<string, string> = {
  home: 'Home',
  collection: 'Collection',
  bespoke: 'Bespoke',
  atelier: 'Atelier',
  saved: 'Saved',
  bag: 'Bag',
  checkout: 'Checkout',
  gifts: 'Gift finder',
  birthstones: 'Birthstones',
  journal: 'Journal',
  confirmed: 'Home',
};
export function navLabel(h: string) {
  h = h || 'home';
  if (h.startsWith('room-')) {
    const k = h.slice(5);
    return k.charAt(0).toUpperCase() + k.slice(1);
  }
  if (h.startsWith('piece-')) {
    const p = byId(h.slice(6));
    return p ? p.name : 'Collection';
  }
  if (h.startsWith('journal-')) {
    const j = jBySlug(h.slice(8));
    return j && j.title.length < 30 ? j.title : 'Journal';
  }
  return NAVL[h] || 'Home';
}
export const navParent = (h: string) =>
  h.startsWith('piece-')
    ? 'collection'
    : h.startsWith('journal-')
      ? 'journal'
      : h === 'checkout'
        ? 'bag'
        : h === 'birthstones'
          ? 'gifts'
          : 'home';
/** The back link markup: to the page visited before, or else to the page above this one. */
export function backBarHTML(h: string, prev: string | null = null) {
  if (h === 'home' || h.startsWith('room-') || h === 'confirmed') return '';
  const to = prev || navParent(h);
  return `<div class="backbar"><a class="backlink" href="#${to}" data-back="${prev ? 1 : 0}"><span aria-hidden="true">←</span> Back to ${esc(navLabel(to))}</a></div>`;
}
