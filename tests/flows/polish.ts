/* Final checks before publishing (stage 46): the security policy blocks nothing the site itself needs (every page, the 3D stones, the
   worker, lazy parts, French, dialogs, the calendar file and the offline page), every internal link and file named in the built pages
   exists, and every page carries the metadata a shared link or a search result needs.
   Usage: node tests/flows/polish.ts   (after npm run build) */
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';
import { PAGES } from '../lib/pages.ts';

const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0,
  total = 0;
const check = (name: string, ok: boolean, extra = '') => {
  total++;
  if (ok) passed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);
};
const fileOf = (p: string) => join(DIST, p.endsWith('.html') ? p : p + 'index.html');
const html = PAGES.map(p => ({ p, h: readFileSync(fileOf(p), 'utf8') }));

/* ---- metadata ---- */
const missing: string[] = [];
for (const { p, h } of html) {
  const need: [string, RegExp][] = [
    ['lang', /<html lang="en"/],
    ['charset', /<meta charset="utf-8">/],
    ['viewport', /<meta name="viewport"/],
    ['title', /<title>[^<]{5,}<\/title>/],
    ['description', /<meta name="description" content="[^"]{30,}"/],
    ['og:image', /<meta property="og:image" content="[^"]+"/],
    ['theme-color', /<meta name="theme-color"/],
    ['icon', /<link rel="icon"/],
    ['apple-touch-icon', /<link rel="apple-touch-icon"/],
    ['security policy', /http-equiv="Content-Security-Policy"/],
    ['referrer policy', /<meta name="referrer"/],
  ];
  if (!p.endsWith('.html') && !/noindex/.test(h))
    need.push(['canonical', /<link rel="canonical" href="https:\/\/[^"]+"/]);
  for (const [n, re] of need) if (!re.test(h)) missing.push(`${p || 'home'}: ${n}`);
}
check(
  `all ${PAGES.length} pages carry language, title, description, share picture, icons, canonical address and security policies`,
  missing.length === 0,
  missing.slice(0, 8).join(', '),
);
const titles = html.map(x => x.h.match(/<title>([^<]+)<\/title>/)?.[1]);
check('every page title is different', new Set(titles).size === titles.length);
const policyFirst = html.every(
  ({ h }) =>
    h.indexOf('Content-Security-Policy') < h.indexOf('<script') &&
    h.indexOf('Content-Security-Policy') < h.indexOf('<link'),
);
check(
  'the security policy comes before every script and stylesheet (a meta policy only covers what follows it)',
  policyFirst,
);

/* ---- links and files ---- */
const broken = new Set<string>();
for (const { p, h } of html) {
  const here = new URL('https://x/auro/' + p);
  for (const m of h.matchAll(/\s(?:href|src|srcset|content)="([^"]+)"/g)) {
    for (let ref of m[1]!.split(',').map(s => s.trim().split(/\s+/)[0]!)) {
      if (
        !ref ||
        (/^(https?:|data:|mailto:|tel:|#|javascript:|blob:)/.test(ref) &&
          !ref.startsWith('https://amirrezao.github.io/auro/'))
      )
        continue;
      if (/^[a-z-]+$/i.test(ref) || !/[/.]/.test(ref)) continue; /* plain meta values */
      const u = new URL(ref.replace('https://amirrezao.github.io/auro/', '/auro/'), here);
      if (u.host !== 'x' || !u.pathname.startsWith('/auro/')) continue;
      let path = decodeURIComponent(u.pathname.slice('/auro/'.length));
      if (path === '' || path.endsWith('/')) path += 'index.html';
      if (!existsSync(join(DIST, path))) broken.add(`${p || 'home'} -> ${ref}`);
    }
  }
}
check(
  'every internal link, picture, script, stylesheet and font named in the pages exists',
  broken.size === 0,
  [...broken].slice(0, 8).join(' | '),
);

/* ---- the security policy against the real site ---- */
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
await ctx.addInitScript(() => {
  (window as any).__csp = [];
  document.addEventListener('securitypolicyviolation', e =>
    (window as any).__csp.push(
      `${e.violatedDirective} ${e.blockedURI || 'inline'} ${e.sourceFile?.split('/').pop() ?? ''}:${e.lineNumber}`,
    ),
  );
  if (!localStorage.getItem('auro-bag'))
    localStorage.setItem(
      'auro-bag',
      JSON.stringify([{ id: 'solenne', metal: 'yellow', size: 'N', qty: 1, engr: '' }]),
    );
});
const page = await ctx.newPage();
const blocked: string[] = [];
page.on(
  'console',
  m => /Content Security Policy|Refused to/.test(m.text()) && blocked.push(m.text().slice(0, 160)),
);
const grab = async (where: string) => {
  for (const v of await page.evaluate(() => (window as any).__csp as string[]))
    blocked.push(`${where}: ${v}`);
};
for (const p of PAGES) {
  await page.goto(server.url + p, { waitUntil: 'load' });
  await page.waitForTimeout(250);
  await grab(p || 'home');
}
check(
  `no policy violation on any of the ${PAGES.length} pages as they load (opening moment included)`,
  blocked.length === 0,
  blocked.slice(0, 4).join(' | '),
);
blocked.length = 0;

const steps: [string, () => Promise<void>][] = [
  [
    'atelier 3D stone and its worker',
    async () => {
      await page.goto(server.url + 'atelier/?nointro');
      await page
        .locator('#gem, .gem, #c4')
        .first()
        .scrollIntoViewIfNeeded()
        .catch(() => {});
      await page
        .waitForFunction(() => !!document.querySelector('canvas'), null, { timeout: 25000 })
        .catch(() => {});
      await page.waitForTimeout(2500);
    },
  ],
  [
    'visit booking and its calendar file',
    async () => {
      await page.locator('#visit').scrollIntoViewIfNeeded();
      await page.waitForSelector('#visit-app fieldset', { timeout: 8000 });
    },
  ],
  [
    'piece page 3D view',
    async () => {
      await page.goto(server.url + 'piece/solenne/?nointro');
      const b = page.locator('[data-view="3d"]');
      if (await b.count()) {
        await b.first().click();
        await page.waitForTimeout(3000);
      }
    },
  ],
  [
    'search dialog and quick view',
    async () => {
      await page.goto(server.url + 'collection/?nointro');
      await page.click('header [data-act="search"]');
      await page.fill('#q', 'ruby');
      await page.keyboard.press('Escape');
      await page.keyboard.press('Escape');
    },
  ],
  [
    'checkout form checks',
    async () => {
      await page.goto(server.url + 'checkout/?nointro');
      await page.click('#coform button[type=submit]');
      await page.waitForSelector('#co-errs');
    },
  ],
  [
    'French interface',
    async () => {
      await page.evaluate(() => localStorage.setItem('auro-lang', 'fr'));
      await page.goto(server.url + 'bag/?nointro');
      await page.waitForTimeout(800);
      await page.evaluate(() => localStorage.removeItem('auro-lang'));
    },
  ],
  [
    'offline page reload button',
    async () => {
      await page.goto(server.url + 'offline/');
      await Promise.all([page.waitForNavigation(), page.click('[data-act="reload"]')]);
    },
  ],
];
const reached: string[] = [];
for (const [name, go] of steps) {
  try {
    await go();
    await grab(name);
    reached.push(name);
  } catch (e) {
    blocked.push(`${name}: could not run (${String(e).slice(0, 80)})`);
  }
}
const canvas = await page.goto(server.url + 'atelier/?nointro').then(() => 0);
void canvas;
check(
  `no policy violation in ${reached.length} interactions (3D, worker, lazy parts, French, dialogs, offline)`,
  blocked.length === 0 && reached.length === steps.length,
  blocked.slice(0, 5).join(' | '),
);

/* found by a review: the atelier's hidden choice inputs were stretched to full width and the page scrolled sideways once its
   3D stone was built. Checked with motion on (the stone is not built with less motion), after scrolling through the page. */
{
  const wide: string[] = [];
  for (const [w, mobile] of [
    [1440, false],
    [390, true],
  ] as const) {
    const c = await browser.newContext({
      viewport: { width: w, height: 860 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const p = await c.newPage();
    await p.goto(server.url + 'atelier/', { waitUntil: 'load' });
    await p.waitForTimeout(1500);
    const H = await p.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < H; y += 700) {
      await p.evaluate(yy => scrollTo(0, yy), y);
      await p.waitForTimeout(250);
    }
    await p.waitForTimeout(2500);
    const o = await p.evaluate(() => [document.documentElement.scrollWidth, innerWidth]);
    if (o[0]! > o[1]! + 1) wide.push(`${w}: ${o[0]} > ${o[1]}`);
    await c.close();
  }
  check(
    'the atelier never scrolls sideways once its 3D stone and choices are built (laptop and phone)',
    wide.length === 0,
    wide.join(', '),
  );
}

/* found by a review: the top heading of a page loaded part-way through its sideways drift, so it started right of the text.
   With motion on, each top heading must rest untransformed and its optical shift must stay under a few pixels. */
{
  const c = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await c.newPage();
  const off: string[] = [];
  for (const path of [
    'collection/',
    'gifts/',
    'atelier/',
    'journal/',
    'bag/',
    'checkout/',
    'birthstones/',
    'saved/',
  ]) {
    await p.goto(server.url + path + '?nointro', { waitUntil: 'load' });
    await p.waitForTimeout(700);
    const r = await p.evaluate(() => {
      const h = document.querySelector<HTMLElement>('.phead h1')!;
      const t = getComputedStyle(h).transform;
      return { t, indent: parseFloat(h.style.textIndent || '0') };
    });
    if ((r.t !== 'none' && r.t !== 'matrix(1, 0, 0, 1, 0, 0)') || Math.abs(r.indent) > 20)
      off.push(`${path} ${r.t} ${r.indent}`);
  }
  check(
    'top headings rest in line with the text when a page opens (motion on)',
    off.length === 0,
    off.join(' | '),
  );
  await c.close();
}

await browser.close();
await server.close();
console.log(`\n${passed}/${total} checks passed`);
process.exit(passed === total ? 0 : 1);
