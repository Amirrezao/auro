/* Walks through the site the way a visitor would and checks that state follows them from page to page:
   real page loads, filters in the address, bag and promo code across pages, the three checkout steps,
   the confirmation, currency, saved pieces, the back button, old #links and the not-found page.
   Usage: node tests/flows/pages.ts   (after npm run build) */
import type { Page } from 'playwright-core';
import { BLOCKED_HOSTS, launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const server = await serve(process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname);
const browser = await launch();
const context = await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' });
await context.route(BLOCKED_HOSTS, route => route.abort());
const page = await context.newPage();
const errors: string[] = [];
page.on('pageerror', e => errors.push(String(e)));
page.on('console', m => m.type() === 'error' && !/ERR_FAILED|404/.test(m.text()) && errors.push(m.text()));

const results: [string, boolean, string][] = [];
const check = (name: string, ok: boolean, detail = '') => results.push([name, ok, detail]);
const path = (p: Page) => new URL(p.url()).pathname.replace('/auro/', '/') + new URL(p.url()).search;
const text = (sel: string) => page.locator(sel).first().innerText();
/** A marker on window disappears when the browser loads a new document. */
const mark = () => page.evaluate(() => ((window as unknown as { __m: number }).__m = 1));
const marked = () => page.evaluate(() => (window as unknown as { __m?: number }).__m === 1);
const open = async (p: string) => {
  await page.goto(server.url + p);
  await page.waitForLoadState('load');
};

// 0. a first-time visitor sees the written page, and its controls work without a redraw
await open('piece/carmine/?nointro');
await page.click('[data-act="metal"][data-v="rose"]');
await page.click('[data-act="add"]');
await page.waitForSelector('#ov[open]');
check('first visit: add to bag works on the written page', (await text('#bagcount')) === '1', await text('#bagcount'));
const item = await page.evaluate(() => JSON.parse(localStorage.getItem('auro-bag') || '[]')[0]);
check('first visit: chosen metal is kept', item?.metal === 'rose', JSON.stringify(item));
await page.evaluate(() => {
  localStorage.clear();
  sessionStorage.clear();
});

// 1. moving between pages is a real page load
await open('?nointro');
await mark();
await page.click('.tl a[data-nav="collection"]');
await page.waitForURL(/collection/);
check('header link loads a new page', !(await marked()) && path(page) === '/collection/', path(page));
check('section is marked in the header', (await page.getAttribute('.tl a[data-nav="collection"]', 'aria-current')) === 'page');

// 2. filters live in the address and survive a reload
await page.click('[data-act="flt"][data-g="stone"][data-v="ruby"]');
check('filter writes the address', path(page) === '/collection/?stone=ruby', path(page));
await page.reload();
check('filter survives reload', (await page.getAttribute('[data-act="flt"][data-g="stone"][data-v="ruby"]', 'aria-pressed')) === 'true' && (await text('#cnt')).startsWith('3'), await text('#cnt'));
await page.click('[data-act="flt"][data-g="stone"][data-v="all"]');
check('clearing filters cleans the address', path(page) === '/collection/', path(page));

// 3. a stone link on the home page opens the filtered collection
await open('?nointro');
const stoneBtn = page.locator('[data-act="stone"]').first();
if (await stoneBtn.count()) {
  const v = await stoneBtn.getAttribute('data-v');
  await stoneBtn.evaluate(b => (b as HTMLElement).click());
  await page.waitForURL(/collection/);
  check('stone link opens filtered collection', path(page) === `/collection/?stone=${v}`, path(page));
} else check('stone link opens filtered collection', true, 'no stone links on home');

// 4. saved pieces and the back button
await open('collection/');
await page.click('[data-act="save"][data-v="vesper"]');
await page.click('.tr a[data-nav="saved"]');
await page.waitForURL(/saved/);
check('saved piece shows on the saved page', (await page.locator('main .card').count()) === 1);
await page.goBack();
await page.waitForURL(/collection/);
check('back keeps the saved heart', (await page.getAttribute('[data-act="save"][data-v="vesper"]', 'aria-pressed')) === 'true');
check('saved count after back', (await text('#savedcount')) === '1', await text('#savedcount'));

// 5. back link names the page before
await page.click('.card a.cap[href*="solenne"]');
await page.waitForURL(/solenne/);
check('back link names the previous page', (await text('.backlink')).includes('Collection') && (await page.getAttribute('.backlink', 'data-back')) === '1', await text('.backlink'));

// 6. bag, promo code and checkout across pages
await page.click('[data-act="add"]');
await page.waitForSelector('#ov[open]');
check('bag count after adding', (await text('#bagcount')) === '1');
await open('bag/');
check('bag page lists the piece', (await page.locator('main .item').count()) === 1);
await page.fill('#promo', 'AURO10');
await page.click('[data-act="promo"]');
await open('checkout/');
check('promo code carried to checkout', (await page.locator('main').innerText()).includes('AURO10'));
const fill = async (vals: Record<string, string>) => {
  for (const [k, v] of Object.entries(vals)) await page.fill('#f-' + k, v).catch(() => {});
};
await page.locator('main form button[type="submit"], main .cta[type="submit"]').first().click();
/* the checks are fetched on first submit (stage 41), so wait for their summary */
await page.waitForSelector('#co-errs', { timeout: 8000 }).catch(() => {});
check('empty details are refused', (await page.locator('main [aria-invalid="true"], main .err:not([hidden])').count()) > 0);
await fill({ name: 'Ada Lovelace', email: 'ada@example.com', addr: '1 Bench Lane', city: 'London', post: 'EC1A 1BB', country: 'United Kingdom' });
await page.locator('main form button[type="submit"], main .cta[type="submit"]').first().click();
await page.waitForTimeout(400);
const stepAfter = await page.evaluate(() => JSON.parse(sessionStorage.getItem('auro-checkout') || '{}').step);
check('checkout moves to the next step', stepAfter >= 2, String(stepAfter));
await page.reload();
check('checkout step survives reload', (await page.evaluate(() => JSON.parse(sessionStorage.getItem('auro-checkout') || '{}').step)) === stepAfter);
for (let i = 0; i < 3; i++) {
  const place = page.locator('[data-act="place"]');
  if (await place.count()) break;
  await page.locator('[data-act="sample"]').click().catch(() => {});
  await page.locator('main form button[type="submit"], main .cta[type="submit"]').first().click().catch(() => {});
  await page.waitForTimeout(400);
}
await page.locator('[data-act="place"]').click();
await page.waitForURL(/confirmed/);
const orderNo = await page.locator('main').innerText();
check('order confirmation page', /AZ-\d{6}/.test(orderNo) && (await text('#bagcount')) === '0');
await page.reload();
check('confirmation survives reload', /AZ-\d{6}/.test(await page.locator('main').innerText()));

// 7. a confirmation page opened in a new tab without an order goes home
const other = await context.newPage();
await other.goto(server.url + 'confirmed/');
await other.waitForURL(u => !u.pathname.includes('confirmed'));
check('confirmation without an order goes home', new URL(other.url()).pathname === '/auro/', other.url());
await other.close();

// 8. currency follows the visitor
await open('?nointro');
await page.selectOption('#cur', 'USD');
await open('collection/');
check('currency kept on the next page', (await text('.card .pr')).startsWith('$'), await text('.card .pr'));
await page.selectOption('#cur', 'GBP');

// 9. old #links still work, and the not-found page
await open('#collection');
await page.waitForURL(/collection\/$/);
check('old #collection link redirects', path(page) === '/collection/', path(page));
const res = await page.goto(server.url + 'piece/nothing-here/');
check('unknown address shows the not-found page', res?.status() === 404 && (await page.title()).startsWith('Page not found'), await page.title());

// 10. a room link from another page lands on that room
await open('piece/solenne/');
await page.click('footer a[href$="#room-ruby"]');
await page.waitForURL(/#room-ruby/);
await page.waitForTimeout(900);
const roomTop = await page.evaluate(() => document.getElementById('room-ruby')!.getBoundingClientRect().top);
check('room link from another page', Math.abs(roomTop) < 200, String(Math.round(roomTop)));

check('no script errors', errors.length === 0, errors.slice(0, 3).join(' | '));

await browser.close();
await server.close();
let failed = 0;
for (const [name, ok, detail] of results) {
  if (!ok) failed++;
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : detail);
}
console.log(results.length - failed, 'of', results.length, 'passed');
process.exitCode = failed ? 1 : 0;
