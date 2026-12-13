/* Takes the same screenshots of the key pages in both themes and compares two sets pixel by pixel.
   Usage: node tests/visual/shots.ts take <folder>          (after npm run build)
          node tests/visual/shots.ts compare <before> <after> [allowed share of changed pixels, default 0.0005] */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import pngjs from 'pngjs';
import { launch, SEEDED_RANDOM } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const { PNG } = pngjs;
const PAGES = ['', 'collection/', 'piece/solenne/', 'gifts/', 'bespoke/', 'journal/', 'checkout/', 'atelier/'];
const SIZES = [{ name: 'phone', width: 390, height: 844, scale: 2 }, { name: 'laptop', width: 1280, height: 800, scale: 1 }];
const [mode, a, b, c] = process.argv.slice(2);

if (mode === 'take') {
  const dist = process.env.DIST ?? new URL('../../dist/', import.meta.url).pathname;
  mkdirSync(a, { recursive: true });
  const server = await serve(dist, '/auro/', 0);
  const browser = await launch();
  for (const size of SIZES) for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale, reducedMotion: 'reduce' });
    await context.addInitScript(SEEDED_RANDOM);
    await context.addInitScript(t => localStorage.setItem('auro-theme', t), theme);
    const page = await context.newPage();
    for (const path of PAGES) {
      await page.goto(server.url + path + '?nointro', { waitUntil: 'load' });
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(500);
      await page.screenshot({ path: join(a, `${size.name}-${theme}-${path.replace(/\W+/g, '') || 'home'}.png`) });
    }
    await context.close();
  }
  await browser.close();
  await server.close();
  console.log('saved to', a);
} else if (mode === 'compare') {
  const allowed = Number(c ?? 0.0005);
  let bad = 0;
  for (const f of readdirSync(a).filter(f => f.endsWith('.png'))) {
    if (!existsSync(join(b, f))) { console.log('FAIL missing', f); bad++; continue; }
    const x = PNG.sync.read(readFileSync(join(a, f))), y = PNG.sync.read(readFileSync(join(b, f)));
    if (x.width !== y.width || x.height !== y.height) { console.log('FAIL size', f); bad++; continue; }
    const out = new PNG({ width: x.width, height: x.height });
    const n = pixelmatch(x.data, y.data, out.data, x.width, x.height, { threshold: 0.02 });
    const share = n / (x.width * x.height);
    if (share > allowed) { bad++; writeFileSync(join(b, 'diff-' + f), PNG.sync.write(out)); }
    console.log(`${share > allowed ? 'FAIL' : 'ok  '} ${f} ${(share * 100).toFixed(3)}% changed`);
  }
  process.exit(bad ? 1 : 0);
}
