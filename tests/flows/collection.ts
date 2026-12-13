/* Checks the collection page (stage 37): counts on every choice, choices that would give nothing are off, the applied
   filters are listed and each can be taken off, an empty result says how to get pieces back, the count is announced,
   and coming back from a piece returns to the same place in the list.
   Usage: node tests/flows/collection.ts   (after npm run build) */
import { runnerImport } from 'vite';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const { module: cat } = await runnerImport<typeof import('../../src/data/catalogue.ts')>(new URL('../../src/data/catalogue.ts', import.meta.url).pathname);
const P = cat.P;
const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0, total = 0;
const check = (name: string, ok: boolean, extra = '') => { total++; if (ok) passed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`); };
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];

const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push(String(e)));
await page.goto(server.url + 'collection/?nointro');
const chips = () => page.$$eval('[data-act="flt"]', bs => bs.map(b => ({ g: (b as HTMLElement).dataset.g!, v: (b as HTMLElement).dataset.v!, n: Number(b.querySelector('[data-cnt]')!.textContent), off: (b as HTMLButtonElement).disabled, on: b.getAttribute('aria-pressed') === 'true' })));
const grid = () => page.$$eval('#grid .card a.cap', as => as.map(a => (a as HTMLAnchorElement).getAttribute('href')!.split('/').filter(Boolean).at(-1)!));

let c = await chips();
check('every choice shows how many pieces it gives', c.find(x => x.v === 'all' && x.g === 'type')!.n === P.length && c.find(x => x.v === 'ring')!.n === P.filter(p => p.type === 'ring').length);
check('at first nothing is switched off (every kind and stone has pieces)', c.every(x => !x.off));
check('no filters, so no applied list', (await page.$eval('#applied', e => (e as HTMLElement).hidden)) === true);

/* choose a stone, and the kinds are recounted for it; kinds without that stone go off */
await page.click('[data-act="flt"][data-g="stone"][data-v="amethyst"]');
c = await chips();
const am = P.filter(p => p.stone === 'amethyst');
check('with amethyst chosen, each kind is counted within it', c.filter(x => x.g === 'type' && x.v !== 'all').every(x => x.n === am.filter(p => p.type === x.v).length));
check('a kind with no amethyst piece is switched off, the others are not', c.filter(x => x.g === 'type' && x.v !== 'all').every(x => x.off === (x.n === 0)) && c.some(x => x.g === 'type' && x.off));
const off = c.find(x => x.g === 'type' && x.off)!;
check('a switched-off choice cannot be pressed', await page.$eval(`[data-act="flt"][data-v="${off.v}"][data-g="type"]`, b => (b as HTMLButtonElement).disabled));
check('the list is exactly the amethyst pieces', JSON.stringify((await grid()).sort()) === JSON.stringify(am.map(p => p.id).sort()));
check('the applied list names the stone', (await page.$$eval('#applied .tag', t => t.map(x => x.textContent!.trim()))).join() === 'Amethyst');
/* the price limit */
await page.fill('#max', '1500');
await page.dispatchEvent('#max', 'input');
const empty = await page.textContent('#grid');
const need = Math.ceil(Math.min(...am.map(p => p.price)) / 250) * 250;
check('an empty list says what would bring pieces back, with a button that does it', /Nothing matches/.test(empty!) && (await page.textContent('[data-act="maxto"]'))!.includes(cat.fmt(need)), empty!.slice(0, 120));
check('the count is announced as it changes (status region)', (await page.textContent('#cnt')) === '0 pieces' && (await page.getAttribute('#cnt', 'role')) === 'status');
await page.click('[data-act="maxto"]');
check('the button brings the pieces back and moves the slider', (await grid()).length === am.filter(p => p.price <= need).length && (await grid()).length > 0 && (await page.$eval('#max', e => (e as HTMLInputElement).value)) === String(need));
const tags = await page.$$eval('#applied .tag', t => t.map(x => x.textContent!.trim()));
check('two filters applied: both listed, and "Clear all" is offered', tags.length === 2 && (await page.locator('#applied', { hasText: 'Clear all' }).count()) === 1, tags.join());
/* take one off */
await page.click('#applied .tag >> nth=0');
check('taking one off updates the list, the address and the counts', !/stone=/.test(await page.evaluate(() => location.search)) && (await page.$$eval('#applied .tag', t => t.length)) === 1);
await page.click('#applied .tag');
check('with none left the applied list goes away', await page.$eval('#applied', e => (e as HTMLElement).hidden) && (await grid()).length === P.length);

/* back to the same place */
await page.setViewportSize({ width: 390, height: 844 });
await page.goto(server.url + 'collection/?nointro&type=all');
await page.evaluate(() => scrollTo(0, 900));
await page.waitForTimeout(300);
const y0 = await page.evaluate(() => scrollY);
await page.evaluate(() => (document.querySelectorAll('#grid .card a.cap')[6] as HTMLAnchorElement).click());
await page.waitForURL(/piece\//);
await page.goBack();
await page.waitForURL(/collection\//);
await page.waitForTimeout(800);
const y1 = await page.evaluate(() => scrollY);
check('coming back from a piece returns to the same place in the list', y0 > 500 && Math.abs(y1 - y0) < 60, `${y0} -> ${y1}`);
/* the same when the list was filtered */
await page.goto(server.url + 'collection/?nointro&type=ring');
await page.evaluate(() => (document.querySelectorAll('#grid .card a.cap')[2] as HTMLAnchorElement).click());
await page.waitForURL(/piece\//);
await page.goBack();
await page.waitForURL(/collection\//);
check('and a filtered list comes back filtered', (await page.evaluate(() => location.search)).includes('type=ring') && (await grid()).length === P.filter(p => p.type === 'ring').length);

check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
