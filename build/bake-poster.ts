/* Bakes the poster of the 3D stone: its very first frame, at the angle it starts from, as a transparent picture in
   assets/img/gem-poster.webp. The image pipeline then makes the usual sizes. Run it again whenever the stone's look
   changes (cut, light, material, glow):  npm run build && npm run poster && npm run build
   It drives the built site in headless Chrome on WebGL 2, at the highest quality level, with the stone held still. */
import sharp from 'sharp';
import { launch } from '../tests/lib/browser.ts';
import { serve } from '../tests/lib/static-server.ts';

/* 1000 px covers the poster's height on a 2x screen. Larger frames do not come out whole from the headless software
   renderer used here (the live page is not affected). */
const SIZE = Number(process.env.SIZE ?? 1000);
const server = await serve(new URL('../dist/', import.meta.url).pathname, '/auro/', 0);
const browser = await launch();
const ctx = await browser.newContext({
  viewport: { width: SIZE + 100, height: SIZE + 100 },
  deviceScaleFactor: 1,
  reducedMotion: 'no-preference',
});
/* the poster angle: the same numbers the live view starts from */
await ctx.addInitScript(() => ((window as unknown as { __gemCtl: object }).__gemCtl = { ry: 0.6, rx: 1.05 }));
const page = await ctx.newPage();
await page.goto(server.url + 'atelier/?nointro&nogpu&q=0' + (process.env.EXTRA ?? ''));
await page.addStyleTag({
  content: `html,body{background:transparent!important}body *{visibility:hidden!important}#gem3d{visibility:visible!important;position:fixed!important;inset:0 auto auto 0!important;width:${SIZE}px!important;height:${SIZE}px!important;z-index:99999;opacity:1!important}`,
});
await page.evaluate(() => document.getElementById('gemwrap')!.scrollIntoView());
await page.waitForFunction(() => document.getElementById('gemwrap')!.classList.contains('g3'), null, {
  timeout: 120000,
});
await page.waitForTimeout(3000);
const png = await page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: SIZE, height: SIZE } });
await sharp(png)
  .webp({ quality: 92, alphaQuality: 100 })
  .toFile(new URL('../assets/img/gem-poster.webp', import.meta.url).pathname);
console.log('poster written', SIZE, 'px');
await browser.close();
server.close();
