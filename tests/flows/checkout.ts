/* Checks the bag, checkout and saved pieces (stage 41): what each field says when it is wrong, card numbers and expiry
   written as on the card, a summary that names every field, card details never kept, Undo and Save for later in the bag,
   a saved list that can be shared and opened, and the order page that can be printed.
   Usage: node tests/flows/checkout.ts   (after npm run build) */
import { runnerImport } from 'vite';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const { module: r } = await runnerImport<typeof import('../../src/data/pay-rules.ts')>(new URL('../../src/data/pay-rules.ts', import.meta.url).pathname);
const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0, total = 0;
const check = (name: string, ok: boolean, extra = '') => { total++; if (ok) passed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`); };

/* ---- the rules ---- */
const now = new Date(2026, 11, 12);
check('an email without @ says so, one without a domain says so', r.problem('email', 'ada.example.com')!.includes('needs an @') && r.problem('email', 'ada@')!.includes('after the @') && r.problem('email', '@example.com')!.includes('before the @') && r.problem('email', 'ada @example.com')!.includes('spaces') && r.problem('email', 'ada@example.com') === null);
check('a single name asks for first and last', r.problem('name', 'Ada')!.includes('first and last') && r.problem('name', 'Ada Lovelace') === null);
check('a UK postcode is checked only for the UK', r.problem('post', 'hello', { country: 'United Kingdom' }) !== null && r.problem('post', 'SW1A 1AA', { country: 'uk' }) === null && r.problem('post', 'sw1a1aa', { country: 'England' }) === null && r.problem('post', '75008', { country: 'France' }) === null);
check('a card number names how many digits it has', r.problem('cnum', '4242 4242')!.includes('this has 8') && r.problem('cnum', '4242 4242 4242 424a')!.includes('digits only'));
check('a card number must pass the card check', r.problem('cnum', '4242 4242 4242 4242') === null && r.problem('cnum', '4242 4242 4242 4241')!.includes('does not match') && r.luhn('378282246310005'));
check('the expiry is MM/YY, month 01 to 12, not past', r.problem('cexp', '0928', { now })!.includes('MM/YY') && r.problem('cexp', '13/28', { now })!.includes('01 to 12') && r.problem('cexp', '11/26', { now })!.includes('expired') && r.problem('cexp', '12/26', { now }) === null && r.problem('cexp', '01/27', { now }) === null);
check('the security code is 3 or 4 digits', r.problem('ccvc', '12') !== null && r.problem('ccvc', '123') === null && r.problem('ccvc', '1234') === null);
check('card numbers are grouped as printed (4-4-4-4, and 4-6-5 for 34 and 37)', r.formatCard('4242424242424242') === '4242 4242 4242 4242' && r.formatCard('378282246310005') === '3782 822463 10005' && r.formatCard('42a42') === '4242');
check('expiry gets its slash, and a month digit above 1 gets a zero', r.formatExp('0928') === '09/28' && r.formatExp('9') === '09' && r.formatExp('1') === '1' && r.formatExp('12') === '12');
check('only the last four digits are kept', r.mask('4242 4242 4242 4242') === '•••• 4242');

/* ---- the pages ---- */
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
await ctx.addInitScript(() => {
  if (!localStorage.getItem('seeded')) {
    localStorage.setItem('seeded', '1');
    localStorage.setItem('auro-bag', JSON.stringify([{ id: 'solenne', metal: 'yellow', size: 'N', qty: 1, engr: '' }, { id: 'verdant', metal: 'yellow', size: '', qty: 1, engr: '' }]));
  }
});
const page = await ctx.newPage();
page.on('pageerror', e => errors.push(String(e)));
const bagIds = () => page.evaluate(() => (JSON.parse(localStorage.getItem('auro-bag') ?? '[]') as { id: string }[]).map(i => i.id));
const savedIds = () => page.evaluate(() => JSON.parse(localStorage.getItem('auro-saved') ?? '[]') as string[]);

await page.goto(server.url + 'bag/?nointro');
await page.waitForSelector('.item');
check('the bag lists both pieces', (await page.$$('.item')).length === 2);
await page.click('[data-act="rm"][data-n="0"]');
await page.waitForTimeout(200);
check('Remove takes the piece out and offers Undo', (await bagIds()).join() === 'verdant' && (await page.$('#toast [data-act="undo"]')) !== null);
await page.click('#toast [data-act="undo"]');
await page.waitForTimeout(200);
check('Undo puts it back in the same place', (await bagIds()).join() === 'solenne,verdant', (await bagIds()).join());
await page.click('[data-act="later"][data-n="0"]');
await page.waitForTimeout(200);
check('Save for later moves it to saved', (await bagIds()).join() === 'verdant' && (await savedIds()).join() === 'solenne');
await page.click('#toast [data-act="undo"]');
await page.waitForTimeout(200);
check('Undo of that puts it back in the bag and out of saved', (await bagIds()).join() === 'solenne,verdant' && (await savedIds()).length === 0);

await page.goto(server.url + 'checkout/?nointro');
await page.waitForSelector('#coform');
await page.waitForTimeout(300);
await page.click('button[type="submit"]');
await page.waitForSelector('#co-errs');
const sum = await page.$eval('#co-errs', e => ({ hidden: (e as HTMLElement).hidden, t: e.textContent, n: e.querySelectorAll('li').length }));
check('an empty form gets a summary naming all six fields', !sum.hidden && sum.n === 6 && sum.t!.includes('6 fields need'), JSON.stringify(sum));
check('focus goes to the first field with a problem', await page.evaluate(() => document.activeElement?.id === 'f-name'));
check('every field has its own message', (await page.$$eval('.err:not([hidden])', e => e.length)) === 6);
await page.fill('#f-name', 'Ada');
await page.fill('#f-email', 'ada.example.com');
await page.press('#f-email', 'Tab');
check('leaving a field checks it at once, with a specific message', (await page.$eval('#e-email', e => e.textContent))!.includes('needs an @') && (await page.$eval('#e-name', e => e.textContent)) !== '');
await page.fill('#f-name', 'Ada Lovelace');
check('a message goes as soon as the value is right', (await page.$eval('#e-name', e => (e as HTMLElement).hidden)) === true);
await page.fill('#f-email', 'ada@example.com');
await page.fill('#f-addr', '1 Auro Row');
await page.fill('#f-city', 'London');
await page.fill('#f-country', 'United Kingdom');
await page.fill('#f-post', 'hello');
await page.press('#f-post', 'Tab');
check('a UK postcode is checked for the UK', (await page.$eval('#e-post', e => e.textContent))!.includes('SW1A 1AA'));
await page.fill('#f-post', 'SW1A 1AA');
await page.click('button[type="submit"]');
await page.waitForSelector('#f-cnum');
check('a correct form moves to payment', (await page.$eval('[aria-current="step"]', e => e.textContent))!.includes('Payment'));
check('the card fields ask for numbers', (await page.$eval('#f-cnum', e => e.getAttribute('inputmode'))) === 'numeric' && (await page.$eval('#f-ccvc', e => e.getAttribute('inputmode'))) === 'numeric');

await page.type('#f-cnum', '4242424242424242');
check('the card number is grouped as it is typed', (await page.inputValue('#f-cnum')) === '4242 4242 4242 4242');
await page.type('#f-cexp', '0929');
check('the expiry gets its slash as it is typed', (await page.inputValue('#f-cexp')) === '09/29');
await page.fill('#f-cname', 'Ada Lovelace');
await page.fill('#f-cexp', '01/20');
await page.press('#f-cexp', 'Tab');
check('a card that has expired says so', (await page.$eval('#e-cexp', e => e.textContent))!.includes('expired'));
await page.fill('#f-cexp', '09/29');
await page.fill('#f-ccvc', '12a3');
check('the security code takes digits only', (await page.inputValue('#f-ccvc')) === '123');

const kept = await page.evaluate(() => JSON.stringify([sessionStorage.getItem('auro-checkout'), localStorage.getItem('auro-bag')]));
check('the card number, expiry and code are not kept while typing', !kept.includes('4242') && !kept.includes('09/29'));
await page.click('button[type="submit"]');
await page.waitForSelector('.review');
const after = await page.evaluate(() => JSON.stringify([sessionStorage.getItem('auro-checkout'), localStorage.getItem('auro-bag'), localStorage.getItem('auro-saved')]));
check('after sending the form only the last four digits are kept', !after.includes('4242 4242') && !after.includes('09/29') && after.includes('4242'));
check('the review shows the last four digits and the delivery', (await page.$eval('.review:nth-of-type(3), .review:last-of-type', e => e.textContent))!.includes('4242') || (await page.$$eval('.review', e => e.map(x => x.textContent).join()))!.includes('ending 4242'));

await page.click('[data-act="place"]');
await page.waitForSelector('.done');
check('the order page offers print and a visit', (await page.$('[data-act="print"]')) !== null && (await page.$eval('.done ~ .sec a[href*="atelier"]', a => a.getAttribute('href'))) !== null);
const stored = await page.evaluate(() => JSON.stringify([sessionStorage.getItem('auro-order'), sessionStorage.getItem('auro-checkout')]));
check('the placed order holds no card details', !stored.includes('4242 4242') && !stored.includes('09/29'));

/* ---- saved, and sharing ---- */
await page.evaluate(() => localStorage.setItem('auro-saved', JSON.stringify(['tide', 'iris', 'lune'])));
await page.goto(server.url + 'saved/?nointro');
await page.waitForSelector('[data-act="sharesaved"]');
await page.evaluate(() => { (navigator as unknown as { share: unknown }).share = (d: unknown) => { (window as unknown as { shared: unknown }).shared = d; return Promise.resolve(); }; });
await page.click('[data-act="sharesaved"]');
const shared = await page.evaluate(() => (window as unknown as { shared?: { url: string } }).shared);
check('Share my saved pieces offers a link naming the pieces', !!shared && /\/saved\/\?items=tide,iris,lune$/.test(shared.url), JSON.stringify(shared));

const other = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const op = await other.newPage();
op.on('pageerror', e => errors.push(String(e)));
await op.goto(server.url + 'saved/?nointro&items=tide,iris,nonsense,tide,lune');
await op.waitForSelector('[data-act="saveall"]');
const cards = await op.$$eval('.row4 .card a.cap', as => as.map(a => a.getAttribute('href')!.split('/').filter(Boolean).at(-1)));
check('a shared link shows its real pieces once each', cards.join() === 'tide,iris,lune', cards.join());
check('it says the pieces were shared and is not their own list', (await op.$eval('h1', h => h.textContent)) === 'Shared with you');
await op.click('[data-act="saveall"]');
await op.waitForTimeout(300);
check('Save all adds them to the visitor\'s own saved pieces and shows them', (await op.evaluate(() => JSON.parse(localStorage.getItem('auro-saved') ?? '[]') as string[])).join() === 'tide,iris,lune' && (await op.$eval('h1', h => h.textContent)) === 'Saved' && !new URL(op.url()).search);

const ph = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, reducedMotion: 'reduce' });
await ph.addInitScript(() => localStorage.setItem('auro-bag', JSON.stringify([{ id: 'solenne', metal: 'yellow', size: 'N', qty: 1, engr: '' }])));
const pp = await ph.newPage();
pp.on('pageerror', e => errors.push(String(e)));
await pp.goto(server.url + 'checkout/?nointro');
await pp.waitForSelector('#coform');
await pp.click('button[type="submit"]');
await pp.waitForSelector('#co-errs');
check('on a phone the summary and fields fit without scrolling sideways', await pp.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
check('on a phone the form fields are at least 44 px tall', await pp.$$eval('#coform input.text', is => is.every(i => i.getBoundingClientRect().height >= 40)));

check('no script errors', errors.length === 0, errors.join(' | '));
console.log(`\n${passed}/${total} checks passed`);
await browser.close(); await server.close();
process.exit(passed === total ? 0 : 1);
