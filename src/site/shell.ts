/* The parts of every page that sit outside <main>: defs for shared SVG gradients, the opening moment,
   header, footer, overlay and toast. Written once, used by every route. */

import { langSelect } from '../core/lang';

/** The three font files every page needs above the fold; `fonts.css` declares them. */
export const PRELOADED_FONTS = [
  'geist-latin',
  'instrument-serif-latin',
  'instrument-serif-latin-italic',
] as const;

/** Icon, font preloads and the stylesheet entry. `base` is the relative path from the page to the site root. */
export const headCommon = (
  base: string,
) => `<link rel="icon" type="image/svg+xml" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Crect width='64' height='64' fill='%230A0A0A'/%3E%3Ctext x='32' y='47' text-anchor='middle' font-family='Georgia,serif' font-style='italic' font-size='46' fill='%23F4F4F2'%3EA%3C/text%3E%3C/svg%3E">
<link rel="apple-touch-icon" href="${base}apple-touch-icon.png">
${PRELOADED_FONTS.map(f => `<link rel="preload" href="${base}fonts/${f}.woff2" as="font" type="font/woff2" crossorigin>`).join('\n')}
<link rel="stylesheet" href="/src/styles/index.css">`;

/** Everything in <body> before <main>. */
export const before = (
  base: string,
  home = false,
) => `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
  <radialGradient id="gloss" cx=".3" cy=".2" r=".85"><stop offset="0" stop-color="#fff" stop-opacity=".42"/><stop offset=".4" stop-color="#fff" stop-opacity=".04"/><stop offset=".75" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity=".3"/></radialGradient>
  <filter id="blur6" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="6"/></filter>
  <radialGradient id="dia" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".6" stop-color="#E4ECFA"/><stop offset="1" stop-color="#9DB0D2"/></radialGradient>
</defs></svg>
${home ? `<div id="intro" aria-hidden="true"><p class="imark"><span class="ink">Auro</span><span class="glint">Auro</span></p><i class="icut"></i><p class="isub">Fine jewellery, London</p></div>` : ''}
<header class="top" id="top"><div class="wrap">
  <div class="tl">
    <button class="tbtn" id="burger" data-act="menu" command="show-modal" commandfor="ov" aria-label="Open menu" aria-haspopup="dialog" aria-expanded="false"><span class="burger" aria-hidden="true"></span><span class="lbl">Menu</span></button>
    <a class="tbtn hide-s" href="${base}collection/" data-nav="collection">Collection</a>
    <a class="tbtn hide-s" href="${base}gifts/" data-nav="gifts">Gifts</a>
  </div>
  <a class="mark" href="${base}" aria-label="Auro, home">Auro</a>
  <div class="tr">
    <button class="ico" data-act="search" command="show-modal" commandfor="ov" aria-haspopup="dialog" aria-label="Search the collection"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg></button>
    <button class="ico" id="themebtn" data-act="theme" aria-label="Switch to dark mode" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path class="moon" d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/><g class="sun"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></g></svg></button>
    <button class="ico" id="soundbtn" data-act="sound" aria-label="Turn sound on" aria-pressed="false"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z"/><g class="won"><path d="M15.5 9a4 4 0 0 1 0 6"/><path d="M18 6.5a7.5 7.5 0 0 1 0 11"/></g><g class="woff"><path d="M16 9.5l5 5M21 9.5l-5 5"/></g></svg></button>
    <a class="tbtn hide-s" href="${base}saved/" data-nav="saved">Saved <span class="count" id="savedcount">0</span></a>
    <button class="tbtn" data-act="bagopen" command="show-modal" commandfor="ov" aria-haspopup="dialog">Bag <span class="count" id="bagcount">0</span></button>
  </div>
</div></header>
`;

/** Everything in <body> after <main>. */
export const after = (base: string) => `<footer><div class="wrap">
  <div class="fcols">
    <nav aria-label="Shop"><h2>Shop</h2><a href="${base}collection/">Collection</a><a href="${base}#room-emerald">Emerald</a><a href="${base}#room-ruby">Ruby</a><a href="${base}#room-sapphire">Sapphire</a></nav>
    <nav aria-label="Discover"><h2>Discover</h2><a href="${base}gifts/">Gift finder</a><a href="${base}birthstones/">Birthstones</a><a href="${base}bespoke/">Bespoke</a><a href="${base}journal/">Journal</a><a href="${base}atelier/">Atelier</a><a href="${base}atelier/#visit">Book a visit</a></nav>
    <nav aria-label="Your account"><h2>Yours</h2><a href="${base}saved/">Saved pieces</a><a href="${base}bag/">Bag</a><a href="${base}checkout/">Checkout</a></nav>
    <div class="fpick"><h2>Currency</h2><label class="vh" for="cur">Currency</label><select id="cur"><option>GBP</option><option>USD</option><option>EUR</option></select><h2>Language</h2>${langSelect('lang')}</div>
  </div>
  <p class="fbig">Auro</p>
  <div class="frow">
    <p>Fine jewellery, London. A concept store: nothing here is for sale and no payment is taken. Dollar and euro prices are indicative.</p>
    <p>Designed by <strong>Amirreza Ashab</strong>, 2026</p>
  </div>
</div></footer>
<dialog class="ov" id="ov"><div class="ov-panel" id="ovp" tabindex="-1"></div></dialog>
<div class="toast" id="toast" popover="manual" role="status" aria-live="polite"></div>`;
