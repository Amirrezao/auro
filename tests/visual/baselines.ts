/* Visual baselines: approved pictures of the key pages kept in the repository (tests/visual/baselines), and a check that today's
   build still looks like them.
   Usage: node tests/visual/baselines.ts check     (after npm run build; the default)
          node tests/visual/baselines.ts update    (write new baselines after a change that was meant to look different)
   Rules that keep it honest: the same Chrome and fonts every time (the Chrome version is stored with the pictures and a different
   one is reported), random numbers seeded, motion off, the opening moment skipped, pictures taken at pixel density 1 so the
   files stay small; they are stored as lossless WebP. A difference writes a picture of the changed pixels to tests/visual/diff for review: look at it before
   updating a baseline, and never raise the limit to make a failure go away. */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import pixelmatch from 'pixelmatch';
import sharp from 'sharp';
import pngjs from 'pngjs';
import { launch, SEEDED_RANDOM } from '../lib/browser.ts';
import { serve } from '../lib/static-server.ts';

const { PNG } = pngjs;
const dir = (p: string) => new URL(p, import.meta.url).pathname;
const BASE = dir('./baselines/');
const DIFF = dir('./diff/');
const mode = process.argv[2] ?? 'check';
/** Share of pixels allowed to differ: a font edge or a gradient step, not a moved block. */
const ALLOWED = 0.0005;

const PAGES = ['', 'collection/', 'piece/solenne/', 'bespoke/', 'gifts/', 'birthstones/', 'journal/', 'atelier/', 'bag/', 'saved/', 'checkout/', 'offline/'];
const SIZES = [{ name: 'phone', width: 390, height: 844 }, { name: 'laptop', width: 1280, height: 800 }];
const THEMES = ['light', 'dark'];
/** Dark is kept for the pages that carry the design; the rest only in light, so the repository stays small (about 4 MB). */
const DARK_PAGES = new Set(['', 'collection/', 'piece/solenne/', 'bespoke/', 'checkout/', 'atelier/']);
const SEED_BAG = JSON.stringify([{ id: 'solenne', metal: 'yellow', size: 'N', qty: 1, engr: '' }]);

const server = await serve(process.env.DIST ?? dir('../../dist/'), '/auro/', 0);
const browser = await launch();
const version = browser.version();
const major = version.split('.')[0];
const taken = new Map<string, Buffer>();

for (const size of SIZES) for (const theme of THEMES) {
  const context = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
  await context.addInitScript(SEEDED_RANDOM);
  await context.addInitScript(([t, bag]) => { localStorage.setItem('auro-theme', t!); localStorage.setItem('auro-bag', bag!); localStorage.setItem('auro-saved', JSON.stringify(['tide', 'iris'])); }, [theme, SEED_BAG]);
  const page = await context.newPage();
  for (const path of PAGES) {
    if (theme === 'dark' && !DARK_PAGES.has(path)) continue;
    await page.goto(server.url + path + '?nointro', { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    taken.set(`${size.name}-${theme}-${path.replace(/\W+/g, '') || 'home'}.webp`, await page.screenshot());
  }
  await context.close();
}
await browser.close();
await server.close();

if (mode === 'update') {
  rmSync(BASE, { recursive: true, force: true });
  mkdirSync(BASE, { recursive: true });
  for (const [f, buf] of taken) writeFileSync(join(BASE, f), await sharp(buf).webp({ lossless: true, effort: 6 }).toBuffer());
  writeFileSync(join(BASE, 'ENV.txt'), `Chrome ${version}\nPixel density 1, motion reduced, opening moment skipped, random numbers seeded.\nBag: one Solenne ring. Saved: Tide and Iris.\n`);
  console.log(`wrote ${taken.size} baselines (Chrome ${version})`);
  process.exit(0);
}

if (!existsSync(BASE)) { console.log('FAIL no baselines yet: run with "update" first'); process.exit(1); }
const was = existsSync(join(BASE, 'ENV.txt')) ? readFileSync(join(BASE, 'ENV.txt'), 'utf8').match(/Chrome (\d+)/)?.[1] : undefined;
if (was && was !== major) console.log(`note: baselines were taken with Chrome ${was}, this is Chrome ${major}; small font differences are possible`);
rmSync(DIFF, { recursive: true, force: true });
let bad = 0, n = 0;
const files = readdirSync(BASE).filter(f => f.endsWith('.webp'));
const decode = async (buf: Buffer) => { const { data, info } = await sharp(buf).ensureAlpha().raw().toBuffer({ resolveWithObject: true }); return { data, width: info.width, height: info.height }; };
for (const f of files) {
  n++;
  const now = taken.get(f);
  if (!now) { console.log('FAIL not taken now:', f); bad++; continue; }
  const a = await decode(readFileSync(join(BASE, f))), b = await decode(now);
  if (a.width !== b.width || a.height !== b.height) { console.log(`FAIL ${f} changed size ${a.width}x${a.height} -> ${b.width}x${b.height}`); bad++; mkdirSync(DIFF, { recursive: true }); writeFileSync(join(DIFF, f.replace('.webp', '.png')), now); continue; }
  const out = new PNG({ width: a.width, height: a.height });
  const diff = pixelmatch(a.data, b.data, out.data, a.width, a.height, { threshold: 0.05 });
  const share = diff / (a.width * a.height);
  const fail = share > ALLOWED;
  if (fail) { bad++; mkdirSync(DIFF, { recursive: true }); writeFileSync(join(DIFF, f.replace('.webp', '.png')), PNG.sync.write(out)); }
  console.log(`${fail ? 'FAIL' : 'ok  '} ${f} ${(share * 100).toFixed(3)}% of pixels changed`);
}
for (const f of taken.keys()) if (!files.includes(f)) { console.log('FAIL no baseline for', f); bad++; }
console.log(`\n${n - bad}/${n} pictures match their baseline`);
process.exit(bad ? 1 : 0);
