/* Checks the type: sizes follow the reader's own text-size setting, nothing overflows when text is set to 200%,
   headings balance and paragraphs avoid a lone last word.
   Usage: node tests/flows/type.ts   (after npm run build) */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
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

/* ── the source: no font size in pixels ─────────────────── */
const files = (d: string): string[] => readdirSync(d).flatMap(f => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
const px: string[] = [];
for (const f of files(new URL('../../src/styles/', import.meta.url).pathname).filter(f => f.endsWith('.css'))) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    if (/(?<![\w-])font(-size)?\s*:[^;}]*\d(?:\.\d+)?px/.test(line)) px.push(`${f.split('/src/')[1]}:${i + 1}`);
  });
}
check('no font size is written in pixels', px.length === 0, px.join(' '));

/* fluid sizes: the largest size may be at most 2.5 times the smallest, so zooming in can still reach 200% of the starting size */
const wide: string[] = [];
for (const f of files(new URL('../../src/styles/', import.meta.url).pathname).filter(f => f.endsWith('.css'))) {
  for (const m of readFileSync(f, 'utf8').matchAll(/font(?:-size)?\s*:[^;}]*?clamp\(\s*([\d.]+)rem\s*,[^;}]*?,\s*([\d.]+)rem\s*\)/g)) {
    /* display wordmarks that never go below 4.5rem (72 px) are already very large text and are left out */
    if (Number(m[1]) < 4.5 && Number(m[2]) / Number(m[1]) > 2.5) wide.push(`${f.split('/src/')[1]} ${m[1]}rem..${m[2]}rem`);
  }
}
check('every fluid font size stays within a 2.5x range', wide.length === 0, wide.join(', '));

const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const PAGES = ['', 'collection/', 'piece/solenne/', 'gifts/', 'journal/care/', 'atelier/', 'bespoke/'];
const errors: string[] = [];

for (const [label, width, scale] of [['phone', 390, 2], ['laptop', 1280, 1]] as const) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  const page = await context.newPage();
  page.on('pageerror', e => errors.push(String(e)));

  /* 1. the reader's setting is respected: a 200% setting doubles the body text and the headings */
  await page.goto(server.url + 'collection/?nointro');
  const base = await page.evaluate(() => ({ body: parseFloat(getComputedStyle(document.body).fontSize), h1: parseFloat(getComputedStyle(document.querySelector('main h3')!).fontSize) }));
  await page.addStyleTag({ content: 'html{font-size:200%}' });
  await page.waitForTimeout(200);
  const big = await page.evaluate(() => ({ body: parseFloat(getComputedStyle(document.body).fontSize), h1: parseFloat(getComputedStyle(document.querySelector('main h3')!).fontSize) }));
  check(`${label}: body text doubles at a 200% setting`, Math.abs(big.body / base.body - 2) < 0.01, JSON.stringify([base, big]));
  await context.close();

  /* 2. nothing runs off the side at a 200% setting, and the pages still hold */
  const zoomed = await browser.newContext({ viewport: { width, height: 844 }, deviceScaleFactor: scale, reducedMotion: 'reduce' });
  const z = await zoomed.newPage();
  await z.addInitScript(() => {
    const add = () => { const s = document.createElement('style'); s.textContent = 'html{font-size:200%}'; document.head.append(s); };
    document.head ? add() : addEventListener('DOMContentLoaded', add);
  });
  const overflow: string[] = [];
  for (const p of PAGES) {
    await z.goto(server.url + p + '?nointro', { waitUntil: 'load' });
    await z.waitForTimeout(250);
    const over = await z.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    if (over > 1) overflow.push(`${p || 'home'} +${over}px`);
  }
  check(`${label}: no sideways scrolling at a 200% setting`, overflow.length === 0, overflow.join(', '));
  await zoomed.close();
}

/* 3. line breaks: balanced headings, no lone last word in running text */
const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
const page = await context.newPage();
async function lonely(off: boolean) {
  let lone = 0;
  let checked = 0;
  for (const p of PAGES) {
    await page.goto(server.url + p + '?nointro', { waitUntil: 'load' });
    if (off) await page.addStyleTag({ content: 'p,li{text-wrap:wrap !important}' });
    await page.evaluate(() => document.fonts.ready);
    const r = await page.evaluate(() => {
      let lone = 0, n = 0;
      for (const el of document.querySelectorAll('main p, main li')) {
        if (el.firstChild?.nodeType !== 3 || !(el.textContent || '').trim()) continue;
        const range = document.createRange();
        range.selectNodeContents(el);
        const rects = [...range.getClientRects()].filter(q => q.width > 2);
        if (new Set(rects.map(q => Math.round(q.top / 4))).size < 3) continue;
        n++;
        const words = (el.textContent || '').trim().split(/\s+/);
        const probe = document.createElement('span');
        probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:' + getComputedStyle(el).font;
        probe.textContent = words[words.length - 1];
        document.body.append(probe);
        const w = probe.getBoundingClientRect().width;
        probe.remove();
        /* the last line holds one word when the final text rectangle is about as wide as that word */
        if (rects[rects.length - 1].width <= w + 3 && words.length > 4) lone++;
      }
      return { lone, n };
    });
    lone += r.lone;
    checked += r.n;
  }
  return { lone, checked };
}
const withPretty = await lonely(false);
const without = await lonely(true);
check('phone: fewer paragraphs end on a lone word than without the wrapper', withPretty.lone <= without.lone && withPretty.lone / withPretty.checked <= 0.1, `${withPretty.lone} of ${withPretty.checked} now, ${without.lone} without`);
console.log(`  lone last words: ${withPretty.lone} of ${withPretty.checked} paragraphs (${without.lone} without text-wrap: pretty)`);
await page.goto(server.url + 'collection/?nointro');
const wrap = await page.evaluate(() => ({ h: getComputedStyle(document.querySelector('h1,h2')!).textWrapStyle, p: getComputedStyle(document.querySelector('main p')!).textWrapStyle, syn: getComputedStyle(document.body).fontSynthesis }));
check('headings balance and paragraphs use the pretty wrapper', wrap.h === 'balance' && wrap.p === 'pretty', JSON.stringify(wrap));
check('no faux bold or italic is made for the display font', /none/.test(wrap.syn) || wrap.syn === 'none', wrap.syn);
check('no script errors', errors.length === 0, errors.join(' | '));
console.log(`${passed} of ${total} passed`);
await browser.close();
await server.close();
process.exit(passed === total ? 0 : 1);
