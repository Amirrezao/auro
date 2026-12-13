import { ROOT, curKey } from '../core/links';
import { whenShown } from '../core/prerender';
import { navLabel } from '../ui/back-nav';

/* ===== offline support: register the worker, and list stored pages on the offline page ===== */
/** The page key (such as "piece-solenne") for an address inside the site. */
function keyOf(pathname: string) {
  const p = pathname
    .slice(ROOT.length)
    .replace(/index\.html$/, '')
    .replace(/\/+$/, '');
  if (!p) return 'home';
  const [a, b] = p.split('/');
  return b && (a === 'piece' || a === 'journal') ? `${a}-${b}` : p.split('/').join('-');
}

async function listStored() {
  const box = document.getElementById('cached');
  if (!box || !('caches' in window)) return;
  const found = new Map<string, string>();
  for (const name of await caches.keys()) {
    if (!name.startsWith('auro-pages-')) continue;
    for (const req of await (await caches.open(name)).keys()) {
      const url = new URL(req.url);
      const key = keyOf(url.pathname);
      if (key !== 'offline' && key !== 'checkout' && key !== 'confirmed')
        found.set(url.pathname, navLabel(key));
    }
  }
  if (!found.size) return;
  box.querySelector('ul')!.innerHTML = [...found]
    .sort((a, b) => a[1].localeCompare(b[1]))
    .map(([path, label]) => `<li><a href="${path}">${label}</a></li>`)
    .join('');
  box.hidden = false;
}

export function setup() {
  if (curKey() === 'offline') void listStored();
  if (import.meta.env.DEV || !('serviceWorker' in navigator)) return;
  /* after the page has loaded, so it never competes with the first view; a prerendered page waits for its visitor */
  whenShown(() => {
    const register = () =>
      navigator.serviceWorker.register(ROOT + 'sw.js', { scope: ROOT }).catch(() => undefined);
    /* storing the files for offline use waits until the browser has nothing else to do */
    const idle = () =>
      'requestIdleCallback' in window
        ? requestIdleCallback(register, { timeout: 5000 })
        : setTimeout(register, 2000);
    if (document.readyState === 'complete') idle();
    else addEventListener('load', idle, { once: true });
  });
}
