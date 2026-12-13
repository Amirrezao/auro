/* Checks the product page (stage 33) and AR (stage 34): the centre stone's size in millimetres from its weight and
   density, the 3D view of the piece's own stone that follows the page's metal and light, the phone's sticky buy bar,
   and the AR export (a valid USDZ, at true size) behind a button shown only where Quick Look exists.
   Usage: node tests/flows/product.ts   (after npm run build) */
import { runnerImport } from 'vite';
import { Box3 } from 'three';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';
import { solid, CUT_NAMES } from '../../src/three/cuts.ts';
import { OUTLINE, mmOf } from '../../src/data/stone-size.ts';
import { STONES, pavilionFor } from '../../src/three/gems.ts';

const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0;
let total = 0;
const check = (name: string, ok: boolean, extra = '') => {
  total++;
  if (ok) passed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);
};

/* ── sizes, in Node ── */
{
  const worst = Math.max(...CUT_NAMES.map(n => { const b = solid(n).box; return Math.max(Math.abs(b.max[0] - b.min[0] - OUTLINE[n][0]), Math.abs(b.max[2] - b.min[2] - OUTLINE[n][1])); }));
  check('the size table matches the cut geometry', worst < 1e-3, String(worst));
  check('a one-carat round diamond is 6.5 mm across', mmOf('round', 'diamond', 1) === '6.5 mm', String(mmOf('round', 'diamond', 1)));
  const em = parseFloat(mmOf('round', 'emerald', 1)!), sa = parseFloat(mmOf('round', 'sapphire', 1)!);
  check('a carat of a lighter stone is bigger: emerald larger, sapphire smaller than diamond', em > 6.5 && sa < 6.5, `${em} ${sa}`);
  check('an unknown stone gives no size rather than a wrong one', mmOf('round', 'opal', 1) === null);
  check('beryl and quartz get a steeper pavilion, diamond and corundum do not',
    pavilionFor(STONES.emerald) > 0 && pavilionFor(STONES.amethyst) > 0 && pavilionFor(STONES.diamond) === 0 && pavilionFor(STONES.sapphire) === 0);
}

/* ── AR export, in Node (through Vite, as the page builds it) ── */
{
  const { module: ar } = await runnerImport<typeof import('../../src/three/ar.ts')>(new URL('../../src/three/ar.ts', import.meta.url).pathname);
  const bytes = await ar.usdz({ cut: 'round', ct: 1, grade: 3, metal: 'yellow' });
  /* walk the zip's local headers: the model first, every file's data on a 64-byte boundary (USDZ rule) */
  const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const names: string[] = [];
  let off = 0, aligned = true;
  while (off + 30 < bytes.length && v.getUint32(off, true) === 0x04034b50) {
    const size = v.getUint32(off + 18, true), nl = v.getUint16(off + 26, true), xl = v.getUint16(off + 28, true);
    names.push(new TextDecoder().decode(bytes.subarray(off + 30, off + 30 + nl)));
    const data = off + 30 + nl + xl;
    if (data % 64) aligned = false;
    off = data + size;
  }
  check('USDZ: the model comes first and every file is 64-byte aligned', names[0] === 'model.usda' && aligned, JSON.stringify(names));
  const usda = new TextDecoder().decode(bytes.subarray(0, 200000));
  check('USDZ: metres, Y up, the stone keeps its refractive index, the metal is metal', /metersPerUnit = 1/.test(usda) && /upAxis = "Y"/.test(usda) && /inputs:ior = 2.417/.test(usda) && /inputs:metallic = 1/.test(usda));
  const scene = ar.arScene({ cut: 'round', ct: 1, grade: 3, metal: 'yellow' });
  scene.updateMatrixWorld(true);
  const b = new Box3().setFromObject(scene);
  const w = (b.max.x - b.min.x) * 1000, h = (b.max.y - b.min.y) * 1000, d = (b.max.z - b.min.z) * 1000;
  check('AR at true size: a UK L band is about 19.7 mm across, standing on the table, 1 ct stone on top', Math.abs(w - 19.7) < 0.8 && Math.abs(b.min.y) < 1e-6 && h > 22 && h < 28 && d > 5 && d < 8, `${w.toFixed(1)} × ${h.toFixed(1)} × ${d.toFixed(1)} mm, low ${b.min.y}`);
  const big = new Box3().setFromObject(ar.arScene({ cut: 'round', ct: 3, grade: 3, metal: 'white' }));
  check('a heavier stone stands taller on the same band', big.max.y > b.max.y);
}

const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];
const noted = (e: unknown) => { const t = String(e); if (!/Instance dropped in popErrorScope/.test(t)) errors.push(t); };

/* ── product page, laptop ── */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  for (const [id, has] of [['jardin', false], ['lune', false], ['solenne', true], ['iris', true]] as const) {
    await page.goto(server.url + `piece/${id}/?nointro`);
    const n = await page.locator('[data-view="3d"]').count();
    check(`${id}: a 3D view of the centre stone ${has ? 'is offered' : 'is not offered (no single centre stone)'}`, (n === 1) === has);
  }
  const lazy: string[] = [];
  page.on('request', r => /lazy-/.test(r.url()) && lazy.push(r.url()));
  await page.goto(server.url + 'piece/solenne/?nointro&nogpu');
  await page.waitForTimeout(600);
  check('the 3D code is not fetched until the visitor asks', lazy.length === 0, String(lazy.length));
  const weight = await page.locator('.spec').innerText();
  check('the spec gives the centre stone\'s size in millimetres', /2\.40 ct, about 9\.\d × 8\.\d mm across/.test(weight), weight.split('\n').find(l => /Weight/.test(l)));
  await page.locator('[data-view="3d"]').click();
  await page.waitForFunction(() => document.getElementById('pstage')!.classList.contains('p3'), null, { timeout: 90000 });
  const st = await page.evaluate(() => { const w = document.getElementById('p3d')!; return { cut: w.dataset.cut, metal: w.dataset.metal, built: w.dataset.built, light: w.dataset.light, art: getComputedStyle(document.querySelector('#pstage .art img.photo, #pstage .art > svg')!).opacity, pressed: document.querySelector('[data-view="3d"]')!.getAttribute('aria-pressed') }; });
  check('the 3D view shows the piece\'s own cut, in claws of the chosen metal, and the photograph gives way', st.cut === 'cushion' && st.metal === 'yellow' && st.built === 'worker' && st.pressed === 'true' && st.art === '0', JSON.stringify(st));
  await page.locator('[data-act="metal"][data-v="white"]').first().click();
  await page.waitForTimeout(300);
  check('choosing another metal on the page changes the claws', await page.evaluate(() => document.getElementById('p3d')!.dataset.metal) === 'white');
  await page.locator('[data-act="light"][data-v="candle"]').click();
  await page.waitForTimeout(400);
  check('the page\'s candlelight switch lights the stone by candle', await page.evaluate(() => document.getElementById('p3d')!.dataset.light) === 'candle');
  await page.locator('[data-act="light"][data-v="day"]').click();
  await page.waitForTimeout(400);
  check('coloured stones go back to the front-lit studio, not the diamond one', await page.evaluate(() => document.getElementById('p3d')!.dataset.light) === 'front');
  await page.locator('[data-view="photo"]').click();
  await page.waitForTimeout(500);
  const back = await page.evaluate(() => ({ p3: document.getElementById('pstage')!.classList.contains('p3'), shown: getComputedStyle(document.getElementById('p3d')!).display }));
  check('back to the photograph: the 3D view is hidden (and stops drawing)', !back.p3 && back.shown === 'none', JSON.stringify(back));
  await ctx.close();
}

/* ── product page, 3D: a piece with paired claws is held in them too, not shown loose ── */
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  await page.goto(server.url + 'piece/vesper/?nointro&nogpu');
  await page.waitForTimeout(600);
  await page.locator('[data-view="3d"]').click();
  await page.waitForFunction(() => document.getElementById('pstage')!.classList.contains('p3'), null, { timeout: 90000 });
  const metal = await page.evaluate(() => document.getElementById('p3d')!.dataset.metal);
  check('the Vesper ring (double claws) shows its stone in claws of its own white gold', metal === 'white', String(metal));
  await ctx.close();
}

/* ── product page, phone: the sticky buy bar ── */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  await page.goto(server.url + 'piece/carmine/?nointro');
  await page.waitForTimeout(600);
  const vis = () => page.evaluate(() => getComputedStyle(document.getElementById('pbar')!).visibility);
  const before = await vis();
  await page.evaluate(() => { const b = document.querySelector('.pinfo .buy')!; scrollTo(0, b.getBoundingClientRect().bottom + scrollY + 300); });
  await page.waitForTimeout(500);
  const after = await vis();
  check('phone: the buy bar is hidden (and out of reach) until the main button has scrolled away, then shows', before === 'hidden' && after === 'visible', `${before} → ${after}`);
  const count = () => page.evaluate(() => document.querySelector('.bagc, [data-bagc], .bag-count')?.textContent ?? '');
  const c0 = await count();
  await page.locator('#pbar .cta').click();
  await page.waitForTimeout(600);
  const c1 = await count();
  const items = await page.evaluate(() => (JSON.parse(localStorage.getItem('auro-bag') || localStorage.getItem('auro.bag') || '[]') as unknown[]).length);
  check('the bar\'s button adds the piece to the bag', c1 !== c0 || items > 0, `${c0} → ${c1}, ${items}`);
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  await page.goto(server.url + 'piece/carmine/?nointro');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(300);
  check('laptop: no buy bar (the buy section stays beside the picture)', await page.evaluate(() => getComputedStyle(document.getElementById('pbar')!).display) === 'none');
  await ctx.close();
}

/* ── AR on the atelier page ── */
for (const ar of [false, true]) {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  if (ar)
    await ctx.addInitScript(() => {
      /* pretend to be Safari on an iPhone: rel="ar" supported; catch the link Quick Look would open */
      const sup = DOMTokenList.prototype.supports;
      DOMTokenList.prototype.supports = function (t: string) { return t === 'ar' ? true : sup.call(this, t); };
      const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function () {
        if (this.rel === 'ar') (window as any).__ar = { href: this.href, img: !!this.querySelector('img'), kids: this.children.length, bytes: fetch(this.href).then(r => r.arrayBuffer()).then(b => [b.byteLength, ...new Uint8Array(b.slice(0, 2))]) };
        else click.call(this);
      };
    });
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  await page.goto(server.url + 'atelier/?nointro&nogpu');
  await page.evaluate(() => document.getElementById('gemwrap')!.scrollIntoView({ block: 'center' }));
  await page.waitForFunction(() => document.getElementById('gemwrap')!.classList.contains('g3'), null, { timeout: 90000 });
  const hidden = await page.evaluate(() => document.getElementById('c4-arline')!.hidden === true);
  if (!ar) check('AR: no button where Quick Look does not exist (this Chrome)', hidden);
  else {
    check('AR: the button shows where Quick Look exists', !hidden);
    await page.locator('#c4-metal label', { hasText: 'Rose gold' }).click();
    await page.locator('#c4-ar').click();
    await page.waitForFunction(() => (window as any).__ar, null, { timeout: 30000 });
    const r = await page.evaluate(async () => { const a = (window as any).__ar; return { href: a.href, img: a.img, kids: a.kids, bytes: await a.bytes }; });
    check('AR: opens a USDZ made from the choices, at true size (no scaling), the link holding one picture as Quick Look requires',
      !!(/^blob:/.test(r.href) && r.href.endsWith('#allowsContentScaling=0') && r.img && r.kids === 1 && r.bytes[0] > 20000 && r.bytes[1] === 0x50 && r.bytes[2] === 0x4b), JSON.stringify(r));
  }
  await ctx.close();
}

check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
