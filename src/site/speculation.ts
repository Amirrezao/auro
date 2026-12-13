/* Which pages the browser may fetch or draw ahead of a click, written into every page as speculation rules.
   Chrome and Edge read them; other browsers ignore the tag and load pages as usual. */
import type { Route } from './routes';

interface Rule {
  where: { and: unknown[] };
  eagerness: 'moderate';
  tag: string;
}

/**
 * `base` is the site's path on the server ("/auro/").
 * Nothing starts while the page is loading, so it never competes with the picture the visitor is waiting for:
 * `moderate` means the pointer has rested on a link for 200 ms or been pressed, or, on a touch screen, the visitor
 * has stopped scrolling. Every page may be fetched this way (small documents, no scripts run). Pages that only make sense for one visitor and
 * change what they show (bag, saved) are fetched but not drawn; checkout and the confirmation are left alone.
 * Links are chosen by address only: in Chrome, leaving out links by CSS selector did not hold for links that the
 * page's own scripts had already drawn (the back link, the header), so no rule depends on it.
 */
export function speculationRules(base: string, routes: Route[]) {
  const pathOf = (r: Route) => base + r.path + '*';
  const none = routes.filter(r => r.speculate === 'none').map(pathOf);
  const fetchOnly = routes.filter(r => r.speculate === 'prefetch').map(pathOf);
  const where = (leave: string[]) => ({
    and: [{ href_matches: base + '*' }, ...(leave.length ? [{ not: { href_matches: leave } }] : [])],
  });
  const prefetch: Rule = { where: where(none), eagerness: 'moderate', tag: 'auro-prefetch' };
  const prerender: Rule = {
    where: where([...none, ...fetchOnly]),
    eagerness: 'moderate',
    tag: 'auro-prerender',
  };
  return { prefetch: [prefetch], prerender: [prerender] };
}
