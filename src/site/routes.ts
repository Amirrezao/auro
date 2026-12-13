/* Every page of the site, described once. The build writes one HTML file per route from this list,
   and the sitemap is made from it too, so a new piece or article needs no hand-written page. */
import { P, byId } from '../data/catalogue';
import { JOURNAL } from '../data/journal';
import { readMinutes } from '../data/journal-text';
import type { JournalEntry, Piece } from '../types';
import { vAtelier } from '../views/atelier';
import { vBag, vSaved } from '../views/bag';
import { vBespoke } from '../views/bespoke';
import { vBirth } from '../views/birthstones';
import { vCheckout } from '../views/checkout';
import { vCollection } from '../views/collection';
import { vGifts } from '../views/gifts';
import { vHome } from '../views/home';
import { vArticle, vJournal } from '../views/journal';
import { vMissing } from '../views/missing';
import { vOffline } from '../views/offline';
import { vPiece } from '../views/piece';
import { collectionList, organization, product } from './merchant';

export const SITE_URL = 'https://amirrezao.github.io/auro/';
export const SITE_NAME = 'Auro Fine Jewellery';
const GENERIC = 'Auro Fine Jewellery, a concept fine-jewellery store designed as a gallery.';

type Json = { [key: string]: unknown };

export interface Route {
  /** The short name the scripts use for this page, such as "collection" or "piece-solenne". */
  key: string;
  /** Output file, relative to the site root. */
  file: string;
  /** Address of the page, relative to the site root ("" for home). */
  path: string;
  /** Page name before " | Auro Fine Jewellery"; empty for home. */
  title: string;
  description: string;
  /** Kept out of search results: pages that only make sense for one visitor. */
  noindex?: boolean;
  /** Served at addresses other than its own (not-found, offline): it names no address and finds the site root by its full path. */
  anyDepth?: boolean;
  /** What the browser may do with this page before a click: everything by default, only fetch it, or nothing. */
  speculate?: 'prefetch' | 'none';
  /** Which header link is marked as the current section. */
  nav?: string;
  /** Extra structured data besides the WebPage entry every page gets. */
  ld?: (url: string) => Json[];
  /** The page content inside <main>, as the scripts would draw it for a first visit. */
  body: () => string;
}

/** Search engines show about 155 characters; longer text is cut at a word with an ellipsis. */
export function clip(t: string, max = 155) {
  if (t.length <= max) return t;
  const cut = t.slice(0, max - 2);
  return cut.slice(0, cut.lastIndexOf(' ')) + '…';
}

const pieceRoute = (p: Piece): Route => ({
  key: 'piece-' + p.id,
  file: `piece/${p.id}/index.html`,
  path: `piece/${p.id}/`,
  title: p.name,
  description: clip(p.desc ?? ''),
  nav: 'collection',
  ld: url => [
    product(p, SITE_URL, url),
    {
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: 'Auro', item: SITE_URL },
        { '@type': 'ListItem', position: 2, name: 'Collection', item: SITE_URL + 'collection/' },
        { '@type': 'ListItem', position: 3, name: p.name, item: url },
      ],
    },
  ],
  body: () => vPiece(byId(p.id)!),
});

const articleRoute = (j: JournalEntry): Route => ({
  key: 'journal-' + j.slug,
  file: `journal/${j.slug}/index.html`,
  path: `journal/${j.slug}/`,
  title: j.title,
  description: clip(j.dek),
  nav: 'journal',
  ld: url => [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: j.title,
      description: j.dek,
      url,
      datePublished: new Date(j.date + ' UTC').toISOString().slice(0, 10),
      timeRequired: `PT${readMinutes(j)}M`,
      articleSection: j.kind,
      author: { '@type': 'Person', name: 'Amirreza Ashab' },
      publisher: { '@type': 'Organization', name: 'Auro' },
    },
  ],
  body: () => vArticle(j),
});

const page = (
  key: string,
  title: string,
  description: string,
  body: () => string,
  extra: Partial<Route> = {},
): Route => ({
  key,
  file: `${key}/index.html`,
  path: `${key}/`,
  title,
  description,
  nav: key,
  body,
  ...extra,
});

export const ROUTES: Route[] = [
  {
    key: 'home',
    file: 'index.html',
    path: '',
    title: '',
    description:
      'Auro: fine jewellery made to order in London. Rubies, emeralds, sapphires and diamonds, set by hand in 18-carat gold. A concept store by Amirreza Ashab.',
    ld: () => [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE_NAME,
        url: SITE_URL,
        description:
          'A concept fine-jewellery store designed as a gallery: colour rooms for each stone, a bespoke ring builder, a ring sizer and a three-step checkout. Designed and built by Amirreza Ashab.',
        inLanguage: 'en',
        creator: { '@type': 'Person', name: 'Amirreza Ashab' },
        '@id': SITE_URL + '#website',
        publisher: { '@id': SITE_URL + '#organization' },
      },
      organization(SITE_URL),
    ],
    body: vHome,
  },
  page(
    'collection',
    'Collection',
    'Twelve pieces in 18-carat gold, each made to order in about three weeks.',
    vCollection,
    {
      ld: url => [collectionList(P, SITE_URL, url)],
    },
  ),
  page(
    'bespoke',
    'Bespoke',
    'Nothing is cut until you approve the drawing, and the price you see is the price you pay.',
    vBespoke,
  ),
  page(
    'gifts',
    'Find a gift',
    'Four quick questions, then three pieces chosen for the person you have in mind.',
    vGifts,
  ),
  page(
    'birthstones',
    'Birthstones',
    'Every month has its stone. Choose a month to see its stone, what it is known for, and the pieces made with it.',
    vBirth,
    { nav: 'gifts' },
  ),
  page(
    'journal',
    'Journal',
    'Notes from the bench on stones, settings and keeping fine jewellery for a lifetime.',
    vJournal,
  ),
  page(
    'atelier',
    'Atelier',
    clip(
      'Auro takes its name from aurum, the Latin word for gold, the metal every piece here begins in. The workshop is four benches, one window and a rule that no piece leaves until its maker would wear it.',
    ),
    vAtelier,
  ),
  page('saved', 'Saved', GENERIC, vSaved, { noindex: true, speculate: 'prefetch' }),
  page('bag', 'Bag', GENERIC, vBag, { noindex: true, speculate: 'prefetch' }),
  page('checkout', 'Checkout', GENERIC, vCheckout, { noindex: true, nav: 'bag', speculate: 'none' }),
  page('confirmed', 'Order placed', 'Fine jewellery cut and set by hand in a small London atelier.', vHome, {
    noindex: true,
    nav: undefined,
    speculate: 'none',
  }),
  page(
    'offline',
    'Offline',
    'You are offline. Pages you have already visited are still available on this device.',
    vOffline,
    {
      noindex: true,
      nav: undefined,
      speculate: 'none',
      anyDepth: true,
    },
  ),
  {
    key: 'missing',
    anyDepth: true,
    file: '404.html',
    path: '404.html',
    title: 'Page not found',
    description: 'We could not find that page. The link may be old or mistyped.',
    noindex: true,
    body: vMissing,
  },
  ...P.map(pieceRoute),
  ...JOURNAL.map(articleRoute),
];
