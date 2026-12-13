/* Checks the scroll stories: the journey pictures follow the text from CSS alone (laptop and phone), the reduced-motion
   and no-support path still switches pictures from script, the header line and the reading bar follow the scroll,
   the colour rooms open once in view, and on a phone no script but the gem sparkle listens to scrolling.
   Usage: node tests/flows/scroll.ts   (after npm run build) */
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
const countScroll = () => {
  (window as any).__scroll = 0;
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (t: string, ...r: any[]) {
    if (t === 'scroll' && (this === window || this === document)) (window as any).__scroll++;
    return add.call(this, t, ...(r as [any, any]));
  };
};
/* scroll so the middle of stage i sits on the reading line, twice, because pictures above may still be arriving */
const toStep = async (page: any, i: number) => {
  for (let k = 0; k < 2; k++) {
    await page.evaluate((i: number) => {
      const r = document.querySelector(`.jstep[data-i="${i}"]`)!.getBoundingClientRect();
      const line = innerWidth > 1100 ? innerHeight * 0.5 : (innerHeight * 0.46 + 64 + innerHeight) / 2;
      scrollBy({ top: r.top + r.height / 2 - line, behavior: 'instant' });
    }, i);
    await page.waitForTimeout(450);
  }
  return page.evaluate(() => [...document.querySelectorAll('.jlayer')].map(l => +getComputedStyle(l).opacity));
};
const only = (o: number[], i: number) => o.every((v, k) => (k === i ? v > 0.95 : v < 0.05));

for (const [label, w, h, mobile] of [['laptop', 1280, 800, false], ['phone', 390, 844, true]] as const) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, isMobile: mobile, hasTouch: mobile, reducedMotion: 'no-preference' });
  await ctx.addInitScript(countScroll);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + '?nointro');
  await page.waitForTimeout(700);
  const css = await page.evaluate(() => getComputedStyle(document.querySelector('.jlayer')!).animationName);
  check(`${label}: the journey pictures run on CSS scroll timelines`, css === 'jfirst', css);
  let ok = true;
  const seen: string[] = [];
  for (let i = 0; i < 4; i++) {
    const o = await toStep(page, i);
    seen.push(o.map((v: number) => v.toFixed(2)).join(' '));
    ok = ok && only(o, i);
  }
  check(`${label}: each stage of text brings its own picture forward`, ok, seen.join(' | '));
  const roomsIn = await page.evaluate(async () => {
    for (const r of document.querySelectorAll('.room')) { r.scrollIntoView({ block: 'center', behavior: 'instant' }); await new Promise(f => setTimeout(f, 120)); }
    return [...document.querySelectorAll('.room')].every(r => r.classList.contains('in'));
  });
  check(`${label}: every colour room opens once it is in view`, roomsIn);
  /* the one listener left is the gem sparkle, which only wakes its light while the page moves (rebuilt in the 3D stages) */
  if (mobile) check('phone: only the gem sparkle listens to scrolling', (await page.evaluate(() => (window as any).__scroll)) === 1, String(await page.evaluate(() => (window as any).__scroll)));
  const line = await page.evaluate(async () => {
    scrollTo({ top: 0, behavior: 'instant' });
    await new Promise(f => setTimeout(f, 100));
    const a = getComputedStyle(document.getElementById('top')!).borderBottomColor;
    scrollTo({ top: 400, behavior: 'instant' });
    await new Promise(f => setTimeout(f, 100));
    return [a, getComputedStyle(document.getElementById('top')!).borderBottomColor];
  });
  check(`${label}: the header line appears after scrolling`, line[0] !== line[1] && !/, 0\)$|transparent/.test(line[1]), line.join(' -> '));
  if (!mobile) {
    await page.goto(server.url + 'journal/care/?nointro');
    await page.waitForTimeout(500);
    const bar = await page.evaluate(async () => {
      const m = () => new DOMMatrix(getComputedStyle(document.querySelector('.readbar')!).transform).a;
      const a = m();
      scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' });
      await new Promise(f => setTimeout(f, 150));
      return [a, m()];
    });
    check('reading bar is empty at the top of an article and full at the end', bar[0] < 0.05 && bar[1] > 0.95, bar.join(' -> '));
  }
  await ctx.close();
}

/* visitors who ask for less motion: the pictures still change with the text, from script, without movement */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + '?nointro');
  await page.waitForTimeout(600);
  let ok = true;
  for (let i = 0; i < 4; i++) {
    await toStep(page, i);
    const pos = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.jlayer')].map(l => l.dataset.pos));
    ok &&= pos[i] === 'on';
  }
  check('reduced motion: the script switches the journey pictures', ok);
  const anim = await page.evaluate(() => getComputedStyle(document.querySelector('.jhead h2')!).animationName);
  check('reduced motion: headings do not drift', anim === 'none', anim);
  await ctx.close();
}
check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
