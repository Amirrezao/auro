/* Checks the home page (stage 35): every kind of piece is shown near the top and each tile opens the whole
   collection of that kind; the hero picture leads to the piece it shows; a returning visitor finds the pieces they
   looked at, a first visit does not.
   Usage: node tests/flows/home.ts   (after npm run build) */
import { runnerImport } from 'vite';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const { module: cat } = await runnerImport<typeof import('../../src/data/catalogue.ts')>(new URL('../../src/data/catalogue.ts', import.meta.url).pathname);
const P = cat.P;

const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0;
let total = 0;
const check = (name: string, ok: boolean, extra = '') => {
  total++;
  if (ok) passed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);
};
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];

for (const size of [{ name: 'laptop', width: 1280, height: 800, mobile: false }, { name: 'phone', width: 390, height: 844, mobile: true }]) {
  const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, isMobile: size.mobile, hasTouch: size.mobile, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + '?nointro');
  const tiles = await page.$$eval('.kind', as => as.map(a => ({ href: (a as HTMLAnchorElement).getAttribute('href')!, name: a.querySelector('strong')!.textContent, meta: a.querySelector('.kmeta')!.textContent, top: a.getBoundingClientRect().top + scrollY })));
  const types = tiles.map(t => new URL(t.href, 'http://x/').searchParams.get('type'));
  check(`${size.name}: four tiles, one for each kind of piece the shop makes`, JSON.stringify(types.sort()) === JSON.stringify([...new Set(P.map(p => p.type))].sort()), JSON.stringify(types));
  const counts = tiles.every(t => {
    const type = new URL(t.href, 'http://x/').searchParams.get('type');
    const n = P.filter(p => p.type === type).length;
    return t.meta!.startsWith(`${n} piece`);
  });
  check(`${size.name}: each tile counts the pieces of its kind`, counts, JSON.stringify(tiles.map(t => t.meta)));
  check(`${size.name}: every kind is reached within the first two screens`, Math.max(...tiles.map(t => t.top)) < size.height * 2, JSON.stringify(tiles.map(t => Math.round(t.top))));
  if (size.name === 'phone') {
    /* a tile opens the collection already narrowed to its kind, and nothing narrower */
    await page.locator('.kind', { hasText: 'Earrings' }).click();
    await page.waitForURL(/collection\/\?type=earrings/);
    const shown = await page.$$eval('#grid .card a[href*="/piece/"], #grid a.card[href*="/piece/"], #grid [data-id]', els => [...new Set(els.map(e => (e.getAttribute('href') || '').split('/piece/')[1]?.replace(/\/.*/, '') || e.getAttribute('data-id')))]);
    const want = P.filter(p => p.type === 'earrings').map(p => p.id).sort();
    check('phone: the Earrings tile opens the collection with exactly the earrings', JSON.stringify(shown.filter(Boolean).sort()) === JSON.stringify(want), JSON.stringify(shown));
    await page.goBack();
  }
  const hero = await page.$eval('.hring', a => ({ href: a.getAttribute('href'), img: !!a.querySelector('img'), cap: a.querySelector('.hcap')?.textContent }));
  check(`${size.name}: the hero ring is a link to the bespoke page, with its name`, /\/bespoke\/$/.test(hero.href!) && hero.img && /^The Auro ring, made to commission$/.test(hero.cap!), JSON.stringify(hero));
  const gap = await page.evaluate(() => {
    const w = document.querySelector('.word')!, r = document.querySelector('.hring img')!.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(w).fontSize);
    /* the letters end 5.5% of the word size above the word's box; the drop's point is 19% of the picture's width down it */
    return Math.round(r.top + 0.19 * r.width - (w.getBoundingClientRect().bottom - 0.055 * size));
  });
  check(`${size.name}: the hero ring keeps clear of the word, even at the top of its 10 px float`, gap > 12, `${gap} px`);
  check(`${size.name}: a first visit has no "Recently viewed" row`, (await page.locator('h2', { hasText: 'Recently viewed' }).count()) === 0);
  await ctx.close();
}

/* a returning visitor */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  await ctx.addInitScript(() => localStorage.setItem('auro-recent', JSON.stringify(['vesper', 'tide'])));
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + '?nointro');
  const row = await page.evaluate(() => {
    const h = [...document.querySelectorAll('h2')].find(h => h.textContent === 'Recently viewed');
    const sec = h?.closest('section');
    return sec ? { names: [...sec.querySelectorAll('.card h3, .card .nm, .card strong')].map(e => e.textContent), before: !!(sec.compareDocumentPosition(document.querySelector('.state')!) & Node.DOCUMENT_POSITION_FOLLOWING), html: sec.textContent!.slice(0, 200) } : null;
  });
  check('returning visitor: the pieces they looked at come straight after the kinds of piece', !!row && row.before && /Vesper/.test(row.html) && /Tide/.test(row.html), JSON.stringify(row));
  await ctx.close();
}

check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
