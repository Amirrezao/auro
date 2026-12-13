/* Checks the journal (stage 39): every article has a contents list whose links reach real headings, key points before
   the text, a reading time worked out from the words, a comfortable line length, a next article, sharing, and dates
   and length in its structured data.
   Usage: node tests/flows/journal.ts   (after npm run build) */
import { runnerImport } from 'vite';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const { module: d } = await runnerImport<typeof import('../../src/data/journal.ts')>(new URL('../../src/data/journal.ts', import.meta.url).pathname);
const { module: t } = await runnerImport<typeof import('../../src/data/journal-text.ts')>(new URL('../../src/data/journal-text.ts', import.meta.url).pathname);
const j = { ...d, ...t };
const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0, total = 0;
const check = (name: string, ok: boolean, extra = '') => { total++; if (ok) passed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`); };
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];

check('every article has three key points and a kind', j.JOURNAL.every(a => a.sum.length === 3 && a.kind));
check('reading time follows the words, not a guess (each article is now a real read, 3 to 8 minutes)', j.JOURNAL.every(a => j.readTime(a) === `${j.readMinutes(a)} min read` && j.readMinutes(a) >= 3 && j.readMinutes(a) <= 8));
check('heading ids are unique and safe', j.JOURNAL.every(a => { const ids = j.sections(a).map(s => s.id); return new Set(ids).size === ids.length && ids.every(i => /^s-[a-z0-9-]+$/.test(i)); }));

const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push(String(e)));

await page.goto(server.url + 'journal/?nointro');
const cards = await page.$$eval('.jlead .jdate, .jcard .jdate', es => es.map(e => e.textContent ?? ''));
check('the list shows the kind, date and reading time of every article', cards.length === 3 && cards.every(t => t.split('·').length === 3 && /min read$/.test(t)), cards.join(' | '));

for (const a of j.JOURNAL) {
  await page.goto(server.url + `journal/${a.slug}/?nointro`);
  const toc = await page.$$eval('.toc a', as => as.map(x => x.getAttribute('href')!));
  check(`${a.slug}: contents has one link per heading, each reaching a heading`, toc.length === j.sections(a).length && toc.length >= 4 && (await page.$$eval('.toc a', as => as.every(x => { const t = document.getElementById(x.getAttribute('href')!.slice(1)); return !!t && t.tagName === 'H3'; }))));
  check(`${a.slug}: the contents is a named navigation`, (await page.$eval('nav.toc', n => document.getElementById(n.getAttribute('aria-labelledby')!)?.textContent)) === 'In this article');
  check(`${a.slug}: key points come before the text`, await page.evaluate(() => { const b = document.querySelector('.pbody')!; return b.firstElementChild!.classList.contains('sum') && b.querySelectorAll('.sum li').length === 3; }));
  check(`${a.slug}: shows the same reading time as the list`, (await page.$eval('header .jdate:last-child', e => e.textContent))!.endsWith(j.readTime(a)));
  check(`${a.slug}: one first-level heading, headings in order`, await page.evaluate(() => document.querySelectorAll('h1').length === 1 && !document.querySelector('.pbody h1')));
  const next = await page.$eval('.jcard', c => c.getAttribute('href')!);
  check(`${a.slug}: Read next is another article`, !next.includes(a.slug) && /journal\//.test(next), next);
  const ld = await page.$$eval('script[type="application/ld+json"]', ss => ss.map(s => JSON.parse(s.textContent!)).flat());
  const art = ld.find(x => x['@type'] === 'Article');
  check(`${a.slug}: structured data has a date and the reading time`, /^\d{4}-\d{2}-\d{2}$/.test(art?.datePublished) && art?.timeRequired === `PT${j.readMinutes(a)}M`, JSON.stringify(art));
}

await page.goto(server.url + 'journal/care/?nointro');
const target = await page.$eval('.toc li:nth-child(3) a', a => a.getAttribute('href')!);
await page.click(`.toc a[href="${target}"]`);
await page.waitForTimeout(400);
check('a contents link brings its heading into view and into the address', (await page.$eval(target, h => { const r = h.getBoundingClientRect(); return r.top >= 0 && r.top < 300; })) && new URL(page.url()).hash === target);

const cpl = await page.evaluate(() => {
  const b = document.querySelector('.pbody p:not(.pshare)') as HTMLElement, cs = getComputedStyle(b);
  const c = document.createElement('canvas').getContext('2d')!;
  c.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
  const sample = 'the quick brown fox jumps over a lazy dog and keeps on running ';
  return b.getBoundingClientRect().width / (c.measureText(sample).width / sample.length);
});
check('the text runs 50 to 75 characters a line', cpl >= 50 && cpl <= 75, cpl.toFixed(0));
check('on a laptop the contents sits beside the text and stays in view', await page.evaluate(() => { const s = document.querySelector('.pside')!, b = document.querySelector('.pbody')!; return getComputedStyle(s).position === 'sticky' && s.getBoundingClientRect().right <= b.getBoundingClientRect().left; }));
await page.evaluate(() => scrollTo(0, 1200));
await page.waitForTimeout(200);
check('the contents stays on screen while reading', await page.$eval('.pside', s => { const r = s.getBoundingClientRect(); return r.top >= 0 && r.top < 200; }));

await page.addInitScript(() => { (navigator as unknown as { share: unknown }).share = (d: unknown) => { (window as unknown as { shared: unknown }).shared = d; return Promise.resolve(); }; });
await page.reload();
await page.click('[data-act="jshare"]');
const shared = await page.evaluate(() => (window as unknown as { shared?: { title: string; url: string } }).shared);
check('Share this article offers the title and this page\'s address', !!shared && shared.title.startsWith('Caring for fine jewellery') && /\/journal\/care\/$/.test(shared.url), JSON.stringify(shared));

await page.selectOption('#cur', 'USD');
await page.waitForSelector('.pbody .sum', { timeout: 5000 });
await page.waitForTimeout(400);
check('changing currency redraws the article with its words and new prices', (await page.$$eval('.pbody h3', h => h.length)) >= 4 && (await page.$$eval('.row3 .card', c => c.some(x => /\$|US/.test(x.textContent ?? '')))) && (await page.$$('.toc a')).length >= 4);

const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
const pp = await ph.newPage();
pp.on('pageerror', e => errors.push(String(e)));
await pp.goto(server.url + 'journal/engagement-ring/?nointro');
check('on a phone nothing scrolls sideways', await pp.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
check('on a phone the contents comes before the text, as a list of links', await pp.evaluate(() => { const t = document.querySelector('.toc')!, b = document.querySelector('.pbody')!; return !!(t.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) && getComputedStyle(document.querySelector('.pside')!).position !== 'sticky'; }));
check('contents links are easy to press (at least 24 px tall)', await pp.$$eval('.toc a', as => as.every(a => a.getBoundingClientRect().height >= 24)));

check('no script errors', errors.length === 0, errors.join(' | '));
console.log(`\n${passed}/${total} checks passed`);
await browser.close(); await server.close();
process.exit(passed === total ? 0 : 1);
