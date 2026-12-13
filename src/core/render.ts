import { markLoaded } from './events';
import { curKey, keyToPath } from './links';
import { whenShown } from './prerender';
import { count, keep, personal, save, saved, seen } from './state';
import { app } from './store';
import { RM, byId } from '../data/catalogue';
import { dust } from '../fx/reveal';
import { initJourney } from '../fx/rooms';
import { closeOv, openOv, ovKind } from '../ui/overlay';
import { drawerHTML } from '../ui/overlay-views';
import { vAtelier } from '../views/atelier';
import { vBag, vSaved } from '../views/bag';
import { vBespoke } from '../views/bespoke';
import { vBirth } from '../views/birthstones';
import { vCheckout, vConfirmed } from '../views/checkout';
import { vCollection } from '../views/collection';
import { vGifts } from '../views/gifts';
import { vHome } from '../views/home';
import { vOffline } from '../views/offline';
import { vMissing } from '../views/missing';
import { vPiece } from '../views/piece';

/* ---------- router ---------- */
export const main = document.getElementById('main')!;

app.jObs = null;
/** Draws the content for the current address from the current state. */
export function render() {
  const html = view();
  if (html === null) {
    /* the journal's words are fetched only now: the written page already has them, so this is a redraw (a new currency, say) */
    const key = curKey();
    void import('../views/journal-draw').then(m => {
      if (curKey() !== key) return;
      main.innerHTML = m.journalHTML(key);
      afterDraw();
    });
    return;
  }
  main.innerHTML = html;
  afterDraw();
}
/**
 * Builds the content for the current address. Views also set up the state their controls work on
 * (the selected metal and size, for example), so this runs on every page even when the written HTML is kept.
 */
function view(): string | null {
  const h = curKey();
  if (h === 'journal' || h.startsWith('journal-')) return null;
  let html,
    nav = '',
    title = '';
  const pp = h.startsWith('piece-') && byId(h.slice(6));
  if (pp) {
    html = vPiece(pp);
    nav = 'collection';
    title = pp.name;
  } else if (h === 'collection') {
    html = vCollection();
    nav = h;
    title = 'Collection';
  } else if (h === 'bespoke') {
    html = vBespoke();
    nav = h;
    title = 'Bespoke';
  } else if (h === 'atelier') {
    html = vAtelier();
    nav = h;
    title = 'Atelier';
  } else if (h === 'saved') {
    html = vSaved();
    nav = h;
    title = 'Saved';
  } else if (h === 'bag') {
    html = vBag();
    nav = h;
    title = 'Bag';
  } else if (h === 'checkout') {
    html = vCheckout();
    nav = 'bag';
    title = 'Checkout';
  } else if (h === 'confirmed' && app.lastOrder) {
    html = vConfirmed();
    title = 'Order placed';
  } else if (h === 'gifts') {
    html = vGifts();
    nav = h;
    title = 'Find a gift';
  } else if (h === 'birthstones') {
    html = vBirth();
    nav = 'gifts';
    title = 'Birthstones';
  } else if (h === 'offline') {
    html = vOffline();
    title = 'Offline';
  } else if (!h || h === 'home' || h === 'confirmed' || h.startsWith('room-')) {
    html = vHome();
  } else {
    html = vMissing();
    title = 'Page not found';
  }
  document.title = (title ? title + ' | ' : '') + 'Auro Fine Jewellery';
  document
    .querySelectorAll<HTMLElement>('[data-nav]')
    .forEach(a =>
      a.dataset.nav === nav ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'),
    );
  return html;
}
function afterDraw() {
  const s = document.getElementById('sort') as HTMLSelectElement | null;
  if (s) s.value = app.flt.sort;
  dust();
  initJourney();
  markLoaded(main);
  /* parts that live across redraws (the bespoke 3D view) put themselves back */
  document.dispatchEvent(new Event('auro:drawn'));
}
/** Pages whose content always comes from this visitor's own state rather than from the written page. */
const STATEFUL = new Set(['saved', 'bag', 'checkout', 'confirmed']);

/**
 * First paint of a page. The HTML already holds the page as a first-time visitor sees it,
 * so it is drawn again only when this visitor's bag, saved pieces, currency or history change it.
 */
/** A picture that is mid-flight in a page transition keeps flying when the page is redrawn under it:
    returns a function that gives its name to the picture that takes its place. */
function flyingPicture() {
  const img = main.querySelector<HTMLElement>('img.photo[style*="view-transition-name"]');
  if (!img) return null;
  const name = img.style.viewTransitionName;
  const href = img.closest('a[href]')?.getAttribute('href');
  const onStage = !!img.closest('.pstage');
  return () => {
    const next = onStage
      ? main.querySelector<HTMLElement>('.pstage .art img.photo')
      : href
        ? main.querySelector<HTMLElement>(`a[href="${CSS.escape(href)}"] img.photo`)
        : null;
    if (next) next.style.viewTransitionName = name;
  };
}

export function start() {
  const h = curKey();
  if (h === 'confirmed' && !app.lastOrder) {
    location.replace(keyToPath('home'));
    return;
  }
  const piece = h.startsWith('piece-') ? byId(h.slice(6)) : undefined;
  /* a filtered collection or a shared bespoke design is in the address, not in the written page */
  const filtered =
    (h === 'collection' || h === 'bespoke' || h === 'gifts' || h === 'birthstones') &&
    location.search.length > 1;
  /* the written birthstone page shows the month it was built in */
  const staleMonth =
    h === 'birthstones' && main.querySelector<HTMLElement>('[data-bm]')?.dataset.bm !== String(app.bMonth);
  const html = view();
  if (html !== null && (STATEFUL.has(h) || filtered || staleMonth || personal(piece?.id))) {
    const flying = flyingPicture();
    main.innerHTML = html;
    flying?.();
  }
  afterDraw();
  if (piece) whenShown(() => seen(piece.id));
}

/** Moves to another step on the same page (checkout), with a view transition when the browser has one. */
export function route() {
  closeOv(true);
  keep();
  const go = () => {
    render();
    scrollTo(0, 0);
    main.focus({ preventScroll: true });
  };
  if (document.startViewTransition && !RM) {
    document.documentElement.classList.add('vt');
    const vt = document.startViewTransition(go);
    vt.ready.catch(() => {});
    const vtEnd = () => document.documentElement.classList.remove('vt');
    vt.finished.then(vtEnd, vtEnd);
  } else go();
}
export function rerender() {
  const ae = document.activeElement as HTMLElement | null,
    d = ae && ae.dataset,
    id = ae && ae.id,
    y = scrollY;
  const key =
    d && d.act
      ? `[data-act="${d.act}"]` +
        (d.g != null ? `[data-g="${d.g}"]` : '') +
        (d.v != null ? `[data-v="${d.v}"]` : '') +
        (d.n != null ? `[data-n="${d.n}"]` : '')
      : null;
  keep();
  render();
  scrollTo(0, y);
  const el = (id && document.getElementById(id)) || (key && main.querySelector<HTMLElement>(key));
  if (el) el.focus({ preventScroll: true });
}
function bump() {
  const c = document.getElementById('bagcount')!;
  c.classList.remove('bump');
  void c.offsetWidth;
  c.classList.add('bump');
}
/** A copy of the picture flies into the bag counter. */
function fly(src: HTMLElement | SVGElement | null, done: () => void) {
  const dst = document.getElementById('bagcount');
  if (!src || RM || !dst || !src.getBoundingClientRect().width) {
    done();
    return;
  }
  const a = src.getBoundingClientRect(),
    b = dst.getBoundingClientRect(),
    c = src.cloneNode(true) as HTMLElement;
  c.removeAttribute('id');
  Object.assign(c.style, {
    position: 'fixed',
    left: a.left + 'px',
    top: a.top + 'px',
    width: a.width + 'px',
    height: a.height + 'px',
    margin: '0',
    zIndex: '95',
    pointerEvents: 'none',
    objectFit: 'contain',
  });
  document.body.appendChild(c);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2),
    dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const an = c.animate(
    [
      { transform: 'translate(0,0) scale(1)' },
      { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 90}px) scale(.45)`, offset: 0.55 },
      { transform: `translate(${dx}px,${dy}px) scale(.05)`, opacity: 0.5 },
    ],
    { duration: 780, easing: 'cubic-bezier(.55,0,.55,1)' },
  );
  an.onfinish = () => {
    c.remove();
    done();
  };
}
export const toBag = (src: HTMLElement | SVGElement | null) => {
  save();
  fly(src, () => {
    badge();
    bump();
    openOv('drawer', drawerHTML(), 'Your bag');
  });
};
export function badge() {
  document.getElementById('bagcount')!.textContent = String(count());
  document.getElementById('savedcount')!.textContent = String(saved.length);
}
let tt: ReturnType<typeof setTimeout> | undefined;
export function toast(html: string) {
  const t = document.getElementById('toast')!;
  t.innerHTML = html;
  /* a popover lives in the top layer, so it stays above an open dialog */
  if (!t.matches(':popover-open')) t.showPopover?.();
  clearTimeout(tt);
  tt = setTimeout(() => t.hidePopover?.(), 3600);
}
export function afterBag() {
  save();
  badge();
  if (ovKind === 'drawer') openOv('drawer', drawerHTML(), 'Your bag');
  const h = curKey();
  if (h === 'bag' || h === 'checkout') rerender();
}
