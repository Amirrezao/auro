/* Checks the gift finder and the birthstone guide (stage 38): the answers live in the address, the same answers give
   the same pieces, a piece can be added to the bag from the results, three more can be shown, and the birthstone page
   names the other accepted stones and keeps its month in the address.
   Usage: node tests/flows/gifts.ts   (after npm run build) */
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0, total = 0;
const check = (name: string, ok: boolean, extra = '') => { total++; if (ok) passed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`); };
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];

const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();
page.on('pageerror', e => errors.push(String(e)));
const picks = () => page.$$eval('.gres .card a.cap', as => as.map(a => (a as HTMLAnchorElement).getAttribute('href')!.split('/').filter(Boolean).at(-1)!));
const q = () => new URL(page.url()).search;
const answer = async (v: string) => { await page.click(`[data-act="gift"][data-v="${v}"]`); await page.waitForTimeout(150); };

await page.goto(server.url + 'gifts/?nointro');
check('the first question is shown', (await page.$$('[data-act="gift"]')).length === 4);
await answer('partner');
check('after one answer the address holds it', q() === '?who=partner', q());
await answer('anniversary');
await answer('mid');
check('the heading of each question takes the focus', (await page.evaluate(() => document.activeElement?.classList.contains('gq'))) === true);
const colour = (await page.$$eval('[data-act="gift"]', b => (b[1] as HTMLElement).dataset.v!));
await answer(colour);
const first = await picks();
check('three pieces are shown', first.length === 3, String(first));
check('the address holds all four answers', /who=partner/.test(q()) && /occ=anniversary/.test(q()) && /col=/.test(q()), q());
check('each result has an Add to bag button', (await page.$$('[data-act="giftadd"]')).length === 3);

const bagCount = () => page.evaluate(() => (JSON.parse(localStorage.getItem('auro-bag') ?? '[]') as { qty: number }[]).reduce((n, i) => n + i.qty, 0));
const before = await bagCount();
await page.click('[data-act="giftadd"]');
await page.waitForTimeout(300);
check('adding from the results puts the piece in the bag', (await bagCount()) === before + 1, `${before} -> ${await bagCount()}`);

const url = page.url();
await page.goto(url);
check('opening the address again shows the same pieces', JSON.stringify(await picks()) === JSON.stringify(first), String(await picks()));
await page.goto(url); await page.goto(url);
check('the picks are the same on every visit', JSON.stringify(await picks()) === JSON.stringify(first));

await page.click('[data-act="giftmore"]');
await page.waitForTimeout(150);
const more = await picks();
check('three more are shown, none of the first three', more.length === 3 && more.every(x => !first.includes(x)), String(more));
check('the address says so', /more=1/.test(q()), q());
await page.click('[data-act="giftless"]');
await page.waitForTimeout(150);
check('going back shows the first three', JSON.stringify(await picks()) === JSON.stringify(first));
await page.click('[data-act="giftreset"]');
await page.waitForTimeout(150);
check('starting again clears the address', q() === '', q());

await page.goto(server.url + 'gifts/?nointro&col=green&who=me');
const gifts2 = await page.$$eval('.gq', e => e[0]?.textContent ?? '');
check('a link with only some answers asks the rest', /occasion/i.test(gifts2), gifts2);
await page.goto(server.url + 'gifts/?nointro&who=nonsense');
check('an unknown answer is ignored', (await page.$$('[data-act="gift"]')).length === 4 && (await page.$eval('.gq', e => e.textContent))!.includes('Who'));

/* birthstones */
await page.goto(server.url + 'birthstones/?nointro');
const text = async () => (await page.$eval('.bwrap', e => e.textContent)) ?? '';
await page.click('[data-act="bmonth"][data-v="5"]');
await page.waitForTimeout(200);
check('June names its other accepted stones', /Also accepted for June: Pearl, Alexandrite/.test(await text()), (await text()).slice(0, 200));
check('choosing a month puts it in the address', q() === '?month=june', q());
await page.click('[data-act="bmonth"][data-v="0"]');
await page.waitForTimeout(150);
check('a month with one stone has no such line', !/Also accepted/.test(await text()));
await page.goto(server.url + 'birthstones/?nointro&month=october');
check('an address with a month opens that month', /Opal/.test(await text()) && (await page.getAttribute('[data-act="bmonth"][data-v="9"]', 'aria-pressed')) === 'true');
await page.click('[data-act="bmonth"][data-v="4"]');
await page.waitForTimeout(150);
const link = await page.$eval('.bgift a', a => (a as HTMLAnchorElement).getAttribute('href')).catch(() => null);
check('a stone with a matching colour links to the gift finder in it', /\/gifts\/\?(.*&)?col=green/.test(link ?? ''), String(link));
await page.click('[data-act="bmonth"][data-v="5"]');
await page.waitForTimeout(150);
check('a stone with no matching colour has no such link', (await page.$('.bgift a')) === null);

check('no script errors', errors.length === 0, errors.join(' | '));
console.log(`\n${passed}/${total} checks passed`);
await browser.close(); await server.close();
process.exit(passed === total ? 0 : 1);
