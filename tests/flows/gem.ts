/* Checks the 3D stone: the cuts built from their facets (counts, closed solids, equal volume for equal weight, Tolkowsky
   proportions, a keel on the step cut), and the three.js view: fetched only near the stone, the same TSL material drawn
   by WebGPU and by WebGL 2 gives the same picture, the shape choice changes the stone, and reduced motion keeps the drawing.
   Usage: node tests/flows/gem.ts   (after npm run build) */
import pngjs from 'pngjs';
import { launch } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';
import { solid, CUT_NAMES, GRADE_PAVILION } from '../../src/three/cuts.ts';
import { STONES, indexAt, indicesRGB, diamondSellmeier, fresnel, gradeAbsorb } from '../../src/three/gems.ts';
import { studio, kelvin, soften } from '../../src/three/studio.ts';
import { ELEMENTS, METALS, f0, conductorFresnel, chromaticity } from '../../src/three/metals.ts';
import { Governor, LEVELS, startLevel } from '../../src/three/quality.ts';
import { toHalf } from '../../src/three/half.ts';

const DIST = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
let passed = 0;
let total = 0;
const check = (name: string, ok: boolean, extra = '') => {
  total++;
  if (ok) passed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name} ${ok ? '' : extra}`);
};

/* ── the cuts, in Node ── */
const round = solid('round');
const c = round.count;
check('round brilliant: 57 facets by name (1 table, 8 bezels, 8 stars, 16 upper halves, 8 mains, 16 lower halves)',
  c.table === 1 && c.bezel === 8 && c.star === 8 && c.upper === 16 && c.main === 8 && c.lower === 16, JSON.stringify(c));
const dia = round.box.max[0] - round.box.min[0];
const crownH = round.box.max[1] / dia, pavD = -round.box.min[1] / dia;
check('round brilliant: crown about 15%, pavilion about 43% of the width', crownH > 0.14 && crownH < 0.17 && pavD > 0.42 && pavD < 0.45, `${crownH.toFixed(3)} ${pavD.toFixed(3)}`);

for (const n of CUT_NAMES) {
  const s = solid(n);
  /* closed: every edge is shared by exactly two triangles */
  const key = (i: number) => [0, 1, 2].map(k => s.position[i * 3 + k].toFixed(4)).join(',');
  const edges = new Map<string, number>();
  for (let t = 0; t < s.position.length / 9; t++)
    for (let e = 0; e < 3; e++) {
      const a = key(t * 3 + e), b = key(t * 3 + ((e + 1) % 3));
      const k = a < b ? a + '|' + b : b + '|' + a;
      edges.set(k, (edges.get(k) ?? 0) + 1);
    }
  const open = [...edges.values()].filter(v => v !== 2).length;
  /* every corner lies inside every facet plane: the stone is convex, so light can be followed facet by facet */
  let worst = 0;
  for (let i = 0; i < s.position.length / 3; i++)
    for (const p of s.planes) worst = Math.max(worst, p.n[0] * s.position[i * 3] + p.n[1] * s.position[i * 3 + 1] + p.n[2] * s.position[i * 3 + 2] - p.w);
  check(`${n}: a closed, convex solid (${s.position.length / 9} triangles, ${s.planes.length} planes)`, open === 0 && worst < 1e-4, `open edges ${open}, outside by ${worst}`);
  check(`${n}: same volume as the round brilliant (same weight)`, Math.abs(s.volume / round.volume - 1) < 0.002, String(s.volume / round.volume));
}
{
  const e = solid('emerald');
  const ys: number[] = [];
  for (let i = 1; i < e.position.length; i += 3) ys.push(e.position[i]);
  const low = Math.min(...ys);
  const xs: number[] = [];
  for (let i = 0; i < e.position.length; i += 3) if (Math.abs(e.position[i + 1] - low) < 1e-4) xs.push(e.position[i]);
  check('emerald cut: the pavilion ends in a keel, not a point', Math.max(...xs) - Math.min(...xs) > 0.3, String(Math.max(...xs) - Math.min(...xs)));
  check('emerald cut: step facets only (rows of 8, crown and pavilion)', e.count.step === 48 && !e.count.star && !e.count.bezel, JSON.stringify(e.count));
}

/* ── the optics, in Node ── */
{
  const d = STONES.diamond;
  const bg = indexAt(d, 430.8) - indexAt(d, 686.7);
  check('diamond: the fitted curve gives nD 2.417 and B–G dispersion 0.044', Math.abs(indexAt(d, 589.3) - 2.417) < 1e-6 && Math.abs(bg - 0.044) < 1e-6, `${indexAt(d, 589.3)} ${bg}`);
  const worst = Math.max(...[450, 500, 550, 600, 650].map(nm => Math.abs(indexAt(d, nm) - diamondSellmeier(nm))));
  check('diamond: within 0.005 of the measured Sellmeier curve across the visible range', worst < 0.005, worst.toFixed(4));
  const [r, g, b] = indicesRGB(d);
  check('red bends least, blue most', r < g && g < b, `${r} ${g} ${b}`);
  check('Fresnel: about 17% straight on for diamond, all of it past the critical angle (24.4°)',
    Math.abs(fresnel(1, 1, 2.417) - 0.172) < 0.002 && fresnel(Math.cos(25 * Math.PI / 180), 2.417, 1) === 1 && fresnel(Math.cos(24 * Math.PI / 180), 2.417, 1) < 1,
    String(fresnel(1, 1, 2.417)));
  const m = gradeAbsorb(9), dd = gradeAbsorb(0);
  check('colour grades: D absorbs nothing, M absorbs blue most (yellow body)', dd.every(v => v === 0) && m[2] > m[1] && m[1] > m[0], JSON.stringify(m));
  check('coloured stones absorb the colours they are not', STONES.sapphire.absorb[2] < STONES.sapphire.absorb[0] && STONES.ruby.absorb[0] < STONES.ruby.absorb[1] && STONES.emerald.absorb[1] < STONES.emerald.absorb[0]);
  const fair = solid('round', undefined, GRADE_PAVILION[0]), ex = solid('round', undefined, GRADE_PAVILION[3]);
  check('cut grades are proportions: a Fair stone has a shallower pavilion', fair.box.min[1] > ex.box.min[1], `${fair.box.min[1]} ${ex.box.min[1]}`);
}

/* ── the light studio, in Node ── */
{
  const w = kelvin(6500);
  check('a 6500 K light is neutral white', w.every(v => v > 0.94), JSON.stringify(w));
  const f = kelvin(1850);
  check('a candle flame is orange (red over green over blue)', f[0] > f[1] && f[1] > f[2], JSON.stringify(f));
  const t0 = performance.now();
  const day = studio('day', 1024);
  const ms = performance.now() - t0;
  check('the daylight studio is built in well under a second', ms < 600, ms.toFixed(0) + ' ms');
  const at = (s: typeof day, phiDeg: number, thetaDeg: number) => {
    const i = Math.round(((phiDeg / 360) + 0.5) * s.width - 0.5), j = Math.round(((thetaDeg / 180) + 0.5) * s.height - 0.5);
    return s.data[(j * s.width + i) * 4 + 1];
  };
  check('overhead panel bright, lens gap behind the camera dark', at(day, 0, 85) > 1 && at(day, 90, 6) < 0.01, `${at(day, 0, 85)} ${at(day, 90, 6)}`);
  check('a strip box beside the camera is brighter than the floor by a wide margin (light and dark for contrast)', at(day, 18, 20) > 100 * at(day, 0, -60), `${at(day, 18, 20)} ${at(day, 0, -60)}`);
  let peak = 0;
  for (let i = 1; i < day.data.length; i += 4) peak = Math.max(peak, day.data[i]);
  check('high dynamic range: the brightest points are far above white (they make the fire)', peak > 50, String(peak));
  const candle = studio('candle', 1024);
  let mean = 0;
  for (let i = 1; i < candle.data.length; i += 4) mean += candle.data[i];
  mean /= candle.data.length / 4;
  let mDay = 0;
  for (let i = 1; i < day.data.length; i += 4) mDay += day.data[i];
  mDay /= day.data.length / 4;
  check('candlelight is a dark room: far less light overall than the studio', mean < mDay / 10, `${mean} ${mDay}`);
}

/* ── the metals, in Node ── */
{
  /* reflectance straight on, against the measured table game engines publish (linear) */
  const ref: Record<string, [number, number, number]> = { Au: [1, 0.766, 0.336], Ag: [0.972, 0.96, 0.915], Cu: [0.955, 0.637, 0.538], Pt: [0.672, 0.637, 0.585] };
  for (const [e, want] of Object.entries(ref)) {
    const got = f0(ELEMENTS[e as keyof typeof ELEMENTS]);
    const worst = Math.max(...got.map((v, i) => Math.abs(v - want[i])));
    check(`${e}: reflectance straight on matches the published values`, worst < 0.08, got.map(v => v.toFixed(3)).join(' '));
  }
  const y = chromaticity(f0(METALS.yellow)), r = chromaticity(f0(METALS.rose));
  check('18ct yellow lands on ISO 8654 3N "yellow"', Math.hypot(y[0] - 0.3601, y[1] - 0.3729) < 0.003, y.map(v => v.toFixed(4)).join(' '));
  check('18ct rose lands near ISO 8654 4N "pink"', Math.hypot(r[0] - 0.3612, r[1] - 0.3659) < 0.006, r.map(v => v.toFixed(4)).join(' '));
  const g = METALS.yellow;
  const spread = (c: number) => { const v = [0, 1, 2].map(i => conductorFresnel(c, g.n[i], g.k[i])); return Math.max(...v) - Math.min(...v); };
  check('metal turns whiter towards grazing angles', spread(Math.cos(88 * Math.PI / 180)) < spread(1) * 0.5, `${spread(1).toFixed(3)} ${spread(Math.cos(88 * Math.PI / 180)).toFixed(3)}`);
  const day = studio('day', 1024), soft = soften(day, 256);
  const mean = (d: Float32Array) => { let t = 0; for (let i = 1; i < d.length; i += 4) t += d[i]; return t / (d.length / 4); };
  let pk = 0, pk2 = 0;
  for (let i = 1; i < day.data.length; i += 4) pk = Math.max(pk, day.data[i]);
  for (let i = 1; i < soft.data.length; i += 4) pk2 = Math.max(pk2, soft.data[i]);
  check('the softened studio keeps the same light overall and spreads the bright points', Math.abs(mean(soft.data) / mean(day.data) - 1) < 0.03 && pk2 < pk / 5, `${mean(soft.data) / mean(day.data)} ${pk} ${pk2}`);
}

/* ── the quality governor and the worker's helpers, in Node ── */
{
  /* half floats against known bit patterns */
  const cases: [number, number][] = [[1, 0x3c00], [-2, 0xc000], [0.5, 0x3800], [65504, 0x7bff], [1e6, 0x7c00], [6.103515625e-5, 0x0400], [6.1e-5, 0x03ff], [0, 0]];
  check('half floats: exact bit patterns for known values', cases.every(([v, h]) => toHalf(v) === h), cases.map(([v]) => toHalf(v).toString(16)).join(' '));

  check('start level: strong computers trace each colour, phones start lower', startLevel({ finePointer: true, cores: 10, memory: 16 }) === 0 && startLevel({ finePointer: false, cores: 8, memory: 8 }) === 2 && startLevel({ finePointer: false, cores: 4, memory: 2 }) === 3);
  check('levels only ever get cheaper going down', LEVELS.every((l, i) => i === 0 || (l.dpr <= LEVELS[i - 1].dpr && l.bounces <= LEVELS[i - 1].bounces + (LEVELS[i - 1].spectral ? 1 : 0))));

  let clock = 0;
  const run = (g: Governor, dt: number, n: number) => { const seen: number[] = []; for (let i = 0; i < n; i++) { clock += dt; const r = g.frame(dt); if (r !== null) seen.push(r); } return seen; };
  const g = new Governor(1, () => clock);
  const down = run(g, 40, 400);
  check('governor: slow frames step the level down, one window at a time, to the floor', down.join(',') === '2,3,4' && g.level === 4, down.join(','));
  /* now frames keep pace with a 60 Hz screen: it probes one step up */
  const up = run(g, 16.7, 300);
  check('governor: frames that keep pace earn a careful step up', up.length > 0 && up[0] === 3, up.join(','));
  /* at level 3 frames are slow again: it returns and does not retry for a while */
  const g2 = new Governor(4, () => clock);
  run(g2, 16.7, 160); /* probes to 3 */
  const back = run(g2, 40, 70);
  const quiet = run(g2, 16.7, 600); /* ten seconds of good frames: still banned */
  check('governor: a failed step up goes back and waits instead of flicking', g2.level >= 3 && back.includes(4) && !quiet.includes(3), `${back} | ${quiet}`);
  clock += 31000;
  const retry = run(g2, 16.7, 300);
  check('governor: after the wait it may try again', retry.includes(3), retry.join(','));
  run(g2, 40, 70); /* fails again */
  clock += 31000;
  const tooSoon = run(g2, 16.7, 300);
  check('governor: each failure doubles the wait', !tooSoon.includes(3), tooSoon.join(','));
  const fixed = new Governor(2, () => clock, true);
  check('governor: a fixed level (?q=) never changes', run(fixed, 80, 300).length === 0 && fixed.level === 2);
  const g3 = new Governor(1, () => clock);
  check('governor: a hidden tab (a long gap) is not counted as slow', run(g3, 400, 300).length === 0 && g3.level === 1);
}

/* ── the view, in the browser ── */
const server = await serve(DIST, '/auro/', 0);
const browser = await launch();
const errors: string[] = [];
/* this test machine has no graphics chip: its software WebGPU reports one harmless error when a page closes */
const noted = (e: unknown) => {
  const t = String(e);
  if (!/Instance dropped in popErrorScope/.test(t)) errors.push(t);
};
const grab = async (q: string) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'no-preference' });
  await ctx.addInitScript(() => ((window as any).__gemCtl = { ry: 0.6, rx: 1.05 }));
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  const lazy: string[] = [];
  page.on('request', r => /lazy-/.test(r.url()) && lazy.push(r.url()));
  await page.goto(server.url + 'atelier/?nointro&gemtest' + q);
  await page.waitForTimeout(800);
  const early = lazy.length;
  await page.locator('#gemwrap').scrollIntoViewIfNeeded();
  await page.waitForFunction(() => document.getElementById('gemwrap')!.classList.contains('g3'), null, { timeout: 60000 });
  const px = await page.evaluate(() => (window as any).__gemPx as number[] | undefined);
  const gpu = await page.evaluate(() => document.getElementById('gem3d')!.dataset.gpu);
  return { ctx, page, early, lazy, px, gpu };
};

const g = await grab('');
check('the 3D stone is not fetched until the visitor nears it', g.early === 0 && g.lazy.length > 0, `${g.early} ${g.lazy.length}`);
check('WebGPU starts where the browser has it', g.gpu === 'webgpu' || g.gpu === 'hdr', String(g.gpu));
const lit = (px?: number[]) => (px ? px.filter((_, i) => i % 4 === 3 && px[i] > 0).length : 0);
check('WebGPU draws the stone (read back from the graphics chip)', lit(g.px) > 192 * 192 * 0.25, String(lit(g.px)));
const pick = await g.page.evaluate(() => !document.getElementById('c4-shape')!.hidden);
check('the shape choice appears with the 3D stone', pick);
await g.ctx.close();

const w = await grab('&nogpu');
check('WebGL 2 takes over when WebGPU is not used', w.gpu === 'webgl2', String(w.gpu));
check('WebGL 2 draws the stone', lit(w.px) > 192 * 192 * 0.25, String(lit(w.px)));
if (g.px && w.px) {
  /* WebGL reads rows from the bottom up, WebGPU from the top down */
  const flip: number[] = [];
  for (let y = 191; y >= 0; y--) flip.push(...w.px.slice(y * 192 * 4, (y + 1) * 192 * 4));
  w.px = flip;
  let sum = 0, cov = 0;
  for (let i = 0; i < g.px.length; i += 4) {
    if (!g.px[i + 3] && !w.px[i + 3]) continue;
    cov++;
    for (let k = 0; k < 3; k++) sum += Math.abs(g.px[i + k] - w.px[i + k]);
  }
  const mean = sum / (cov * 3);
  check('one TSL material, two drawing paths: WebGPU and WebGL 2 pictures match', mean < 6, mean.toFixed(2));
}
/* the shape choice, by keyboard, on the WebGL 2 canvas (which this headless browser can photograph) */
const shot = async () => (await w.page.locator('#gem3d').screenshot()).toString('base64');
const before = await shot();
await w.page.locator('#c4-shape input[value=round]').focus();
await w.page.keyboard.press('ArrowRight');
await w.page.keyboard.press('ArrowRight');
await w.page.keyboard.press('ArrowRight');
await w.page.waitForTimeout(600);
const cut = await w.page.evaluate(() => document.getElementById('gemwrap')!.dataset.cut);
const after = await shot();
check('arrow keys move through the shapes and the stone changes', cut === 'emerald' && before !== after, String(cut));
const mean = async () => w.page.evaluate(async () => {
  const c = document.getElementById('gem3d') as HTMLCanvasElement;
  await new Promise(f => requestAnimationFrame(() => requestAnimationFrame(f)));
  const g = document.createElement('canvas'); g.width = 64; g.height = 64;
  const x = g.getContext('2d')!; x.drawImage(c, 0, 0, 64, 64);
  const d = x.getImageData(0, 0, 64, 64).data; let s = 0, r = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) { s += d[i] + d[i + 1] + d[i + 2]; r += d[i]; b += d[i + 2]; }
  return { lum: s / (d.length / 4) / 3, warm: r / Math.max(b, 1) };
});
const dayLook = await mean();
await w.page.locator('#c4-light label', { hasText: 'Candlelight' }).click();
await w.page.waitForTimeout(800);
const candleLook = await mean();
check('candlelight: the stone turns darker and warmer', candleLook.lum < dayLook.lum * 0.7 && candleLook.warm > dayLook.warm * 1.5, JSON.stringify({ dayLook, candleLook }));
await w.page.locator('#c4-light label', { hasText: 'Daylight' }).click();
/* the ring: lower part of the picture is the band */
const band = async () => {
  await w.page.waitForTimeout(900);
  const png = pngjs.PNG.sync.read(await w.page.locator('#gem3d').screenshot());
  let r = 0, b = 0, lit = 0;
  /* the bottom eighth of the picture: empty around a loose stone, crossed by the band when it is set */
  for (let y = Math.floor(png.height * 0.88); y < png.height; y += 2)
    for (let x = 0; x < png.width; x += 2) {
      const i = (y * png.width + x) * 4, d = png.data;
      if (d[i] + d[i + 1] + d[i + 2] > 120) { lit++; r += d[i]; b += d[i + 2]; }
    }
  return { lit, warm: r / Math.max(b, 1) };
};
const loose = await band();
check('the setting choice appears with the 3D stone', await w.page.evaluate(() => !document.getElementById('c4-metal')!.hidden));
await w.page.locator('#c4-metal label', { hasText: 'Yellow gold' }).click();
const yellow = await band();
await w.page.locator('#c4-metal label', { hasText: 'White gold' }).click();
const white = await band();
check('a ring appears under the stone', yellow.lit > loose.lit + 100 && white.lit > loose.lit + 100, JSON.stringify({ loose, yellow, white }));
check('yellow gold reads warmer than white gold', yellow.warm > white.warm * 1.2 && white.warm < 1.25, JSON.stringify({ yellow, white }));
await w.ctx.close();

{
  /* the glow and star filter: the same frame with and without them, by candlelight where the flames make stars */
  const look = async (q: string) => {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
    await ctx.addInitScript(() => ((window as any).__gemCtl = { ry: 0.6, rx: 1.05 }));
    const page = await ctx.newPage();
    page.on('pageerror', noted);
    await page.goto(server.url + 'atelier/?nointro&nogpu' + q);
    await page.locator('#gemwrap').scrollIntoViewIfNeeded();
    await page.waitForFunction(() => document.getElementById('gemwrap')!.classList.contains('g3'), null, { timeout: 60000 });
    await page.locator('#c4-light label', { hasText: 'Candlelight' }).click();
    await page.waitForTimeout(1500);
    const png = pngjs.PNG.sync.read(await page.locator('#gem3d').screenshot());
    let bright = 0, sum = 0;
    for (let i = 0; i < png.data.length; i += 4) { const l = png.data[i] + png.data[i + 1] + png.data[i + 2]; sum += l; if (l > 300) bright++; }
    const v = { bright, mean: sum / (png.data.length / 4) };
    await ctx.close();
    return v;
  };
  const off = await look('&nopost'), on = await look('');
  check('glow and stars add light around the brightest points', on.mean > off.mean * 1.05 && on.bright > off.bright, JSON.stringify({ off, on }));
  check('the glow stays on the bright points: the stone overall brightens only a little', on.mean < off.mean * 1.6, JSON.stringify({ off, on }));
}
for (const q of ['&spectral', '&spectral&nogpu']) {
  const sp = await grab(q);
  const on = await sp.page.evaluate(() => (document.getElementById('gem3d') as HTMLCanvasElement).dataset.spectral);
  check(`one path per colour compiles and draws (${sp.gpu})`, on === 'true' && lit(sp.px) > 192 * 192 * 0.25, `${on} ${lit(sp.px)}`);
  await sp.ctx.close();
}
{
  /* poster first: held until the 3D code arrives, then the live stone takes its place on the same pixels */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  await ctx.addInitScript(() => ((window as any).__gemCtl = { ry: 0.6, rx: 1.05 }));
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  let release!: () => void;
  const gate = new Promise<void>(r => (release = r));
  await page.route(/lazy-gem-view/, async r => { await gate; await r.continue(); });
  await page.goto(server.url + 'atelier/?nointro&nogpu&q=0');
  await page.evaluate(() => document.getElementById('gemwrap')!.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(1200);
  const before = await page.evaluate(() => {
    const img = document.querySelector<HTMLImageElement>('#gemposter img')!;
    return { shown: getComputedStyle(document.getElementById('gemposter')!).display !== 'none' && img.complete && img.naturalWidth > 0, art: getComputedStyle(document.getElementById('c4-art')!).visibility };
  });
  check('poster first: the baked picture of the stone shows while the 3D code loads, the drawing waits', before.shown && before.art === 'hidden', JSON.stringify(before));
  const a = pngjs.PNG.sync.read(await page.locator('#gemwrap').screenshot());
  release();
  await page.waitForFunction(() => document.getElementById('gemwrap')!.classList.contains('g3'), null, { timeout: 90000 });
  await page.waitForTimeout(1200);
  const b = pngjs.PNG.sync.read(await page.locator('#gemwrap').screenshot());
  let diff = 0;
  /* the frame without its caption strip, which only appears with the 3D stone */
  const rows = a.height - 60;
  for (let y = 0; y < rows; y++) for (let x = 0; x < a.width; x++) { const i = (y * a.width + x) * 4; for (let k = 0; k < 3; k++) diff += Math.abs(a.data[i + k] - b.data[i + k]); }
  diff /= rows * a.width * 3;
  check('poster to 3D: the live stone lands on the poster\'s pixels (mean difference)', a.width === b.width && diff < 10, diff.toFixed(2));
  const after = await page.evaluate(() => ({ poster: getComputedStyle(document.getElementById('gemposter')!).opacity, built: document.getElementById('gemwrap')!.dataset.built }));
  check('the poster fades out once the stone is live', after.poster === '0', JSON.stringify(after));
  check('the light and the cut were built in the worker, off the main thread', after.built === 'worker', String(after.built));
  await ctx.close();
}
{
  /* a slider moved before the 3D stone is ready: the poster no longer shows the chosen stone, the drawing does */
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  await page.route(/lazy-gem-view/, () => new Promise(() => {}));
  await page.goto(server.url + 'atelier/?nointro');
  await page.evaluate(() => document.getElementById('gemwrap')!.scrollIntoView({ block: 'center' }));
  await page.waitForTimeout(800);
  await page.locator('input[data-c4=col]').focus();
  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(300);
  const st = await page.evaluate(() => ({ art: getComputedStyle(document.getElementById('c4-art')!).visibility, poster: getComputedStyle(document.getElementById('gemposter')!).display }));
  check('moving a slider before the 3D stone is ready brings back the drawing, which follows the sliders', st.art === 'visible' && st.poster === 'none', JSON.stringify(st));
  await ctx.close();
}
{
  /* adaptive quality on a phone: this test machine draws slowly, so the level must come down and the picture shrink */
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  await page.goto(server.url + 'atelier/?nointro&nogpu');
  await page.evaluate(() => document.getElementById('gemwrap')!.scrollIntoView({ block: 'center' }));
  await page.waitForFunction(() => document.getElementById('gemwrap')!.classList.contains('g3'), null, { timeout: 90000 });
  const q0 = await page.evaluate(() => [Number(document.getElementById('gemwrap')!.dataset.quality), (document.getElementById('gem3d') as HTMLCanvasElement).width]);
  await page.waitForFunction(q => Number(document.getElementById('gemwrap')!.dataset.quality) > q, q0[0], { timeout: 60000 }).catch(() => {});
  await page.waitForTimeout(500);
  const q1 = await page.evaluate(() => [Number(document.getElementById('gemwrap')!.dataset.quality), (document.getElementById('gem3d') as HTMLCanvasElement).width]);
  check('adaptive quality: slow frames lower the level, and the picture is drawn with fewer pixels', q1[0] > q0[0] && q1[1] < q0[1], JSON.stringify({ q0, q1 }));
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  const lazy: string[] = [];
  page.on('request', r => /lazy-/.test(r.url()) && lazy.push(r.url()));
  await page.goto(server.url + 'atelier/?nointro');
  await page.locator('#gemwrap').scrollIntoViewIfNeeded();
  await page.waitForTimeout(1500);
  const st = await page.evaluate(() => ({ g3: document.getElementById('gemwrap')!.classList.contains('g3'), hidden: document.getElementById('c4-shape')!.hidden, poster: getComputedStyle(document.getElementById('gemposter')!).display, art: getComputedStyle(document.getElementById('c4-art')!).visibility }));
  check('reduced motion: no 3D and no poster, the drawing (which follows the sliders) shows, nothing extra is fetched', !st.g3 && st.hidden && st.poster === 'none' && st.art === 'visible' && lazy.length === 0, JSON.stringify({ ...st, lazy: lazy.length }));
  await ctx.close();
}
{
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 } });
  const page = await ctx.newPage();
  page.on('pageerror', noted);
  const lazy: string[] = [];
  page.on('request', r => /lazy-/.test(r.url()) && lazy.push(r.url()));
  await page.goto(server.url + '?nointro');
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.waitForTimeout(1200);
  check('pages without the stone never fetch three.js', lazy.length === 0, String(lazy.length));
  await ctx.close();
}
check('no script errors', errors.length === 0, errors.join(' '));
await browser.close();
server.close();
console.log(`\n${passed}/${total} passed`);
process.exit(passed === total ? 0 : 1);
