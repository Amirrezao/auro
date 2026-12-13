/* Opens the site on a matrix of devices and checks what must hold on every one of them (stage 44): nothing scrolls sideways,
   no script error or failed request, one heading and one main area, pictures that start loading arrive, and nothing
   is cut off by its own box. Devices are emulated by Chrome (screen size, pixel density, touch, user agent): this is not
   a real iPhone or Android phone, and it is not Safari or Firefox.
   Usage: node tests/flows/matrix.ts   (after npm run build). MATRIX=quick runs the key pages only. */
import { devices } from 'playwright-core';
import { launch, SEEDED_RANDOM } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';
import { DEVICES, KEY_PAGES, PAGES } from '../lib/pages.ts';

interface Rig { name: string; options: Record<string, unknown>; all: boolean }
const prof = (n: string) => { const { defaultBrowserType: _d, ...p } = devices[n]!; return p as Record<string, unknown>; };
const plain = (width: number, height: number, scale = 1) => ({ viewport: { width, height }, deviceScaleFactor: scale });

/* The seven devices of the baseline audit, plus four sizes it did not cover: the narrowest phone WCAG asks to support (320 px wide,
   "reflow"), a phone turned on its side, a tablet upright and a very wide screen. The first column of "all" marks the ones that open every page. */
const RIGS: Rig[] = [
  { name: 'small-phone 320', options: { ...plain(320, 568, 2), isMobile: true, hasTouch: true }, all: true },
  { name: 'iphone-se', options: prof('iPhone SE'), all: false },
  { name: 'iphone-15', options: prof('iPhone 15'), all: true },
  { name: 'iphone-15 landscape', options: prof('iPhone 15 landscape'), all: false },
  { name: 'pixel-8', options: prof('Pixel 8'), all: false },
  { name: 'galaxy-s24', options: prof('Galaxy S24'), all: false },
  { name: 'ipad-portrait 768', options: prof('iPad (gen 7)'), all: false },
  { name: 'ipad-pro-11', options: prof('iPad Pro 11'), all: true },
  ...DEVICES.filter(d => !d.profile).map(d => ({ name: d.name, options: plain(d.width!, d.height!), all: d.name === 'desktop' })),
  { name: 'wide 2560', options: plain(2560, 1440), all: false },
];

const quick = process.env.MATRIX === 'quick';
const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
let passed = 0, total = 0;
const check = (name: string, ok: boolean, extra = '') => { total++; if (ok) passed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`); };
const NOISE = /popErrorScope|gvt1|redirector/;

const PROBE = `(() => {
  const clipped = [];
  for (const el of document.querySelectorAll('main a, main button, main h1, main h2, main h3, main label, header a, header button')) {
    const s = getComputedStyle(el);
    if (s.display === 'none' || s.visibility === 'hidden' || el.closest('[hidden],[inert],.vh,.sr')) continue;
    const r = el.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    if ((s.overflowX === 'hidden' || s.overflowX === 'clip') && s.textOverflow !== 'ellipsis' && el.scrollWidth > el.clientWidth + 2 && el.children.length === 0)
      clipped.push((el.className || el.tagName) + ': ' + (el.textContent || '').trim().slice(0, 30));
  }
  const broken = [...document.images].filter(i => i.currentSrc && i.complete && i.naturalWidth === 0).map(i => i.currentSrc.split('/').pop());
  return {
    sw: document.documentElement.scrollWidth, iw: innerWidth,
    h1: document.querySelectorAll('h1').length, main: document.querySelectorAll('main').length,
    lang: document.documentElement.lang, viewport: !!document.querySelector('meta[name=viewport]'),
    clipped, broken,
    headerH: document.querySelector('header')?.getBoundingClientRect().height ?? 0, ih: innerHeight,
  };
})()`;

let loads = 0;
for (const rig of RIGS) {
  const pages = quick || !rig.all ? KEY_PAGES : PAGES;
  const ctx = await browser.newContext({ ...rig.options, reducedMotion: 'reduce' } as never);
  await ctx.addInitScript(SEEDED_RANDOM);
  const page = await ctx.newPage();
  const errors: string[] = [];
  page.on('pageerror', e => errors.push('script: ' + String(e).slice(0, 120)));
  page.on('console', m => m.type() === 'error' && !NOISE.test(m.text()) && errors.push('console: ' + m.text().slice(0, 120)));
  page.on('requestfailed', r => !NOISE.test(r.url()) && errors.push('request: ' + r.url().split('/').slice(-2).join('/')));
  const wide: string[] = [], structure: string[] = [], clipped: string[] = [], broken: string[] = [];
  let tallHeader = '';
  for (const path of pages) {
    errors.length = 0;
    await page.goto(server.url + path + (path.endsWith('.html') ? '' : '?nointro'), { waitUntil: 'load' });
    await page.waitForTimeout(350);
    /* scroll to the end and back: parts that are built on the way (the atelier's 3D stone and its choices) can widen the page */
    await page.evaluate(() => scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForTimeout(500);
    await page.evaluate(() => scrollTo(0, 0));
    loads++;
    const o = (await page.evaluate(PROBE)) as { sw: number; iw: number; h1: number; main: number; lang: string; viewport: boolean; clipped: string[]; broken: string[]; headerH: number; ih: number };
    const label = path || 'home';
    if (o.sw > o.iw + 1) wide.push(`${label} ${o.sw}>${o.iw}`);
    if (o.h1 !== 1 || o.main !== 1 || !o.lang || !o.viewport) structure.push(`${label} h1=${o.h1} main=${o.main}`);
    if (o.clipped.length) clipped.push(`${label}: ${o.clipped.slice(0, 2).join('; ')}`);
    if (o.broken.length) broken.push(`${label}: ${o.broken.join(',')}`);
    if (o.headerH > o.ih * 0.25) tallHeader = `${label} header ${o.headerH}px of ${o.ih}px`;
    if (errors.length) structure.push(`${label} ${errors.slice(0, 2).join(' | ')}`);
  }
  const tag = `${rig.name} (${pages.length} pages)`;
  check(`${tag}: no sideways scrolling`, wide.length === 0, wide.join(', '));
  check(`${tag}: one heading, one main area, language and viewport set, no script error or failed request`, structure.length === 0, structure.slice(0, 3).join(' || '));
  check(`${tag}: no picture that failed to load`, broken.length === 0, broken.join(' ; '));
  check(`${tag}: no label or heading cut off by its own box`, clipped.length === 0, clipped.slice(0, 3).join(' ; '));
  check(`${tag}: the sticky header stays under a quarter of the screen height`, tallHeader === '', tallHeader);
  await ctx.close();
}

console.log(`\n${loads} page loads on ${RIGS.length} devices`);
console.log(`${passed}/${total} checks passed`);
await browser.close();
await server.close();
process.exit(passed === total ? 0 : 1);
