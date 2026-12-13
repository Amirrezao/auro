/* Checks the menu, search and bag layers: they are one native dialog opened by invoker buttons, Escape and the dim area close it,
   focus stays inside and returns, and a toast shown over it stays visible (popover in the top layer).
   Usage: node tests/flows/dialogs.ts   (after npm run build) */
import pngjs from 'pngjs';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const { PNG } = pngjs;
const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 860 }, reducedMotion: 'reduce' })).newPage();
const errors: string[] = [];
page.on('pageerror', e => errors.push(String(e)));
let passed = 0;
let total = 0;
const check = (name: string, ok: boolean, extra = '') => {
  total++;
  if (ok) passed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);
};
const isOpen = () => page.evaluate(() => (document.getElementById('ov') as HTMLDialogElement).open);
const active = () => page.evaluate(() => document.activeElement?.id || document.activeElement?.className || document.activeElement?.tagName);

await page.goto(server.url + '?nointro');
await page.waitForLoadState('load');
const invokers = await page.evaluate(() => 'commandForElement' in HTMLButtonElement.prototype);
check('this browser knows invoker buttons', invokers);

await page.click('#burger');
check('the menu button opens the dialog', await isOpen());
check('and it is a modal dialog', await page.evaluate(() => document.getElementById('ov')!.matches(':modal')));
check('with the menu inside', (await page.locator('#ovp .mlinks a').count()) > 5);
check('and the button reports it', (await page.getAttribute('#burger', 'aria-expanded')) === 'true');
check('the page behind is inert', await page.evaluate(() => !!document.querySelector('main')!.matches(':modal') === false && getComputedStyle(document.documentElement).overflow === 'hidden'));

await page.keyboard.press('Escape');
check('Escape closes it', !(await isOpen()));
check('focus returns to the button', (await active()) === 'burger', await active());
await page.waitForFunction(() => document.getElementById('burger')!.getAttribute('aria-expanded') === 'false', null, { timeout: 1500 }).catch(() => {});
check('the button reports closed', (await page.getAttribute('#burger', 'aria-expanded')) === 'false');
check('the page scrolls again', await page.evaluate(() => getComputedStyle(document.documentElement).overflow !== 'hidden'));

/* focus stays inside while tabbing */
await page.click('#burger');
let outside = 0;
for (let i = 0; i < 25; i++) {
  await page.keyboard.press('Tab');
  /* the browser's own toolbar may take a turn at the end of the cycle (the page then reports body) */
  if (!(await page.evaluate(() => !!document.activeElement?.closest('#ov') || document.activeElement === document.body))) outside++;
}
check('Tab never leaves the dialog', outside === 0, String(outside));
await page.keyboard.press('Escape');

/* search */
await page.click('[data-act="search"]');
check('the search button opens it with a field', (await isOpen()) && (await page.locator('#q').count()) === 1);
check('the field has the focus', (await active()) === 'q', await active());
await page.fill('#q', 'ruby');
await page.waitForTimeout(150);
check('typing lists pieces', (await page.locator('#ovp .sres a').count()) > 0);
/* in a search field the first Escape clears the text, the next closes the dialog */
await page.keyboard.press('Escape');
if (await isOpen()) await page.keyboard.press('Escape');
check('Escape closes the search', !(await isOpen()));

/* bag */
await page.click('[data-act="bagopen"]');
check('the bag button opens the drawer', (await isOpen()) && (await page.evaluate(() => document.getElementById('ov')!.classList.contains('drawer'))));

/* the dim area closes it, the panel does not */
await page.mouse.click(40, 400);
check('a press on the dim area closes it', !(await isOpen()));
await page.click('[data-act="bagopen"]');
await page.click('#ovp h2');
check('a press inside the panel does not', await isOpen());
await page.click('#ovp .ov-x');
check('the close button closes it', !(await isOpen()));

/* toast over the dialog */
await page.click('#burger');
await page.evaluate(async () => {
  const t = document.getElementById('toast')!;
  t.innerHTML = 'Saved';
  t.showPopover();
});
await page.waitForTimeout(300);
const hit = await page.evaluate(() => {
  const t = document.getElementById('toast')!;
  const r = t.getBoundingClientRect();
  return { open: t.matches(':popover-open'), x: r.left + 6, y: r.top + r.height / 2, w: r.width, bg: getComputedStyle(t).backgroundColor };
});
/* the page behind a modal is inert, so look at the pixels: the toast's own colour must be what is drawn there */
const png = PNG.sync.read(await page.screenshot());
const at = (x: number, y: number) => {
  const k = (Math.round(y) * png.width + Math.round(x)) * 4;
  return [png.data[k], png.data[k + 1], png.data[k + 2]];
};
/* the token is written in oklch, so it is turned into sRGB bytes before it is compared with the picture */
const bytes = await page.evaluate(c => {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 1;
  const x = cv.getContext('2d', { willReadFrequently: true })!;
  x.fillStyle = c;
  x.fillRect(0, 0, 1, 1);
  return [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)];
}, hit.bg);
const same = (a: number[], b: number[]) => a.every((v, i) => Math.abs(v - b[i]) <= 2);
check('a toast shows above the open dialog', hit.open && hit.w > 20 && same(at(hit.x + 3, hit.y), bytes), JSON.stringify(hit) + ' ' + at(hit.x + 3, hit.y));
await page.keyboard.press('Escape');
check('Escape closes the dialog and not only the toast', !(await isOpen()));

/* a link inside closes it and goes on */
await page.click('#burger');
await Promise.all([page.waitForURL(/collection\/$/), page.click('#ovp .mlinks a[href$="collection/"]')]);
check('a menu link goes to its page', /collection\/$/.test(page.url()));
check('and the dialog is closed there', !(await isOpen()));

/* a browser without invokers: the buttons still work through the click handler */
const fb = await (await browser.newContext({ viewport: { width: 1280, height: 860 } })).newPage();
await fb.addInitScript(() => {
  delete (HTMLButtonElement.prototype as unknown as Record<string, unknown>).commandForElement;
});
await fb.goto(server.url + '?nointro');
await fb.waitForLoadState('load');
await fb.click('#burger');
check('without invokers the menu button still opens it', await fb.evaluate(() => (document.getElementById('ov') as HTMLDialogElement).open && document.querySelectorAll('#ovp .mlinks a').length > 5));
await fb.keyboard.press('Escape');
check('and Escape closes it', await fb.evaluate(() => !(document.getElementById('ov') as HTMLDialogElement).open));

check('no script errors', errors.length === 0, errors.join(' | '));
console.log(`${passed} of ${total} passed`);
await browser.close();
await server.close();
process.exit(passed === total ? 0 : 1);
