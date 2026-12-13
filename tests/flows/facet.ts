/* Checks the shape language: frames and cards have soft rounded corners (no cut or polygon shapes anywhere), pills keep
   round ends with no corner-shape, and focus rings stay visible inside the rounded frame.
   Usage: node tests/flows/facet.ts   (after npm run build) */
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
for (const [label, w] of [['phone', 390], ['laptop', 1280]] as const) {
  const ctx = await browser.newContext({ viewport: { width: w, height: 844 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + 'collection/?nointro');
  await page.waitForTimeout(400);
  const f = await page.evaluate(() => {
    const el = document.querySelector('a.frame, .frame')!;
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    /* a point just inside the box corner is outside the rounded shape; the middle of the edge is inside */
    const corner = document.elementFromPoint(r.left + 2, r.top + 2) === el;
    const edge = document.elementFromPoint(r.left + r.width / 2, r.top + 2) === el || !!el.contains(document.elementFromPoint(r.left + r.width / 2, r.top + 2));
    return { clip: cs.clipPath, radius: parseFloat(cs.borderTopLeftRadius), corner, edge };
  });
  check(`${label}: a frame has rounded corners and no polygon cut`, f.clip === 'none' && f.radius >= 10, `${f.clip} ${f.radius}`);
  check(`${label}: the corner is rounded away`, !f.corner);
  check(`${label}: the middle of an edge is still there`, f.edge);
  const pill = await page.evaluate(() => {
    const shapes = [...document.querySelectorAll('*')].map(e => { const cs = getComputedStyle(e); return [cs.getPropertyValue('corner-shape').trim(), cs.clipPath]; });
    const el = document.querySelector('.chip, .cta')!;
    return { bevel: shapes.filter(([c]) => c && !/^((round|superellipse\(1\))\s*)+$/.test(c)).length, polygon: shapes.filter(([, p]) => p.startsWith('polygon')).length, r: parseFloat(getComputedStyle(el).borderTopLeftRadius), h: el.getBoundingClientRect().height };
  });
  check(`${label}: no element has a bevelled or polygon shape, and pills have round ends`, pill.bevel === 0 && pill.polygon === 0 && pill.r >= pill.h / 2 - 1, JSON.stringify(pill));
  await page.keyboard.press('Tab');
  await ctx.close();
}
/* focus ring sits just inside the frame, so a neighbouring picture does not cover it */
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
const page = await ctx.newPage();
await page.goto(server.url + 'collection/?nointro');
await page.waitForTimeout(300);
await page.evaluate(() => (document.querySelector('a.frame') as HTMLElement).focus());
await page.keyboard.press('Shift+Tab');
await page.keyboard.press('Tab');
const ring = await page.evaluate(() => { const cs = getComputedStyle(document.activeElement!); return { off: parseFloat(cs.outlineOffset), w: parseFloat(cs.outlineWidth), on: document.activeElement!.matches('a.frame') }; });
check('focus ring is drawn inside the frame', !ring.on || (ring.off < 0 && ring.w > 0), JSON.stringify(ring));
check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
