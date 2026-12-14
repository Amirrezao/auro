/* Page transitions between documents. The browser animates from one page to the next by itself
   (@view-transition in effects/transitions.css); this script only directs it:

   - It names the kind of move as a transition type, so the CSS can play a different animation for each:
     "deeper" (into a page further down, such as collection to piece), "up" (back up, or the Back button),
     "across" (a page at the same depth) and "morph" (a picture flies between the two pages).
   - It picks the picture that flies. Leaving a page for a piece page, the picture of the card or room that
     was clicked is named "piece"; the piece page names its main picture the same, and the browser moves one
     into the other. Leaving a piece page for a page that shows the same piece, the flight runs the other way.

   The function is written into <head> of every page as a plain script, not loaded with the module bundle:
   `pagereveal` fires before the first paint, before a module script has run. So it must not import anything
   and must keep to plain browser APIs. */
export function pageTransitions() {
  const KEY = 'auro-morph';
  const NAME = 'piece';
  type VT = ViewTransition & { types?: Set<string> };
  type SwapEvent = Event & { viewTransition: VT | null; activation: NavigationActivation | null };
  type RevealEvent = Event & { viewTransition: VT | null };

  /** Root of the site, from the meta tag every page carries. */
  const root = () =>
    new URL(
      document.querySelector<HTMLMetaElement>('meta[name="auro-root"]')?.content || './',
      location.href,
    );
  /** Path below the site root, without index.html: "piece/solenne/". */
  const rel = (href: string) => {
    const u = new URL(href, location.href);
    const base = root().pathname;
    return (u.pathname.startsWith(base) ? u.pathname.slice(base.length) : u.pathname).replace(
      /index\.html$/,
      '',
    );
  };
  const depth = (href: string) => rel(href).split('/').filter(Boolean).length;
  const pieceOf = (href: string) => /^piece\/([^/]+)\/$/.exec(rel(href))?.[1] ?? null;

  const inView = (el: Element) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth;
  };
  /** The picture that stands for a link: the one inside it, or the main one of its card or room. */
  const pictureOf = (a: Element) =>
    a.querySelector<HTMLImageElement>('img.photo') ??
    a.closest('.card,.room')?.querySelector<HTMLImageElement>('img.photo.main, img.photo') ??
    null;
  /** A visible picture on this page that links to the given piece, preferring the link that was clicked. */
  const cardFor = (id: string, clicked?: Element | null) => {
    const links = [...document.querySelectorAll<HTMLAnchorElement>('a[href]')].filter(
      a => pieceOf(a.href) === id,
    );
    if (clicked && links.includes(clicked as HTMLAnchorElement)) links.unshift(clicked as HTMLAnchorElement);
    for (const a of links) {
      const img = pictureOf(a);
      if (img && inView(img)) return img;
    }
    return null;
  };
  const stage = () => document.querySelector<HTMLImageElement>('.pstage .art img.photo');
  const clear = () =>
    document.querySelectorAll<HTMLElement>('img.photo').forEach(i => (i.style.viewTransitionName = ''));
  /** A skipped transition (an embedding frame that turns them off, say) is not an error. */
  const quiet = (vt: VT) => [vt.ready, vt.finished, vt.updateCallbackDone].forEach(p => p.catch(() => {}));
  const store = (v: string | null) => {
    try {
      if (v) sessionStorage.setItem(KEY, v);
      else sessionStorage.removeItem(KEY);
    } catch {}
  };
  const stored = () => {
    try {
      return sessionStorage.getItem(KEY);
    } catch {
      return null;
    }
  };

  /* The browser can drop a transition before this script sees it (a slow device, a page still settling); the
     page then simply loads without one. That leaves a rejected promise nobody could catch: not an error. */
  addEventListener('unhandledrejection', e => {
    const r = e.reason as { name?: string; message?: string } | undefined;
    if (r?.name === 'InvalidStateError' && /transition/i.test(r.message ?? '')) e.preventDefault();
  });

  let clicked: Element | null = null;
  addEventListener('click', e => (clicked = (e.target as Element).closest?.('a[href]') ?? null), true);

  /* leaving this page */
  addEventListener('pageswap', ev => {
    const e = ev as SwapEvent;
    store(null);
    if (!e.viewTransition) return;
    quiet(e.viewTransition);
    if (!e.activation?.entry?.url) return;
    const to = e.activation.entry.url;
    const target = pieceOf(to);
    const here = pieceOf(location.href);
    let img: HTMLImageElement | null = null;
    if (target && target !== here)
      img = cardFor(target, clicked); // card or room → its piece page
    else if (here && !target) img = stage(); // piece page → a page that may show the same piece
    if (img && inView(img)) {
      img.style.viewTransitionName = NAME;
      store(target ? `to:${target}` : `from:${here}`);
    }
  });

  /* arriving on this page, before its first paint */
  addEventListener('pagereveal', ev => {
    const e = ev as RevealEvent;
    clear();
    const flight = stored();
    store(null);
    const vt = e.viewTransition;
    if (!vt) return;
    quiet(vt);
    const act = (globalThis as { navigation?: { activation?: NavigationActivation | null } }).navigation
      ?.activation;
    const from = act?.from?.url;
    let kind = 'across';
    if (act?.navigationType === 'traverse' && act.from && act.entry && act.entry.index < act.from.index)
      kind = 'up';
    else if (from && depth(location.href) > depth(from)) kind = 'deeper';
    else if (from && depth(location.href) < depth(from)) kind = 'up';

    let morph: HTMLImageElement | null = null;
    if (flight?.startsWith('to:') && pieceOf(location.href) === flight.slice(3)) morph = stage();
    else if (flight?.startsWith('from:')) morph = cardFor(flight.slice(5));
    if (morph) morph.style.viewTransitionName = NAME;
    else if (flight) kind += ' lost'; // the old page sent a picture this page cannot catch: let it fade

    for (const t of [...kind.split(' '), ...(morph ? ['morph'] : [])]) vt.types?.add(t);
    const done = () => clear();
    vt.finished.then(done, done);
  });

  /* photographs may fade in (components/media.css), but whatever happens to the other scripts, every photograph is
     shown shortly after the page has loaded, and after four seconds at most */
  document.documentElement.classList.add('fade');
  const showAll = () => document.querySelectorAll('img.photo:not(.ld)').forEach(i => i.classList.add('ld'));
  addEventListener('load', () => setTimeout(showAll, 1200), { once: true });
  setTimeout(showAll, 4000);

  /* Browsers that cannot animate between pages: fade the page out when a link on this site is followed,
     and fade the next one in. Browsers that can (Chrome, Edge, Safari) use the view transition above instead. */
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!('PageRevealEvent' in globalThis) && !still) {
    try {
      if (document.referrer && new URL(document.referrer).origin === location.origin)
        document.documentElement.classList.add('page-in');
    } catch {}
    addEventListener('click', e => {
      const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
      if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
        return;
      if (a.target && a.target !== '_self') return;
      if (a.hasAttribute('download') || a.origin !== location.origin) return;
      if (a.pathname === location.pathname && a.search === location.search)
        return; /* same page, a section link */
      e.preventDefault();
      document.documentElement.classList.add('page-out');
      setTimeout(() => (location.href = a.href), 150);
    });
    addEventListener('pageshow', () => document.documentElement.classList.remove('page-out'));
  }

  /* On a slow connection the next page can take a while to answer, and until it does the old page stays as it is:
     a tap seems to do nothing. When a link to another page of the site has been followed and the page is still here a
     moment later, a thin line runs along the top of the screen (effects/transitions.css) to show it is on its way. */
  let wait: ReturnType<typeof setTimeout> | undefined;
  const stopWait = () => {
    clearTimeout(wait);
    document.documentElement.classList.remove('nav-wait');
  };
  addEventListener('click', e => {
    const a = (e.target as Element).closest?.('a[href]') as HTMLAnchorElement | null;
    if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey)
      return;
    if ((a.target && a.target !== '_self') || a.hasAttribute('download') || a.origin !== location.origin)
      return;
    if (a.pathname === location.pathname && a.search === location.search) return;
    stopWait();
    wait = setTimeout(() => {
      document.documentElement.classList.add('nav-wait');
      /* a navigation that never happens (stopped by the visitor) must not leave the line running */
      wait = setTimeout(stopWait, 20000);
    }, 350);
  });
  addEventListener('pagehide', stopWait);
  addEventListener('pageshow', stopWait);

  /* back on a page kept in memory: no picture may keep its name from the last flight */
  addEventListener('pageshow', e => e.persisted && clear());
}
