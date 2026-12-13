/* A page the browser draws in the background (a "prerender") runs all its scripts before anyone has arrived.
   Anything that writes to storage, starts an animation or counts a visit has to wait until the visitor really gets there. */

/** True while this page is being drawn in the background and has not been shown yet. */
export const hidden = (): boolean =>
  (document as Document & { prerendering?: boolean }).prerendering === true;

/** Runs `fn` when the visitor arrives at the page: at once for an ordinary visit, on activation for a prerender. */
export function whenShown(fn: () => void): void {
  if (hidden()) document.addEventListener('prerenderingchange', fn, { once: true });
  else fn();
}

/** Runs `fn` only if the page was prerendered, at the moment it is shown. Used to bring stale content up to date. */
export function onShown(fn: () => void): void {
  if (hidden()) document.addEventListener('prerenderingchange', fn, { once: true });
}
