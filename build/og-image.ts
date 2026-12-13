/* Writes public/og-image.jpg, the 1200 x 630 card shown when a link to the site is shared: the name and line on the
   left, the Solenne ring on deep green on the right. It is drawn in headless Chrome with the site's own fonts and
   photo, so it matches the pages. Run it again whenever the name, the line or the Solenne photo changes:
   npm run og-image */
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { launch } from '../tests/lib/browser.ts';

const root = new URL('../', import.meta.url).pathname;
const font = (file: string) => `url('file://${root}public/fonts/${file}') format('woff2')`;
const ring = `file://${root}assets/img/solenne.webp`;

const html = `<!doctype html><meta charset="utf-8"><style>
@font-face { font-family: Serif; src: ${font('instrument-serif-latin.woff2')}; }
@font-face { font-family: Sans; src: ${font('geist-latin.woff2')}; font-weight: 100 900; }
* { margin: 0; box-sizing: border-box; }
body { width: 1200px; height: 630px; display: grid; grid-template-columns: 640px 560px; background: #f4f4f2; }
.text { padding: 0 80px; display: flex; flex-direction: column; justify-content: center; color: #0a0a0a; }
.kicker { font: 500 19px Sans; letter-spacing: 0.28em; text-transform: uppercase; color: #555; }
h1 { font: 400 176px/1 Serif; letter-spacing: -0.01em; margin: 26px 0 34px -6px; }
.line { font: 400 25px/1.35 Sans; white-space: nowrap; color: #2a2a2a; }
.by { font: 400 21px Sans; color: #8a8a8a; margin-top: 54px; }
.stone { background: #0f4d3a; display: grid; place-items: center; }
.stone img { width: 470px; filter: drop-shadow(0 26px 30px rgba(0, 0, 0, 0.35)); }
</style>
<div class="text"><p class="kicker">Fine jewellery</p><h1>Auro</h1>
<p class="line">A jewellery house, designed as a gallery.</p><p class="by">Concept by Amirreza Ashab · 2026</p></div>
<div class="stone"><img src="${ring}" alt=""></div>`;

const dir = mkdtempSync(join(tmpdir(), 'og-'));
writeFileSync(join(dir, 'card.html'), html);
const browser = await launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
await page.goto(`file://${dir}/card.html`);
await page.evaluate(() => document.fonts.ready);
await page.waitForFunction(() => document.querySelector('img')!.complete);
const png = await page.screenshot({ type: 'png' });
await browser.close();
await sharp(png)
  .jpeg({ quality: 88, mozjpeg: true })
  .toFile(new URL('../public/og-image.jpg', import.meta.url).pathname);
console.log('wrote public/og-image.jpg');
