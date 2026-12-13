/* Checks form controls and touch feedback: switches look and work like switches, the customised select opens with a mouse but keeps the
   system picker on a phone, and vibration patterns fire only after a real tap, never for reduced motion or when the visitor turned them off.
   Usage: node tests/flows/controls.ts   (after npm run build) */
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
const stub = () => {
  (window as any).__v = [];
  (navigator as any).vibrate = (p: unknown) => ((window as any).__v.push(p), true);
};

/* ── desktop: switch and select ────────────────────────── */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + 'bespoke/?nointro&drawing');
  await page.waitForTimeout(400);
  const sw = page.locator('#bs-halo');
  const look = await sw.evaluate(el => { const cs = getComputedStyle(el); return { app: cs.appearance, w: parseFloat(cs.width), h: parseFloat(cs.height), role: el.getAttribute('role'), shape: getComputedStyle(el).getPropertyValue('corner-shape') }; });
  check('switch is drawn as a switch (no native checkbox, wider than tall)', look.app === 'none' && look.w > look.h * 1.6, JSON.stringify(look));
  check('switch has role="switch"', look.role === 'switch');
  const before = await sw.evaluate(el => ({ on: (el as HTMLInputElement).checked, t: getComputedStyle(el, '::before').transform }));
  await sw.focus();
  await page.keyboard.press('Space');
  await page.waitForTimeout(150);
  const afterEl = page.locator('#bs-halo');
  const after = await afterEl.evaluate(el => ({ on: (el as HTMLInputElement).checked, t: getComputedStyle(el, '::before').transform, ring: getComputedStyle(el).outlineStyle }));
  await page.waitForTimeout(1200);
  const settled = await afterEl.evaluate(el => getComputedStyle(el, '::before').transform);
  check('space bar toggles the switch', before.on !== after.on, JSON.stringify([before, after]));
  check('the thumb slides to the other end', settled !== before.t && settled !== 'none', `${before.t} -> ${settled}`);
  check('a keyboard user sees a focus ring', after.ring === 'solid' || after.ring === 'auto', after.ring);

  await page.goto(server.url + 'collection/?nointro');
  await page.waitForTimeout(400);
  const sel = await page.locator('#sort').evaluate(el => getComputedStyle(el).appearance);
  const supported = await page.evaluate(() => CSS.supports('appearance', 'base-select'));
  if (supported) {
    check('mouse: the sort list is a customised select', sel === 'base-select', sel);
    await page.locator('#sort').click();
    await page.waitForTimeout(700);
    const open = await page.locator('#sort').evaluate(el => el.matches(':open'));
    const picker = await page.evaluate(() => { const el = document.getElementById('sort')!; const o = el.querySelector('option:nth-child(2)')!.getBoundingClientRect(); return { w: o.width, h: o.height }; });
    check('the list opens and shows its options', open && picker.h > 20, JSON.stringify(picker));
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await page.waitForTimeout(400);
    const val = await page.locator('#sort').inputValue();
    check('choosing an option changes the sort', val !== 'featured', val);
  } else check('browser without base-select keeps the native select', sel !== 'base-select');
  await ctx.close();
}

/* ── phone: the system picker stays ─────────────────────── */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + 'collection/?nointro');
  await page.waitForTimeout(400);
  const sel = await page.locator('#sort').evaluate(el => getComputedStyle(el).appearance);
  check('phone: the select keeps the system picker', sel !== 'base-select', sel);
  await ctx.close();
}

/* ── touch feedback ─────────────────────────────────────── */
for (const [label, opts] of [['normal', { reducedMotion: 'no-preference' }], ['reduced motion', { reducedMotion: 'reduce' }]] as const) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, ...opts });
  await ctx.addInitScript(stub);
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + 'piece/solenne/?nointro');
  await page.waitForTimeout(500);
  await page.locator('[data-act=add]').first().click();
  await page.waitForTimeout(200);
  const calls = await page.evaluate(() => (window as any).__v as unknown[]);
  if (label === 'normal') check('adding to the bag buzzes with the success pattern', JSON.stringify(calls.at(-1)) === '[10,40,24]', JSON.stringify(calls));
  else check('reduced motion: no buzz at all', calls.length === 0, JSON.stringify(calls));
  if (label === 'normal') {
    await page.goto(server.url + 'collection/?nointro');
    await page.waitForTimeout(300);
    await page.evaluate(() => ((window as any).__v.length = 0));
    await page.locator('[data-act=menu]').first().click();
    await page.waitForTimeout(400);
    const hasSwitch = await page.locator('#haptic-sw').count();
    check('the menu offers a touch feedback switch where vibration exists', hasSwitch === 1);
    await page.locator('label.check:has(#haptic-sw)').click();
    await page.waitForTimeout(200);
    const stored = await page.evaluate(() => localStorage.getItem('auro.haptics'));
    check('turning it off is remembered', stored === 'off', String(stored));
    await page.evaluate(() => ((window as any).__v.length = 0));
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    await page.locator('[data-act=flt]').first().click();
    await page.waitForTimeout(200);
    const quiet = await page.evaluate(() => (window as any).__v as unknown[]);
    check('with it off, choosing a filter does not buzz', quiet.length === 0, JSON.stringify(quiet));
  }
  await ctx.close();
}
{
  /* a page with no vibration support: no switch in the menu, no errors */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.addInitScript(() => { Object.defineProperty(Navigator.prototype, 'vibrate', { value: undefined, configurable: true }); });
  const page = await ctx.newPage();
  page.on('pageerror', e => errors.push(String(e)));
  await page.goto(server.url + 'collection/?nointro');
  await page.waitForTimeout(300);
  await page.locator('[data-act=menu]').first().click();
  await page.waitForTimeout(400);
  check('no vibration support: the menu has no touch feedback switch', (await page.locator('#haptic-sw').count()) === 0);
  await ctx.close();
}
check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
