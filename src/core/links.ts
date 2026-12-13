/* ---------- addresses ----------
   Every page is its own HTML file, so moving between pages is an ordinary browser navigation.
   This module only names pages and turns the short link form into real addresses. */

/**
 * Site base path. Each page says where the site root is, relative to itself, so the same files work on
 * GitHub Pages and in a copy hosted elsewhere. Outside a browser (when pages are written) the build base is used.
 */
const rootMeta =
  typeof document === 'undefined'
    ? null
    : document.querySelector<HTMLMetaElement>('meta[name="auro-root"]')?.content;
export const ROOT: string = rootMeta ? new URL(rootMeta, location.href).pathname : import.meta.env.BASE_URL;
const ROUTES = new Set([
  'home',
  'collection',
  'bespoke',
  'gifts',
  'birthstones',
  'journal',
  'atelier',
  'saved',
  'bag',
  'checkout',
  'confirmed',
]);
export const isRoute = (k: string) => ROUTES.has(k) || /^(piece|journal|room)-[a-z0-9-]+$/.test(k);
/**
 * When the site is opened through explicit file names (a copy served from plain files), links keep that form,
 * so "collection/" becomes "collection/index.html".
 */
const FILES = typeof location !== 'undefined' && location.pathname.endsWith('/index.html');
const dir = (p: string) => (FILES ? p + 'index.html' : p);
export function keyToPath(k: string) {
  if (!k || k === 'home') return dir(ROOT);
  if (k.startsWith('room-')) return dir(ROOT) + '#' + k;
  let m = k.match(/^piece-(.+)$/);
  if (m) return dir(ROOT + 'piece/' + m[1] + '/');
  m = k.match(/^journal-(.+)$/);
  if (m) return dir(ROOT + 'journal/' + m[1] + '/');
  return dir(ROOT + k + '/');
}
/** Pages served at other addresses (not-found, offline) say which page they are. */
const forcedKey =
  typeof document === 'undefined'
    ? null
    : document.querySelector<HTMLMetaElement>('meta[name="auro-key"]')?.content;
export function curKey() {
  if (forcedKey) return forcedKey;
  let p = location.pathname;
  p = p.startsWith(ROOT) ? p.slice(ROOT.length) : (p + '/').startsWith(ROOT) ? '' : p.replace(/^\//, '');
  p = p.replace(/index\.html$/, '').replace(/\/+$/, '');
  if (!p) return 'home';
  const a = p.split('/');
  if (a[0] === 'piece' && a[1]) return 'piece-' + a[1];
  if (a[0] === 'journal' && a[1]) return 'journal-' + a[1];
  return a.join('-');
}
function legacyHash() {
  /* old #links keep working: #collection -> /collection/ */
  const h = location.hash.slice(1);
  if (h && !h.startsWith('room-') && isRoute(h)) location.replace(keyToPath(h));
}
/** Opens another page of the site. */
export function go(url: string) {
  const u = new URL(url, location.href);
  if (u.href !== location.href) location.assign(u.href);
}
/** Turns the short in-page link form (href="#collection") into real addresses, for markup written as text. */
/* a key may carry a query (href="#collection?type=ring"): the page is the part before it */
const linkTo = (k: string) => {
  const q = k.indexOf('?');
  const key = q < 0 ? k : k.slice(0, q);
  return isRoute(key) ? keyToPath(key) + (q < 0 ? '' : k.slice(q)) : null;
};
export const pathLinks = (html: string) =>
  html.replace(/href="#([^"]+)"/g, (m, k: string) => {
    const to = linkTo(k);
    return to ? `href="${to}"` : m;
  });
function fixLinks(root?: ParentNode | null) {
  (root || document).querySelectorAll('a[href^="#"]').forEach(a => {
    const to = linkTo(a.getAttribute('href')!.slice(1));
    if (to) a.setAttribute('href', to);
  });
}

export function setup() {
  legacyHash();
  /* markup drawn by the scripts (overlays, toasts, redrawn sections) uses the short form too */
  new MutationObserver(ms => {
    for (const m of ms)
      for (const n of m.addedNodes)
        if (n instanceof Element) {
          if (n.matches('a[href^="#"]')) fixLinks(n.parentNode);
          else fixLinks(n);
        }
  }).observe(document.documentElement, { childList: true, subtree: true });
  fixLinks();
}
