/* Checks the sound system: nothing is created until the visitor turns sound on, each kind of action makes its sound,
   repeated clicks are thinned out, the engine pauses with the tab, and turning sound off makes the page silent again.
   Sounds are counted by wrapping the Web Audio node factories, so the test needs no speakers.
   Usage: node tests/flows/sound.ts   (after npm run build) */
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
const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
await ctx.addInitScript(() => {
  const w = window as any;
  w.__a = { ctx: 0, osc: 0, noise: 0, freqs: [] as number[] };
  const AC = window.AudioContext;
  w.AudioContext = class extends AC {
    constructor(o?: AudioContextOptions) {
      super(o);
      w.__a.ctx++;
      w.__ac = this;
    }
    createOscillator() {
      w.__a.osc++;
      const o = super.createOscillator();
      queueMicrotask(() => w.__a.freqs.push(Math.round(o.frequency.value)));
      return o;
    }
    createBufferSource() {
      w.__a.noise++;
      return super.createBufferSource();
    }
  };
});
const page = await ctx.newPage();
page.on('pageerror', e => errors.push(String(e)));
const A = () => page.evaluate(() => ({ ...(window as any).__a, state: (window as any).__ac?.state }));
const reset = () => page.evaluate(() => { const a = (window as any).__a; a.osc = 0; a.noise = 0; a.freqs = []; });

await page.goto(server.url + 'birthstones/?nointro');
await page.waitForTimeout(400);
await page.locator('[data-act=bmonth]').nth(4).click();
await page.waitForTimeout(150);
check('sound off by default: no audio engine is created', (await A()).ctx === 0);

await page.locator('#soundbtn').click();
await page.waitForTimeout(300);
let a = await A();
check('turning sound on creates one engine and it runs', a.ctx === 1 && a.state === 'running', JSON.stringify(a));
check('the sound button says it is on', (await page.locator('#soundbtn').getAttribute('aria-pressed')) === 'true');

await reset();
await page.locator('[data-act=bmonth]').nth(4).click(); // May: emerald
await page.waitForTimeout(120);
await page.locator('[data-act=bmonth]').nth(6).click(); // July: ruby
await page.waitForTimeout(120);
a = await A();
check('each birthstone rings a bell (four partials)', a.osc === 8, String(a.osc));
check('stones ring their own notes on the scale', a.freqs.includes(988) && a.freqs.includes(880), a.freqs.join(','));

await reset();
for (let i = 0; i < 6; i++) await page.locator('[data-act=bmonth]').nth(4).click({ delay: 0, noWaitAfter: true });
a = await A();
check('fast repeated clicks are thinned out', a.osc < 24, String(a.osc));

await page.goto(server.url + 'collection/?nointro');
await page.waitForTimeout(400);
await reset();
await page.locator('[data-act=flt]').nth(1).click();
await page.waitForTimeout(120);
a = await A();
check('a filter makes a small tick (noise, no tone)', a.noise === 1 && a.osc === 0, JSON.stringify(a));

await reset();
await page.locator('[data-act=menu]').first().click();
await page.waitForTimeout(300);
a = await A();
check('opening the menu makes a breath of air', a.noise >= 1, JSON.stringify(a));
await page.keyboard.press('Escape');
await page.waitForTimeout(300);

await page.goto(server.url + 'piece/solenne/?nointro');
await page.waitForTimeout(400);
await reset();
await page.locator('[data-act=add]').first().click();
await page.waitForTimeout(250);
a = await A();
check('adding to the bag plays two rising bell notes', a.osc === 8 && a.freqs.includes(880) && a.freqs.includes(1320), a.freqs.join(','));

await page.keyboard.press('Escape');
await page.waitForTimeout(300);
await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await page.waitForTimeout(200);
check('the engine pauses when the tab is hidden', (await A()).state === 'suspended', (await A()).state);
await page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
await page.waitForTimeout(200);
check('and resumes when it is shown again', (await A()).state === 'running', (await A()).state);

await page.locator('#soundbtn').click();
await page.waitForTimeout(150);
await reset();
await page.locator('[data-act=add]').first().click();
await page.waitForTimeout(200);
a = await A();
check('sound off again: the page is silent', a.osc === 0 && a.noise === 0, JSON.stringify(a));
check('the choice is remembered', (await page.evaluate(() => localStorage.getItem('auro-sound'))) === 'off');
check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
