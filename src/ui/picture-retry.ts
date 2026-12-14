/* Pictures that fail to arrive are asked for again.
   On a phone the signal can drop for a moment while a page is loading. A picture whose request failed in that moment
   stays empty until the page is opened again: the browser does not try a second time by itself. So a failed picture
   is asked for again a little later (a few times, each wait longer than the one before), and every picture still
   missing is asked for again as soon as the phone is back online.

   Asking again means setting the same addresses once more on the picture's <source> elements and its <img>: the
   browser treats that as a change and chooses a file again. Both `srcset` and `src` are set, because some browsers
   only start a new request when `src` is set. */

/** Waits before each new try, in milliseconds. */
const WAITS = [1500, 4000, 9000];
const tries = new WeakMap<HTMLImageElement, number>();
const waiting = new WeakSet<HTMLImageElement>();

/** A picture that was requested and did not arrive (a picture still waiting to be loaded is not broken). */
const broken = (img: HTMLImageElement) =>
  img.complete && img.naturalWidth === 0 && !!(img.currentSrc || img.src);

/** Sets the picture's addresses again so the browser requests it once more. */
function reload(img: HTMLImageElement) {
  const pic = img.parentElement?.tagName === 'PICTURE' ? img.parentElement : null;
  pic?.querySelectorAll('source').forEach(s => {
    const set = s.getAttribute('srcset');
    if (set) s.setAttribute('srcset', set);
  });
  const set = img.getAttribute('srcset');
  if (set) img.setAttribute('srcset', set);
  const src = img.getAttribute('src');
  if (src) img.setAttribute('src', src);
}

function schedule(img: HTMLImageElement) {
  if (waiting.has(img)) return;
  const n = tries.get(img) ?? 0;
  if (n >= WAITS.length) return;
  waiting.add(img);
  setTimeout(() => {
    waiting.delete(img);
    if (!img.isConnected || !broken(img)) return;
    /* with no connection a try is wasted: the 'online' listener below asks again when it comes back */
    if (!navigator.onLine) return;
    tries.set(img, n + 1);
    reload(img);
  }, WAITS[n]);
}

/** Every broken picture on the page, asked for again now (used when the connection comes back). */
function retryAll() {
  document.querySelectorAll('img').forEach(img => {
    if (!broken(img)) return;
    tries.delete(img);
    reload(img);
  });
}

export function setup() {
  /* error events do not bubble, but they can be caught on the way down */
  document.addEventListener(
    'error',
    e => {
      const t = e.target;
      if (t instanceof HTMLImageElement) schedule(t);
    },
    true,
  );
  /* a picture may have failed before this script ran */
  document.querySelectorAll('img').forEach(img => broken(img) && schedule(img));
  addEventListener('online', retryAll);
  /* back on a page the browser kept in memory, perhaps after the signal dropped */
  addEventListener('pageshow', e => e.persisted && retryAll());
}
