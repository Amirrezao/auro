/* Checks the pointer and touch feel: with a mouse a button leans a few pixels toward the pointer and settles back,
   the label follows the pointer over pictures and shrinks when pressed; with reduced motion nothing leans; on a phone
   there is no label and no lean, and a pressed control sinks.
   Usage: node tests/flows/pointer.ts   (after npm run build) */
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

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

/* ── mouse ── */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + '?nointro');
  await page.waitForTimeout(600);
  await page.locator('.hmeta .cta').scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollBy(0, 150));
  await page.waitForTimeout(200);
  const b = (await page.locator('.hmeta .cta').boundingBox())!;
  const cx = b.x + b.width / 2, cy = b.y + b.height / 2;
  await page.mouse.move(cx - 60, cy - 30);
  await page.mouse.move(b.x + b.width - 6, cy);
  await page.waitForTimeout(200);
  const lean = await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('.hmeta .cta')!;
    return { pulled: el.classList.contains('pulled'), mx: parseFloat(el.style.getPropertyValue('--mx')), my: parseFloat(el.style.getPropertyValue('--my')), t: getComputedStyle(el).translate };
  });
  check('mouse: the button leans toward the pointer', lean.pulled && lean.mx > 0.5, JSON.stringify(lean));
  check('mouse: the lean never passes the cap', Math.abs(lean.mx) <= 7.01 && Math.abs(lean.my) <= 7.01, JSON.stringify(lean));
  await page.mouse.move(cx, 10);
  await page.waitForTimeout(1100);
  const rest = await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('.hmeta .cta')!;
    return { pulled: el.classList.contains('pulled'), t: getComputedStyle(el).translate, mx: el.style.getPropertyValue('--mx') };
  });
  check('mouse: it settles back when the pointer leaves', !rest.pulled && rest.mx === '' && (rest.t === 'none' || rest.t === '0px'), JSON.stringify(rest));

  await page.goto(server.url + 'collection/?nointro');
  await page.waitForTimeout(600);
  await page.locator('.card a.frame').first().scrollIntoViewIfNeeded();
  const fr = (await page.locator('.card a.frame').first().boundingBox())!;
  await page.mouse.move(fr.x + fr.width / 2, fr.y + fr.height / 2);
  await page.waitForTimeout(300);
  check('mouse: the label shows over a product picture', await page.evaluate(() => document.getElementById('curs')!.classList.contains('on')));
  await page.mouse.down();
  await page.waitForTimeout(60);
  const down = await page.evaluate(() => document.getElementById('curs')!.classList.contains('down'));
  await page.mouse.up();
  check('mouse: the label shrinks while pressed', down);
  await ctx.close();
}

/* ── reduced motion ── */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + '?nointro');
  await page.waitForTimeout(500);
  await page.locator('.hmeta .cta').scrollIntoViewIfNeeded();
  await page.evaluate(() => scrollBy(0, 150));
  const b = (await page.locator('.hmeta .cta').boundingBox())!;
  await page.mouse.move(b.x + 10, b.y + b.height / 2);
  await page.mouse.move(b.x + b.width - 6, b.y + b.height / 2);
  await page.waitForTimeout(200);
  const pulled = await page.evaluate(() => document.querySelector('.hmeta .cta')!.classList.contains('pulled'));
  check('reduced motion: buttons do not lean', !pulled);
  await ctx.close();
}

/* ── phone ── */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + '?nointro');
  await page.waitForTimeout(600);
  check('phone: no label follows a finger', (await page.locator('#curs').count()) === 0);
  const sel = '.hmeta .cta';
  const rules = await page.evaluate(() => {
    const el = document.querySelector<HTMLElement>('.hmeta .cta')!;
    return { ta: getComputedStyle(el).touchAction, trans: getComputedStyle(el).transitionProperty };
  });
  check('phone: controls are tap-first (no double-tap wait)', rules.ta === 'manipulation', rules.ta);
  check('phone: the press can spring back', rules.trans.includes('scale'), rules.trans);
  /* hold the button down (the emulator cannot hold a synthetic finger long enough for :active, so a press is used: the CSS rule is the same) */
  await page.locator(sel).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const b = (await page.locator(sel).boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  const sunk = await page.evaluate(s => getComputedStyle(document.querySelector(s)!).scale, sel);
  await page.mouse.move(5, 5);
  await page.mouse.up();
  await page.waitForTimeout(1000);
  const back = await page.evaluate(s => getComputedStyle(document.querySelector(s)!).scale, sel);
  check('phone: a pressed button sinks', parseFloat(sunk) < 0.99 && parseFloat(sunk) > 0.9, sunk);
  check('phone: and returns to full size', back === 'none' || parseFloat(back) === 1, back);
  await ctx.close();
}

check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
