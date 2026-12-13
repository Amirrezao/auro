/* Checks the page transitions in a browser that has them: which kind of move each navigation is played as,
   and whether the clicked picture flies to the piece page and back. Also saves a frame from the middle of
   the card-to-piece flight for a look, and checks that visitors who ask for less motion get none.
   Usage: node tests/flows/transitions.ts   (after npm run build) */
import type { BrowserContext, Page } from 'playwright-core';
import { BLOCKED_HOSTS, launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const server = await serve(process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname);
const browser = await launch();
const SHOTS = new URL('../baseline/shots/transitions/', import.meta.url).pathname;

/** Runs before the page's own scripts: records the transition the browser hands to the new page. */
const RECORD = `addEventListener('pagereveal', e => {
  window.__vt = { has: !!e.viewTransition, types: [], parts: [] };
  if (!e.viewTransition) return;
  requestAnimationFrame(() => {
    window.__vt.types = [...(e.viewTransition.types || [])];
    window.__vt.parts = [...new Set(document.getAnimations().map(a => a.effect && a.effect.pseudoElement).filter(Boolean))];
  });
});`;

/** The test clicks with a real pointer, so every click would also start a fetch ahead of time; on a two-core machine that
   is enough to make Chrome drop more transitions. Speculation is checked on its own in speculation.ts. */
const NO_SPECULATION = `document.addEventListener('DOMContentLoaded', () => document.querySelectorAll('script[type="speculationrules"]').forEach(s => s.remove()));`;

async function open(reducedMotion: 'reduce' | 'no-preference', width = 1280) {
  const context: BrowserContext = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion });
  await context.route(BLOCKED_HOSTS, r => r.abort());
  await context.addInitScript(RECORD);
  await context.addInitScript(NO_SPECULATION);
  const page = await context.newPage();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push(String(e)));
  return { context, page, errors };
}
const seen = async (p: Page) => {
  await p.waitForLoadState('load');
  await p.waitForFunction(() => (window as unknown as { __vt?: { types: string[]; has: boolean } }).__vt && (!(window as any).__vt.has || (window as any).__vt.types.length > 0), null, { timeout: 5000 }).catch(() => {});
  return p.evaluate(() => (window as unknown as { __vt?: { has: boolean; types: string[]; parts: string[] } }).__vt ?? { has: false, types: [], parts: [] });
};

/** Navigates with `go` from `start`; when the browser drops the transition (slow machines do), tries again. */
async function attempt(page: Page, start: string, go: () => Promise<unknown>, tries = 4) {
  let v = { has: false, types: [] as string[], parts: [] as string[] };
  for (let i = 0; i < tries; i++) {
    if (start) {
      await page.goto(server.url + start);
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(800);
    }
    await go();
    v = await seen(page);
    if (v.has) return v;
    dropped++;
  }
  return v;
}
let dropped = 0;
let bad = 0;
const check = (name: string, ok: boolean, detail = '') => {
  if (!ok) bad++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${detail}`);
};
const flies = (v: { parts: string[] }) => v.parts.some(p => p.endsWith('(piece)'));

{
  const { context, page, errors } = await open('no-preference');
  let v = await attempt(page, 'collection/', () => page.locator('.card a.frame[href*="piece/solenne"]').first().click());
  check('collection → piece: played as deeper', v.types.includes('deeper'), v.types.join(' '));
  check('collection → piece: the card picture flies', flies(v) && v.types.includes('morph'));
  await page.waitForTimeout(1200);
  const named = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('img.photo')].filter(i => i.style.viewTransitionName).length);
  check('names are cleared after the flight', named === 0, String(named));

  v = await attempt(page, '', () => page.goBack(), 1);
  if (!v.has) {
    v = await attempt(page, 'collection/', async () => {
      await page.locator('.card a.frame[href*="piece/solenne"]').first().click();
      await page.waitForTimeout(1300);
      await page.goBack();
    });
  }
  check('Back to collection: played as up', v.types.includes('up'), v.types.join(' '));
  check('Back to collection: the picture flies back to its card', flies(v));
  await page.waitForTimeout(1200);

  v = await attempt(page, 'collection/', () => page.locator('a.tbtn[data-nav="gifts"]').click());
  check('collection → gifts: played as across, nothing flies', v.types.includes('across') && !flies(v), v.types.join(' '));
  await page.waitForTimeout(900);

  const other = 'the first related piece';
  v = await attempt(page, 'piece/solenne/', async () => {
    await page.evaluate(() => document.querySelector('.card a.frame')!.scrollIntoView({ block: 'center' }));
    await page.waitForTimeout(300);
    await page.locator('.card a.frame').first().click();
  });
  check('piece → another piece from its card: picture flies', flies(v), `${other} ${v.types.join(' ')}`);
  await page.waitForTimeout(1200);

  v = await attempt(page, 'piece/solenne/', () => page.evaluate(() => document.querySelector<HTMLAnchorElement>('a.mark')!.click()));
  check('piece → home: played as up', v.types.includes('up'), v.types.join(' '));
  check('piece → home: picture finds the room or fades (lost)', flies(v) && (v.types.includes('morph') || v.types.includes('lost')), v.types.join(' '));
  await page.waitForTimeout(1200);

  /* a frame from the middle of the card-to-piece flight */
  await page.goto(server.url + 'collection/');
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    addEventListener('pageswap', () => {}, { once: true });
  });
  await context.addInitScript(`addEventListener('pagereveal', e => { if (!e.viewTransition) return; e.viewTransition.ready.then(() => { for (const a of document.getAnimations()) { a.pause(); const d = a.effect.getComputedTiming().activeDuration; if (isFinite(d)) a.currentTime = (a.effect.getTiming().delay || 0) + 0.4 * d; } }, () => {}); });`);
  await page.locator('.card a.frame[href*="piece/vesper"]').first().click();
  await page.waitForTimeout(700);
  const { mkdir } = await import('node:fs/promises');
  await mkdir(SHOTS, { recursive: true });
  await page.screenshot({ path: SHOTS + 'card-to-piece-40.png' });
  check('no script errors', errors.length === 0, errors.join(' | '));
  await context.close();
}

{
  const { context, page } = await open('reduce');
  await page.goto(server.url + 'collection/');
  await page.locator('.card a.frame[href*="piece/solenne"]').first().click();
  const v = await seen(page);
  check('less motion asked for: no transition at all', !v.has);
  await context.close();
}

await browser.close();
await server.close();
if (dropped) console.log(`\n(the browser dropped ${dropped} transition(s) on this machine and they were tried again)`);
console.log(bad ? `\n${bad} check(s) failed` : '\nall checks passed');
process.exit(bad ? 1 : 0);
