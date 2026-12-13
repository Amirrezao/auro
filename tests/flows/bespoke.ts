/* Checks the bespoke studio (stage 36): the price, part by part, always adds up to the price shown; the design lives in
   the address (shared, reloaded, nonsense ignored); sharing hands over that address; the weight shows the stone's size;
   the 3D view opens by itself only on a computer, follows every choice without starting again, and shows the halo.
   Usage: node tests/flows/bespoke.ts   (after npm run build) */
import { runnerImport } from 'vite';
import pixelmatch from 'pixelmatch';
import pngjs from 'pngjs';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const { PNG } = pngjs;
const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0;
let total = 0;
const check = (name: string, ok: boolean, extra = '') => {
  total++;
  if (ok) passed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);
};
const imp = <T>(p: string) => runnerImport<T>(new URL(p, import.meta.url).pathname).then(r => r.module);

/* ── in Node: the price parts and the address ── */
{
  const st = await imp<typeof import('../../src/core/state.ts')>('../../src/core/state.ts');
  const bv = await imp<typeof import('../../src/views/bespoke.ts')>('../../src/views/bespoke.ts');
  const cat = await imp<typeof import('../../src/data/catalogue.ts')>('../../src/data/catalogue.ts');
  let bad = 0, n = 0;
  for (const type of ['ring', 'pendant', 'earrings'] as const)
    for (const stone of Object.keys(cat.STONES))
      for (const halo of [false, true])
        for (let ct = 0.5; ct <= 3.001; ct += 0.1) {
          const b = { ...st.BS_DEFAULT, type, stone, halo: halo && type !== 'earrings', ct: Math.round(ct * 10) / 10 };
          const x = bv.bsParts(b);
          n++;
          if (x.base + x.stone + x.halo !== x.total || x.total !== cat.bProd(b).price || x.stone <= 0) bad++;
        }
  check(`the price parts add up to the price, every time (${n} designs)`, bad === 0, String(bad));
  const d = { ...st.BS_DEFAULT, type: 'pendant' as const, cut: 'pear' as const, stone: 'emerald', metal: 'white' as const, ct: 2.2, halo: true, size: '50 cm' };
  const back = st.bsFromURL(st.bsQuery(d));
  check('a design survives the round trip through the address', JSON.stringify(back) === JSON.stringify(d), JSON.stringify(back));
  check('the default design has a clean address', st.bsQuery(st.BS_DEFAULT) === '');
  const junk = st.bsFromURL('?piece=bracelet&cut=hexagon&stone=opal&metal=tin&ct=9&size=Z&halo=yes');
  check('anything that is not a real choice is ignored', JSON.stringify(junk) === JSON.stringify(st.BS_DEFAULT), JSON.stringify(junk));
  const rule = st.bsFromURL('?cut=emerald&halo=1');
  check('the halo rule holds in the address too: no halo with the emerald cut', rule.halo === false && rule.cut === 'emerald');
}

const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];
const noted = (e: unknown) => { const t = String(e); if (!/Instance dropped in popErrorScope/.test(t)) errors.push(t); };

/* ── laptop: the 3D view opens by itself and follows the design ── */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write']);
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  await page.goto(server.url + 'bespoke/?nointro&nogpu&q=1');
  await page.waitForFunction(() => document.getElementById('bstage')?.classList.contains('p3'), null, { timeout: 90000 }).catch(() => {});
  const on = await page.evaluate(() => ({ p3: document.getElementById('bstage')!.classList.contains('p3'), pressed: document.querySelector('[data-bsview="3d"]')?.getAttribute('aria-pressed') }));
  check('laptop: the 3D view opens by itself and the switch says so', on.p3 && on.pressed === 'true', JSON.stringify(on));
  await page.evaluate(() => ((window as any).__cv = document.getElementById('bsc3d')));
  /* hold the turn still, so pictures differ only when the design does */
  await page.evaluate(() => ((window as any).__gemCtl = { ry: 0.6, rx: 1.05 }));
  const shot = async () => { await page.waitForTimeout(400); return PNG.sync.read(await page.locator('#bsc3d').screenshot()); };
  const share = (a: InstanceType<typeof PNG>, b: InstanceType<typeof PNG>) => (a.width !== b.width || a.height !== b.height ? 1 : pixelmatch(a.data, b.data, undefined, a.width, a.height, { threshold: 0.05 }) / (a.width * a.height));
  const before = await shot();
  const still = share(before, await shot());
  await page.locator('[data-act="bs"][data-g="stone"][data-v="emerald"]').click();
  await page.locator('[data-act="bs"][data-g="cut"][data-v="pear"]').click();
  await page.waitForTimeout(1500);
  const same = await page.evaluate(() => document.getElementById('bsc3d') === (window as any).__cv && document.getElementById('bstage')!.classList.contains('p3') && !!document.getElementById('bsc3d')!.closest('#bstage'));
  check('choices redraw the page but the 3D view is the same one, put back in place (not started again)', same);
  const url = await page.evaluate(() => location.search);
  check('each choice is written into the address', /stone=emerald/.test(url) && /cut=pear/.test(url), url);
  const live = await page.textContent('#bs-live');
  check('the new design is announced in words for screen readers', /emerald/.test(live!) && /£/.test(live!), String(live));
  const plain = await shot();
  await page.locator('#bs-halo').check();
  await page.waitForTimeout(1500);
  const halo = await shot();
  const d1 = share(before, plain), d2 = share(plain, halo);
  check('held still, the 3D view does not change by itself; it changes with the stone and cut, and again with the halo', still < 0.002 && d1 > 0.05 && d2 > 0.02, JSON.stringify({ still, d1, d2 }));
  /* the weight: size in mm next to the carats, and the price parts follow the slider */
  await page.locator('#bs-ct').fill('2');
  const out = await page.textContent('#bs-ctv');
  const sum = await page.$$eval('#bs-break dd', d => d.map(x => Number(x.textContent!.replace(/[^0-9]/g, ''))));
  const shown = Number((await page.textContent('#bs-price'))!.replace(/[^0-9]/g, ''));
  check('the weight shows the stone\'s size: 2 ct emerald pear', /^2\.00 ct, \d+\.\d × \d+\.\d mm$/.test(out!), String(out));
  check('the price parts on the page add up to the price shown', sum.slice(0, -1).reduce((a, b) => a + b, 0) === sum.at(-1) && sum.at(-1) === shown, JSON.stringify({ sum, shown }));
  /* a reload keeps the design */
  await page.evaluate(() => document.getElementById('bs-ct')!.dispatchEvent(new Event('change', { bubbles: true })));
  const addr = await page.evaluate(() => location.href);
  const p2 = await ctx.newPage();
  p2.on('pageerror', noted);
  await p2.goto(addr.replace('nogpu&q=1&', '') + '&drawing');
  const again = await p2.evaluate(() => ({ name: document.getElementById('bs-name')!.textContent, cut: document.querySelector('[data-g="cut"][aria-pressed="true"]')?.getAttribute('data-v'), halo: (document.getElementById('bs-halo') as HTMLInputElement).checked, ct: (document.getElementById('bs-ct') as HTMLInputElement).value }));
  check('opening the address shows the same design', again.name === 'Bespoke emerald ring' && again.cut === 'pear' && again.halo && again.ct === '2', JSON.stringify(again));
  check('?drawing keeps the drawing: no 3D started', !(await p2.evaluate(() => document.getElementById('bstage')!.matches('.p3,.p3s'))));
  await p2.close();
  /* sharing: this Chrome has no share sheet, so the link goes on the clipboard */
  await page.locator('[data-act="bsshare"]').click();
  await page.waitForTimeout(300);
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  check('sharing puts the design\'s own address on the clipboard and says so', clip.includes('/bespoke/?') && /stone=emerald/.test(clip) && /halo=1/.test(clip) && !/nogpu|nointro/.test(clip) && /copied/.test((await page.textContent('#toast'))!), clip);
  /* back to the drawing */
  await page.locator('[data-bsview="drawing"]').click();
  check('the switch goes back to the drawing', !(await page.evaluate(() => document.getElementById('bstage')!.classList.contains('p3'))));
  await ctx.close();
}

/* ── phone and reduced motion: no 3D until asked ── */
for (const kind of ['phone', 'less motion'] as const) {
  const ctx = await browser.newContext(kind === 'phone'
    ? { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 }
    : { viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  let asked = false;
  page.on('request', r => { if (/lazy-gem-view/.test(r.url())) asked = true; });
  await page.goto(server.url + 'bespoke/?nointro&nogpu&q=1');
  await page.waitForTimeout(3000);
  check(`${kind}: the 3D code is not even fetched until asked`, !asked);
  await page.locator('[data-bsview="3d"]').click();
  await page.waitForFunction(() => document.getElementById('bstage')?.classList.contains('p3'), null, { timeout: 90000 }).catch(() => {});
  check(`${kind}: asking for it opens the 3D view`, await page.evaluate(() => document.getElementById('bstage')!.classList.contains('p3')));
  await ctx.close();
}

check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
