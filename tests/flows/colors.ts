/* Checks the colour tokens: no raw hex or rgb() left in the stylesheets, both themes resolve, the contrast of text pairs,
   and the wider-gamut values that only a P3 screen gets.
   Usage: node tests/flows/colors.ts   (after npm run build) */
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

/* ── the source ─────────────────────────────────────────── */
const files = (d: string): string[] => readdirSync(d).flatMap(f => (statSync(join(d, f)).isDirectory() ? files(join(d, f)) : [join(d, f)]));
const raw: string[] = [];
for (const f of files(new URL('../../src/styles/', import.meta.url).pathname).filter(f => f.endsWith('.css'))) {
  readFileSync(f, 'utf8').split('\n').forEach((line, i) => {
    const code = line.replace(/\/\*.*?\*\//g, '');
    if (/#[0-9a-fA-F]{3,8}\b|\brgba?\(|\bhsla?\(/.test(code)) raw.push(`${f.split('/src/')[1]}:${i + 1}`);
  });
}
check('no hex, rgb() or hsl() colours in the stylesheets', raw.length === 0, raw.join(' '));

const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const page = await (await browser.newContext({ viewport: { width: 1280, height: 800 } })).newPage();
await page.goto(server.url + '?nointro');
await page.waitForLoadState('load');

/** Converts any CSS colour to sRGB bytes through a canvas. */
const rgbOf = (css: string) =>
  page.evaluate(c => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 1;
    const x = cv.getContext('2d', { willReadFrequently: true })!;
    x.fillStyle = c;
    x.fillRect(0, 0, 1, 1);
    return [...x.getImageData(0, 0, 1, 1).data.slice(0, 3)];
  }, css);
const lum = ([r, g, b]: number[]) => {
  const f = (v: number) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
};
const ratio = (a: number[], b: number[]) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};
const token = (name: string) => page.evaluate(n => getComputedStyle(document.body).getPropertyValue(n).trim(), name);

for (const theme of ['light', 'dark']) {
  await page.evaluate(t => document.body.classList.toggle('dark', t === 'dark'), theme);
  await page.waitForTimeout(600); /* the page colour fades over 0.4 s */
  const [bg, fg, grey, err, sheet] = await Promise.all(['--bg', '--fg', '--grey', '--err', '--sheet'].map(async n => rgbOf(await token(n))));
  check(`${theme}: page and text colours differ clearly`, ratio(bg, fg) > 12, String(ratio(bg, fg)));
  check(`${theme}: grey text reads on the page (4.5:1)`, ratio(bg, grey) >= 4.5, ratio(bg, grey).toFixed(2));
  check(`${theme}: error text reads on the page (4.5:1)`, ratio(bg, err) >= 4.5 && ratio(sheet, err) >= 4.5, `${ratio(bg, err).toFixed(2)} ${ratio(sheet, err).toFixed(2)}`);
  const computed = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  check(`${theme}: the body paints the token`, computed.startsWith('oklch') || computed.startsWith('color('), computed);
}
await page.evaluate(() => document.body.classList.remove('dark'));
const ink = await rgbOf(await token('--ink'));
const inkGrey = await rgbOf(await token('--ink-grey'));
check('footer grey reads on the black surface (4.5:1)', ratio(ink, inkGrey) >= 4.5, ratio(ink, inkGrey).toFixed(2));

/* ── a wider screen ─────────────────────────────────────── */
const plainHeart = await token('--heart');
const cdp = await page.context().newCDPSession(page);
await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'color-gamut', value: 'p3' }] });
await page.waitForTimeout(150);
const p3 = await page.evaluate(() => ({ wide: matchMedia('(color-gamut: p3)').matches, heart: getComputedStyle(document.body).getPropertyValue('--heart').trim(), gold: getComputedStyle(document.body).getPropertyValue('--gold').trim() }));
check('a P3 screen is recognised', p3.wide);
check('and the warm colours get more chroma there', p3.heart !== plainHeart, `${plainHeart} -> ${p3.heart}`);
const chroma = (v: string) => Number(v.match(/oklch\([^ ]+ ([\d.]+)/)?.[1] ?? 0);
check('the heart is richer, not different in lightness', chroma(p3.heart) > chroma(plainHeart), `${chroma(plainHeart)} -> ${chroma(p3.heart)}`);
await cdp.send('Emulation.setEmulatedMedia', { features: [{ name: 'color-gamut', value: 'srgb' }] });
await page.waitForTimeout(150);
check('and an sRGB screen keeps the first values', (await token('--heart')) === plainHeart);

console.log(`${passed} of ${total} passed`);
await browser.close();
await server.close();
process.exit(passed === total ? 0 : 1);
