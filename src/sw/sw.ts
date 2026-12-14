/* The service worker: keeps the site working on a bad or missing connection.
   - The files every page needs (stylesheet, script, fonts) and an offline page are stored when the worker installs.
   - Pages come from the network first, so a visitor always gets the current page; a page they have seen before is
     the fallback, and the offline page after that. Navigation preload keeps the network path as fast as without a worker.
   - Pictures are shown from storage at once and refreshed in the background. A picture request that fails is sent
     once more a moment later, so a short drop in the signal does not leave an empty frame.
   The build writes the file list and a version into the two constants declared below. */

const sw = self as unknown as ServiceWorkerGlobalScope;
/** Files to store at install, relative to the folder the site is served from. */
declare const __PRECACHE__: readonly string[];
declare const __VERSION__: string;

const STATIC = `auro-static-${__VERSION__}`;
const PAGES = `auro-pages-${__VERSION__}`;
/** Kept across versions: refreshed in the background, so a replaced photo shows up on the next visit. */
const IMAGES = 'auro-images';
const KEEP = new Set([STATIC, PAGES, IMAGES]);

const MAX_PAGES = 40;
const MAX_IMAGES = 160;
/** On a connection that hangs, a page already stored is shown after this long. */
const WAIT_MS = 4000;

const scope = sw.registration.scope;
const OFFLINE = new URL('offline/', scope).href;
const precached = new Set(__PRECACHE__.map(p => new URL(p, scope).href));

sw.addEventListener('install', event => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then(cache => cache.addAll([...precached]))
      .then(() => sw.skipWaiting()),
  );
});

sw.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (!KEEP.has(name)) await caches.delete(name);
      await sw.registration.navigationPreload?.enable();
      await sw.clients.claim();
    })(),
  );
});

/** Keeps a cache to its newest `max` entries. */
async function trim(name: string, max: number) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  for (const key of keys.slice(0, Math.max(0, keys.length - max))) await cache.delete(key);
}

async function page(event: FetchEvent): Promise<Response> {
  const { request } = event;
  const cache = await caches.open(PAGES);
  const stored = await cache.match(request, { ignoreSearch: false });
  const live = (async () => {
    const response = (await event.preloadResponse) ?? (await fetch(request));
    if (response.ok && response.type === 'basic') {
      await cache.put(request, response.clone());
      event.waitUntil(trim(PAGES, MAX_PAGES));
    }
    return response;
  })();
  try {
    /* with a stored copy to fall back on, do not wait forever for a connection that has stalled */
    const response = stored
      ? await Promise.race([live, new Promise<never>((_, no) => setTimeout(no, WAIT_MS))])
      : await live;
    return response;
  } catch {
    live.catch(() => undefined);
    if (stored) return stored;
    /* a filtered list (?stone=ruby) can stand in for the same page without its filter */
    const plain = await cache.match(request, { ignoreSearch: true });
    if (plain) return plain;
    return (
      (await caches.match(OFFLINE)) ??
      new Response('Offline', { status: 503, headers: { 'content-type': 'text/plain' } })
    );
  }
}

/** A picture request that fails outright (the signal dropped for a moment) is sent once more before giving up. */
const RETRY_MS = 1200;
async function fetchPicture(request: Request): Promise<Response> {
  try {
    return await fetch(request);
  } catch {
    await new Promise(r => setTimeout(r, RETRY_MS));
    return fetch(request);
  }
}

async function picture(event: FetchEvent): Promise<Response> {
  const cache = await caches.open(IMAGES);
  const stored = await cache.match(event.request);
  const refresh = fetchPicture(event.request).then(response => {
    if (response.ok) {
      cache.put(event.request, response.clone()).then(() => trim(IMAGES, MAX_IMAGES));
    }
    return response;
  });
  if (stored) {
    event.waitUntil(refresh.catch(() => undefined));
    return stored;
  }
  return refresh;
}

sw.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== sw.location.origin || !url.href.startsWith(scope)) return;
  if (request.mode === 'navigate') {
    event.respondWith(page(event));
  } else if (precached.has(url.href)) {
    event.respondWith(caches.match(request).then(hit => hit ?? fetch(request)));
  } else if (url.pathname.includes('/img/')) {
    event.respondWith(picture(event));
  }
});
