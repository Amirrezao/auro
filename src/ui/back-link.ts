import { curKey } from '../core/links';
import { hidden, onShown } from '../core/prerender';
import { main } from '../core/render';
import { backBarHTML } from './back-nav';

/* ===== back link on every page except home ===== */
/** The pages visited in this tab, kept for the tab so the back link can name the real previous page. */
const KEY = 'auro-trail';
function trail(): string[] {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) || '[]');
  } catch (e) {
    return [];
  }
}
let NAV: string[] = [];
function navTrack() {
  NAV = trail();
  const h = curKey();
  if (NAV.length > 1 && NAV[NAV.length - 2] === h) NAV.pop();
  else if (NAV[NAV.length - 1] !== h) NAV.push(h);
  NAV = NAV.slice(-20);
  try {
    sessionStorage.setItem(KEY, JSON.stringify(NAV));
  } catch (e) {}
}
/** Replaces the written back link (which points at the page above) with one naming the page visited before. */
export function backBar() {
  const html = backBarHTML(curKey(), NAV.length > 1 ? NAV[NAV.length - 2] : null);
  main.querySelector(':scope > .backbar')?.remove();
  if (html) main.insertAdjacentHTML('afterbegin', html);
}

export function setup() {
  /* a prerendered page joins the trail only when the visitor gets there, so the back link names the page they came from */
  if (hidden())
    onShown(() => {
      navTrack();
      backBar();
    });
  else navTrack();
  /* coming back to a page the browser kept in memory counts as a visit too */
  addEventListener('pageshow', e => {
    if (e.persisted) {
      navTrack();
      backBar();
    }
  });
  document.addEventListener('click', e => {
    const a = (e.target as Element).closest<HTMLElement>('a[data-back="1"]');
    if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault();
    /* Going back through history keeps the earlier page as it was (scroll place, filters). Where history cannot move
       (a page opened in a new tab, or shown inside another site's frame), follow the link itself instead. */
    const here = location.href;
    const target = (a as HTMLAnchorElement).href;
    let left = false;
    addEventListener('pagehide', () => (left = true), { once: true });
    if (history.length > 1) history.back();
    setTimeout(
      () => {
        if (!left && location.href === here) location.href = target;
      },
      history.length > 1 ? 350 : 0,
    );
  });
}
