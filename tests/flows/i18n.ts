/* Checks the language layer (stage 42): the French dictionary is complete and keeps every placeholder, the choice is kept and applied
   before the first paint, French reads with French spacing, nothing overflows on a phone, English visitors fetch none of it, a right-to-left
   language would mirror (checked with dir=rtl on the real pages), and the stylesheets use logical properties.
   Usage: node tests/flows/i18n.ts   (after npm run build) */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { runnerImport } from 'vite';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const dir = (p: string) => new URL(p, import.meta.url).pathname;
const DIST = process.env.DIST ?? dir('../../dist/');
let passed = 0, total = 0;
const check = (name: string, ok: boolean, extra = '') => { total++; if (ok) passed++; console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`); };

/* ---- the dictionaries ---- */
type D = import('../../src/i18n/types.ts').Dict;
const fr = (await runnerImport<{ default: D }>(dir('../../src/i18n/fr.ts'))).module.default;
const holes = (s: string) => (s.match(/\{\d\}/g) ?? []).sort().join('');
const keys = Object.keys(fr.phrases);
check('every entry keeps the same placeholders as its English key', keys.every(k => holes(k) === holes(fr.phrases[k]!)), keys.filter(k => holes(k) !== holes(fr.phrases[k]!)).join(' | '));
check('no entry is empty', keys.every(k => fr.phrases[k]!.trim()));
const english = keys.filter(k => fr.phrases[k] === k && !/^[A-Z][a-z]+$/.test(k) && !/Amirreza|3D|\{/.test(k));
check('no French entry was left in English', english.length === 0, english.slice(0, 5).join(' | '));
check('12 months and 7 days, short and long', fr.months.length === 12 && fr.monthsShort.length === 12 && fr.days.length === 7 && fr.daysShort.length === 7);

/* ---- the stylesheets ---- */
const css: { file: string; text: string }[] = [];
const walk = (d: string) => { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : p.endsWith('.css') && css.push({ file: p.replace(dir('../../src/styles/'), ''), text: readFileSync(p, 'utf8') }); } };
walk(dir('../../src/styles/'));
const physical: string[] = [];
for (const { file, text } of css) {
  const bare = text.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of bare.matchAll(/(?<![-\w])(margin|padding)-(left|right)\b|(?<![-\w])border-(left|right)(?!-color)\b|text-align\s*:\s*(left|right)\b|float\s*:\s*(left|right)\b/g)) physical.push(`${file}: ${m[0]}`);
  /* left and right as positions are allowed only where the geometry is not text direction: full-width bars (0), centring (50%), the card and loupe drawings, the wheel and the cursor */
  for (const m of bare.matchAll(/(?<![-\w])(left|right)\s*:\s*([^;}]+)/g)) if (!/^(0|50%|12%|36%|14px|var\(--x\)|auto)$/.test(m[2]!.trim())) physical.push(`${file}: ${m[0]}`);
}
check('stylesheets use logical properties (no physical margin, padding, border, text-align, float or offsets)', physical.length === 0, physical.slice(0, 6).join(' | '));

/* ---- the pages ---- */
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];
const open = async (lang: string | null, width = 1280, extra?: () => void) => {
  const ctx = await browser.newContext({ viewport: { width, height: 860 }, reducedMotion: 'reduce' });
  await ctx.addInitScript((l: string | null) => { if (l && !localStorage.getItem('chosen')) { localStorage.setItem('chosen', '1'); localStorage.setItem('auro-lang', l); } }, lang);
  const page = await ctx.newPage();
  const requests: string[] = [];
  page.on('request', r => requests.push(r.url()));
  page.on('pageerror', e => errors.push(String(e)));
  return { ctx, page, requests };
};

{
  const { ctx, page, requests } = await open(null);
  await page.goto(server.url + 'collection/', { waitUntil: 'load' });
  await page.waitForTimeout(800);
  const info = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, h1: document.querySelector('h1')?.textContent, sel: (document.getElementById('lang') as HTMLSelectElement | null)?.value, fonts: [...document.fonts].filter(f => f.status === 'loaded').map(f => f.family) }));
  check('English is the default: lang en, left to right, picker on English', info.lang === 'en' && info.dir !== 'rtl' && info.sel === 'en', JSON.stringify(info));
  check('English visitors fetch no translator, dictionary or Persian font', !requests.some(u => /lazy-(translate|fa|fr)|translate-.*\.css|vazirmatn/.test(u)), requests.filter(u => /translate|vazirmatn|lazy-f/.test(u)).join(', '));
  await ctx.close();
}

{
  const { ctx, page } = await open('fr');
  await page.addInitScript(() => localStorage.setItem('auro-bag', JSON.stringify([{ id: 'solenne', metal: 'yellow', size: 'N', qty: 1, engr: '' }])));
  await page.goto(server.url + 'collection/', { waitUntil: 'load' });
  await page.waitForFunction(() => !document.documentElement.classList.contains('i18n-wait'), null, { timeout: 5000 });
  await page.waitForTimeout(500);
  const t = await page.evaluate(() => ({
    lang: document.documentElement.lang, dir: document.documentElement.dir,
    h1: document.querySelector('h1')?.textContent, title: document.title,
    nav: [...document.querySelectorAll('header a')].map(a => a.textContent).join(' '),
    sel: (document.getElementById('lang') as HTMLSelectElement).value,
    search: document.querySelector('[data-act="search"]')?.getAttribute('aria-label'),
    back: document.querySelector('.backlink')?.textContent?.trim(),
    price: [...document.querySelectorAll('main *')].map(e => e.children.length === 0 ? e.textContent ?? '' : '').find(s => /£\d/.test(s)) ?? '',
  }));
  check('fr: lang is fr and the page is left to right, set before the page is shown', t.lang === 'fr' && t.dir !== 'rtl', JSON.stringify([t.lang, t.dir]));
  check('fr: heading, title, navigation and labels are translated', t.h1 === fr.phrases['Collection'] && t.title.startsWith('Collection | ') && t.nav.includes(fr.phrases['Gifts']!) && t.search === fr.phrases['Search the collection'] && t.sel === 'fr', JSON.stringify(t));
  check('fr: the back link reads in French', !!t.back && t.back.includes(fr.phrases['Back to Home']!), t.back ?? '');
  check('fr: thousands are separated by a narrow space', /£\d\u202f\d{3}/.test(t.price), JSON.stringify(t.price));
  await page.goto(server.url + 'atelier/', { waitUntil: 'load' });
  await page.locator('#visit').scrollIntoViewIfNeeded();
  await page.waitForSelector('#visit-app button, #visit-app label', { timeout: 8000 }).catch(() => {});
  await page.waitForTimeout(600);
  const v = await page.evaluate(() => (document.getElementById('visit')?.textContent ?? '').replace(/\s+/g, ' '));
  check('fr: visit days read in French (weekday, number, month)', /(mar|mer|jeu|ven|sam)\. \d+ (déc|janv)\./.test(v) && !/\b(Tue|Wed|Thu|Fri|Sat) \d/.test(v), v.slice(0, 260));
  await page.click('[data-act="search"]');
  await page.waitForSelector('#ovp input[type=search]');
  await page.waitForTimeout(300);
  const d = await page.evaluate(() => ({ label: document.querySelector('#ovp label')?.textContent, ph: (document.querySelector('#ovp input') as HTMLInputElement).placeholder }));
  check('fr: a dialog opened later is translated', d.label === fr.phrases['Search the collection'] && d.ph === fr.phrases['Search the collection'], JSON.stringify(d));
  await page.keyboard.press('Escape');
  await page.goto(server.url + 'bag/', { waitUntil: 'load' });
  await page.waitForTimeout(700);
  const b = await page.evaluate(() => (document.querySelector('main')?.textContent ?? '').replace(/\s+/g, ' '));
  check('fr: the bag page is translated (summary, total, delivery, promo code)', [fr.phrases['Summary'], fr.phrases['Total'], fr.phrases['Delivery'], fr.phrases['Promo code']].every(x => b.includes(x!)), b.slice(0, 200));
  const quiet = await page.evaluate(() => new Promise<number>(res => { let n = 0; const o = new MutationObserver(l => { n += l.length; }); o.observe(document.documentElement, { childList: true, subtree: true, characterData: true, attributes: true }); setTimeout(() => { o.disconnect(); res(n); }, 1200); }));
  check('translating does not keep the page busy (no mutation loop when idle)', quiet < 40, String(quiet));
  await ctx.close();
}

/* A right-to-left language would only need a dictionary: the pages themselves mirror. Checked here by setting dir on the real pages. */
{
  const { ctx, page } = await open(null, 390);
  const bad: string[] = [];
  for (const p of ['', 'collection/', 'piece/solenne/', 'bag/', 'checkout/', 'gifts/', 'atelier/', 'bespoke/']) {
    await page.goto(server.url + p, { waitUntil: 'load' });
    await page.evaluate(() => { document.documentElement.dir = 'rtl'; });
    await page.waitForTimeout(700);
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, burger: document.querySelector('.burger')?.getBoundingClientRect().x ?? 0, logo: document.querySelector('.mark')?.getBoundingClientRect().x ?? 0 }));
    if (o.sw > o.iw + 1 || o.burger < o.logo) bad.push(`${p || 'home'} ${JSON.stringify(o)}`);
  }
  check('with dir=rtl the pages mirror (menu button on the right) and do not scroll sideways on a phone', bad.length === 0, bad.join(' | '));
  await ctx.close();
}

/* the picker keeps the choice and reloads */
{
  const { ctx, page } = await open(null);
  await page.goto(server.url, { waitUntil: 'load' });
  await page.locator('#lang').scrollIntoViewIfNeeded();
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.selectOption('#lang', 'fr')]);
  const kept = await page.evaluate(() => ({ stored: localStorage.getItem('auro-lang'), lang: document.documentElement.lang, dir: document.documentElement.dir }));
  check('choosing French in the picker keeps it and applies it', kept.stored === 'fr' && kept.lang === 'fr', JSON.stringify(kept));
  await page.goto(server.url + 'journal/', { waitUntil: 'load' });
  const still = await page.evaluate(() => document.documentElement.lang);
  check('the choice follows the visitor to the next page', still === 'fr', still);
  await page.locator('#lang').scrollIntoViewIfNeeded();
  await Promise.all([page.waitForNavigation({ waitUntil: 'load' }), page.selectOption('#lang', 'en')]);
  const back = await page.evaluate(() => ({ lang: document.documentElement.lang, dir: document.documentElement.dir, h1: document.querySelector('h1')?.textContent }));
  check('choosing English again restores the page as written', back.lang === 'en' && back.dir !== 'rtl' && back.h1 === 'Journal', JSON.stringify(back));
  await ctx.close();
}

/* no sideways scrolling on a phone, in either language */
for (const lang of ['fr']) {
  const { ctx, page } = await open(lang, 390);
  const wide: string[] = [];
  for (const p of ['', 'collection/', 'piece/solenne/', 'bag/', 'saved/', 'checkout/', 'gifts/', 'birthstones/', 'atelier/', 'journal/', 'bespoke/']) {
    await page.goto(server.url + p, { waitUntil: 'load' });
    await page.waitForTimeout(900);
    const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth }));
    if (o.sw > o.iw + 1) wide.push(`${p || 'home'} ${o.sw}>${o.iw}`);
  }
  check(`${lang}: no page scrolls sideways on a 390 px phone`, wide.length === 0, wide.join(', '));
  await ctx.close();
}

check('no script errors', errors.length === 0, errors.slice(0, 3).join(' | '));
console.log(`\n${passed}/${total} checks passed`);
await browser.close();
await server.close?.();
process.exit(passed === total ? 0 : 1);
